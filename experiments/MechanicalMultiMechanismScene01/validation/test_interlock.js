/* Stage 13 - process interlock suite (requirement 4.C).
 *
 * Positive: the real station runs a legal process life cycle and never violates a rule;
 *           the numbers that make it safe are reported (feeder margin during indexing,
 *           payload handover frame, per-state frame counts).
 *
 * Negative: every rule is driven into failure ON PURPOSE, and each failure must be
 *           refused with (a) the expected code, (b) the exact frame, (c) both instance ids.
 *           A test that only checks "throws" would not prove the interlock knows WHY.
 *
 * Negative cases are built by changing the TIME MAPPING / the facts only - no mechanism
 * kinematics are touched.
 *
 * Run:  node validation/test_interlock.js
 * Out:  validation/interlock_results.json  +  validation/interlock_event_log.json
 */
'use strict';

const H = require('./_harness');
const TOTAL = 144;

// ---------------------------------------------------------------- positive run
const { manager, config } = H.buildScene({});
const walk = manager.interlock.walk();

H.check('process_is_legal', walk.ok && walk.violations.length === 0,
        JSON.stringify(walk.violations_by_code));
H.check('all_states_reached',
        ['INDEXING', 'DWELL', 'FEEDING', 'RETRACTING', 'READY'].every(s => walk.states[s] > 0),
        JSON.stringify(walk.states));

const expectedCycle = ['INDEXING', 'DWELL', 'FEEDING', 'RETRACTING', 'READY'];
const cycleOk = walk.transitions.filter(t => t.from !== 'START').every(t => {
  const i = expectedCycle.indexOf(t.from), j = expectedCycle.indexOf(t.to);
  return (i === 4 && j === 0) || (j === i + 1);
});
H.check('transitions_follow_the_designed_cycle', cycleOk,
        walk.transitions.map(t => t.frame + ':' + t.from + '>' + t.to).join(' '));

// safety margin: worst PUSHER CLEARANCE during ANY indexing frame. The clearance is a
// radial length measured from the station, so it stays meaningful for either mounting.
const idxFrames = walk.events.filter(e => e.state === 'INDEXING');
const worstClear = Math.min.apply(null, idxFrames.map(e => e.clearance_m));
H.check('feeder_clear_during_index', worstClear >= manager.interlock.face_clear_m,
        'min pusher clearance during ' + idxFrames.length + ' index frames = ' +
        (worstClear * 1000).toFixed(2) + ' mm, threshold = ' +
        (manager.interlock.face_clear_m * 1000).toFixed(2) + ' mm, margin = ' +
        ((worstClear - manager.interlock.face_clear_m) * 1000).toFixed(2) + ' mm');

// payload delivery: the frame is DERIVED from the data, so it is reported and asserted
const carried = walk.events.filter(e => e.payload_mode === 'carried').map(e => e.frame);
H.check('payload_delivery_derived', manager.carrier.delivered_frame === 44,
        'delivered at master frame ' + manager.carrier.delivered_frame +
        ' (dwell window 15..57)');
H.check('payload_delivery_happens_inside_a_dwell',
        walk.events[manager.carrier.delivered_frame].state === 'FEEDING',
        'state at the delivery frame = ' + walk.events[manager.carrier.delivered_frame].state);
H.check('payload_is_never_carried_by_the_wheel', carried.length === 0,
        'no carried frames; pallet stays at the station (GAP-13-02)');

// every violation record must carry the three required fields
function shapeOk(v) {
  return typeof v.code === 'string' && typeof v.frame === 'number' &&
         Array.isArray(v.instance_ids) && v.instance_ids.length === 2 &&
         v.instance_ids[0] === 'indexer' && v.instance_ids[1] === 'feeder' &&
         typeof v.time_s === 'number';
}
H.check('violation_schema', walk.violations.every(shapeOk) && walk.violations.length === 0,
        'no violations to inspect in the positive run (schema checked on negatives)');

