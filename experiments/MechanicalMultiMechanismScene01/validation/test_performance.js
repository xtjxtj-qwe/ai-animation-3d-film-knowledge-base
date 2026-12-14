/* Stage 13 - performance suite (requirement 4.E).
 *
 * Reports raw numbers, not "runs fine":
 *   * how many objects exist (per instance, per role, meshes)
 *   * how many objects each frame actually drives
 *   * full-scene frame evaluation cost: timeline.evaluate + validate + apply + one
 *     updateMatrixWorld, EXCLUDING rendering (rendering is measured in the browser QA)
 *   * 144-frame run vs a 576-frame run (4x data, tiled) to show cost is per frame, flat
 *   * dual mechanism vs single mechanism, so the marginal cost of the second instance is
 *     a measured number
 *
 * Run:  node validation/test_performance.js
 * Out:  validation/performance_results.json
 */
'use strict';

const H = require('./_harness');
const TOTAL = 144;
const LONG = 576;

const { manager } = H.buildScene({});
const d = manager.describe();

function timeRun(mgr, frames, passes) {
  const runs = [];
  for (let p = 0; p < passes; p++) {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < frames; i++) mgr.applyMasterFrame(i % mgr.timeline.total_frames, { cameraMode: 'off' });
    const t1 = process.hrtime.bigint();
    runs.push(Number(t1 - t0) / 1e6);
  }
  runs.sort((a, b) => a - b);
  return { runs_ms: runs.map(v => +v.toFixed(3)), median_ms: +runs[Math.floor(runs.length / 2)].toFixed(3),
           best_ms: +runs[0].toFixed(3),
           per_frame_ms: +(runs[Math.floor(runs.length / 2)] / frames).toFixed(4) };
}

// warm-up (JIT, three.js matrix paths)
for (let i = 0; i < TOTAL; i++) manager.applyMasterFrame(i, { cameraMode: 'off' });

const dual144 = timeRun(manager, TOTAL, 5);

// ---- longer timeline: tile the data 4x so the mapping stays total -------------------
function tile(data, factor) {
  const frames = [];
  for (let k = 0; k < factor; k++) {
    data.frames.forEach(fr => {
      frames.push(JSON.parse(JSON.stringify(fr)));
    });
  }
  return Object.assign({}, data, { frames: frames, total_frames: frames.length });
}
// The 576-frame scene reuses the SAME mounted instances (same Object3D objects) and only
// swaps the timeline + carrier, so the measurement isolates timeline length.
const longScene = (function () {
  const cfg = H.freshConfig();
  const idxData = tile(globalThis.GENEVA_DATA, 4);
  const feedData = tile(globalThis.FEEDER_DATA, 4);
  const mgr = manager;
  // rebuild the timeline + carrier against the tiled data
  // keep the CONFIGURED offsets (read from config, never hardcoded) so the long run uses
  // the same mapping rule as the validated station
  const off = {};
  cfg.instances.forEach(i => { off[i.id] = i.time_map.offset_frames; });
  const tl = globalThis.MasterTimeline.create({
    fps: cfg.master_timeline.fps, total_frames: LONG,
    instances: [
      { id: 'indexer', data: idxData, time_map: { speed: 1, offset_frames: off.indexer } },
      { id: 'feeder', data: feedData, time_map: { speed: 1, offset_frames: off.feeder } }
    ]
  });
  const carrier = globalThis.PayloadCarrier.create({
    payload: cfg.process.payload,
    feeder: { id: 'feeder', mount: mgr.registry.get('feeder').mount,
              geometry: feedData.geometry, data: feedData },
    indexer: { id: 'indexer', mount: mgr.registry.get('indexer').mount,
               geometry: idxData.geometry, data: idxData },
    timeline: tl
  });
  carrier.buildTable();
  const interlock = globalThis.ProcessInterlock.create({ process: cfg.process, timeline: tl, carrier: carrier });
  const driver = globalThis.MultiMechanismFrameDriver.create({
    scene: mgr.scene, camera: mgr.camera, instances: mgr.registry, namespace: mgr.namespace,
    payload: { id: 'payload', object: mgr.payload }
  });
  // The 576-frame run REPLAYS the same 144-frame data 4x, so the process is not a valid
  // 24 s machine (the station's cycle is 57.6 frames, which does not divide 144). The
  // interlock is therefore not asserted here: this run measures per-frame COST only.
  return {
    timeline: tl, carrier: carrier,
    applyMasterFrame: function (f) {
      const s = tl.evaluate(f);
      s.payload = carrier.poseAt(s.master_frame_index);
      return driver.applyFrame(s, {});
    },
    coverage: tl.coverage(),
    total_frames: LONG,
    note: 'data replayed 4x; interlock not asserted (cost measurement only)'
  };
})();
for (let i = 0; i < TOTAL; i++) longScene.applyMasterFrame(i);
const longRun = (function () {
  const runs = [];
  for (let p = 0; p < 3; p++) {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < LONG; i++) longScene.applyMasterFrame(i);
    const t1 = process.hrtime.bigint();
    runs.push(Number(t1 - t0) / 1e6);
  }
  runs.sort((a, b) => a - b);
  return { runs_ms: runs.map(v => +v.toFixed(3)), median_ms: +runs[1].toFixed(3),
           per_frame_ms: +(runs[1] / LONG).toFixed(4) };
})();

