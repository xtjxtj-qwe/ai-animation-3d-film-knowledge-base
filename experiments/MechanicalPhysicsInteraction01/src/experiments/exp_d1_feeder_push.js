/* Experiment D1 (Stage 14): real crank-slider motion pushes a DYNAMIC workpiece.
 *
 * Reuse, no re-implementation:
 *   scene/feeder_data.js (Stage 5 solve -> Stage 13 150 deg/s resample) + Stage 13 mount
 *   config are read by FeederKinematicBridge. The pusher collider is a KINEMATIC_POSITION
 *   body; the workpiece is DYNAMIC; the table is STATIC. Workpiece motion comes only from
 *   Rapier contact/gravity/friction - it is never copied from the pusher trajectory.
 *
 * Contact timing note (see knowledge/CONTACT_AND_COLLISION.md and GAPS):
 *   Rapier 0.21 raw collision START/STOP in this build behave as broad-phase pair-lifecycle
 *   events and can lead actual touch by a predictive margin; contact-force events did not
 *   fire (threshold 0). We therefore report:
 *     - geometric contact window  : per-substep signed X gap from transforms + box sizes
 *     - velocity-transfer evidence: workpiece speed/vx response
 *     - raw engine event counts   : separately, not claimed as exact touch frames
 *
 * Outputs:
 *   validation/d1_feeder_push.json   metrics + contact intervals + per-frame trace
 *   logs/d1_feeder_push.log
 *
 * Teaching/demo contact parameters only; they are NOT calibrated material data.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const { PhysicsWorldManager } = require('../physics/physics_world_manager.js');
const { PhysicsFrameDriver } = require('../physics/physics_frame_driver.js');
const G = require('../physics/contact_geometry.js');
const { FeederKinematicBridge } = require('../adapters/feeder_kinematic_bridge.js');
const L = require('../util/stage13_loader.js');

const OUT_JSON = path.resolve(__dirname, '../../validation/d1_feeder_push.json');
const LOG = path.resolve(__dirname, '../../logs/d1_feeder_push.log');

const PARAMS = {
  workpiece_size_m: [0.090, 0.024, 0.014],
  workpiece_density: 1000,          // kg/m^3, demo
  workpiece_friction: 0.45,
  workpiece_restitution: 0.05,
  table_friction: 0.65,
  pusher_friction: 0.55,
  // Start 12 mm inboard of the Stage-13 touching reference so approach/contact/push/release
  // are all observable. 0.27327 is the Stage-13 payload reference x (m).
  initial_gap_m: 0.012,
  stage13_reference_x_m: 0.27327,
  contact_skin_m: 0.001,            // geometric near-touch threshold (not engine skin)
  simulate_to_frame: 57            // first feed cycle: index 0..14, dwell 15..57
};

(async () => {
  const feeder = L.loadFeederData();
  const cfg = L.loadSceneConfig();
  const inst = cfg.instances.find(i => i.id === 'feeder');
  const feederMap = inst.time_map;
  const mount = inst.mount;

  const bridge = new FeederKinematicBridge({
    data: feeder,
    speed: feederMap.speed,
    offset: feederMap.offset_frames,
    mount: mount,
    bodyId: 'pusher'
  });

  const world = await new PhysicsWorldManager({
    gravity: [0, 0, -9.81],
    physicsHz: 120,
    enableContactForces: true,
    reservedIds: ['indexer', 'feeder', 'payload']
  }).init();

  // Table top at z=0 (20 mm slab centered at z=-0.02).
  world.createBody({
    id: 'table', role: 'STATIC',
    translation: [0.25, 0, -0.02],
    shapes: [{ type: 'box', halfExtents: [0.6, 0.3, 0.02], friction: PARAMS.table_friction }]
  });

  const hx = PARAMS.workpiece_size_m[0] / 2;
  const hy = PARAMS.workpiece_size_m[1] / 2;
  const hz = PARAMS.workpiece_size_m[2] / 2;
  const x0 = PARAMS.stage13_reference_x_m - PARAMS.initial_gap_m;
  world.createBody({
    id: 'workpiece', role: 'DYNAMIC',
    translation: [x0, 0, hz],
    rotation: [0, 0, 0, 1],
    ccd: true,
    linearDamping: 0.05,
    angularDamping: 0.08,
    shapes: [{
      type: 'box', halfExtents: [hx, hy, hz],
      density: PARAMS.workpiece_density,
      friction: PARAMS.workpiece_friction,
      restitution: PARAMS.workpiece_restitution,
      contactForceEvents: true,
      contactForceThreshold: 1.0
    }]
  });

  const pusherHalf = bridge.halfExtents;
  const pose0 = bridge.poseAt(0);
  world.createBody({
    id: 'pusher', role: 'KINEMATIC_POSITION',
    translation: pose0.translation, rotation: pose0.rotation,
    shapes: [{ type: 'box', halfExtents: pusherHalf, friction: PARAMS.pusher_friction }]
  });

  // Per-fixed-step geometric contact samples (engine-independent clock).
  const stepSamples = [];
  const gaps = [];
  let maxForceN = 0;

  const driver = new PhysicsFrameDriver({
    manager: world, fps: 24, substeps: 5, maxFrames: 143,
    kinematicProvider: bridge.provider(),
    onStep: function (info) {
      const wp = world.bodyState('workpiece');
      const pp = world.bodyState('pusher');
      const wpYaw = G.yawFromQuatZ(wp.rotation);
      const pHx = G.projectedHalfX(pusherHalf, 0); // pusher only yaws 0/180 (symmetric)
      const wHx = G.projectedHalfX([hx, hy], wpYaw);
      const gap = G.signedXGap(pp.translation[0], pHx, wp.translation[0], wHx);
      gaps.push(gap);
      const contacting = G.isNearContact(gap, PARAMS.contact_skin_m);
      stepSamples.push({ step: info.step, frameTo: info.frameTo, gap: gap, contacting: contacting });
      world.events.forces.forEach(fe => {
        if (fe.total_force_magnitude == null) return;
        const ids = String(fe.bodyA) + String(fe.bodyB);
        if (ids.includes('pusher') && ids.includes('workpiece')) {
          if (fe.total_force_magnitude > maxForceN) maxForceN = fe.total_force_magnitude;
        }
      });
    }
  });

  const trace = [];
  let maxSpeed = 0;
  let firstContactFrame = null;
  let lastContactFrame = null;

  driver.reset();

  const record = (f) => {
    const evalRes = driver.evaluate(f);
    const wp = evalRes.bodies.workpiece;
    const pp = evalRes.bodies.pusher;
    const wpYaw = G.yawFromQuatZ(wp.rotation);
    const pHx = G.projectedHalfX(pusherHalf, 0);
    const wHx = G.projectedHalfX([hx, hy], wpYaw);
    const gap = G.signedXGap(pp.translation[0], pHx, wp.translation[0], wHx);
    const contacting = G.isNearContact(gap, PARAMS.contact_skin_m);
    if (contacting) {
      if (firstContactFrame === null) firstContactFrame = f;
      lastContactFrame = f;
    }
    const speed = Math.hypot(wp.linearVelocity[0], wp.linearVelocity[1], wp.linearVelocity[2]);
    if (speed > maxSpeed) maxSpeed = speed;
    trace.push({
      frame: f,
      time_s: +(f / 24).toFixed(4),
      workpiece_x: +wp.translation[0].toFixed(6),
      workpiece_z: +wp.translation[2].toFixed(6),
      workpiece_yaw_deg: +(wpYaw * 180 / Math.PI).toFixed(3),
      vx: +wp.linearVelocity[0].toFixed(5),
      speed: +speed.toFixed(5),
      pusher_x: +pp.translation[0].toFixed(6),
      pusher_face_x: +bridge.leadingFaceX(f).toFixed(6),
      pusher_data_frame: +bridge.dataIndexAt(f).toFixed(2),
      signed_gap_mm: +(gap * 1000).toFixed(3),
      geometric_contact: contacting
    });
  };

  record(0);
  for (let f = 1; f <= PARAMS.simulate_to_frame; f++) {
    driver.advanceOneFrame();
    record(f);
  }

  const contactIntervals = G.intervalsFromSamples(
    stepSamples.map(s => ({ step: s.step, contacting: s.contacting })), 5);
  const maxPen = G.maxPenetration(gaps);

  // Raw engine events (reported separately; see module header caveat).
  const rawPusherWpStarts = world.events.started.filter(e =>
    e.pair.includes('pusher') && e.pair.includes('workpiece'));
  const rawPusherWpEnds = world.events.ended.filter(e =>
    e.pair.includes('pusher') && e.pair.includes('workpiece'));

  const xEnd = trace[trace.length - 1].workpiece_x;
  const vAtContact = trace
    .filter(t => t.geometric_contact)
    .map(t => t.speed);
  const result = {
    experiment: 'D1_kinematic_feeder_pushes_dynamic_workpiece',
    engine: 'rapier3d-compat@0.21.0',
    reused: {
      feeder_data: 'MechanicalMultiMechanismScene01/scene/feeder_data.js',
      scene_config: 'time_map feeder speed=1 offset=29; mount Rz(180) r=0.495 z=0.022',
      kinematics_reimplemented: false
    },
    params: PARAMS,
    timing: { fps: 24, physics_hz: 120, substeps_per_frame: 5, frames_simulated: PARAMS.simulate_to_frame + 1 },
    contact_method: {
      primary: 'geometric signed-X-gap sampled every physics substep + velocity response',
      skin_m: PARAMS.contact_skin_m,
      raw_engine_events: 'reported under raw_collision_events; not exact touch clock in this build',
      contact_force_events_verified: false,
      contact_force_note: 'drainContactForceEvents yielded 0 records even at threshold 0; see GAPS'
    },
    metrics: {
      workpiece_initial_x_m: x0,
      workpiece_final_x_m: +xEnd.toFixed(6),
      workpiece_displacement_mm: +((xEnd - x0) * 1000).toFixed(2),
      pushed_toward_station_minus_x: xEnd < x0 - 0.005,
      max_speed_m_s: +maxSpeed.toFixed(4),
      max_x_speed_m_s: +Math.max.apply(null, trace.map(t => Math.abs(t.vx))).toFixed(4),
      max_geometric_overlap_mm: +(maxPen * 1000).toFixed(3),
      max_contact_force_event_n: +maxForceN.toFixed(2),
      first_geometric_contact_frame: firstContactFrame,
      last_geometric_contact_frame: lastContactFrame,
      contact_speed_range_m_s: vAtContact.length
        ? [+Math.min.apply(null, vAtContact).toFixed(4), +Math.max.apply(null, vAtContact).toFixed(4)]
        : null,
      geometric_contact_intervals: contactIntervals,
      raw_collision_events: {
        pusher_workpiece_started: rawPusherWpStarts.map(e => ({ step: e.step, frame: e.frame })),
        pusher_workpiece_ended: rawPusherWpEnds.map(e => ({ step: e.step, frame: e.frame })),
        total_started: world.events.started.length,
        total_ended: world.events.ended.length,
        note: 'Rapier pair-lifecycle events; leading predictive START / delayed STOP observed'
      },
      final_active_pairs: world.events.activePairs()
    },
    trace: trace
  };

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(result, null, 2));
  const lines = [];
  lines.push('D1 feeder push: frames 0..' + PARAMS.simulate_to_frame);
  lines.push('initial x=' + x0.toFixed(5) + ' final x=' + xEnd.toFixed(5) +
    ' displacement=' + ((xEnd - x0) * 1000).toFixed(2) + ' mm');
  lines.push('max speed=' + maxSpeed.toFixed(4) + ' m/s; max geometric overlap=' +
    (maxPen * 1000).toFixed(3) + ' mm; force events=' + maxForceN);
  lines.push('geometric contact frames ' + firstContactFrame + '..' + lastContactFrame);
  lines.push('intervals: ' + JSON.stringify(contactIntervals));
  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  await world.destroy();
})().catch(e => { console.error('D1 FAIL', e); process.exit(1); });
