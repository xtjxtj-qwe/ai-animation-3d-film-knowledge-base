/* Stage 15 FIX abnormal-timing runner.
 *
 * Runs every entry of abnormal_defs.js and writes frame-by-frame evidence plus machine-readable
 * assertions:
 *
 *   validation/abnormal_scenarios.json   per scenario: summary, schedule, per-frame audit, checks
 *   logs/abnormal_scenarios.log          human-readable log (force-added: *.log is gitignored)
 *
 * A check is a {name, passed, detail} record. Nothing is asserted from the manifest alone: every
 * check reads the per-frame trace or the scheduler's hold/request record.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const reuse = require('../util/reuse.js');
const cfg = require('../../config/scene_config.js');
const defs = require('./abnormal_defs.js');
const { MultiMechanismPhysicsRuntime } = require('../runtime/multi_mechanism_physics_runtime.js');

const OUT_DIR = path.resolve(__dirname, '../../validation');
const LOG_DIR = path.resolve(__dirname, '../../logs');
const R2D = 180 / Math.PI;
const TOL_ADV = cfg.PROCESS.advance_rate_tol_m_per_frame;
const LANE_MAX = cfg.PROCESS.lane_x_m[1];
const CLEAR = cfg.PROCESS.feeder_clear_face_x_m;

function rowsOf(rt) {
  return rt.trace.map(function (r) {
    return {
      f: r.frame,
      gclk: r.geneva.clock_frames,
      fclk: r.pusher.clock_frames,
      mv: r.geneva.moving ? 1 : 0,
      ang: r.geneva.angle_deg,
      face: r.pusher.face_x,
      rate: r.pusher.rate_m_per_frame,
      advNext: r.pusher.advancing_next ? 1 : 0,
      holdG: r.schedule && r.schedule.geneva_advanced === false ? 1 : 0,
      holdF: r.schedule && r.schedule.feed_advanced === false ? 1 : 0,
      wpX: r.workpiece.x,
      wpSpd: r.workpiece.speed,
      inZone: r.workpiece.in_zone ? 1 : 0,
      state: r.state,
      permI: r.permits.index ? 1 : 0,
      reason: (r.permits.reasons || []).join('|')
    };
  });
}

/** Contiguous runs of moving (Geneva) frames. */
function movingRuns(rows) {
  const runs = [];
  let cur = null;
  rows.forEach(function (r) {
    if (r.mv) {
      if (!cur) { cur = { from: r.f, to: r.f, frames: 0 }; runs.push(cur); }
      cur.to = r.f; cur.frames += 1;
    } else { cur = null; }
  });
  return runs;
}

function maxAbsStep(rows, key) {
  let m = 0;
  for (let i = 1; i < rows.length; i++) m = Math.max(m, Math.abs(rows[i][key] - rows[i - 1][key]));
  return m;
}

