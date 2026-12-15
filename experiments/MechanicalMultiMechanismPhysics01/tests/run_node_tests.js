/* Stage 15 Node test suite (zero dependencies, no test framework).
 *
 *   F1 coordination / interlock      - real-state based permits, verdicts, illegal transitions
 *   F2 physics interaction          - the part is moved by Rapier, not by the timeline
 *   F3 spatial / collision          - classifier, validator, UNKNOWN handling, no gap inflation
 *   F4 determinism                  - sequential / replay / snapshot against per-frame hashes
 *   F5 zone + process completion    - zone geometry, BLOCKED verdicts, negative scenarios
 *   F7 abnormal timing interlock    - scheduler decisions, deferred index/feed, per-frame evidence
 *   F6 architecture guards          - reuse by identity, no hand-set dynamic transforms
 *
 * Every test states a numeric expectation; there is no "looks fine" assertion.
 * Run: npm test   (exit code 1 on any failure)
 * Outputs: tests/node_test_results.json, logs/node_tests.log
 */
'use strict';

const fs = require('fs');
const path = require('path');
const reuse = require('../src/util/reuse.js');
const cfg = require('../config/scene_config.js');
const OBB = require('../src/validation/obb.js');
const Zone = require('../src/coordination/workpiece_zone.js');
const Contact = require('../src/validation/contact_classifier.js');
const { SceneValidator } = require('../src/validation/scene_validator.js');
const { ProcessStateMachine } = require('../src/coordination/process_state_machine.js');
const { MechanismScheduler } = require('../src/coordination/mechanism_scheduler.js');
const { FeederClockBridge } = require('../src/adapters/feeder_clock_bridge.js');
const { MultiMechanismPhysicsRuntime } = require('../src/runtime/multi_mechanism_physics_runtime.js');

const results = [];
let currentGroup = 'F0';
let assertionCount = 0;

function group(name) { currentGroup = name; }

function test(name, fn) {
  const rec = { group: currentGroup, name, passed: true, assertions: 0, error: null };
  try {
    fn(rec);
  } catch (e) {
    rec.passed = false;
    rec.error = e && e.message ? e.message : String(e);
  }
  assertionCount += rec.assertions;
  results.push(rec);
  report(rec);
}

/** Awaitable variant for tests that need their own physics run. */
async function testAsync(name, fn) {
  const rec = { group: currentGroup, name, passed: true, assertions: 0, error: null };
  try {
    await fn(rec);
  } catch (e) {
    rec.passed = false;
    rec.error = e && e.message ? e.message : String(e);
  }
  assertionCount += rec.assertions;
  results.push(rec);
  report(rec);
}

function report(rec) {
  const mark = rec.passed ? 'PASS' : 'FAIL';
  console.log(mark + ' [' + rec.group + '] ' + rec.name + ' (' + rec.assertions + ' assertions)' +
    (rec.passed ? '' : '\n      -> ' + rec.error));
}

function ok(cond, msg, rec) {
  rec.assertions += 1;
  if (!cond) throw new Error(msg || 'assertion failed');
}
function eq(a, b, msg, rec) {
  rec.assertions += 1;
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b));
}
function close(a, b, tol, msg, rec) {
  rec.assertions += 1;
  if (!(Math.abs(a - b) <= tol)) throw new Error((msg || 'not close') + ': ' + a + ' vs ' + b + ' tol ' + tol);
}
function within(v, lo, hi, msg, rec) {
  rec.assertions += 1;
  if (!(v >= lo && v <= hi)) throw new Error((msg || 'out of range') + ': ' + v + ' not in [' + lo + ',' + hi + ']');
}
function throwsCode(fn, code, msg, rec) {
  rec.assertions += 1;
  let caught = null;
  try { fn(); } catch (e) { caught = e; }
  if (!caught) throw new Error((msg || 'expected throw') + ': nothing thrown');
  if (caught.code !== code) throw new Error((msg || 'wrong code') + ': got ' + caught.code + ' (' + caught.message + ')');
}

/* ------------------------------------------------------------------ fixtures ------------------ */

const cache = {};

function newRt(scenario) {
  return new MultiMechanismPhysicsRuntime({
    rapier: reuse.rapier(), deps: reuse.deps(), data: reuse.data(), config: cfg,
    scenario: scenario || { id: 'test' }
  }).boot(reuse.deps().GenevaKinematicBridge);
}

async function nominal() {
  if (!cache.nominal) {
    const rt = await newRt({ id: 'nominal' });
    rt.walk(cfg.TIMING.last_frame);
    cache.nominal = { rt, summary: rt.summary(), trace: rt.trace.slice() };
  }
  return cache.nominal;
}

async function scenario(id, overrides, frames) {
  const rt = await newRt(Object.assign({ id }, overrides));
  rt.walk(frames === undefined ? cfg.TIMING.last_frame : frames);
  return { rt, summary: rt.summary(), trace: rt.trace.slice() };
}

function pose(x, y, z, yawRad) {
  return { translation: [x, y, z], rotation: [0, 0, Math.sin((yawRad || 0) / 2), Math.cos((yawRad || 0) / 2)] };
}

