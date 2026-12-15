/* Reused, read-only Stage 11/13/14 modules for Stage 15 (Node side).
 *
 * Stage 15 adds no physics engine code: the Rapier adapter layer, the Three.js one-way adapter,
 * the feeder bridge, the Stage 13 data loader, the Stage 11 Geneva data and the Stage 13 scene
 * config are all required from their archived locations. Nothing under those directories is written.
 *
 * The browser scene loads the same modules through <script> tags, so this file is Node-only.
 */
'use strict';

const path = require('path');
const fs = require('fs');

const EXPERIMENTS = path.resolve(__dirname, '../../..');            // <repo>/experiments
const STAGE14 = path.join(EXPERIMENTS, 'MechanicalPhysicsInteraction01');
const STAGE13 = path.join(EXPERIMENTS, 'MechanicalMultiMechanismScene01');

function req(p) {
  if (!fs.existsSync(p)) {
    throw new Error('REUSE_MISSING: ' + p + ' (run npm install in experiments/MechanicalPhysicsInteraction01 and check the archive)');
  }
  return require(p);
}

function rapier() {
  // Prefer this experiment's own install (package.json declares the same version), fall back to
  // the archived Stage 14 install so a partial setup still runs.
  const local = path.resolve(__dirname, '../../node_modules/@dimforge/rapier3d-compat');
  if (fs.existsSync(local)) return require(local);
  return req(path.join(STAGE14, 'node_modules/@dimforge/rapier3d-compat'));
}

function deps() {
  return {
    PhysicsWorldManager: req(path.join(STAGE14, 'src/physics/physics_world_manager.js')).PhysicsWorldManager,
    PhysicsFrameDriver: req(path.join(STAGE14, 'src/physics/physics_frame_driver.js')).PhysicsFrameDriver,
    PhysicsBodyRegistry: req(path.join(STAGE14, 'src/physics/physics_body_registry.js')).PhysicsBodyRegistry,
    PhysicsEventCollector: req(path.join(STAGE14, 'src/physics/physics_event_collector.js')).PhysicsEventCollector,
    PhysicsSnapshotManager: req(path.join(STAGE14, 'src/physics/physics_snapshot_manager.js')).PhysicsSnapshotManager,
    PhysicsThreeAdapter: req(path.join(STAGE14, 'src/adapters/physics_three_adapter.js')).PhysicsThreeAdapter,
    FeederKinematicBridge: req(path.join(STAGE14, 'src/adapters/feeder_kinematic_bridge.js')).FeederKinematicBridge,
    ContactGeometry: req(path.join(STAGE14, 'src/physics/contact_geometry.js')),
    Constants: req(path.join(STAGE14, 'src/physics/constants.js')),
    GenevaKinematicBridge: require('../../src/adapters/geneva_kinematic_bridge.js').GenevaKinematicBridge,
    Stage13Loader: req(path.join(STAGE14, 'src/util/stage13_loader.js'))
  };
}

function data() {
  const L = deps().Stage13Loader;
  return {
    feeder: L.loadFeederData(),
    geneva: L.loadGenevaData(),
    sceneConfig: L.loadSceneConfig()
  };
}

/** Machine-readable provenance of every reused artefact (paths + versions). */
function provenance() {
  return {
    stage13_dir: path.relative(EXPERIMENTS, STAGE13).replace(/\\/g, '/'),
    stage14_dir: path.relative(EXPERIMENTS, STAGE14).replace(/\\/g, '/'),
    stage11_geneva_data: 'MechanicalAnimationGeneralization01/scene/geneva_data.js',
    feeder_data: path.relative(EXPERIMENTS, path.join(STAGE13, 'scene/feeder_data.js')).replace(/\\/g, '/'),
    scene_config: path.relative(EXPERIMENTS, path.join(STAGE13, 'config/scene_config.js')).replace(/\\/g, '/'),
    physics_adapter_written_by_stage15: false,
    kinematics_reimplemented: false,
    rapier_version: '0.21.0 (@dimforge/rapier3d-compat)'
  };
}

module.exports = { deps, data, rapier, provenance, paths: { EXPERIMENTS, STAGE13, STAGE14 } };