/* Cross-mechanism determinism / random-access / repeat-access suite (Stage 12.1).
 *
 * Same harness style as validation/test_universal_frame_driver.js (plain node, real
 * three.js r160, JSON report, PASS/FAIL per check). It differs in ONE way: instead of a
 * synthetic fixture it drives the REAL exported frame data of both mechanisms through
 * the REAL template geometry, i.e. the exact objects the browser scene uses.
 *
 * For geneva_external_4slot and slider_crank_inline it verifies:
 *   1. 144 sequential frames apply with no integrity error and 144 unique states;
 *   2. 30 random frames (fixed seed) reproduce the sequential state exactly;
 *   3. 15 frames x 3 applications, with interfering frames in between, are identical;
 *   4. returning to a frame after arbitrary access equals its sequential state;
 *   5. interleaving the two mechanisms does not pollute either scene (direct hash
 *      comparison of the untouched mechanism, not just "no exception");
 *   6. every driven matrixWorld stays finite.
 *
 * Run:  node validation/test_mechanism_determinism.js
 * Out:  validation/mechanism_determinism_results.json
 */
'use strict';

const path = require('path');
const fs = require('fs');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..');
const THREE_PATH = path.resolve(ROOT, '..', '..', 'artifacts', 'TC-001', 'node_modules', 'three', 'build', 'three.cjs');

// The mechanism geometry modules are UMD and call require('three'); resolve that bare
// specifier to the vendored r160 build so we never download or duplicate three.js.
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request) {
  if (request === 'three') return THREE_PATH;
  return origResolve.apply(this, arguments);
};

const THREE = require(THREE_PATH);
globalThis.THREE = THREE;
globalThis.CoordinateAdapter = require(path.join(ROOT, 'template', 'coordinate_adapter.js'));
globalThis.SceneObjectRegistry = require(path.join(ROOT, 'template', 'scene_object_registry.js'));
globalThis.MechanismRegistry = require(path.join(ROOT, 'template', 'mechanism_registry.js'));
globalThis.TimelineController = require(path.join(ROOT, 'template', 'timeline_controller.js'));
const UFD = require(path.join(ROOT, 'src', 'universal_frame_driver.js'));

const CA = globalThis.CoordinateAdapter;
const SOF = globalThis.SceneObjectRegistry;
const MR = globalThis.MechanismRegistry;
const TC = globalThis.TimelineController;

// TimelineController's default seed: the browser QA harness samples with it too, so both
// harnesses report the SAME 30-frame list for the same mechanism.
const SEED = 20261214;
const RANDOM_COUNT = 30;
const REPEAT_COUNT = 15;
const TOTAL = 144;

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, verdict: ok ? 'PASS' : 'FAIL', detail: detail === undefined ? '' : String(detail) });
}

/* ------------------------------------------------------------- mechanism rig ---- */
const MECHS = [
  { id: 'geneva_external_4slot', dataFile: 'geneva_frames.json' },
  { id: 'slider_crank_inline', dataFile: 'slider_frames.json' }
];

function buildRig(spec) {
  // manifest registers itself into the shared registry on require
  require(path.join(ROOT, 'template', 'mechanisms', spec.id, 'manifest.js'));
  const manifest = MR.get(spec.id);
  const geoModule = require(path.join(ROOT, 'template', 'mechanisms', spec.id, 'geometry.js'));
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'validation', 'data', spec.dataFile), 'utf8'));

  const scene = new THREE.Scene();
  scene.name = 'scene_' + spec.id;
  const built = geoModule.build(data);
  scene.add(built.root);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.005, 20);
  camera.name = 'camera_' + spec.id;
  scene.add(camera);

  const defs = {};
  const missingObjects = [];
  Object.keys(manifest.roles).forEach((id) => {
    defs[id] = { role: manifest.roles[id], object: built.objects[id] };
    if (manifest.roles[id] !== 'OPTIONAL' && !built.objects[id]) missingObjects.push(id);
  });
  const registry = SOF.create({
    mechanism_id: spec.id, basis: manifest.basis, unit: manifest.unit || 'm', objects: defs
  });
  const driver = UFD.create({ scene, camera, registry });

  const ids = Object.keys(manifest.roles).filter((id) => manifest.roles[id] !== 'CAMERA');
  return { id: spec.id, manifest, data, built, scene, camera, registry, driver, ids, missingObjects };
}

function snapHash(rig) {
  return rig.driver.hash(rig.driver.snapshot(rig.ids).parts);
}