/* ------------------------------------------------------------------ F1 ------------------------ */

async function f1() {
  const n = await nominal();
  const s = n.summary;

  group('F1 coordination');
  test('cycle 0 is judged DELIVERED from physical evidence', rec => {
    eq(s.process.cycles.length >= 1, true, 'cycles recorded', rec);
    const c0 = s.process.cycles[0];
    eq(c0.verdict, 'DELIVERED', 'verdict', rec);
    within(c0.zone_entry_frame, 35, 45, 'zone entry frame', rec);
    within(c0.rest_confirmed_frame, 40, 55, 'rest confirmation frame', rec);
    ok(c0.contact_seen, 'pusher contact seen before delivery', rec);
    ok(c0.retracted_safe_frame !== null, 'feeder declared clear before the index', rec);
  });

  test('second stroke without a fresh blank is BLOCKED, never DELIVERED', rec => {
    const c1 = s.process.cycles[1];
    ok(!!c1, 'second cycle recorded', rec);
    eq(c1.verdict, 'BLOCKED_NO_WORKPIECE', 'verdict', rec);
    eq(c1.zone_at_start, true, 'part was already in the receiver at cycle start', rec);
    eq(c1.delivered, false, 'no delivery claimed', rec);
    eq(s.process.delivered_count, 1, 'exactly one delivery in the whole run', rec);
  });

  test('no feed advance into the transfer lane while the indexer is moving', rec => {
    const v = s.process.violations.filter(x => x.code === 'FEED_ADVANCE_DURING_INDEX');
    eq(v.length, 0, 'violations', rec);
    const moving = n.trace.filter(r => r.geneva.moving);
    ok(moving.length > 20, 'indexing frames exist (' + moving.length + ')', rec);
    const bad = moving.filter(r => r.pusher.rate_m_per_frame < -cfg.PROCESS.advance_rate_tol_m_per_frame &&
      r.pusher.face_x < cfg.PROCESS.lane_x_m[1]);
    eq(bad.length, 0, 'moving + advancing-in-lane frames', rec);
  });

  test('every index start happens with the feeder clear', rec => {
    const starts = s.geneva.index_starts;
    ok(starts.length >= 2, 'index starts: ' + starts.join(','), rec);
    starts.forEach(f => {
      const r = n.trace[f];
      ok(r.pusher.face_x >= cfg.PROCESS.feeder_clear_face_x_m,
        'frame ' + f + ' face ' + r.pusher.face_x, rec);
    });
  });

  test('illegal transition guards reject the wrong request', rec => {
    const fsm = new ProcessStateMachine({ config: cfg });
    throwsCode(() => fsm.requestIndex(), 'INDEX_NOT_PERMITTED', 'index before any observation', rec);
    fsm.observe({
      frame: 0,
      geneva: { angle: 0, moving: true, moving_deg: 6, commanded_angle: 0, delay: 0 },
      pusher: { face: 0.33, rate: 0, gap_to_workpiece: 0.05 },
      workpiece: Zone.detect(pose(0.261, 0, 0.007, 0), cfg),
      wheel_clearance_m: 0.04
    });
    eq(fsm.state, 'INDEXING', 'state after moving observation', rec);
    throwsCode(() => fsm.requestFeed(), 'FEED_NOT_PERMITTED', 'feed during indexing', rec);
  });

  test('index while the feeder is not retracted is flagged', rec => {
    const fsm = new ProcessStateMachine({ config: cfg });
    fsm.observe({
      frame: 0,
      geneva: { angle: 0, moving: true, moving_deg: 6, commanded_angle: 0, delay: 0 },
      pusher: { face: 0.285, rate: 0.0001, gap_to_workpiece: 0.02 },
      workpiece: Zone.detect(pose(0.261, 0, 0.007, 0), cfg),
      wheel_clearance_m: 0.04
    });
    const v = fsm.violations.map(x => x.code);
    ok(v.indexOf('INDEX_WITHOUT_RETRACT') >= 0, 'violation recorded: ' + v.join(','), rec);
    eq(fsm.permits.index, false, 'index permit refused', rec);
  });
}

/* ------------------------------------------------------------------ F2 ------------------------ */

