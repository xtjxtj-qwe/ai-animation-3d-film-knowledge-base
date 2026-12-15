/* Determinism / random-access runner (Stage 14, work package C).
 *
 * Produces validation/determinism.json with REAL comparisons:
 *   - 144 sequential frames (0..143)
 *   - 30 fixed-seed random frames reached by residue-free fresh-world replay
 *   - 15 frames repeated 3x from fresh worlds
 *   - 10 target frames independently replayed in brand-new worlds
 *   - snapshot restore at frame 50 and continued simulation to 80
 *
 * Scope claim (see knowledge/DETERMINISTIC_PHYSICS.md): this measures SAME-machine,
 * same-build, same-creation-order replay consistency. Rapier's default build is not
 * certified cross-platform bit-deterministic; we do NOT claim browser/Node/arch bit equality.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { PhysicsWorldManager } = require('../src/physics/physics_world_manager.js');
const { PhysicsFrameDriver } = require('../src/physics/physics_frame_driver.js');
const S = require('../src/experiments/determinism_scenario.js');

const OUT = path.resolve(__dirname, 'determinism.json');
const LOG = path.resolve(__dirname, '../logs/determinism.log');
const FPS = 24, SUB = 5, MAXF = 143;
const IDS = ['box_a', 'box_b', 'box_c', 'box_d', 'ball', 'pusher'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canonical(evalRes) {
  const out = {};
  IDS.forEach(id => {
    const b = evalRes.bodies[id];
    out[id] = {
      t: b.translation.map(v => +v.toFixed(9)),
      q: b.rotation.map(v => +v.toFixed(9)),
      v: b.linearVelocity.map(v => +v.toFixed(7))
    };
  });
  return out;
}
function hash(obj) {
  const s = JSON.stringify(obj);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function maxDiff(a, b) {
  let m = 0;
  IDS.forEach(id => {
    ['t', 'q', 'v'].forEach(k => {
      for (let i = 0; i < 3; i++) m = Math.max(m, Math.abs(a[id][k][i] - b[id][k][i]));
      if (k === 'q') m = Math.max(m, Math.abs(a[id].q[3] - b[id].q[3]));
    });
  });
  return m;
}

async function freshRunTo(targetFrame) {
  const manager = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  S.buildScenario(manager);
  const driver = new PhysicsFrameDriver({
    manager, fps: FPS, substeps: SUB, maxFrames: MAXF,
    kinematicProvider: S.poseAt ? makeProvider() : null
  });
  const res = driver.gotoFrame(targetFrame, { replay: true });
  const snap = targetFrame === 50 ? manager.snapshot() : null;
  return { state: canonical(res), hash: hash(canonical(res)), manager, driver, snap };
}
function makeProvider() {
  return function (f) {
    const p = S.poseAt(f);
    return { pusher: { translation: p.translation, rotation: p.rotation } };
  };
}

(async () => {
  // 1) Sequential reference run.
  const m0 = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  S.buildScenario(m0);
  const d0 = new PhysicsFrameDriver({ manager: m0, fps: FPS, substeps: SUB, maxFrames: MAXF, kinematicProvider: makeProvider() });
  // Walk manually so we can capture a real frame-50 binary snapshot mid-run.
  const seq = [d0.reset()];
  while (d0.currentFrame < 50) seq.push(d0.advanceOneFrame());
  const snapshot50 = m0.snapshot();
  while (d0.currentFrame < MAXF) seq.push(d0.advanceOneFrame());
  const seqState = {};
  const seqHash = {};
  seq.forEach(ev => { const c = canonical(ev); seqState[ev.frame] = c; seqHash[ev.frame] = hash(c); });
  await m0.destroy();

  // 2) Fixed-seed random access via fresh replay.
  const rnd = mulberry32(20261215);
  const randomFrames = Array.from({ length: 30 }, () => 1 + Math.floor(rnd() * MAXF));
  const randomResults = [];
  for (const f of randomFrames) {
    const r = await freshRunTo(f);
    const diff = maxDiff(seqState[f], r.state);
    randomResults.push({ frame: f, hash_match: r.hash === seqHash[f], max_abs_diff: +diff.toExponential(3) });
    await r.manager.destroy();
  }

  // 3) Repeat access: 15 frames x 3 fresh runs.
  const repeatFrames = Array.from({ length: 15 }, (_, i) => 5 + i * 9); // spread 5..131
  const repeatResults = [];
  for (const f of repeatFrames) {
    const hs = [];
    let diff = 0;
    for (let rep = 0; rep < 3; rep++) {
      const r = await freshRunTo(f);
      hs.push(r.hash);
      diff = Math.max(diff, maxDiff(seqState[f], r.state));
      await r.manager.destroy();
    }
    repeatResults.push({ frame: f, hashes: hs, all_equal: hs.every(h => h === hs[0]), max_abs_diff_vs_seq: +diff.toExponential(3) });
  }

  // 4) Independent fresh-world replay at >=10 targets (subset, explicitly brand new).
  const replayTargets = [12, 27, 40, 55, 68, 81, 95, 108, 121, 134, 143];
  const replayResults = [];
  for (const f of replayTargets) {
    const r = await freshRunTo(f);
    replayResults.push({ frame: f, hash_match: r.hash === seqHash[f], max_abs_diff: +maxDiff(seqState[f], r.state).toExponential(3) });
    await r.manager.destroy();
  }

  // 5) Snapshot restore at 50, compare, continue to 80 and compare.
  const mr = await new PhysicsWorldManager({ physicsHz: 120 }).init();
  S.buildScenario(mr);
  const dr = new PhysicsFrameDriver({ manager: mr, fps: FPS, substeps: SUB, maxFrames: MAXF, kinematicProvider: makeProvider() });
  dr.gotoFrame(50, { replay: true });
  mr.restoreSnapshot(snapshot50, 50 * SUB);
  dr.currentFrame = 50;
  dr._applyKinematicTargets(50);
  const restored50 = canonical(dr.evaluate(50));
  const restoreDiff50 = maxDiff(seqState[50], restored50);
  while (dr.currentFrame < 80) dr.advanceOneFrame();
  const restored80 = canonical(dr.evaluate(80));
  const restoreDiff80 = maxDiff(seqState[80], restored80);
  await mr.destroy();

  const allRandomMatch = randomResults.every(r => r.hash_match);
  const allRepeatMatch = repeatResults.every(r => r.all_equal);
  const allReplayMatch = replayResults.every(r => r.hash_match);
  const maxRandomDiff = Math.max(...randomResults.map(r => r.max_abs_diff));
  const maxRepeatDiff = Math.max(...repeatResults.map(r => r.max_abs_diff_vs_seq));
  const maxReplayDiff = Math.max(...replayResults.map(r => r.max_abs_diff));

  const result = {
    experiment: 'C_fixed_timestep_determinism_random_access',
    engine: 'rapier3d-compat@0.21.0',
    timing: { output_fps: FPS, physics_hz: 120, substeps_per_frame: SUB, frames: MAXF + 1, physics_steps: (MAXF + 1) * SUB },
    scope: 'same-process/same-build/same-creation-order replay; NOT cross-platform bit determinism',
    sequential: { frames: MAXF + 1, frame_hashes: seqHash },
    random_access: { seed: 20261215, count: randomFrames.length, all_hash_match: allRandomMatch, max_abs_diff: maxRandomDiff, per_frame: randomResults },
    repeat_access: { frames: repeatFrames.length, repetitions: 3, all_equal: allRepeatMatch, max_abs_diff: maxRepeatDiff, per_frame: repeatResults },
    independent_replay: { targets: replayTargets.length, all_hash_match: allReplayMatch, max_abs_diff: maxReplayDiff, per_target: replayResults },
    snapshot: {
      restore_frame: 50,
      diff_at_50: +restoreDiff50.toExponential(3),
      continue_to_frame: 80,
      diff_at_80: +restoreDiff80.toExponential(3),
      byte_length: snapshot50.length
    },
    acceptance: {
      sequential_144_frames: seq.length === 144,
      random_30: randomFrames.length === 30 && allRandomMatch,
      repeat_15x3: repeatFrames.length === 15 && allRepeatMatch,
      replay_10: replayTargets.length >= 10 && allReplayMatch,
      snapshot_restore: restoreDiff50 < 1e-8,
      snapshot_continue: restoreDiff80 < 1e-6
    }
  };
  fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
  const lines = [
    'Determinism run',
    `sequential frames=${seq.length}`,
    `random30 allMatch=${allRandomMatch} maxDiff=${maxRandomDiff}`,
    `repeat15x3 allEqual=${allRepeatMatch} maxDiff=${maxRepeatDiff}`,
    `replay${replayTargets.length} allMatch=${allReplayMatch} maxDiff=${maxReplayDiff}`,
    `snapshot diff50=${restoreDiff50.toExponential(3)} diff80=${restoreDiff80.toExponential(3)} bytes=${snapshot50.length}`,
    `acceptance=${JSON.stringify(result.acceptance)}`
  ];
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.writeFileSync(LOG, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
})().catch(e => { console.error('DETERMINISM FAIL', e); process.exit(1); });