/* ---------------------------------------------------------------------- run ---- */
const r1 = buildRig(MECHS[0]);
const r2 = buildRig(MECHS[1]);
const rigs = [r1, r2];

rigs.forEach((rig) => {
  check(rig.id + '__real_geometry_built',
    !!rig.built.root && rig.built.root.children.length > 0 && rig.missingObjects.length === 0,
    JSON.stringify({
      root_children: rig.built.root.children.length,
      missing: rig.missingObjects,
      geometry_report: rig.built.geometry_report
    }));

  check(rig.id + '__frame_data_mechanism_id',
    rig.data.frames.every((f) => f.mechanism.mechanism_id === rig.id),
    'frames=' + rig.data.frames.length);

  // 1. 144 sequential
  const seq = [];
  const applyErrors = [];
  for (let i = 0; i < TOTAL; i++) {
    try {
      rig.driver.applyFrame(rig.data.frames[i]);
    } catch (e) {
      applyErrors.push('f' + i + ':' + (e && e.message ? e.message : e));
    }
    const snap = rig.driver.snapshot(rig.ids);
    seq.push(rig.driver.hash(snap.parts));
  }
  rig.seq = seq;
  check(rig.id + '__144_sequential_applied', applyErrors.length === 0,
    applyErrors.slice(0, 2).join(' | ') || TOTAL + ' frames, 0 integrity errors');
  check(rig.id + '__144_sequential_unique', new Set(seq).size === TOTAL,
    new Set(seq).size + ' unique / ' + TOTAL);

  // 2. 30 random frames, fixed seed, shared sampler
  const tl = TC.create({ fps: rig.data.fps || 24, total_frames: TOTAL });
  const randomFrames = tl.sampleFrames(RANDOM_COUNT, SEED);
  const randomMismatch = [];
  randomFrames.forEach((f) => {
    rig.driver.applyFrame(rig.data.frames[f]);
    if (snapHash(rig) !== seq[f]) randomMismatch.push(f);
  });
  rig.randomFrames = randomFrames;
  check(rig.id + '__30_random_match_sequential', randomMismatch.length === 0,
    randomMismatch.length ? 'mismatch at ' + randomMismatch.join(',') : RANDOM_COUNT + ' frames match');

  // 3. 15 frames x3 with interfering frames in between
  // same policy as qa_runner.js: the first REPEAT_COUNT random frames, each applied 3x
  const repeatFrames = randomFrames.slice(0, REPEAT_COUNT);
  const repeatBad = [];
  repeatFrames.forEach((f) => {
    rig.driver.applyFrame(rig.data.frames[f]);
    const h0 = snapHash(rig);
    rig.driver.applyFrame(rig.data.frames[(f + 37) % TOTAL]);
    rig.driver.applyFrame(rig.data.frames[f]);
    const h1 = snapHash(rig);
    rig.driver.applyFrame(rig.data.frames[(f + 91) % TOTAL]);
    rig.driver.applyFrame(rig.data.frames[f]);
    const h2 = snapHash(rig);
    if (!(h0 === h1 && h1 === h2) || h0 !== seq[f]) repeatBad.push(f);
  });
  rig.repeatFrames = repeatFrames;
  check(rig.id + '__15_repeat_x3_identical', repeatBad.length === 0,
    repeatBad.length ? 'drift at ' + repeatBad.join(',') : REPEAT_COUNT + ' frames x3 identical');

  // 4. after the chaos, returning to original frames equals sequential state
  rig.driver.applyFrame(rig.data.frames[71]);
  rig.driver.applyFrame(rig.data.frames[9]);
  const back0 = snapHash(rig);
  rig.driver.applyFrame(rig.data.frames[143]);
  const backLast = snapHash(rig);
  check(rig.id + '__return_after_random_matches', back0 === seq[9] && backLast === seq[143],
    'f9 ' + back0 + '/' + seq[9] + ' f143 ' + backLast + '/' + seq[143]);

  // 6. finite matrices on the last applied state
  const last = rig.driver.snapshot(rig.ids);
  const nonFinite = Object.keys(last.parts).filter((pid) =>
    last.parts[pid].matrixWorld.some((v) => !isFinite(v)));
  check(rig.id + '__matrix_world_finite', nonFinite.length === 0,
    nonFinite.length ? 'non-finite: ' + nonFinite.join(',') : Object.keys(last.parts).length + ' parts finite');
});

