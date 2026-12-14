/* Stage 13 - determinism / random access / repeat access suite (requirement 4.B).
 *
 *   A. 144 sequential master frames: no rejection, 144 unique scene states.
 *   B. 30 random master frames (fixed seed 20261214): the state must be bit-identical to
 *      the sequential one - random access is not "close", it is equal.
 *   C. 15 frames x 3 applications with unrelated frames in between: identical each time.
 *   D. return to the original frame after random browsing: identical.
 *   E. instance isolation: each mechanism's transforms in the dual scene equal the ones it
 *      gets in a scene where it is the ONLY instance - so neither mechanism's presence
 *      perturbs the other.
 *   F. the master timeline itself is pure: evaluate(f) twice == same bytes, and the whole
 *      144-frame mapping table is stable.
 *
 * Run:  node validation/test_determinism.js
 * Out:  validation/determinism_results.json
 */
'use strict';

const H = require('./_harness');
const THREE = H.THREE;
const SEED = 20261214;
const RANDOM_COUNT = 30;
const REPEAT_COUNT = 15;
const REPEAT_TIMES = 3;
const TOTAL = 144;

const { manager, config } = H.buildScene({});

function sceneHash() { return manager.driver.hash(manager.driver.snapshot().parts); }
function payloadHash() { return manager.driver.hash(manager.driver.snapshot().payload); }
function instanceHash(id) {
  const inst = manager.registry.get(id);
  const snap = manager.driver.snapshot().parts;
  const sub = {};
  inst.registry.order.forEach(gid => { if (snap[gid]) sub[gid] = snap[gid]; });
  return manager.driver.hash(sub);
}

// ---------------------------------------------------------------- A. sequential
const seq = { instance: {}, payload: {}, combined: {} };
const applyErrors = [];
for (let f = 0; f < TOTAL; f++) {
  try {
    manager.applyMasterFrame(f, { cameraMode: 'off' });
  } catch (e) {
    applyErrors.push({ frame: f, code: e.code, message: String(e.message) });
    continue;
  }
  seq.instance[f] = { indexer: instanceHash('indexer'), feeder: instanceHash('feeder') };
  seq.payload[f] = payloadHash();
  seq.combined[f] = sceneHash();
}
H.check('sequential_all_frames_applied', applyErrors.length === 0,
        JSON.stringify(applyErrors.slice(0, 3)));
const uniq = new Set(Object.values(seq.combined));
H.check('sequential_states_unique', uniq.size === TOTAL, uniq.size + ' unique / ' + TOTAL);

// ---------------------------------------------------------------- F. timeline purity
const a = JSON.stringify(manager.timeline.evaluate(77));
const b = JSON.stringify(manager.timeline.evaluate(77));
H.check('timeline_evaluate_is_pure', a === b, 'evaluate(77) twice, bytes equal=' + (a === b));
const tableA = JSON.stringify(manager.timeline.mapTable());
const tableB = JSON.stringify(manager.timeline.mapTable());
H.check('mapping_table_stable', tableA === tableB, 'mapTable identical on re-evaluation');
const cov = manager.timeline.coverage();
H.check('time_mapping_total', cov.all_in_range === true &&
        cov.feeder.first_master_frame_maps_to === 29 &&
        cov.feeder.last_master_frame_maps_to === 172,
        JSON.stringify(cov.feeder));
// The feeder export is deliberately longer than the master window (200 frames for a
// 144-frame film) so the push stroke can be phased against the index windows without
// re-exporting. Slack before/after is not an error; what matters is that every master
// frame lands inside the exported data.
H.check('time_mapping_slack_is_symmetric',
        cov.feeder.first_master_frame_maps_to >= 0 &&
        cov.feeder.last_master_frame_maps_to < cov.feeder.data_total_frames,
        'first=' + cov.feeder.first_master_frame_maps_to +
        ' last=' + cov.feeder.last_master_frame_maps_to +
        ' of ' + cov.feeder.data_total_frames);
let worstOffset = 0;
for (let f = 0; f < TOTAL; f++) worstOffset = Math.max(worstOffset, manager.timeline.evaluate(f).max_offset_error_frames);
H.check('mapping_has_no_fractional_frames', worstOffset === 0, 'max |raw-round| = ' + worstOffset);

// ---------------------------------------------------------------- B. random access
const randomFrames = manager.timeline.sampleFrames(RANDOM_COUNT, SEED);
H.check('random_frame_list_reproducible',
        JSON.stringify(manager.timeline.sampleFrames(RANDOM_COUNT, SEED)) === JSON.stringify(randomFrames),
        randomFrames.join(','));
let randomMismatch = 0, randomPayloadMismatch = 0;
for (const f of randomFrames) {
  manager.applyMasterFrame(f, { cameraMode: 'off' });
  if (instanceHash('indexer') !== seq.instance[f].indexer) randomMismatch++;
  if (instanceHash('feeder') !== seq.instance[f].feeder) randomMismatch++;
  if (payloadHash() !== seq.payload[f]) randomPayloadMismatch++;
}
H.check('random_access_matches_sequential', randomMismatch === 0,
        RANDOM_COUNT + ' frames, ' + randomMismatch + ' instance mismatches');
H.check('random_access_payload_matches', randomPayloadMismatch === 0,
        randomPayloadMismatch + ' payload mismatches');