async function f2() {
  const n = await nominal();
  const s = n.summary, tr = n.trace;

  group('F2 physics interaction');
  test('workpiece displacement matches the pusher stroke (physics, not timeline)', rec => {
    within(s.workpiece.displacement_mm, -40.0, -37.0, 'displacement mm', rec);
    close(s.workpiece.end_x_m, 0.2226, 0.0012, 'final x', rec);
    close(s.workpiece.start_x_m, 0.26127, 1e-9, 'start x', rec);
  });

  test('velocity response is physical and bounded', rec => {
    within(s.workpiece.max_speed_m_s, 0.10, 0.16, 'max speed', rec);
    eq(s.workpiece.final_speed_m_s < 0.001, true, 'settled at the end', rec);
    const firstMove = tr.find(r => r.workpiece.speed > 0.005);
    ok(firstMove && firstMove.frame >= 33, 'part starts moving only after contact (frame ' + (firstMove && firstMove.frame) + ')', rec);
  });

  test('workpiece keeps its plane and orientation', rec => {
    tr.forEach(r => {
      within(r.workpiece.z, 0.0055, 0.0095, 'z at frame ' + r.frame, rec);
      ok(Math.abs(r.workpiece.yaw_deg) < 2.0, 'yaw at frame ' + r.frame + ': ' + r.workpiece.yaw_deg, rec);
    });
  });

  test('no teleport: per-frame displacement stays small', rec => {
    eq(s.workpiece.teleport_violations, 0, 'teleport counter', rec);
    let maxStep = 0;
    for (let i = 1; i < tr.length; i++) maxStep = Math.max(maxStep, Math.abs(tr[i].workpiece.x - tr[i - 1].workpiece.x));
    ok(maxStep < 0.006, 'max per-frame |dx| = ' + maxStep.toFixed(5) + ' m', rec);
  });

  test('geometric contact interval spans the push, and the re-contact is separate', rec => {
    const near = tr.filter(r => r.pusher.gap_mm !== null && r.pusher.gap_mm <= cfg.PROCESS.contact_skin_m * 1000);
    ok(near.length >= 8, 'contact frames: ' + near.length, rec);
    const firstRun = near.filter(r => r.frame <= 60);
    ok(firstRun.length >= 8, 'first-stroke contact frames: ' + firstRun.length, rec);
    const secondRun = near.filter(r => r.frame > 90);
    ok(secondRun.length >= 1, 're-contact frames in cycle 2: ' + secondRun.length, rec);
  });

  test('design contact is classified as DESIGN_CONTACT only while pushing', rec => {
    const design = tr.filter(r => r.validation.contacts.some(c => c.name === 'pusher|workpiece' && c.status === 'DESIGN_CONTACT'));
    ok(design.length >= 5, 'design-contact frames: ' + design.length, rec);
    design.forEach(r => ok(r.frame >= 34 && r.frame <= 47, 'design contact outside push window at ' + r.frame, rec));
    const recontact = tr.filter(r => r.validation.contacts.some(c => c.name === 'pusher|workpiece' && c.status === 'RE_CONTACT'));
    ok(recontact.length >= 1, 're-contact with the delivered part recorded: ' + recontact.length, rec);
  });

  test('two kinematic drives coexist; the wheel is not decorative', rec => {
    const wheelTravel = Math.abs(s.geneva.end_angle_deg - s.geneva.start_angle_deg);
    ok(wheelTravel >= 250, 'wheel travel deg: ' + wheelTravel, rec);
    const faces = tr.map(r => r.pusher.face_x);
    const pusherTravel = Math.max.apply(null, faces) - Math.min.apply(null, faces);
    ok(pusherTravel > 0.09, 'pusher stroke: ' + pusherTravel.toFixed(4) + ' m', rec);
    const ids = n.rt.manager.registry.idsByRole ? n.rt.manager.registry.idsByRole('KINEMATIC_POSITION') : [];
    ok(ids.length >= 2, 'kinematic body count: ' + ids.length, rec);
  });

  test('part never enters the Geneva keep-out band', rec => {
    ok(s.validation.min_wheel_clearance_mm > 4, 'min clearance mm: ' + s.validation.min_wheel_clearance_mm, rec);
    ok(s.validation.worst_status !== 'UNSAFE', 'worst validation status: ' + s.validation.worst_status, rec);
  });

  test('unrelated dynamic body is untouched', rec => {
    ok(s.staged_body.max_drift_m < 0.0005, 'staged drift: ' + s.staged_body.max_drift_m, rec);
  });
}

/* ------------------------------------------------------------------ F3 ------------------------ */

