/* Stage 14 Node test suite (work package F).
 *
 * Zero-dependency assertion runner. Real engine simulation + real Stage13 reuse checks.
 * Run: node tests/run_node_tests.js
 * Outputs: tests/node_test_results.json + logs/node_tests.log
 *
 * Groups:
 *   F1 body/registry/world management
 *   F2 collision/contact (events + geometric contact helper)
 *   F3 joints
 *   F4 timeline / fixed step / random access
 *   F5 hybrid reuse of Stage13 kinematics + interlock (no source modification)
 *   F6 experiment evidence artifacts
 *   F7 adapters / snapshots
 *   F8 D2b fixed-obstacle collision artifact
 */
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('@dimforge/rapier3d-compat');

const { PhysicsWorldManager } = require('../src/physics/physics_world_manager.js');
const { PhysicsFrameDriver } = require('../src/physics/physics_frame_driver.js');
const C = require('../src/physics/constants.js');
const G = require('../src/physics/contact_geometry.js');
const { FeederKinematicBridge } = require('../src/adapters/feeder_kinematic_bridge.js');
const { PhysicsSnapshotManager } = require('../src/physics/physics_snapshot_manager.js');
const { PhysicsThreeAdapter } = require('../src/adapters/physics_three_adapter.js');
const L = require('../src/util/stage13_loader.js');
const DetScenario = require('../src/experiments/determinism_scenario.js');

const ROOT = path.resolve(__dirname, '..');
const results = [];
let group = 'GEN';
function describe(g) { group = g; }
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => results.push({ group, name, ok: true }))
    .catch(e => results.push({ group, name, ok: false, error: e.message || String(e) }));
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function assertThrows(codeOrNull, fn, msg) {
  let threw = null;
  try { fn(); } catch (e) { threw = e; }
  assert(threw, msg || 'expected a throw');
  if (codeOrNull) {
    const codeOk = threw.code === codeOrNull ||
      (typeof threw.message === 'string' && threw.message.indexOf(codeOrNull + ':') === 0);
    assert(codeOk, `expected code ${codeOrNull}, got ${threw.code} (${threw.message})`);
  }
}

function quatRotate(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [
    v[0] + w * tx + (y * tz - z * ty),
    v[1] + w * ty + (z * tx - x * tz),
    v[2] + w * tz + (x * ty - y * tx)
  ];
}
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

async function newWorld(opts) {
  const m = new PhysicsWorldManager(Object.assign({ rapier: R, physicsHz: 120 }, opts || {}));
  await m.init(R);
  return m;
}