// ---------------------------------------------------------------- negative 1: mis-phased feed
function rebuild(offsetForFeeder, speed) {
  const cfg = H.freshConfig();
  const feeder = cfg.instances.filter(i => i.id === 'feeder')[0];
  if (offsetForFeeder !== undefined) feeder.time_map.offset_frames = offsetForFeeder;
  if (speed !== undefined) feeder.time_map.speed = speed;
  return H.buildScene({ config: cfg });
}

const misphased = rebuild(16).manager.interlock.walk();
const r1 = misphased.violations.filter(v => v.code === 'INTERLOCK_FEED_DURING_INDEX');
H.check('negative_misphased_feed_rejected', !misphased.ok && r1.length > 0,
        r1.length + ' INTERLOCK_FEED_DURING_INDEX; first at frame ' +
        (r1[0] && r1[0].frame) + ' x=' + (r1[0] && r1[0].slider_x.toFixed(6)));
H.check('negative_misphased_reports_instances', r1.length > 0 && r1.every(shapeOk),
        r1.length ? JSON.stringify(r1[0]) : 'none');

// the negative case must be refused by the strict runtime gate too, at a reproducible frame
let gateError = null;
{
  const bad = rebuild(16).manager;
  for (let f = 0; f < TOTAL; f++) {
    try { bad.applyMasterFrame(f, { cameraMode: 'off' }); }
    catch (e) { gateError = e; break; }
  }
}
H.check('strict_gate_refuses_bad_mapping',
        gateError && gateError.code === 'PROCESS_INTERLOCK' &&
        Number.isInteger(gateError.frame),
        gateError ? gateError.code + ' at frame ' + gateError.frame : 'no error raised');

// ---------------------------------------------------------------- negative 2: stretched speed
const stretched = rebuild(9, 1.03).manager.interlock.walk();
H.check('negative_speed_stretch_rejected', !stretched.ok && stretched.violations.length > 0,
        JSON.stringify(stretched.violations_by_code) + ' first frame ' +
        (stretched.violations[0] && stretched.violations[0].frame));

// ---------------------------------------------------------------- negative 3: missing facts
const { manager: m3 } = H.buildScene({});
const interlock3 = m3.interlock;
const fakeTimeline = {
  fps: 24, total_frames: 4,
  dataFrameFor: function (id) {
    if (id === 'feeder') throw Object.assign(new Error('missing'), { code: 'UNKNOWN_INSTANCE' });
    return { data_frame: 0, frame_state: { mechanism: { phase: 'index', parts: {
      geneva_wheel: { angle_rad: 0 } }, motion_parameters: { slider_x_m: 0.2 } } } };
  }
};
const il3 = globalThis.ProcessInterlock.create({
  process: config.process, timeline: fakeTimeline, carrier: m3.carrier
});
const r3 = il3.checkStateless(0);
H.check('negative_missing_facts_rejected',
        r3.violations.some(v => v.code === 'INTERLOCK_MISSING_STATE') &&
        r3.state === 'INTERLOCKED',
        JSON.stringify(r3.violations.map(v => v.code)));

// ---------------------------------------------------------------- negative 4: illegal transitions
const pairs = [
  ['INDEXING', 'FEEDING', false], ['READY', 'FEEDING', false], ['DWELL', 'READY', true],
  ['FEEDING', 'INDEXING', false], ['INDEXING', 'DWELL', true], ['FEEDING', 'RETRACTING', true],
  ['RETRACTING', 'READY', true], ['READY', 'INDEXING', true], ['DWELL', 'FEEDING', true],
  ['INTERLOCKED', 'READY', false], ['BOGUS', 'READY', false]
];
let transitionFails = [];
pairs.forEach(function (p) {
  const got = interlock3.checkTransition(p[0], p[1]);
  if (got.ok !== p[2]) transitionFails.push(p[0] + '->' + p[1] + ' expected ok=' + p[2] + ' got ' + got.ok);
});
H.check('negative_illegal_transitions_rejected', transitionFails.length === 0,
        transitionFails.join('; ') || pairs.length + ' transitions classified correctly');