async function f3() {
  group('F3 spatial / collision');
  test('classifier: separated, design, guard, unexpected, unknown', rec => {
    const a = { id: 'a', pose: pose(0, 0, 0.01, 0), half: [0.045, 0.012, 0.007] };
    const far = { id: 'b', pose: pose(0.2, 0, 0.01, 0), half: [0.01, 0.01, 0.01] };
    const near = { id: 'b', pose: pose(0.05, 0, 0.01, 0), half: [0.01, 0.01, 0.01] };
    eq(Contact.classify({ name: 't', kind: 'design', phase: 'push', a, b: far }).status, 'SEPARATED', 'far pair', rec);
    eq(Contact.classify({ name: 't', kind: 'design', phase: 'push', a, b: near }).status, 'DESIGN_CONTACT', 'push pair', rec);
    eq(Contact.classify({ name: 't', kind: 'design', phase: 'return', a, b: near }).status, 'RE_CONTACT', 'return pair', rec);
    eq(Contact.classify({ name: 't', kind: 'guard', a, b: near }).status, 'GUARD_CONTACT', 'guard pair', rec);
    eq(Contact.classify({ name: 't', kind: 'unexpected', a, b: near }).status, 'UNEXPECTED_COLLISION', 'unexpected pair', rec);
    eq(Contact.classify({ name: 't', kind: 'design', phase: 'push', a, b: { id: 'b', pose: null, half: [0.01, 0.01, 0.01] } }).status, 'UNKNOWN', 'missing pose', rec);
    const g = OBB.overlap(OBB.obb2d(a.pose, a.half), OBB.obb2d(near.pose, near.half));
    close(g.depth_m, 0.005, 1e-9, 'exact SAT depth', rec);
  });

  test('validator: UNKNOWN is never SAFE', rec => {
    const v = new SceneValidator(cfg);
    const states = {};
    states[cfg.PUSHER.id] = { translation: [0.3, -0.015, 0.022], rotation: [0, 0, 0, 1], linearVelocity: [0, 0, 0], angularVelocity: [0, 0, 0] };
    states[cfg.WORKPIECE.id] = { translation: [0.2226, 0, 0.007], rotation: [0, 0, 0, 1], linearVelocity: [0, 0, 0], angularVelocity: [0, 0, 0] };
    states[cfg.STAGED_WORKPIECE.id] = { translation: [0.32, 0.075, 0.007], rotation: [0, 0, 0, 1], linearVelocity: [0, 0, 0], angularVelocity: [0, 0, 0] };
    const wheel = { center: [0, 0, 0.011], radius: 0.16876349186104045, z0: 0, z1: 0.022 };
    const good = v.validate({ states, wheel, phase: 'push' });
    eq(good.status, 'SAFE', 'healthy scene', rec);
    delete states[cfg.PUSHER.id];
    const missing = v.validate({ states, wheel, phase: 'push' });
    eq(missing.status, 'UNKNOWN', 'missing pusher state', rec);
  });

  test('validator measures real penetration instead of hiding it', rec => {
    const v = new SceneValidator(cfg);
    const states = {};
    states[cfg.PUSHER.id] = { translation: [0.30, -0.015, 0.022], rotation: [0, 0, 0, 1], linearVelocity: [0, 0, 0], angularVelocity: [0, 0, 0] };
    // part pushed 1 mm into the +Y rail (rail inner face 0.0135)
    states[cfg.WORKPIECE.id] = { translation: [0.230, 0.0135 - 0.012 + 0.001, 0.007], rotation: [0, 0, 0, 1], linearVelocity: [0, 0, 0], angularVelocity: [0, 0, 0] };
    states[cfg.STAGED_WORKPIECE.id] = { translation: [0.32, 0.075, 0.007], rotation: [0, 0, 0, 1], linearVelocity: [0, 0, 0], angularVelocity: [0, 0, 0] };
    const wheel = { center: [0, 0, 0.011], radius: 0.16876349166104045, z0: 0, z1: 0.022 };
    const r = v.validate({ states, wheel, phase: 'idle' });
    close(r.max_guard_penetration_m, 0.001, 1e-6, 'measured penetration', rec);
    eq(r.pairs.find(p => p.name === 'workpiece|rail_high').status, 'GUARD_CONTACT', 'rail pair', rec);
  });

  test('nominal guard penetration stays below the report limit', rec => {
    const n = cache.nominal.summary;
    ok(n.validation.max_guard_penetration_mm <= cfg.PROCESS.max_penetration_m * 1000,
      'max guard penetration mm: ' + n.validation.max_guard_penetration_mm, rec);
  });

  test('zone detector refuses partial state', rec => {
    const z = Zone.detect({ translation: [0.2226, 0, 0.007] }, cfg);
    eq(z.known, false, 'known flag', rec);
    eq(z.status, 'UNKNOWN', 'status', rec);
    eq(z.in_zone, null, 'in_zone', rec);
  });
}

/* ------------------------------------------------------------------ F4 ------------------------ */

async function f4() {
  const n = await nominal();
  group('F4 determinism');
  test('random access replay reproduces the sequential hashes', rec => {
    const targets = [11, 25, 38, 46, 55, 59, 73, 99, 111, 118, 137];
    targets.forEach(f => {
      const r = n.rt.gotoFrame(f, { replay: true });
      eq(r.hash, n.trace[f].hash, 'hash at frame ' + f, rec);
    });
  });

  test('repeat access is stable', rec => {
    [47, 58, 74, 117, 143].forEach(f => {
      const h1 = n.rt.gotoFrame(f, { replay: true }).hash;
      const h2 = n.rt.gotoFrame(f, { replay: true }).hash;
      eq(h1, h2, 'repeat at frame ' + f, rec);
      eq(h1, n.trace[f].hash, 'against baseline at frame ' + f, rec);
    });
  });

  test('snapshot resume matches the sequential run', rec => {
    const a = n.rt.gotoFrame(50, { replay: true });
    const snap = n.rt.snapshot();
    n.rt.gotoFrame(80, { replay: true });
    n.rt.restore(snap);
    n.rt.advanceTo(80);
    eq(a.hash, n.trace[50].hash, 'snapshot frame hash', rec);
    eq(n.rt.trace[n.rt.trace.length - 1].hash, n.trace[80].hash, 'resumed hash at 80', rec);
  });

  test('determinism artifact is complete and passing', rec => {
    const p = path.resolve(__dirname, '../validation/determinism.json');
    ok(fs.existsSync(p), 'validation/determinism.json exists', rec);
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    eq(d.all_passed, true, 'all_passed', rec);
    ok(d.checks.length >= 6, 'checks: ' + d.checks.length, rec);
    eq(d.timing.substeps, 5, 'substeps in artifact', rec);
    eq(d.timing.physics_hz, 120, 'physics hz in artifact', rec);
  });
}

