/* Node harness for the Stage 13 scene (no browser, real three.js, real geometry).
 *
 * Loads exactly what the browser page loads, in the same order:
 *   three -> Stage-12 template core -> Stage-12 mechanism geometry/manifests
 *         -> exported frame data (Stage 12 indexer + Stage 13 feeder) -> Stage 13 src
 *
 * The bare `require('three')` inside the frozen Stage-12 geometry modules is resolved to
 * the repo's single vendored three build, so no second copy of three.js enters the repo.
 */
'use strict';

const path = require('path');
const fs = require('fs');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..');                 // experiments/MechanicalMultiMechanismScene01
const EXP = path.resolve(ROOT, '..');                       // experiments
const S12 = path.join(EXP, 'MechanicalAnimationGeneralization01');
const THREE_PATH = path.resolve(EXP, '..', 'artifacts', 'TC-001', 'node_modules', 'three', 'build', 'three.cjs');

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request) {
  if (request === 'three') return THREE_PATH;
  return origResolve.apply(this, arguments);
};

if (!globalThis.window) globalThis.window = globalThis;

const THREE = require(THREE_PATH);
globalThis.THREE = THREE;

// ---- Stage 12 template core (reused, unmodified) ----
globalThis.CoordinateAdapter = require(path.join(S12, 'template', 'coordinate_adapter.js'));
globalThis.SceneObjectRegistry = require(path.join(S12, 'template', 'scene_object_registry.js'));
globalThis.MechanismRegistry = require(path.join(S12, 'template', 'mechanism_registry.js'));
globalThis.TimelineController = require(path.join(S12, 'template', 'timeline_controller.js'));
globalThis.CameraController = require(path.join(S12, 'template', 'camera_controller.js'));
globalThis.HudRenderer = require(path.join(S12, 'template', 'hud_renderer.js'));
globalThis.UniversalFrameDriver = require(path.join(S12, 'src', 'universal_frame_driver.js'));

// ---- Stage 12 mechanism geometry + manifests (frozen files) ----
// In the browser the UMD wrapper publishes these on window; under Node the same factories
// come back from require(), so they are published here under the manifest's names.
globalThis.GenevaMechanismGeometry =
  require(path.join(S12, 'template', 'mechanisms', 'geneva_external_4slot', 'geometry.js'));
globalThis.SliderCrankMechanismGeometry =
  require(path.join(S12, 'template', 'mechanisms', 'slider_crank_inline', 'geometry.js'));
require(path.join(S12, 'template', 'mechanisms', 'geneva_external_4slot', 'manifest.js'));
require(path.join(S12, 'template', 'mechanisms', 'slider_crank_inline', 'manifest.js'));

// ---- frame data ----
require(path.join(S12, 'scene', 'geneva_data.js'));
require(path.join(ROOT, 'scene', 'feeder_data.js'));

// ---- Stage 13 src ----
globalThis.SceneNamespace = require(path.join(ROOT, 'src', 'scene_namespace.js'));
globalThis.MechanismInstanceRegistry = require(path.join(ROOT, 'src', 'mechanism_instance_registry.js'));
globalThis.MasterTimeline = require(path.join(ROOT, 'src', 'master_timeline.js'));
globalThis.PayloadCarrier = require(path.join(ROOT, 'src', 'payload_carrier.js'));
globalThis.ProcessInterlock = require(path.join(ROOT, 'src', 'process_interlock.js'));
globalThis.MultiMechanismFrameDriver = require(path.join(ROOT, 'src', 'multi_mechanism_frame_driver.js'));
globalThis.MultiMechanismSceneManager = require(path.join(ROOT, 'src', 'multi_mechanism_scene_manager.js'));

const CONFIG_PATH = path.join(ROOT, 'config', 'scene_config.js');

/** Fresh deep copy of the config so tests can mutate it without leaking. */
function freshConfig() {
  delete require.cache[require.resolve(CONFIG_PATH)];
  const cfg = require(CONFIG_PATH);
  return JSON.parse(JSON.stringify(cfg));
}

/**
 * Build a headless scene.
 * @param {object} [o] { config, enforceInterlock, overrides }
 */
function buildScene(o) {
  o = o || {};
  const config = o.config || freshConfig();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.scene.fov_deg, 1280 / 720, 0.005, 20);
  const manager = globalThis.MultiMechanismSceneManager.create({
    THREE, scene, camera, config,
    enforceInterlock: o.enforceInterlock,
    overrides: o.overrides
  });
  return { manager, scene, camera, config };
}

/** Write JSON next to the other validation artefacts. */
function writeJson(name, data) {
  const out = path.join(ROOT, 'validation', name);
  fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return out;
}

const CHECKS = [];
function check(name, ok, detail) {
  CHECKS.push({ name, verdict: ok ? 'PASS' : 'FAIL',
                detail: detail === undefined ? '' : String(detail) });
  return ok;
}
function summary(extra) {
  const pass = CHECKS.filter(c => c.verdict === 'PASS').length;
  const fail = CHECKS.length - pass;
  return Object.assign({ checks: CHECKS.length, pass, fail, checks_detail: CHECKS }, extra || {});
}

module.exports = {
  ROOT, EXP, S12, THREE, CONFIG_PATH,
  freshConfig, buildScene, writeJson, check, summary, CHECKS
};
