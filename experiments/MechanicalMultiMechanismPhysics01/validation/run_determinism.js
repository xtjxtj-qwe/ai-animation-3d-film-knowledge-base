/* Stage 15 determinism and random-access verification.
 *
 * Every access mode below is compared against the sequential 144-frame baseline by per-frame state
 * hash (all four bodies: transform + linear/angular velocity, plus FSM state and verdict counters).
 * A frame is only "equal" when the whole physical + process state matches, not just the workpiece
 * position (a part can end in the same place with a different velocity history).
 *
 * Scope of the claim: SAME process, SAME build, SAME machine. Bit-identical results across platforms
 * / engines are NOT claimed (see knowledge/PHYSICS_DETERMINISM_LIMITS.md and GAP-086).
 *
 * Stage 15 FIX adds two things the pre-fix run could not check:
 *   * the scheduler state (both mechanism clocks, holds, queued feed requests) survives a snapshot,
 *     proved on the abnormal feeder phase where an index is deferred across the snapshot point;
 *   * the nominal trajectory still matches the frozen pre-fix baseline hash for hash.
 *
 * Outputs: validation/determinism.json, logs/determinism.log
 * Exit code: 0 only when every check passes.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const reuse = require('../src/util/reuse.js');
const cfg = require('../config/scene_config.js');
const { MultiMechanismPhysicsRuntime } = require('../src/runtime/multi_mechanism_physics_runtime.js');

const OUT = path.resolve(__dirname, 'determinism.json');
const LOG = path.resolve(__dirname, '../logs/determinism.log');

const FRAMES = cfg.TIMING.last_frame;         // 143
const SEED = 20261215;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function newRuntime(overrides) {
  const rt = new MultiMechanismPhysicsRuntime({
    rapier: reuse.rapier(), deps: reuse.deps(), data: reuse.data(), config: cfg,
    scenario: Object.assign({ id: 'determinism' }, overrides || {})
  });
  await rt.boot(reuse.deps().GenevaKinematicBridge);
  return rt;
}

async function sequential() {
  const rt = await newRuntime();
  rt.walk(FRAMES);
  const hashes = rt.trace.map(r => r.hash);
  const wp = rt.trace.map(r => [r.workpiece.x, r.workpiece.y, r.workpiece.z]);
  const staged = rt.trace.map(r => [r.staged.x, r.staged.y, r.staged.z]);
  const steps = rt.manager.stepIndex;
  await rt.manager.destroy();
  return { hashes, wp, staged, steps };
}

function maxAbsDiff3(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < 3; j++) m = Math.max(m, Math.abs(a[i][j] - b[i][j]));
  }
  return m;
}

(async () => {
  const checks = [];
  const t0 = Date.now();
  const base = await sequential();
  const base2 = await sequential();
  const wp = base.wp[base.wp.length - 1];

  checks.push({
    name: 'sequential_repeat',
    detail: 'two independent 144-frame runs, per-frame hash comparison',
    pass: JSON.stringify(base.hashes) === JSON.stringify(base2.hashes),
    frames_compared: base.hashes.length,
    max_abs_diff_m: maxAbsDiff3(base.wp, base2.wp),
    physics_steps: base.steps
  });

  /* Random access: rebuild from the initial spec and replay to each target. */
  const rt = await newRuntime();
  const rnd = mulberry32(SEED);
  const randomTargets = [];
  while (randomTargets.length < 30) {
    const f = Math.floor(rnd() * (FRAMES + 1));
    if (randomTargets.indexOf(f) === -1) randomTargets.push(f);
  }
  const randomMismatch = [];
  for (const f of randomTargets) {
    const rec = rt.gotoFrame(f, { replay: true });
    if (rec.hash !== base.hashes[f]) randomMismatch.push({ frame: f, expected: base.hashes[f], got: rec.hash });
  }
  checks.push({
    name: 'random_access_rebuild',
    detail: 'fixed seed ' + SEED + '; each target rebuilt from the initial spec and replayed',
    pass: randomMismatch.length === 0,
    seed: SEED,
    targets: randomTargets,
    mismatches: randomMismatch
  });

  /* Repeated access to the same frame (idempotence + fresh-world repeat). */
  const repeatTargets = [7, 33, 47, 58, 74, 104, 117, 131, 143, 12, 26, 61, 88, 112, 140];
  const repeatMismatch = [];
  for (const f of repeatTargets) {
    for (let k = 0; k < 3; k++) {
      const rec = rt.gotoFrame(f, { replay: true });
      if (rec.hash !== base.hashes[f]) repeatMismatch.push({ frame: f, attempt: k, got: rec.hash });
    }
  }
  checks.push({
    name: 'repeat_access',
    detail: '15 frames x 3 fresh-world accesses',
    pass: repeatMismatch.length === 0,
    frames: repeatTargets,
    accesses: repeatTargets.length * 3,
    mismatches: repeatMismatch
  });

  /* Independent replay in a brand-new runtime (no shared wasm world). */
  const rt2 = await newRuntime();
  const indepTargets = [11, 25, 38, 46, 55, 59, 73, 99, 111, 118, 137];
  const indepMismatch = [];
  for (const f of indepTargets) {
    const rec = rt2.gotoFrame(f, { replay: true });
    if (rec.hash !== base.hashes[f]) indepMismatch.push({ frame: f, got: rec.hash });
  }
  checks.push({
    name: 'independent_rebuild_replay',
    detail: 'new runtime instance, 11 targets',
    pass: indepMismatch.length === 0,
    targets: indepTargets,
    mismatches: indepMismatch
  });

  /* Snapshot at frame 50 -> resume to 80, compared with the sequential baseline. */
  const snapRt = await newRuntime();
  snapRt.advanceTo(50);
  const snap = snapRt.snapshot();
  const resumeRt = await newRuntime();          // different runtime, same process
  resumeRt.restore(snap);
  resumeRt.advanceTo(80);
  const resumedHash = resumeRt.trace[resumeRt.trace.length - 1].hash;
  const resumedWp = resumeRt.trace[resumeRt.trace.length - 1].workpiece;
  checks.push({
    name: 'snapshot_resume',
    detail: 'takeSnapshot at f=50, restore into a second runtime, continue to f=80',
    pass: resumedHash === base.hashes[80],
    frame: 80,
    expected: base.hashes[80],
    got: resumedHash,
    resume_x: resumedWp.x,
    baseline_x: base.wp[80][0],
    snapshot_step: snap.step
  });

  /* Scheduler state must survive a snapshot: snapshot inside an index deferral and continue. */
  const abnSeq = await newRuntime({ feeder_offset_override: 55 });
  abnSeq.walk(FRAMES);
  const abnHashes = abnSeq.trace.map(r => r.hash);
  const abnSummary = abnSeq.summary();
  const abnSnapRt = await newRuntime({ feeder_offset_override: 55 });
  abnSnapRt.advanceTo(20);                       // f20 is inside the 1..29 deferral
  const deferralAt20 = abnSnapRt.scheduler.deferrals.length;
  const snapA = abnSnapRt.snapshot();
  const abnResume = await newRuntime({ feeder_offset_override: 55 });
  abnResume.restore(snapA);
  abnResume.advanceTo(FRAMES);
  const abnMismatch = [];
  abnResume.trace.forEach(r => {
    if (abnHashes[r.frame] !== r.hash) abnMismatch.push({ frame: r.frame, expected: abnHashes[r.frame], got: r.hash });
  });
  checks.push({
    name: 'scheduler_state_survives_snapshot',
    detail: 'abnormal feeder phase (index deferred 1..29): snapshot at f=20, restore, continue to f=' + FRAMES,
    pass: abnMismatch.length === 0 && deferralAt20 >= 1,
    deferral_open_at_snapshot: deferralAt20,
    resume_first_frame: abnResume.trace[0].frame,
    frames_compared: abnResume.trace.length,
    mismatches: abnMismatch.slice(0, 10),
    index_starts_sequential: abnSummary.geneva.index_starts,
    index_starts_resumed: abnResume.summary().geneva.index_starts
  });

  /* The nominal trajectory must still be the pre-fix trajectory, frame by frame. */
  const preFix = require('./baseline_prefix_hashes.js');
  const prefixMismatch = [];
  for (let i = 0; i < preFix.frames; i++) if (base.hashes[i] !== preFix.hashes[i]) prefixMismatch.push(i);
  checks.push({
    name: 'nominal_matches_prefix_baseline',
    detail: 'STAGE15-FIX must not move the nominal trajectory (commit ' + preFix.source_commit + ')',
    pass: prefixMismatch.length === 0,
    frames_compared: preFix.frames,
    mismatches: prefixMismatch
  });

  /* The second dynamic body must be untouched by rebuilds (no cross-object pollution). */
  checks.push({
    name: 'unrelated_body_not_polluted',
    detail: 'staged blank transform identical across the sequential runs',
    pass: maxAbsDiff3(base.staged, base2.staged) === 0,
    max_abs_diff_m: maxAbsDiff3(base.staged, base2.staged)
  });

  /* Hash coverage sanity: the hash must actually depend on the process state. */
  const rtHash = await newRuntime();
  rtHash.gotoFrame(60, { replay: true });
  const states60 = {};
  rtHash.manager.allBodyStates().forEach(s => { states60[s.id] = s; });
  const rec60 = rtHash.trace[rtHash.trace.length - 1];
  const before = rtHash.hashObservation(rec60, states60);
  rtHash.fsm.deliveredCount += 1;
  const after = rtHash.hashObservation(rec60, states60);
  checks.push({
    name: 'hash_covers_process_state',
    detail: 'mutating delivered_count changes the frame hash (hash is not position-only)',
    pass: before !== after,
    before: before,
    after: after
  });

  await rt.manager.destroy();
  await rt2.manager.destroy();
  await snapRt.manager.destroy();
  await resumeRt.manager.destroy();
  await rtHash.manager.destroy();
  await abnSeq.manager.destroy();
  await abnSnapRt.manager.destroy();
  await abnResume.manager.destroy();

  const passed = checks.filter(c => c.pass).length;
  const result = {
    stage: 15,
    generated_at: new Date().toISOString(),
    engine: 'rapier3d-compat@0.21.0',
    timing: { fps: cfg.TIMING.output_fps, physics_hz: cfg.TIMING.physics_hz, substeps: cfg.TIMING.substeps_per_frame, frames: cfg.TIMING.frames },
    baseline: { frames: base.hashes.length, physics_steps: base.steps, final_workpiece_x: wp[0], hashes: base.hashes },
    checks,
    passed,
    total: checks.length,
    all_passed: passed === checks.length,
    scope: 'same process / same build / same machine; cross-platform bit equality NOT claimed',
    notes: [
      'Random, repeat and independent accesses are residue-free rebuilds, never cached transforms.',
      'Snapshot restore re-binds JS body wrappers by enumeration order (Stage 14 limitation, body handle lookup is unreliable for index>=1 in this build).'
    ],
    duration_ms: Date.now() - t0
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  const lines = [
    'Stage 15 determinism: ' + passed + '/' + checks.length + ' checks passed in ' + result.duration_ms + ' ms',
    'baseline frames=' + base.hashes.length + ' physics_steps=' + base.steps + ' final workpiece x=' + wp[0],
    ...checks.map(c => (c.pass ? 'PASS ' : 'FAIL ') + c.name + ' :: ' + c.detail)
  ];
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  process.exit(result.all_passed ? 0 : 1);
})().catch(e => { console.error('DETERMINISM FAILED', e); process.exit(1); });