/* ------------------------------------------------------------------ F5 ------------------------ */

async function f5() {
  group('F5 zone + process completion');
  test('zone membership is exact at the boundaries', rec => {
    const inZone = x => Zone.detect(pose(x, 0, 0.007, 0), cfg).in_zone;
    eq(inZone(0.2149), false, 'just below x min', rec);
    eq(inZone(0.2150), true, 'x min', rec);
    eq(inZone(0.2400), true, 'x max', rec);
    eq(inZone(0.2401), false, 'just above x max', rec);
    eq(Zone.detect(pose(0.2226, 0.0201, 0.007, 0), cfg).in_zone, false, 'y outside', rec);
    eq(Zone.detect(pose(0.2226, 0, 0.007, 0.10), cfg).in_zone, false, 'yaw outside', rec);
  });

  test('rest threshold uses speed, not the clock', rec => {
    const slow = pose(0.2226, 0, 0.007, 0);
    slow.linearVelocity = [0.019, 0, 0];
    const fast = pose(0.2226, 0, 0.007, 0);
    fast.linearVelocity = [0.021, 0, 0];
    eq(Zone.detect(slow, cfg).at_rest, true, '0.019 m/s', rec);
    eq(Zone.detect(fast, cfg).at_rest, false, '0.021 m/s', rec);
  });

  await testAsync('missing blank: no delivery claimed and nothing teleported', async rec => {
    const r = await scenario('no_blank_in_lane', { workpiece_start_x_m: 0.360, workpiece_offset_y_m: 0.045 });
    eq(r.summary.process.delivered_count, 0, 'delivered count', rec);
    ok(r.summary.process.cycles.length >= 1, 'cycles recorded', rec);
    r.summary.process.cycles.forEach(c => eq(c.verdict, 'BLOCKED_NO_WORKPIECE', 'verdict #' + c.index, rec));
    close(r.summary.workpiece.end_x_m, 0.360, 0.001, 'part stayed parked', rec);
  });

  await testAsync('blind observation: index refused, Geneva delayed, no delivery claim', async rec => {
    const r = await scenario('state_unknown', { drop_workpiece_observation: true });
    eq(r.summary.process.delivered_count, 0, 'delivered count', rec);
    ok(r.summary.geneva.delay_frames > 0, 'delay frames: ' + r.summary.geneva.delay_frames, rec);
    ok(r.summary.process.violations.some(v => v.code === 'WORKPIECE_STATE_UNKNOWN'), 'violation recorded', rec);
    eq(r.summary.validation.worst_status, 'SAFE', 'physics itself stayed inside the guards', rec);
  });

  await testAsync('feeder stroke timed into the index window is DEFERRED, never a recorded conflict', async rec => {
    const r = await scenario('feed_during_index', { feeder_offset_override: 55 });
    const v = r.summary.process.violations.map(x => x.code);
    eq(v.indexOf('FEED_ADVANCE_DURING_INDEX'), -1, 'no feed/index violation: ' + v.join(','), rec);
    ok(r.summary.geneva.delay_frames > 0, 'index deferred by ' + r.summary.geneva.delay_frames + ' frames', rec);
    const d = r.summary.schedule.deferrals[0];
    ok(!!d && d.frames >= 10, 'deferral record: ' + JSON.stringify(d), rec);
    ok(/FEEDER_ADVANCING|FEEDER_NOT_CLEAR/.test(d.reason), 'deferral reason: ' + d.reason, rec);
    /* frame-by-frame: no moving frame may coincide with an advancing pusher inside the lane */
    const bad = r.trace.filter(x => x.geneva.moving &&
      x.pusher.rate_m_per_frame < -cfg.PROCESS.advance_rate_tol_m_per_frame &&
      x.pusher.face_x < cfg.PROCESS.lane_x_m[1]);
    eq(bad.map(x => x.frame), [], 'overlap frames', rec);
    /* the wheel is at rest for every deferred frame: the hold is real, not a logged intention */
    const heldMoving = r.trace.filter(x => x.schedule && x.schedule.geneva_advanced === false && x.geneva.moving);
    eq(heldMoving.map(x => x.frame), [], 'held frames that still moved', rec);
    eq(r.summary.schedule.mid_stroke_holds, 0, 'no mid-stroke freeze', rec);
    eq(r.summary.workpiece.teleport_violations, 0, 'no workpiece teleport', rec);
  });

  await testAsync('static end stop stops the part with a measurable velocity change', async rec => {
    const r = await scenario('backstop_impact', { workpiece_start_x_m: 0.250, workpiece_initial_velocity_m_s: [-0.60, 0, 0] }, 48);
    const tr = r.trace;
    const v0 = tr[0].workpiece.speed;
    const vMin = Math.min.apply(null, tr.map(x => x.workpiece.speed));
    close(v0, 0.60, 0.02, 'initial speed', rec);
    ok(vMin < 0.05, 'speed after impact: ' + vMin, rec);
    close(r.summary.workpiece.end_x_m, 0.2210, 0.0015, 'rests against the stop', rec);
    ok(r.summary.validation.max_guard_penetration_mm < 1.0, 'penetration mm: ' + r.summary.validation.max_guard_penetration_mm, rec);
    ok(r.summary.validation.min_wheel_clearance_mm > 0, 'never reaches the wheel', rec);
  });

  await testAsync('lateral drift produces a guard contact, not an unexpected collision', async rec => {
    const r = await scenario('lateral_drift_guard', { workpiece_offset_y_m: 0.0012, workpiece_initial_velocity_m_s: [0, 0.30, 0] });
    const guard = r.trace.some(x => x.validation.contacts.some(c => c.status === 'GUARD_CONTACT'));
    ok(guard, 'GUARD_CONTACT recorded', rec);
    const unexpected = r.trace.some(x => x.validation.contacts.some(c => c.status === 'UNEXPECTED_COLLISION'));
    eq(unexpected, false, 'no unexpected collision', rec);
    eq(r.summary.process.cycles[0].verdict, 'DELIVERED', 'still delivered', rec);
  });
}