// ---- single mechanism ---------------------------------------------------------------
function buildSingle(instanceId) {
  const THREE = H.THREE;
  const cfg = H.freshConfig();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.005, 20);
  const ns = globalThis.SceneNamespace.create();
  const reg = globalThis.MechanismInstanceRegistry.create({
    THREE, namespace: ns, scene,
    MechanismRegistry: globalThis.MechanismRegistry,
    SceneObjectRegistry: globalThis.SceneObjectRegistry
  });
  const inst = reg.add(cfg.instances.filter(i => i.id === instanceId)[0]);
  const tl = globalThis.MasterTimeline.create({
    fps: 24, total_frames: TOTAL,
    instances: [{ id: inst.id, data: inst.data, time_map: inst.time_map }]
  });
  const driver = globalThis.MultiMechanismFrameDriver.create({
    scene, camera, instances: reg, namespace: ns, payload: null
  });
  return {
    apply: function (f) { driver.applyFrame(tl.evaluate(f), {}); },
    objects: reg.stats().registered_objects,
    driven: reg.drivenCount()
  };
}
const singleIdx = buildSingle('indexer');
const singleFed = buildSingle('feeder');
function timeSimple(fn, frames, passes) {
  const runs = [];
  for (let p = 0; p < passes; p++) {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < frames; i++) fn(i);
    const t1 = process.hrtime.bigint();
    runs.push(Number(t1 - t0) / 1e6);
  }
  runs.sort((a, b) => a - b);
  return { median_ms: +runs[Math.floor(runs.length / 2)].toFixed(3),
           per_frame_ms: +(runs[Math.floor(runs.length / 2)] / frames).toFixed(4) };
}
for (let i = 0; i < TOTAL; i++) { singleIdx.apply(i); singleFed.apply(i); }
const singleIdxRun = timeSimple(singleIdx.apply, TOTAL, 3);
const singleFedRun = timeSimple(singleFed.apply, TOTAL, 3);

// ---- report -------------------------------------------------------------------------
H.check('per_frame_cost_below_2ms', dual144.per_frame_ms < 2.0,
        dual144.per_frame_ms + ' ms/frame (evaluate+validate+apply, no render)');
H.check('long_timeline_scales_linearly',
        longRun.per_frame_ms < dual144.per_frame_ms * 1.5,
        longRun.per_frame_ms + ' vs ' + dual144.per_frame_ms + ' ms/frame');
H.check('dual_costs_more_than_single',
        dual144.per_frame_ms > singleIdxRun.per_frame_ms &&
        dual144.per_frame_ms > singleFedRun.per_frame_ms,
        'dual ' + dual144.per_frame_ms + ' vs indexer-only ' + singleIdxRun.per_frame_ms +
        ' / feeder-only ' + singleFedRun.per_frame_ms + ' ms/frame');
H.check('long_timeline_coverage_total', longScene.coverage.all_in_range === true,
        JSON.stringify(longScene.coverage.feeder));

const out = H.summary({
  scene_id: d.scene_id,
  objects: {
    instances: d.counts.instances,
    registered_objects: d.counts.registered_objects,
    required_dynamic: d.counts.required_dynamic,
    required_static: d.counts.required_static,
    optional: d.counts.optional,
    meshes: d.counts.meshes,
    lights: d.lights,
    payload: 1,
    driven_per_frame: d.driven_per_frame
  },
  long_timeline_note: 'the 576-frame run replays the 144-frame data 4x and is used for ' +
    'cost-per-frame stability only; the validated process span is the 144-frame station cycle',
  runs: {
    dual_144: dual144,
    dual_576_tiled: longRun,
    indexer_only_144: singleIdxRun,
    feeder_only_144: singleFedRun
  },
  marginal_cost: {
    dual_minus_indexer_only_ms_per_frame:
      +(dual144.per_frame_ms - singleIdxRun.per_frame_ms).toFixed(4),
    dual_minus_feeder_only_ms_per_frame:
      +(dual144.per_frame_ms - singleFedRun.per_frame_ms).toFixed(4),
    payload_and_extra_validation_ms_per_frame: +(
      dual144.per_frame_ms - singleIdxRun.per_frame_ms - singleFedRun.per_frame_ms).toFixed(4)
  },
  machine: { node: process.version, platform: process.platform, arch: process.arch },
  note: 'Times exclude rendering; each frame includes evaluate + registry.validate + ' +
        'TRS writes + one scene.updateMatrixWorld(true).'
});
H.writeJson('performance_results.json', out);
console.log(JSON.stringify({ checks: out.checks, pass: out.pass, fail: out.fail,
                             objects: out.objects, runs: out.runs,
                             marginal: out.marginal_cost,
                             failures: out.checks_detail.filter(c => c.verdict === 'FAIL') }, null, 2));