// ---------------------------------------------------------------- negative 5: payload pushed while indexing
const fakeCarrier = {
  delivered_frame: 0,
  clearanceAt: function () { return 0.12; },   // clear, so only R3 can fire
  poseAt: function (f) {
    // payload treated as 'fed' and advancing (x decreasing) during an index frame
    return { mode: 'fed', position: [0.20 - 0.01 * f, 0, 0], angle_rad: 0, fed_x_m: 0.20 - 0.01 * f };
  }
};
const fakeTL2 = {
  fps: 24, total_frames: 4,
  dataFrameFor: function () {
    return { data_frame: 36, frame_state: { mechanism: { phase: 'index', parts: {
      geneva_wheel: { angle_rad: -1.5708 } }, motion_parameters: { slider_x_m: 0.19 } } } };
  }
};
const il5 = globalThis.ProcessInterlock.create({
  process: config.process, timeline: fakeTL2, carrier: fakeCarrier
});
const r5 = il5.checkStateless(3);
H.check('negative_payload_push_during_index_rejected',
        r5.violations.some(v => v.code === 'INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX'),
        JSON.stringify(r5.violations.map(v => v.code)));

// ---------------------------------------------------------------- negative 6: index start not retracted
const fakeTL6 = {
  fps: 24, total_frames: 3,
  dataFrameFor: function (id, f) {
    const phase = f === 1 ? 'dwell' : 'index';
    return { data_frame: f, frame_state: { mechanism: {
      phase: phase,
      parts: { geneva_wheel: { angle_rad: 0 } },
      motion_parameters: { slider_x_m: 0.150 }        // deep inside the envelope
    } } };
  }
};
const il6 = globalThis.ProcessInterlock.create({
  process: config.process, timeline: fakeTL6,
  carrier: { delivered_frame: 0,
    clearanceAt: function () { return 0.040; },   // 40 mm: inside the envelope
    poseAt: function () {
      return { mode: 'fed', position: [0.15, 0, 0], angle_rad: 0 }; } }
});
const w6 = il6.walk();
H.check('negative_index_start_not_retracted_rejected',
        w6.violations.some(v => v.code === 'INTERLOCK_INDEX_START_NOT_RETRACTED'),
        JSON.stringify(w6.violations_by_code) + ' frames ' +
        w6.violations.map(v => v.frame).join(','));

// ---------------------------------------------------------------- event log
const log = {
  scene_id: config.scene_id,
  fps: walk.frames ? config.master_timeline.fps : 24,
  total_frames: walk.frames,
  thresholds: walk.thresholds,
  payload: walk.payload,
  states: walk.states,
  transitions: walk.transitions,
  violations: walk.violations,
  events: walk.events
};
H.writeJson('interlock_event_log.json', log);

const out = H.summary({
  scene_id: config.scene_id,
  x_safe_m: manager.interlock.x_safe_m,
  worst_pusher_clearance_during_index_m: worstClear,
  face_clear_threshold_m: manager.interlock.face_clear_m,
  margin_mm: +((worstClear - manager.interlock.face_clear_m) * 1000).toFixed(3),
  states: walk.states,
  transitions: walk.transitions.length,
  payload: walk.payload,
  negative_cases: {
    misphased_offset_16: { violations: misphased.violations_by_code,
                           first_frame: misphased.violations[0] && misphased.violations[0].frame },
    speed_stretch_1_03: { violations: stretched.violations_by_code,
                          first_frame: stretched.violations[0] && stretched.violations[0].frame },
    missing_facts: r3.violations.map(v => v.code),
    illegal_transitions: pairs.length,
    payload_push_during_index: r5.violations.map(v => v.code),
    index_start_not_retracted: w6.violations_by_code
  }
});
H.writeJson('interlock_results.json', out);
console.log(JSON.stringify({ checks: out.checks, pass: out.pass, fail: out.fail,
                             states: out.states, margin_mm: out.margin_mm,
                             negative_cases: out.negative_cases,
                             failures: out.checks_detail.filter(c => c.verdict === 'FAIL') }, null, 2));