/* ------------------------------------------------------------------ F7 ------------------------ */

async function f7() {
  group('F7 abnormal timing interlock');

  test('scheduler: an index cannot start while the feeder export is advancing', rec => {
    const s = new MechanismScheduler({ config: cfg });
    const d = s.plan(1, {
      genevaDataMoving: true, genevaInMotion: false, indexPermit: false,
      indexReasons: ['FEEDER_ADVANCING'], feedAdvancingNext: true
    });
    eq(d.genevaAdvance, false, 'geneva clock held', rec);
    eq(s.genevaClock, 0, 'geneva clock value', rec);
    eq(d.feedAdvance, true, 'feed keeps stroking', rec);
    eq(s.feedClock, 1, 'feed clock value', rec);
    eq(s.deferrals.length, 1, 'deferral recorded', rec);
    eq(s.genevaHolds.length, 0, 'no feed hold needed here', rec);
  });

  test('scheduler: a started index segment is completed, and the feed is held instead', rec => {
    const s = new MechanismScheduler({ config: cfg });
    const d1 = s.plan(1, { genevaDataMoving: true, genevaInMotion: false, indexPermit: true, feedAdvancingNext: false });
    eq([d1.genevaAdvance, s.genevaClock], [true, 1], 'index started', rec);
    const d2 = s.plan(2, {
      genevaDataMoving: true, genevaInMotion: true, indexPermit: false,
      indexReasons: ['WORKPIECE_STATE_UNKNOWN'], feedAdvancingNext: true
    });
    eq(d2.genevaAdvance, true, 'segment completed, never parked mid-slot', rec);
    eq(d2.feedAdvance, false, 'feed held', rec);
    eq(s.feedHolds[0].impact, 'STROKE_START', 'hold opened at a stroke start', rec);
  });

  test('scheduler: a hold that would open mid-stroke is classified as such (never happens in a run)', rec => {
    const s = new MechanismScheduler({ config: cfg });
    s.plan(1, { genevaDataMoving: false, genevaInMotion: false, indexPermit: true, feedAdvancingNext: true });
    s.plan(2, { genevaDataMoving: false, genevaInMotion: false, indexPermit: true, feedAdvancingNext: true });
    const d = s.plan(3, { genevaDataMoving: true, genevaInMotion: true, indexPermit: false, feedAdvancingNext: true });
    eq(d.feedAdvance, false, 'held', rec);
    eq(s.feedHolds[0].impact, 'MID_STROKE', 'classified as MID_STROKE', rec);
    eq(s.summary().mid_stroke_holds, 1, 'audit counter', rec);
  });

  test('feeder clock bridge reports the export length limit instead of running off the data', rec => {
    const bridge = new FeederClockBridge({ bridge: reuse.deps().FeederKinematicBridge ? new (reuse.deps().FeederKinematicBridge)({
      data: reuse.data().feeder, speed: 1, offset: 55,
      mount: reuse.data().sceneConfig.instances.find(i => i.id === 'feeder').mount,
      bodyId: 'pusher', halfExtents: cfg.PUSHER.half_m
    }) : null });
    close(bridge.maxClock, 144, 1e-9, 'max clock for offset 55', rec);
    eq(typeof bridge.wouldAdvanceAtClock(bridge.maxClock - 1), 'boolean', 'look-ahead stays inside the export', rec);
  });

  await testAsync('the nominal trajectory is bit-identical to the pre-fix baseline', async rec => {
    const n = await nominal();
    const base = require('../validation/baseline_prefix_hashes.js');
    eq(n.trace.length, base.frames, 'frame count', rec);
    const mismatch = [];
    for (let i = 0; i < base.frames; i++) if (n.trace[i].hash !== base.hashes[i]) mismatch.push(i);
    eq(mismatch, [], 'pre-fix vs post-fix hash mismatch', rec);
    eq(n.summary.schedule.mid_stroke_holds, 0, 'nominal has no holds', rec);
  });

  await testAsync('index requested while the pusher is still in the lane is deferred until the face is clear', async rec => {
    const r = await scenario('index_while_feeder_not_retracted', { feeder_offset_override: 16 });
    const d = r.summary.schedule.deferrals[0];
    ok(!!d, 'deferral recorded', rec);
    ok(d.frames >= 8, 'deferred ' + (d && d.frames) + ' frames', rec);
    ok(!!d && d.reason.indexOf('FEEDER_NOT_CLEAR') >= 0, 'reason ' + (d && d.reason), rec);
    const face0 = r.trace[d.from_frame].pusher.face_x;
    ok(face0 < cfg.PROCESS.feeder_clear_face_x_m, 'face at request ' + face0, rec);
    const start = r.summary.geneva.index_starts[0];
    ok(r.trace[start].pusher.face_x >= cfg.PROCESS.feeder_clear_face_x_m,
      'face at index start ' + r.trace[start].pusher.face_x, rec);
    const win = r.trace.filter(x => x.frame >= d.from_frame && x.frame <= start);
    let monotone = true, maxStep = 0;
    for (let i = 1; i < win.length; i++) {
      if (win[i].pusher.face_x < win[i - 1].pusher.face_x - 1e-6) monotone = false;
      maxStep = Math.max(maxStep, Math.abs(win[i].pusher.face_x - win[i - 1].pusher.face_x));
    }
    ok(monotone, 'pusher retreats monotonically while the index waits', rec);
    ok(maxStep <= 0.006, 'max |dFace| during wait ' + maxStep.toFixed(5) + ' m', rec);
    eq(r.summary.validation.worst_status, 'SAFE', 'no unexpected collision', rec);
    eq(r.summary.workpiece.teleport_violations, 0, 'no workpiece teleport', rec);
  });

  await testAsync('a stroke that would start inside the index window is held at the stroke start', async rec => {
    const r = await scenario('feed_gate_hold', { feeder_offset_override: 40 });
    const h = r.summary.schedule.feed_holds[0];
    ok(!!h, 'feed hold recorded', rec);
    eq(h.impact, 'STROKE_START', 'hold impact', rec);
    const win = r.trace.filter(x => x.frame >= h.from_frame && x.frame <= h.last_frame);
    ok(win.length >= 5, 'hold frames ' + win.length, rec);
    let frozen = true, movingAll = true;
    win.forEach(x => {
      if (Math.abs(x.pusher.face_x - win[0].pusher.face_x) > 1e-9) frozen = false;
      if (!x.geneva.moving) movingAll = false;
    });
    ok(frozen, 'pusher face constant at ' + win[0].pusher.face_x.toFixed(6) + ' m', rec);
    ok(movingAll, 'the wheel really is indexing during the hold', rec);
    const after = r.trace.filter(x => x.frame > h.last_frame && x.frame <= h.last_frame + 3);
    ok(after.some(x => x.pusher.rate_m_per_frame < -cfg.PROCESS.advance_rate_tol_m_per_frame),
      'stroke resumes after the hold', rec);
    eq(r.summary.process.delivered_count, 1, 'the part is still delivered', rec);
    eq(r.summary.schedule.mid_stroke_holds, 0, 'no mid-stroke freeze', rec);
  });

  await testAsync('feed request raised during indexing is queued, not executed', async rec => {
    const r = await scenario('feed_request_during_index', { feed_request_frames: [62, 63] });
    const rq = r.summary.schedule.requests;
    eq(rq.length, 2, 'requests', rec);
    rq.forEach(q => {
      eq(q.granted, false, 'granted', rec);
      eq(q.deferred, true, 'deferred', rec);
      eq(q.reason, 'GENEVA_INDEXING', 'reason', rec);
      ok(q.resolved_frame !== null && q.resolved_frame > q.request_frame,
        'resolved frame ' + q.resolved_frame, rec);
    });
    const adv = r.trace.filter(x => x.frame >= 62 && x.frame <= 74 && x.geneva.moving &&
      x.pusher.rate_m_per_frame < -cfg.PROCESS.advance_rate_tol_m_per_frame);
    eq(adv.length, 0, 'no advance while the request waits', rec);
  });

  test('abnormal scenario artifact is complete and passing', rec => {
    const p = path.resolve(__dirname, '../validation/abnormal_scenarios.json');
    ok(fs.existsSync(p), 'validation/abnormal_scenarios.json exists', rec);
    const d = JSON.parse(fs.readFileSync(p, 'utf8'));
    eq(d.all_passed, true, 'all_passed', rec);
    eq(d.scenarios.length, 4, 'scenario blocks', rec);
    d.scenarios.forEach(s => ok(s.checks.length >= 12, s.scenario + ' checks: ' + s.checks.length, rec));
    d.scenarios.forEach(s => eq(s.per_frame.length, cfg.TIMING.last_frame + 1, s.scenario + ' per-frame rows', rec));
  });
}

