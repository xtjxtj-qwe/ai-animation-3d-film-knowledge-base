/* Multi-mechanism scene manager (Stage 13).
 *
 * Wires one scene out of: config -> namespace -> instances -> timeline -> payload ->
 * interlock -> driver. Everything below this file is mechanism-agnostic; everything
 * mechanism-specific lives in config/scene_config.js (mount + time map) or in the frozen
 * Stage-12 manifests (roles, basis, views, HUD).
 *
 * The manager is also the strict gate: if the process interlock refuses a frame, the frame
 * is not applied at all (no half-updated scene).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MultiMechanismSceneManager = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var root = globalThis;

  function fail(code, detail) {
    var err = new Error(code + ': ' + detail);
    err.name = 'SceneManagerError';
    err.code = code;
    err.detail = detail;
    return err;
  }

  function create(opts) {
    opts = opts || {};
    var THREE = opts.THREE || root.THREE;
    var config = opts.config || root.MULTI_SCENE_CONFIG;
    if (!THREE) throw fail('MISSING_THREE', 'THREE required');
    if (!config) throw fail('MISSING_CONFIG', 'scene config required');

    var scene = opts.scene || new THREE.Scene();
    var camera = opts.camera || null;
    var NS = (opts.SceneNamespace || root.SceneNamespace).create();

    // 0. scene-level light rig: created once for the whole station, never per mechanism
    if (opts.lights !== false) {
      config.scene.lights.forEach(function (l) {
        var light;
        if (l.type === 'ambient') light = new THREE.AmbientLight(l.color, l.intensity);
        else {
          light = new THREE.DirectionalLight(l.color, l.intensity);
          light.position.set(l.position[0], l.position[1], l.position[2]);
        }
        light.name = 'scene_light_' + l.type;
        scene.add(light);
      });
    }

    var registry = (opts.MechanismInstanceRegistry || root.MechanismInstanceRegistry).create({
      THREE: THREE, namespace: NS, scene: scene,
      MechanismRegistry: opts.MechanismRegistry || root.MechanismRegistry,
      SceneObjectRegistry: opts.SceneObjectRegistry || root.SceneObjectRegistry
    });

    // 1. mount every instance (geometry comes from the frozen Stage-12 modules)
    config.instances.forEach(function (cfg) { registry.add(cfg, opts.overrides && opts.overrides[cfg.id]); });

    // 2. one master timeline over the mounted instances
    var timeline = (opts.MasterTimeline || root.MasterTimeline).create({
      fps: config.master_timeline.fps,
      total_frames: config.master_timeline.total_frames,
      instances: registry.list().map(function (inst) {
        return { id: inst.id, data: inst.data, time_map: inst.time_map };
      })
    });

    // 3. payload carrier (fed by the feeder, carried by the indexer)
    var proc = config.process;
    var feederInst = registry.get(proc.feeder_instance);
    var indexerInst = registry.get(proc.indexer_instance);
    var carrier = (opts.PayloadCarrier || root.PayloadCarrier).create({
      payload: proc.payload,
      feeder: { id: feederInst.id, mount: feederInst.mount,
                geometry: feederInst.data.geometry, data: feederInst.data },
      indexer: { id: indexerInst.id, mount: indexerInst.mount,
                 geometry: indexerInst.data.geometry, data: indexerInst.data },
      timeline: timeline,
      indexPhase: proc.index_phase
    });
    carrier.buildTable();

    // 4. payload object (scene level, not owned by either mechanism)
    var pc = proc.payload;
    var payloadMesh = new THREE.Mesh(
      new THREE.BoxGeometry(pc.size_m[0], pc.size_m[1], pc.size_m[2]),
      new THREE.MeshStandardMaterial({ color: 0xf2f4ff, metalness: 0.35, roughness: 0.45 })
    );
    payloadMesh.name = 'SCENE::' + pc.id;
    payloadMesh.position.set(pc.station_m[0], pc.station_m[1], pc.station_m[2]);
    scene.add(payloadMesh);

    // 5. interlock over measured facts
    var interlock = (opts.ProcessInterlock || root.ProcessInterlock).create({
      process: proc, timeline: timeline, carrier: carrier
    });

    // 6. driver
    var driver = (opts.MultiMechanismFrameDriver || root.MultiMechanismFrameDriver).create({
      scene: scene, camera: camera, renderer: opts.renderer,
      instances: registry, namespace: NS,
      payload: { id: pc.id, object: payloadMesh },
      CoordinateAdapter: opts.CoordinateAdapter || root.CoordinateAdapter,
      CameraController: opts.CameraController || root.CameraController
    });

    var enforce = opts.enforceInterlock !== false && proc.enforce !== false;
    var lastState = null;
    var lastReport = null;

    /**
     * Evaluate + apply one master frame.
     * @param {number} frameIndex
     * @param {object} [o] { view, cameraMode:'view'|'orbit'|'off', enforce }
     */
    function applyMasterFrame(frameIndex, o) {
      o = o || {};
      var state = timeline.evaluate(frameIndex);
      state.payload = carrier.poseAt(state.master_frame_index);
      var enforceThis = o.enforce === undefined ? enforce : o.enforce;
      if (enforceThis) interlock.assertFrame(state.master_frame_index);
      var report = driver.applyFrame(state, o.frameOpts || {});
      var camMode = o.cameraMode || 'view';
      if (camMode === 'view') {
        driver.applyCamera(state, { view: o.view || 'wide', views: config.scene.views,
                                    enabled: o.cameraOn !== false });
      } else if (camMode === 'orbit') {
        driver.applyCamera(state, { orbit: config.scene.orbit, enabled: true,
                                    total_frames: timeline.total_frames });
      } else if (camMode === 'off' && camera) {
        driver.applyCamera(state, { enabled: false });
      }
      lastState = state;
      lastReport = report;
      return { state: state, report: report };
    }

    function describe() {
      var st = registry.stats();
      return {
        scene_id: config.scene_id,
        label: config.label,
        fps: timeline.fps,
        total_frames: timeline.total_frames,
        duration_s: timeline.duration_s,
        namespace: NS.describe(),
        instances: registry.list().map(function (inst) {
          return {
            id: inst.id, namespace: inst.namespace, mechanism_id: inst.mechanism_id,
            label: inst.label, mount: inst.mount, time_map: inst.time_map,
            roles: inst.registry.describe().role_counts,
            data_frames: inst.data.total_frames,
            source: inst.data.source
          };
        }),
        counts: st,
        driven_per_frame: registry.drivenCount() + 1,
        payload: carrier.describe(),
        timeline: timeline.report(indexerInst.id),
        camera: { presets: Object.keys(config.scene.views) },
        lights: config.scene.lights.length
      };
    }

    return {
      THREE: THREE,
      config: config,
      scene: scene,
      camera: camera,
      namespace: NS,
      registry: registry,
      timeline: timeline,
      carrier: carrier,
      interlock: interlock,
      driver: driver,
      payload: payloadMesh,
      applyMasterFrame: applyMasterFrame,
      stats: function () { return driver.stats; },
      lastState: function () { return lastState; },
      lastReport: function () { return lastReport; },
      describe: describe
    };
  }

  return { create: create };
});