(async () => {
  await R.init();

  // --------------------------------------------------------------- F1
  describe('F1_body_management');
  let w = await newWorld({ reservedIds: ['indexer', 'feeder'] });
  await check('static body created as fixed role', () => {
    w.createBody({ id: 's', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [1, 1, 1] }] });
    assert(w.registry.get('s').role === 'STATIC');
  });
  await check('dynamic body created', () => {
    w.createBody({ id: 'd', role: 'DYNAMIC', translation: [0, 0, 2], shapes: [{ type: 'ball', radius: .1 }] });
    assert(w.registry.get('d').role === 'DYNAMIC');
  });
  await check('kinematic position body created', () => {
    w.createBody({ id: 'kp', role: 'KINEMATIC_POSITION', shapes: [{ type: 'box', halfExtents: [.1, .1, .1] }] });
    assert(w.registry.get('kp').role === 'KINEMATIC_POSITION');
  });
  await check('kinematic velocity body created', () => {
    w.createBody({ id: 'kv', role: 'KINEMATIC_VELOCITY', shapes: [{ type: 'box', halfExtents: [.1, .1, .1] }] });
    assert(w.registry.get('kv').role === 'KINEMATIC_VELOCITY');
  });
  await check('duplicate id rejected', () => {
    assertThrows('DUPLICATE_BODY_ID', () => w.createBody({ id: 'd', role: 'DYNAMIC' }));
  });
  await check('unknown id lookup throws', () => {
    assertThrows('UNKNOWN_BODY_ID', () => w.registry.get('nope'));
  });
  await check('negative mass rejected', () => {
    assertThrows('INVALID_MASS', () => w.createBody({ id: 'badmass', role: 'DYNAMIC', mass: -1, shapes: [{ type: 'ball', radius: .1 }] }));
  });
  await check('invalid shape extents rejected', () => {
    assertThrows('INVALID_SHAPE', () => w.createBody({ id: 'badshape', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [1, NaN, 1] }] }));
  });
  await check('invalid translation rejected', () => {
    assertThrows('INVALID_TRANSFORM', () => w.createBody({ id: 'badtr', role: 'DYNAMIC', translation: [0, 'x', 0] }));
  });
  await check('invalid role rejected', () => {
    assertThrows('INVALID_BODY_ROLE', () => w.createBody({ id: 'badrole', role: 'TELEPORTED' }));
  });
  await check('reserved namespace id rejected', () => {
    assertThrows('ID_NAMESPACE_COLLISION', () => w.createBody({ id: 'indexer', role: 'STATIC' }));
  });
  await check('insertion order preserved', () => {
    assert(JSON.stringify(w.registry.ids().slice(0, 4)) === JSON.stringify(['s', 'd', 'kp', 'kv']));
  });
  await check('idsByRole filter', () => {
    assert(w.registry.idsByRole('DYNAMIC').indexOf('d') >= 0);
  });
  await check('three object binding', () => {
    w.registry.bindThreeObject('d', 'mesh_d');
    assert(w.registry.get('d').threeObjectId === 'mesh_d');
  });
  await check('snapshot is a byte array', () => {
    for (let i = 0; i < 10; i++) w.step();
    const bytes = w.snapshot();
    assert(bytes && bytes.length > 1000 && typeof bytes[0] === 'number');
  });
  await check('toJSON is serializable and keeps specs', () => {
    const j = JSON.parse(JSON.stringify(w.toJSON()));
    assert(j.bodies.length >= 4 && j.physicsHz === 120);
  });
  await check('rebuild preserves body count', () => {
    const n = w.registry.size();
    w.rebuild();
    assert(w.registry.size() === n);
  });
  await check('destroy clears registry', async () => {
    await w.destroy();
    assert(w.registry.size() === 0);
  });

  // --------------------------------------------------------------- F2
  describe('F2_collision_contact');
  w = await newWorld();
  w.createBody({ id: 'floor', role: 'STATIC', translation: [0, 0, -.05], shapes: [{ type: 'box', halfExtents: [2, 2, .05], restitution: .9 }] });
  w.createBody({ id: 'ball', role: 'DYNAMIC', translation: [0, 0, 1], shapes: [{ type: 'ball', radius: .1, density: 1000, restitution: .9 }] });
  let started = 0, ended = 0, pairOk = true;
  for (let i = 0; i < 360; i++) {
    const dr = w.step();
    started += dr.started.length; ended += dr.ended.length;
    dr.started.forEach(e => { if (![e.bodyA, e.bodyB].sort().join('|').includes('ball|floor')) pairOk = false; });
  }
  await check('bounce emits collision START', () => assert(started > 0, 'started=' + started));
  await check('bounce emits collision END on separation', () => assert(ended > 0, 'ended=' + ended));
  await check('event body ids resolve correctly', () => assert(pairOk));
  await check('collector counts consistent', () => {
    const c = w.events.counts();
    assert(c.collision_started === started && c.collision_ended === ended);
  });
  await check('pair key is order independent', () => {
    assert(w.events._pairKey('a', 'b') === w.events._pairKey('b', 'a'));
  });
  await w.destroy();

  await check('geometric signed gap positive when separated', () => {
    assert(G.signedXGap(.5, .02, .3, .03) > .14);
  });
  await check('geometric signed gap negative on overlap', () => {
    assert(G.signedXGap(.32, .02, .3, .03) < 0);
  });
  await check('near-contact skin threshold', () => {
    assert(G.isNearContact(.0005, .001) === true && G.isNearContact(.02, .001) === false);
  });
  await check('contact intervals derived from samples', () => {
    const iv = G.intervalsFromSamples([
      { step: 0, contacting: false }, { step: 1, contacting: true },
      { step: 2, contacting: true }, { step: 3, contacting: false }], 5);
    assert(iv.length === 1 && iv[0].startStep === 1 && iv[0].endStep === 3 && iv[0].startFrame === .2);
  });
  await check('projected half extent grows with yaw', () => {
    const a = G.projectedHalfX([.1, .02], 0);
    const b = G.projectedHalfX([.1, .02], Math.PI / 2);
    assert(Math.abs(a - .1) < 1e-9 && Math.abs(b - .02) < 1e-9);
  });
  await check('max penetration reported', () => {
    assert(Math.abs(G.maxPenetration([.01, -.003, -.007, .02]) - .007) < 1e-9);
  });

  // kinematic pushes dynamic
  w = await newWorld();
  w.createBody({ id: 't', role: 'STATIC', translation: [.3, 0, -.02], shapes: [{ type: 'box', halfExtents: [.6, .2, .02] }] });
  w.createBody({ id: 'box', role: 'DYNAMIC', translation: [.30, 0, .03], ccd: true, shapes: [{ type: 'box', halfExtents: [.03, .03, .03], density: 800, friction: .4 }] });
  w.createBody({ id: 'push', role: 'KINEMATIC_POSITION', translation: [.15, 0, .03], shapes: [{ type: 'box', halfExtents: [.025, .04, .03] }] });
  let maxV = 0;
  for (let f = 0; f < 60; f++) {
    for (let k = 0; k < 5; k++) {
      const x = .15 + Math.min(.22, .004 * (f * 5 + k));
      w.setKinematicTarget('push', [x, 0, .03], [0, 0, 0, 1]);
      w.step();
      maxV = Math.max(maxV, Math.hypot(...w.bodyState('box').linearVelocity));
    }
  }
  const pushedX = w.bodyState('box').translation[0];
  await check('kinematic body pushes dynamic workpiece', () => assert(pushedX > .34, 'x=' + pushedX));
  await check('dynamic workpiece gains real velocity', () => assert(maxV > .02, 'vmax=' + maxV));
  await w.destroy();

  // --------------------------------------------------------------- F3
  describe('F3_joints');
  w = await newWorld();
  w.createBody({ id: 'm', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [.05, .05, .05], sensor: true }] });
  w.createBody({ id: 'bar', role: 'DYNAMIC', translation: [.3, 0, 0], shapes: [{ type: 'box', halfExtents: [.3, .03, .03], density: 500 }] });
  let rev;
  await check('revolute joint created', () => {
    rev = w.createJoint({ type: 'REVOLUTE', bodyA: 'm', bodyB: 'bar', anchorA: [0, 0, 0], anchorB: [-.3, 0, 0], axis: [0, 1, 0] });
    assert(!!rev.joint);
  });
  for (let i = 0; i < 120; i++) w.step();
  let bs = w.bodyState('bar');
  let anchorErr = dist([0, 0, 0], add(bs.translation, quatRotate(bs.rotation, [-.3, 0, 0])));
  await check('revolute anchor drift < 5mm after 1s', () => assert(anchorErr < .005, (anchorErr * 1000).toFixed(2) + 'mm'));
  await check('revolute bar actually rotates/swings', () => assert(Math.abs(bs.translation[2]) > .03));
  await w.destroy();

  w = await newWorld();
  w.createBody({ id: 'rail', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [.04, .04, .3], sensor: true }] });
  w.createBody({ id: 'car', role: 'DYNAMIC', translation: [0, 0, .2], shapes: [{ type: 'box', halfExtents: [.06, .06, .06], density: 800 }] });
  w.createJoint({ type: 'PRISMATIC', bodyA: 'rail', bodyB: 'car', anchorA: [0, 0, 0], anchorB: [0, 0, 0], axis: [0, 0, 1], limits: [-.25, .25] });
  let lat = 0;
  for (let i = 0; i < 240; i++) { w.step(); const s = w.bodyState('car'); lat = Math.max(lat, Math.hypot(s.translation[0], s.translation[1])); }
  const zEnd = w.bodyState('car').translation[2];
  await check('prismatic joint created and limits persist', () => assert(w.joints[0].type === 'PRISMATIC'));
  await check('prismatic lateral drift < 5mm', () => assert(lat < .005, (lat * 1000).toFixed(2) + 'mm'));
  await check('prismatic descends to lower limit', () => assert(zEnd <= -.23, 'z=' + zEnd));
  await check('fixed and spherical joints accepted', () => {
    w.createBody({ id: 'b2', role: 'DYNAMIC', translation: [.3, 0, .2], shapes: [{ type: 'box', halfExtents: [.05, .05, .05] }] });
    w.createBody({ id: 'b3', role: 'DYNAMIC', translation: [.45, 0, .2], shapes: [{ type: 'ball', radius: .05 }] });
    w.createJoint({ type: 'FIXED', bodyA: 'car', bodyB: 'b2', anchorA: [0, 0, 0], anchorB: [-.1, 0, 0] });
    w.createJoint({ type: 'SPHERICAL', bodyA: 'b2', bodyB: 'b3', anchorA: [.05, 0, 0], anchorB: [-.05, 0, 0] });
    assert(w.joints.length === 3);
  });
  await check('invalid joint type rejected', () => {
    assertThrows('UNSUPPORTED_JOINT', () => w.createJoint({ type: 'GEAR', bodyA: 'rail', bodyB: 'car' }));
  });
  await check('joint with unknown body rejected', () => {
    assertThrows('UNKNOWN_BODY_ID', () => w.createJoint({ type: 'REVOLUTE', bodyA: 'rail', bodyB: 'ghost' }));
  });
  await check('joint specs serialized', () => assert(w.toJSON().joints.length === 3));
  await check('rebuild clears and replays all joints', () => {
    w.rebuild();
    assert(w.joints.length === 3, 'expected 3 replayed joints, got ' + w.joints.length);
  });
  await w.destroy();

  // --------------------------------------------------------------- F4
  describe('F4_timeline');
  await check('timing constants 24/120/5', () => {
    assert(C.TIMING.OUTPUT_FPS === 24 && C.TIMING.PHYSICS_HZ === 120 && C.TIMING.SUBSTEPS_PER_FRAME === 5);
  });
  w = await newWorld();
  w.createBody({ id: 'b', role: 'DYNAMIC', translation: [0, 0, 1], shapes: [{ type: 'ball', radius: .1 }] });
  let stepsSeen = 0;
  const drv = new PhysicsFrameDriver({ manager: w, maxFrames: 30, onStep: () => stepsSeen++ });
  drv.reset();
  await check('reset at frame 0', () => assert(drv.currentFrame === 0));
  drv.advanceOneFrame();
  await check('advance increments one frame', () => assert(drv.currentFrame === 1));
  await check('five physics steps per frame', () => assert(w.stepIndex === 5 && stepsSeen === 5));
  await check('evaluate exposes body state and frame', () => {
    const e = drv.evaluate(1);
    assert(e.frame === 1 && e.bodies.b && typeof e.bodies.b.translation[2] === 'number');
  });
  await check('frame summary records event counts', () => {
    assert(drv.frameLog[0].frame === 1 && typeof drv.frameLog[0].collisionStarted === 'number');
  });
  await check('advance past maxFrames throws', () => {
    drv.currentFrame = 30;
    assertThrows('FRAME_OUT_OF_RANGE', () => drv.advanceOneFrame());
  });
  await check('non-integer goto rejected', () => assertThrows('INVALID_FRAME', () => drv.gotoFrame(2.5)));
  await check('negative goto rejected', () => assertThrows('FRAME_OUT_OF_RANGE', () => drv.gotoFrame(-1)));
  await check('goto beyond range rejected', () => assertThrows('FRAME_OUT_OF_RANGE', () => drv.gotoFrame(999)));
  await w.destroy();

  // random access equivalence on the contact scenario
  w = await newWorld();
  DetScenario.buildScenario(w);
  const provider = f => {
    const p = DetScenario.poseAt(f);
    return { pusher: { translation: p.translation, rotation: p.rotation } };
  };
  const dSeq = new PhysicsFrameDriver({ manager: w, maxFrames: 143, kinematicProvider: provider });
  dSeq.reset();
  while (dSeq.currentFrame < 25) dSeq.advanceOneFrame();
  const seq25 = JSON.stringify(dSeq.evaluate(25).bodies);
  await check('sequential reaches 25 with 125 steps', () => assert(w.stepIndex === 125));
  const dRnd = new PhysicsFrameDriver({ manager: w, maxFrames: 143, kinematicProvider: provider });
  const r25 = dRnd.gotoFrame(25, { replay: true });
  await check('gotoFrame replay matches sequential state', () => {
    assert(JSON.stringify(r25.bodies) === seq25);
  });
  const r25b = dRnd.gotoFrame(25); // idempotent current frame
  await check('goto current frame idempotent', () => assert(JSON.stringify(r25b.bodies) === seq25));
  const r10 = dRnd.gotoFrame(10, { replay: true });
  await check('backward goto replays from zero', () => assert(r10.frame === 10 && w.stepIndex === 50));
  const walk = new PhysicsFrameDriver({ manager: w, maxFrames: 12, kinematicProvider: provider });
  const frames = walk.walk(12);
  await check('walk returns 13 frames 0..12', () => assert(frames.length === 13 && frames[12].frame === 12));
  await w.destroy();

  // --------------------------------------------------------------- F5
  describe('F5_hybrid_stage13_reuse');
  const feeder = L.loadFeederData();
  const geneva = L.loadGenevaData();
  const cfg = L.loadSceneConfig();
  const fInst = cfg.instances.find(i => i.id === 'feeder');
  const iInst = cfg.instances.find(i => i.id === 'indexer');
  await check('feeder mapping speed=1 offset=29', () => {
    assert(fInst.time_map.speed === 1 && fInst.time_map.offset_frames === 29);
  });
  await check('indexer mapping speed=1 offset=0', () => {
    assert(iInst.time_map.speed === 1 && iInst.time_map.offset_frames === 0);
  });
  await check('feeder dataset has 200 frames', () => assert(feeder.frames.length === 200));
  await check('geneva dataset has 144 master frames', () => assert(geneva.frames.length === 144));
  await check('stage13 mount Rz180 and radius preserved', () => {
    const m = fInst.mount;
    assert(m.rotation_z_deg === 180 && Math.abs(m.position[0] - .495) < 1e-9 && m.position[2] === .022);
  });
  const bridge = new FeederKinematicBridge({ data: feeder, speed: 1, offset: 29, mount: fInst.mount, bodyId: 'pusher' });
  await check('bridge maps master f to data f+29', () => {
    assert(Math.abs(bridge.dataIndexAt(0) - 29) < 1e-9 && Math.abs(bridge.dataIndexAt(15) - 44) < 1e-9);
  });
  await check('bridge pose deterministic', () => {
    const a = bridge.poseAt(33.4), b = bridge.poseAt(33.4);
    assert(JSON.stringify(a.translation) === JSON.stringify(b.translation));
  });
  await check('bridge provider emits pusher target', () => {
    const t = bridge.provider()(30);
    const q = t.pusher && t.pusher.rotation;
    const rotOk = Array.isArray(q) ? q.length === 4 : (q && 'x' in q && 'w' in q);
    assert(t.pusher && Array.isArray(t.pusher.translation) && rotOk);
  });
  await check('bridge exposes positive collider half extents', () => {
    assert(bridge.halfExtents.every(h => h > 0));
  });
  const sliderBefore = feeder.frames[44].mechanism.parts.slider.position_m[0];
  bridge.poseAt(44); bridge.provider()(44);
  const sliderAfter = feeder.frames[44].mechanism.parts.slider.position_m[0];
  await check('bridge does not mutate source feeder data', () => assert(sliderBefore === sliderAfter));

  // Real Stage13 interlock walk via its own Node harness (no source edits).
  const H = require(path.join(L.STAGE13, 'validation', '_harness.js'));
  const built = H.buildScene({});
  const iw = built.manager.interlock.walk();
  await check('stage13 interlock positive walk legal', () => assert(iw.ok && iw.violations.length === 0));
  await check('stage13 all process states reached', () => {
    assert(['INDEXING', 'DWELL', 'FEEDING', 'RETRACTING', 'READY'].every(s => iw.states[s] > 0));
  });
  await check('indexing frames match windows 0-14/58-72/116-129 (44)', () => assert(iw.states.INDEXING === 44));
  await check('payload still delivered at derived frame 44', () => assert(built.manager.carrier.delivered_frame === 44));

  // physics namespace isolation
  w = await newWorld({ reservedIds: ['indexer', 'feeder', 'payload'] });
  await check('physics ids coexist without colliding mechanism names', () => {
    w.createBody({ id: 'workpiece', role: 'DYNAMIC', shapes: [{ type: 'box', halfExtents: [.04, .01, .007] }] });
    w.createBody({ id: 'pusher', role: 'KINEMATIC_POSITION', shapes: [{ type: 'box', halfExtents: [.02, .02, .02] }] });
    assert(w.registry.size() === 2);
  });
  await w.destroy();

  // --------------------------------------------------------------- F6
  describe('F6_evidence_artifacts');
  const detPath = path.join(ROOT, 'validation', 'determinism.json');
  const d1Path = path.join(ROOT, 'validation', 'd1_feeder_push.json');
  const d2Path = path.join(ROOT, 'validation', 'd2_friction.json');
  const d3Path = path.join(ROOT, 'validation', 'd3_joints.json');
  await check('determinism artifact all acceptance true', () => {
    const d = JSON.parse(fs.readFileSync(detPath, 'utf8'));
    assert(Object.values(d.acceptance).every(Boolean), JSON.stringify(d.acceptance));
  });
  await check('D1 artifact shows real push >20mm and contact window', () => {
    const d = JSON.parse(fs.readFileSync(d1Path, 'utf8'));
    assert(d.metrics.workpiece_displacement_mm < -20 &&
      d.metrics.first_geometric_contact_frame >= 30 &&
      d.metrics.max_geometric_overlap_mm < 1);
  });
  await check('D2 friction contrast recorded', () => {
    const d = JSON.parse(fs.readFileSync(d2Path, 'utf8'));
    assert(d.contrast.low_mu_slides_more && d.contrast.low_mu_longer_stopping_distance);
  });
  await check('D3 joint repeatability recorded', () => {
    const d = JSON.parse(fs.readFileSync(d3Path, 'utf8'));
    assert(d.repeatability.identical && d.acceptance.revolute_swings);
  });

  // --------------------------------------------------------------- F8 D2b obstacle collision
  describe('F8_d2b_obstacle_collision');
  const d2bPath = path.join(ROOT, 'validation', 'd2b_obstacle_collision.json');
  const d2bLoad = () => JSON.parse(fs.readFileSync(d2bPath, 'utf8'));

  await check('D2b artifact exists with all numeric checks passing', () => {
    const d = d2bLoad();
    assert(d.summary.total >= 5, 'expected >=5 checks, got ' + d.summary.total);
    assert(d.summary.failed === 0, 'failed checks: ' + d.summary.failed_checks.join(','));
  });
  await check('D2b matched case reverses velocity and keeps e_eff 0.6', () => {
    const m = d2bLoad().cases.matched;
    assert(m.impact.vx_before > 1.4);
    assert(m.impact.vx_after < -0.1);
    assert(Math.abs(m.impact.measured_restitution - m.effective_restitution_avg_law) < 0.06);
  });
  await check('D2b one-sided wall halves restitution (average combine rule)', () => {
    const o = d2bLoad().cases.one_sided;
    assert(o.wall_restitution === 0);
    assert(Math.abs(o.impact.measured_restitution - 0.3) < 0.06, String(o.impact.measured_restitution));
  });
  await check('D2b geometric contact window bounded penetration', () => {
    const c = d2bLoad().cases.matched.geometric_contact;
    assert(c.sample_count > 0);
    assert(c.min_gap_mm > -3.0, String(c.min_gap_mm));
    assert(c.first_step !== null);
  });
  await check('D2b raw events kept separate and force marked unverified', () => {
    const ev = d2bLoad().cases.matched.raw_events;
    assert(ev.started.length > 0);
    assert(ev.contact_force_events_verified === false);
    assert(typeof ev.note === 'string' && ev.note.length > 0);
  });
  await check('D2b repeat deterministic and projectile recedes', () => {
    const d = d2bLoad();
    assert(d.determinism.identical);
    assert(d.cases.matched.final.x < d.setup.obstacle_static.face_x_m - d.setup.box_half_extent_m);
  });

  // --------------------------------------------------------------- F7 adapter/snapshot extras
  describe('F7_adapters_and_snapshots');
  w = await newWorld();
  w.createBody({ id: 'dyn', role: 'DYNAMIC', translation: [0, 0, 1], shapes: [{ type: 'ball', radius: .1 }] });
  w.createBody({ id: 'kp2', role: 'KINEMATIC_POSITION', shapes: [{ type: 'box', halfExtents: [.1, .1, .1] }] });
  await check('kinematic target rejected on dynamic body', () => {
    assertThrows('NOT_KINEMATIC_POSITION', () => w.setKinematicTarget('dyn', [0, 0, 0]));
  });
  await check('kinematic velocity rejected on position body', () => {
    assertThrows('NOT_KINEMATIC_VELOCITY', () => w.setKinematicVelocity('kp2', [1, 0, 0]));
  });

  const snaps = new PhysicsSnapshotManager({ manager: w, maxSnapshots: 3 });
  let zAt6 = null;
  for (let f = 0; f < 10; f++) {
    for (let k = 0; k < 5; k++) w.step();
    if (f === 2 || f === 5 || f === 9) snaps.capture(f + 1);
    if (f === 5) zAt6 = w.bodyState('dyn').translation[2];
  }
  await check('snapshot capture/has/frames', () => {
    assert(snaps.has(3) && snaps.has(6) && snaps.frames().join(',') === '3,6,10');
  });
  await check('nearestAtOrBefore picks latest <= target', () => {
    assert(snaps.nearestAtOrBefore(8) === 6 && snaps.nearestAtOrBefore(3) === 3 && snaps.nearestAtOrBefore(2) === null);
  });
  // restore frame 6 then read via body state after handle reindex
  snaps.restore(6);
  await check('snapshot restore reindexes and returns step', () => {
    assert(w.stepIndex === 30);
    const z = w.bodyState('dyn').translation[2];
    assert(Math.abs(z - zAt6) < 1e-6, 'z ' + z + ' vs ' + zAt6);
  });
  await check('missing snapshot throws coded error', () => {
    assertThrows('NO_SNAPSHOT', () => snaps.restore(99));
  });
  await check('config mismatch rejected after spec change', () => {
    w.createBody({ id: 'extra', role: 'STATIC', shapes: [{ type: 'box', halfExtents: [.1, .1, .1] }] });
    snaps.computeConfigHash();
    assertThrows('SNAPSHOT_CONFIG_MISMATCH', () => snaps.restore(6));
  });
  await check('LRU eviction respects maxSnapshots', () => {
    const s2 = new PhysicsSnapshotManager({ manager: w, maxSnapshots: 2 });
    s2.capture(1); s2.capture(2); s2.capture(3);
    assert(s2.frames().join(',') === '2,3');
  });

  // Three adapter with minimal fake Object3D (no WebGL needed).
  const adapter = new PhysicsThreeAdapter({ registry: w.registry, THREE: null });
  const fakeObj = () => {
    const p = { _v: null, set(x, y, z) { this._v = [x, y, z]; } };
    const q = { _v: null, set(x, y, z, w) { this._v = [x, y, z, w]; } };
    return { position: p, quaternion: q, uuid: 'u' + Math.random() };
  };
  const oDyn = fakeObj(), oK = fakeObj();
  adapter.bind('dyn', oDyn); adapter.bind('kp2', oK);
  await check('adapter binds objects and registry three id', () => {
    assert(w.registry.get('dyn').threeObjectId === oDyn.uuid);
  });
  const states = {
    dyn: { role: 'DYNAMIC', translation: [1, 2, 3], rotation: [0, 0, 0, 1] },
    kp2: { role: 'KINEMATIC_POSITION', translation: [4, 5, 6], rotation: [0, 0, 0, 1] }
  };
  await check('adapter sync writes transforms', () => {
    const moved = adapter.sync(states);
    assert(moved.length === 2 && oDyn.position._v.join(',') === '1,2,3' && oDyn.quaternion._v[3] === 1);
  });
  await check('adapter onlyRoles filter protects kinematic visuals', () => {
    const moved = adapter.sync(states, { onlyRoles: ['DYNAMIC'] });
    assert(moved.length === 1 && moved[0] === 'dyn');
  });
  await check('adapter bind without Object3D throws', () => {
    assertThrows('MISSING_OBJECT3D', () => adapter.bind('dyn2', null));
  });
  await w.destroy();

  // --------------------------------------------------------------- summary
  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;
  const byGroup = {};
  results.forEach(r => { byGroup[r.group] = byGroup[r.group] || { pass: 0, fail: 0 }; byGroup[r.group][r.ok ? 'pass' : 'fail']++; });
  const out = {
    suite: 'stage14_node_tests',
    engine: 'rapier3d-compat@0.21.0',
    total: results.length, passed, failed,
    byGroup,
    results
  };
  fs.mkdirSync(path.join(ROOT, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'tests', 'node_test_results.json'), JSON.stringify(out, null, 2));
  const logLines = [
    `Stage14 Node tests: ${passed}/${results.length} passed, ${failed} failed`,
    ...Object.keys(byGroup).map(g => `  ${g}: ${byGroup[g].pass} pass / ${byGroup[g].fail} fail`),
    ...results.filter(r => !r.ok).map(r => `FAIL [${r.group}] ${r.name}: ${r.error}`)
  ];
  fs.mkdirSync(path.join(ROOT, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'logs', 'node_tests.log'), logLines.join('\n') + '\n');
  console.log(logLines.join('\n'));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('RUNNER FATAL', e); process.exit(2); });