/* ------------------------------------------------------------------ F6 ------------------------ */

async function f6() {
  group('F6 architecture guards');
  test('physics layer is reused by identity, not re-implemented', rec => {
    const d = reuse.deps();
    const direct = require(path.join(reuse.paths.STAGE14, 'src/physics/physics_world_manager.js'));
    eq(d.PhysicsWorldManager === direct.PhysicsWorldManager, true, 'world manager identity', rec);
    const feedBridge = require(path.join(reuse.paths.STAGE14, 'src/adapters/feeder_kinematic_bridge.js'));
    eq(d.FeederKinematicBridge === feedBridge.FeederKinematicBridge, true, 'feeder bridge identity', rec);
    eq(reuse.provenance().kinematics_reimplemented, false, 'kinematics flag', rec);
  });

  test('runtime never hand-sets a dynamic transform', rec => {
    const files = ['src/runtime/multi_mechanism_physics_runtime.js', 'src/adapters/geneva_kinematic_bridge.js'];
    files.forEach(f => {
      const src = fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
      ok(src.indexOf('setTranslation') === -1, f + ' contains setTranslation', rec);
      ok(src.indexOf('body.setNextKinematicTranslation') === -1 || f.indexOf('runtime') === -1,
        f + ' sets a kinematic target from render code', rec);
    });
    const scene = fs.readFileSync(path.resolve(__dirname, '../src/scenes/multi_mechanism_physics.js'), 'utf8');
    ok(scene.indexOf('workpiece') >= 0, 'scene references the part only for rendering', rec);
    ok(/adapter\.sync|syncDynamic/.test(scene), 'scene syncs from physics states', rec);
  });
}