function audit(rt, def) {
  const rows = rowsOf(rt);
  const s = rt.summary();
  const checks = [];
  const add = (name, passed, detail) => checks.push({ name, passed: !!passed, detail });

  /* --- common invariants ---------------------------------------------------------------- */
  const overlap = rows.filter(r => r.mv && r.rate < -TOL_ADV && r.face < LANE_MAX);
  add('no_feed_advance_during_index_frames', overlap.length === 0,
    overlap.length + ' frames: ' + overlap.slice(0, 8).map(r => r.f).join(','));
  add('no_feed_advance_during_index_violation',
    !s.process.violations.some(v => v.code === 'FEED_ADVANCE_DURING_INDEX'),
    s.process.violations.map(v => v.code).join('|') || 'none');
  add('no_mid_stroke_freeze', s.schedule.mid_stroke_holds === 0,
    'mid_stroke_holds=' + s.schedule.mid_stroke_holds);

  const maxFaceStep = maxAbsStep(rows, 'face');
  add('pusher_pose_continuous', maxFaceStep <= 0.006,
    'max |dFace| = ' + (maxFaceStep * 1000).toFixed(3) + ' mm/frame (export peak 5.749)');

  const maxAngStep = maxAbsStep(rows, 'ang');
  add('geneva_angle_continuous', maxAngStep <= 15.5,
    'max |dAngle| = ' + maxAngStep.toFixed(3) + ' deg/frame (export peak 14.925)');

  /* Every Geneva hold must sit on a dwell boundary: the frozen export does not move there either,
   * so a held wheel is a wheel at rest, never a wheel stopped inside a slot. */
  const badHolds = rows.filter(function (r) {
    if (!r.holdG) return false;
    const a0 = rt.genevaBridge.dataAngleAt(r.gclk);
    const a1 = rt.genevaBridge.dataAngleAt(r.gclk - 1);
    return Math.abs(a1 - a0) * R2D > cfg.PROCESS.geneva_motion_tol_deg_per_frame;
  });
  add('geneva_holds_only_at_dwell_boundary', badHolds.length === 0,
    badHolds.length + ' mid-slot holds: ' + badHolds.slice(0, 8).map(r => r.f).join(','));

  /* A half-index must never appear: every moving run has to be a whole index segment. */
  const runs = movingRuns(rows);
  const shortRuns = runs.filter(r => r.frames < 12);
  add('every_index_segment_completed', shortRuns.length === 0,
    runs.map(r => r.from + '-' + r.to + '(' + r.frames + ')').join(' ') || 'no motion');

  add('workpiece_never_teleported', s.workpiece.teleport_violations === 0 && maxAbsStep(rows, 'wpX') <= 0.006,
    'teleports=' + s.workpiece.teleport_violations + ' max|dx|=' + maxAbsStep(rows, 'wpX').toFixed(6) + ' m');

  const maxFeedClock = Math.max.apply(null, rows.map(r => r.fclk));
  add('feeder_export_not_exhausted', maxFeedClock <= rt.feederClock.maxClock,
    'max feed clock ' + maxFeedClock + ' <= ' + rt.feederClock.maxClock);

  add('verdicts_only_from_physical_state',
    s.process.cycles.every(function (c) {
      if (c.verdict !== 'DELIVERED') return true;
      const r = rt.trace[c.verdict_frame];
      return !!(r && r.workpiece.in_zone && r.workpiece.at_rest);
    }),
    s.process.cycles.map(c => c.verdict + '@' + c.verdict_frame).join(' '));

  /* --- scenario-specific evidence -------------------------------------------------------- */
  const deferrals = s.schedule.deferrals;
  if (def.id === 'feed_during_index') {
    const first = deferrals[0];
    add('index_deferred_until_stroke_finished', !!first && first.frames >= 10,
      first ? first.from_frame + '-' + first.last_frame + ' (' + first.frames + ' frames)' : 'no deferral');
    add('deferral_reason_is_feeder_advancing', !!first && /FEEDER_ADVANCING|FEEDER_NOT_CLEAR/.test(first.reason),
      first ? first.reason : '-');
    /* During the deferral the wheel is at rest and the pusher keeps stroking: motion is continuous. */
    const win = rows.filter(r => first && r.f >= first.from_frame && r.f <= first.last_frame);
    const retreat = win.every(r => r.mv === 0);
    add('wheel_held_while_stroke_runs', retreat, win.length + ' deferral frames, moving=' + win.filter(r => r.mv).length);
    add('part_reaches_receiver_zone', rows.some(r => r.inZone === 1),
      'zone frames=' + rows.filter(r => r.inZone).length);
    /* Nothing is invented: with offset 55 the run opens in the middle of a stroke, so the part
     * arrives in the receiver BEFORE the first cycle is opened. The zone_at_start rule then
     * forbids any cycle from claiming it, and the following stroke is reported BLOCKED. */
    add('pre_run_delivery_never_claimed_by_a_cycle',
      s.process.delivered_count === 0 ||
        s.process.cycles.some(c => c.verdict === 'DELIVERED' && c.zone_at_start === false),
      'delivered=' + s.process.delivered_count + ' zone_at_start=' +
        s.process.cycles.map(c => c.zone_at_start).join(','));
  }

  if (def.id === 'index_while_feeder_not_retracted') {
    const first = deferrals[0];
    const r0 = first ? rt.trace[first.from_frame] : null;
    add('index_requested_with_pusher_inside_lane', !!r0 && r0.pusher.face_x < CLEAR,
      r0 ? 'face ' + r0.pusher.face_x.toFixed(4) + ' < clear ' + CLEAR : 'no deferral');
    add('deferral_reason_is_feeder_not_clear', !!first && first.reason.indexOf('FEEDER_NOT_CLEAR') >= 0,
      first ? first.reason : '-');
    const start = s.geneva.index_starts[0];
    const rs = start !== undefined ? rt.trace[start] : null;
    add('index_starts_only_after_face_clear', !!rs && rs.pusher.face_x >= CLEAR,
      rs ? 'frame ' + start + ' face ' + rs.pusher.face_x.toFixed(4) : 'no index');
    /* the retreat is monotone: face only grows while the index waits */
    const win = rows.filter(r => first && r.f >= first.from_frame && r.f <= (start || 0));
    const monotone = win.every((r, i) => i === 0 || r.face >= win[i - 1].face - 1e-6);
    add('pusher_retreats_monotonically_while_waiting', monotone,
      win.length + ' frames, face ' + (win.length ? win[0].face.toFixed(4) + ' -> ' + win[win.length - 1].face.toFixed(4) : '-'));
    add('no_unexpected_collision', s.validation.worst_status !== 'UNSAFE',
      'worst status ' + s.validation.worst_status + ', guard penetration ' + s.validation.max_guard_penetration_mm + ' mm');
  }

  if (def.id === 'feed_request_during_index') {
    const reqs = s.schedule.requests;
    add('requests_recorded', reqs.length === 2, JSON.stringify(reqs));
    add('requests_refused_not_granted', reqs.every(r => r.granted === false && r.deferred === true), '');
    add('requests_reason_is_indexing', reqs.every(r => r.reason === 'GENEVA_INDEXING'), '');
    add('requests_resolved_in_later_window',
      reqs.every(r => r.resolved_frame !== null && r.resolved_frame > r.request_frame),
      reqs.map(r => r.request_frame + '->' + r.resolved_frame).join(','));
    /* no advance between the request and its resolution while the wheel is moving */
    const before = rows.filter(r => r.f >= 62 && r.f <= 74 && r.mv === 1 && r.rate < -TOL_ADV);
    add('no_immediate_advance_after_request', before.length === 0, before.length + ' frames');
  }

  if (def.id === 'feed_gate_hold') {
    const holds = s.schedule.feed_holds;
    add('feeder_actually_held', holds.length >= 1,
      holds.map(h => h.from_frame + '-' + h.last_frame + ':' + h.impact).join(',') || 'none');
    const h = holds[0];
    const win = h ? rows.filter(r => r.f >= h.from_frame && r.f <= h.last_frame) : [];
    const frozen = win.every(r => Math.abs(r.face - win[0].face) <= 1e-9);
    add('pusher_face_constant_during_hold', win.length > 0 && frozen,
      win.length ? win[0].face.toFixed(6) + ' for ' + win.length + ' frames' : 'no hold window');
    add('hold_happens_while_wheel_indexes', win.length > 0 && win.every(r => r.mv === 1),
      win.filter(r => r.mv).length + '/' + win.length + ' moving');
    add('hold_is_at_stroke_start', !!h && h.impact === 'STROKE_START', h ? h.impact : '-');
    const after = h ? rows.filter(r => r.f > h.last_frame && r.f <= h.last_frame + 4) : [];
    add('stroke_continues_after_hold', after.some(r => r.rate < -TOL_ADV),
      after.map(r => r.rate.toFixed(5)).join(','));
    add('delivery_still_happens', s.process.delivered_count >= 1, 'delivered=' + s.process.delivered_count);
  }

  return { rows, summary: s, checks, movingRuns: runs };
}