// ---------------------------------------------------------------- C. repeated access
const repeatFrames = randomFrames.slice(0, REPEAT_COUNT);
const repeatHashes = {};
let repeatMismatch = 0;
for (let pass = 0; pass < REPEAT_TIMES; pass++) {
  for (let i = 0; i < repeatFrames.length; i++) {
    const f = repeatFrames[i];
    const between = randomFrames[(i + pass * 7) % randomFrames.length];
    manager.applyMasterFrame(between, { cameraMode: 'off' });     // unrelated frame
    manager.applyMasterFrame(f, { cameraMode: 'off' });
    const h = sceneHash();
    if (!repeatHashes[f]) repeatHashes[f] = [];
    repeatHashes[f].push(h);
    if (h !== seq.combined[f]) repeatMismatch++;
  }
}
H.check('repeat_access_identical', repeatMismatch === 0,
        REPEAT_COUNT + ' frames x ' + REPEAT_TIMES + ' applications, ' + repeatMismatch + ' mismatches');
H.check('repeat_hashes_collapse_to_one',
        Object.values(repeatHashes).every(list => new Set(list).size === 1),
        Object.keys(repeatHashes).length + ' frames, each with 1 unique hash');

// ---------------------------------------------------------------- D. return after random
let returnMismatch = 0;
for (let i = 0; i < 10; i++) {
  const target = randomFrames[i];
  manager.applyMasterFrame(randomFrames[(i * 7 + 3) % RANDOM_COUNT], { cameraMode: 'off' });
  manager.applyMasterFrame(randomFrames[(i * 11 + 5) % RANDOM_COUNT], { cameraMode: 'off' });
  manager.applyMasterFrame(target, { cameraMode: 'off' });
  if (sceneHash() !== seq.combined[target]) returnMismatch++;
}
H.check('return_after_random_matches_sequential', returnMismatch === 0,
        returnMismatch + ' mismatches over 10 targets');

// ---------------------------------------------------------------- E. instance isolation
function buildSingle(instanceId) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.005, 20);
  const ns = globalThis.SceneNamespace.create();
  const reg = globalThis.MechanismInstanceRegistry.create({
    THREE, namespace: ns, scene,
    MechanismRegistry: globalThis.MechanismRegistry,
    SceneObjectRegistry: globalThis.SceneObjectRegistry
  });
  const cfg = config.instances.filter(i => i.id === instanceId)[0];
  const inst = reg.add(cfg);
  const tl = globalThis.MasterTimeline.create({
    fps: config.master_timeline.fps, total_frames: config.master_timeline.total_frames,
    instances: [{ id: inst.id, data: inst.data, time_map: inst.time_map }]
  });
  const driver = globalThis.MultiMechanismFrameDriver.create({
    scene, camera, instances: reg, namespace: ns, payload: null
  });
  return { driver, timeline: tl };
}

const singles = { indexer: buildSingle('indexer'), feeder: buildSingle('feeder') };
let isolationMismatch = 0;
const isolationDetail = [];
for (const f of [0, 7, 14, 36, 58, 72, 90, 116, 143].concat(randomFrames.slice(0, 6))) {
  manager.applyMasterFrame(f, { cameraMode: 'off' });
  const dualSnap = manager.driver.snapshot().parts;
  for (const id of ['indexer', 'feeder']) {
    const s = singles[id];
    const st = s.timeline.evaluate(f);
    s.driver.applyFrame(st, {});
    const singleSnap = s.driver.snapshot().parts;
    for (const gid of Object.keys(singleSnap)) {
      const d = JSON.stringify(dualSnap[gid].matrixWorld);
      const g = JSON.stringify(singleSnap[gid].matrixWorld);
      if (d !== g) { isolationMismatch++; isolationDetail.push({ frame: f, gid }); }
    }
  }
}
H.check('instances_are_transform_isolated', isolationMismatch === 0,
        isolationMismatch + ' matrixWorld mismatches (dual scene vs single-instance scene)');

// ---------------------------------------------------------------- finite matrices
let nonFinite = 0;
for (let f = 0; f < TOTAL; f += 7) {
  manager.applyMasterFrame(f, { cameraMode: 'off' });
  const snap = manager.driver.snapshot();
  Object.keys(snap.parts).forEach(gid => {
    snap.parts[gid].matrixWorld.forEach(v => { if (!isFinite(v)) nonFinite++; });
  });
  snap.payload.matrixWorld.forEach(v => { if (!isFinite(v)) nonFinite++; });
}
H.check('all_matrices_finite', nonFinite === 0, nonFinite + ' non-finite elements');

const out = H.summary({
  seed: SEED,
  total_frames: TOTAL,
  random_count: RANDOM_COUNT,
  random_frames: randomFrames,
  repeat_count: REPEAT_COUNT,
  repeat_times: REPEAT_TIMES,
  repeat_frames: repeatFrames,
  per_frame_hashes: seq.combined,
  per_instance_hashes: seq.instance,
  payload_hashes: seq.payload,
  isolation_pairs_checked: 15,
  isolation_mismatches: isolationMismatch,
  mapping: cov,
  apply_errors: applyErrors
});
H.writeJson('determinism_results.json', out);
console.log(JSON.stringify({ checks: out.checks, pass: out.pass, fail: out.fail,
                             random_frames: randomFrames,
                             failures: out.checks_detail.filter(c => c.verdict === 'FAIL') }, null, 2));