(async () => {
  const t0 = Date.now();
  try {
    await f1();
    await f2();
    await f3();
    await f4();
    await f5();
    await f7();
    // F6 runs after the scene file exists (created by the render step); skipped with a note otherwise
    if (fs.existsSync(path.resolve(__dirname, '../src/scenes/multi_mechanism_physics.js'))) await f6();
    else { group('F6 architecture guards'); test('runtime never hand-sets a dynamic transform', rec => {
      const src = fs.readFileSync(path.resolve(__dirname, '../src/runtime/multi_mechanism_physics_runtime.js'), 'utf8');
      ok(src.indexOf('setTranslation') === -1, 'runtime contains setTranslation', rec);
    }); }
  } catch (e) {
    results.push({ group: 'HARNESS', name: 'suite crashed', passed: false, assertions: 0, error: String(e && e.stack || e) });
  }

  const failed = results.filter(r => !r.passed);
  const out = {
    stage: 15,
    generated_at: new Date().toISOString(),
    engine: 'rapier3d-compat@0.21.0',
    totals: {
      tests: results.length,
      passed: results.length - failed.length,
      failed: failed.length,
      assertions: results.reduce((a, r) => a + r.assertions, 0),
      duration_ms: Date.now() - t0
    },
    groups: {
      F1_coordination: results.filter(r => r.group.indexOf('F1') === 0).length,
      F2_physics: results.filter(r => r.group.indexOf('F2') === 0).length,
      F3_spatial: results.filter(r => r.group.indexOf('F3') === 0).length,
      F4_determinism: results.filter(r => r.group.indexOf('F4') === 0).length,
      F5_process: results.filter(r => r.group.indexOf('F5') === 0).length,
      F6_architecture: results.filter(r => r.group.indexOf('F6') === 0).length,
      F7_abnormal_interlock: results.filter(r => r.group.indexOf('F7') === 0).length
    },
    results
  };
  fs.mkdirSync(path.resolve(__dirname), { recursive: true });
  fs.writeFileSync(path.resolve(__dirname, 'node_test_results.json'), JSON.stringify(out, null, 2));
  fs.mkdirSync(path.resolve(__dirname, '../logs'), { recursive: true });
  fs.writeFileSync(path.resolve(__dirname, '../logs/node_tests.log'),
    'Stage 15 node tests: ' + out.totals.passed + '/' + out.totals.tests + ' tests, ' +
    out.totals.assertions + ' assertions, ' + out.totals.duration_ms + ' ms\n' +
    results.map(r => (r.passed ? 'PASS ' : 'FAIL ') + '[' + r.group + '] ' + r.name + (r.error ? ' :: ' + r.error : '')).join('\n') + '\n');

  console.log('\n' + out.totals.passed + '/' + out.totals.tests + ' tests, ' +
    out.totals.assertions + ' assertions, ' + out.totals.duration_ms + ' ms');
  if (failed.length) {
    console.error('\nFAILURES:\n' + failed.map(f => ' - [' + f.group + '] ' + f.name + ': ' + f.error).join('\n'));
  }
  process.exit(failed.length ? 1 : 0);
})();