async function runOne(def) {
  const rt = new MultiMechanismPhysicsRuntime({
    rapier: reuse.rapier(),
    deps: reuse.deps(),
    data: reuse.data(),
    config: cfg,
    scenario: Object.assign({ id: def.id }, def.overrides)
  });
  await rt.boot(reuse.deps().GenevaKinematicBridge);
  rt.walk(cfg.TIMING.last_frame);
  const a = audit(rt, def);
  const block = {
    scenario: def.id,
    description: def.description,
    overrides: def.overrides,
    frames_simulated: rt.trace.length,
    summary: {
      schedule: a.summary.schedule,
      geneva: a.summary.geneva,
      process: {
        delivered_count: a.summary.process.delivered_count,
        cycles: a.summary.process.cycles,
        violations: a.summary.process.violations
      },
      workpiece: a.summary.workpiece,
      validation: a.summary.validation
    },
    moving_runs: a.movingRuns,
    checks: a.checks,
    all_passed: a.checks.every(c => c.passed),
    per_frame: a.rows
  };
  await rt.manager.destroy();
  return block;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const blocks = [];
  for (const def of defs) {
    process.stdout.write('abnormal ' + def.id + ' ... ');
    const b = await runOne(def);
    blocks.push(b);
    console.log((b.all_passed ? 'PASS' : 'FAIL') + '  checks=' + b.checks.filter(c => c.passed).length + '/' + b.checks.length);
    b.checks.filter(c => !c.passed).forEach(c => console.log('   FAILED ' + c.name + ': ' + c.detail));
  }
  const out = {
    stage: 15,
    fix: 'STAGE15-FIX',
    generated_at: new Date().toISOString(),
    timing: {
      output_fps: cfg.TIMING.output_fps,
      physics_hz: cfg.TIMING.physics_hz,
      substeps_per_frame: cfg.TIMING.substeps_per_frame
    },
    thresholds: {
      feeder_clear_face_x_m: CLEAR,
      lane_x_m: cfg.PROCESS.lane_x_m,
      advance_rate_tol_m_per_frame: TOL_ADV,
      geneva_motion_tol_deg_per_frame: cfg.PROCESS.geneva_motion_tol_deg_per_frame
    },
    all_passed: blocks.every(b => b.all_passed),
    scenarios: blocks
  };
  fs.writeFileSync(path.join(OUT_DIR, 'abnormal_scenarios.json'), JSON.stringify(out, null, 2));
  const log = ['Stage 15 FIX abnormal timing runs (' + blocks.length + ')'];
  blocks.forEach(function (b) {
    log.push('');
    log.push('[' + b.scenario + '] ' + (b.all_passed ? 'PASS' : 'FAIL'));
    log.push('  overrides: ' + JSON.stringify(b.overrides));
    log.push('  index_starts: ' + b.summary.geneva.index_starts.join(',') + '  delay=' + b.summary.geneva.delay_frames);
    log.push('  deferrals: ' + b.summary.schedule.deferrals.map(d => d.from_frame + '-' + d.last_frame + ' ' + d.reason).join(' | ') || 'none');
    log.push('  feed_holds: ' + (b.summary.schedule.feed_holds.map(h => h.from_frame + '-' + h.last_frame + ':' + h.impact).join(',') || 'none'));
    log.push('  requests: ' + (b.summary.schedule.requests.map(r => r.request_frame + '->' + (r.resolved_frame === null ? 'BLOCKED' : r.resolved_frame)).join(',') || 'none'));
    log.push('  delivered: ' + b.summary.process.delivered_count +
      '  verdicts: ' + b.summary.process.cycles.map(c => c.verdict + '@' + c.verdict_frame).join(' '));
    log.push('  violations: ' + (b.summary.process.violations.map(v => v.code).join('|') || 'none'));
    b.checks.forEach(c => log.push('  ' + (c.passed ? 'PASS ' : 'FAIL ') + c.name + ' :: ' + c.detail));
  });
  fs.writeFileSync(path.join(LOG_DIR, 'abnormal_scenarios.log'), log.join('\n') + '\n');
  console.log('\nwrote validation/abnormal_scenarios.json');
  if (!out.all_passed) process.exit(1);
})().catch(e => { console.error('ABNORMAL RUN FAILED', e); process.exit(1); });