/* ---------------------------- 5. mechanism switching must not pollute state ---- */
(function () {
  // direct, not "no exception": hash the untouched mechanism before and after
  r1.driver.applyFrame(r1.data.frames[10]);
  const gBefore = snapHash(r1);
  for (let k = 0; k < 10; k++) r2.driver.applyFrame(r2.data.frames[(k * 13 + 4) % TOTAL]);
  const gAfter = snapHash(r1);
  check('switch_geneva_untouched_by_slider', gBefore === gAfter, gBefore + ' -> ' + gAfter);

  r2.driver.applyFrame(r2.data.frames[10]);
  const sBefore = snapHash(r2);
  for (let k = 0; k < 10; k++) r1.driver.applyFrame(r1.data.frames[(k * 17 + 2) % TOTAL]);
  const sAfter = snapHash(r2);
  check('switch_slider_untouched_by_geneva', sBefore === sAfter, sBefore + ' -> ' + sAfter);

  // interleaved switching: every frame must still equal its own sequential hash
  const bad = [];
  for (let k = 0; k < 24; k++) {
    const gf = (k * 7 + 3) % TOTAL;
    const sf = (k * 11 + 5) % TOTAL;
    r1.driver.applyFrame(r1.data.frames[gf]);
    if (snapHash(r1) !== r1.seq[gf]) bad.push('geneva@' + gf);
    r2.driver.applyFrame(r2.data.frames[sf]);
    if (snapHash(r2) !== r2.seq[sf]) bad.push('slider@' + sf);
  }
  check('switch_interleaved_24_pairs_match_sequential', bad.length === 0,
    bad.length ? 'drift: ' + bad.slice(0, 5).join(',') : '48 interleaved applies match');

  // switch storm, then verify both mechanisms still reproduce frame 0 exactly
  for (let k = 0; k < 40; k++) {
    if (k % 2 === 0) r1.driver.applyFrame(r1.data.frames[(k * 5) % TOTAL]);
    else r2.driver.applyFrame(r2.data.frames[(k * 3) % TOTAL]);
  }
  r1.driver.applyFrame(r1.data.frames[0]);
  r2.driver.applyFrame(r2.data.frames[0]);
  check('switch_storm_then_frame0_stable',
    snapHash(r1) === r1.seq[0] && snapHash(r2) === r2.seq[0],
    'geneva ' + snapHash(r1) + '/' + r1.seq[0] + '  slider ' + snapHash(r2) + '/' + r2.seq[0]);
})();

/* ------------------------------------------------------------------- report ---- */
const failed = checks.filter((c) => c.verdict === 'FAIL');
const payload = {
  suite: 'stage12_1_mechanism_determinism',
  three_version: THREE.REVISION,
  seed: SEED,
  repeat_selection: 'first ' + REPEAT_COUNT + ' frames of the random list (same policy as qa_runner.js)',
  random_count_per_mechanism: RANDOM_COUNT,
  repeat_count_per_mechanism: REPEAT_COUNT,
  repeat_applications_each: 3,
  total_frames: TOTAL,
  total: checks.length,
  pass: checks.length - failed.length,
  fail: failed.length,
  mechanisms: rigs.map((rig) => ({
    mechanism_id: rig.id,
    frames_sequential: TOTAL,
    sequential_unique: new Set(rig.seq).size,
    random_frames: rig.randomFrames,
    repeat_frames: rig.repeatFrames,
    random_count: rig.randomFrames.length,
    repeat_count: rig.repeatFrames.length,
    geometry_report: rig.built.geometry_report,
    parts: rig.ids
  })),
  checks
};
const out = path.join(ROOT, 'validation', 'mechanism_determinism_results.json');
fs.writeFileSync(out, JSON.stringify(payload, null, 2));

checks.forEach((c) => console.log((c.verdict === 'PASS' ? 'PASS  ' : 'FAIL  ') + c.name +
  (c.detail ? ' | ' + c.detail : '')));
console.log('\nrandom frames (seed ' + SEED + ', both mechanisms share the same list): ' +
  JSON.stringify(r1.randomFrames));
console.log('repeat frames (first 15 of the random list): ' + JSON.stringify(r1.repeatFrames));
console.log('geneva random: ' + JSON.stringify(r1.randomFrames));
console.log('slider random: ' + JSON.stringify(r2.randomFrames));
console.log(`\nTOTAL ${payload.total}  PASS ${payload.pass}  FAIL ${payload.fail}  (three r${THREE.REVISION})`);
process.exit(failed.length ? 1 : 0);
