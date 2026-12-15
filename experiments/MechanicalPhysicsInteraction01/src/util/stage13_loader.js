/* Node-only data loading helpers (Stage 14 tests/experiments).
 * Loads UMD browser data/config files from Stage 13 without modifying them.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO_ROOT = path.resolve(__dirname, '../../../..');
const STAGE13 = path.join(REPO_ROOT, 'experiments', 'MechanicalMultiMechanismScene01');

function loadBrowserGlobal(file, globalName) {
  const code = fs.readFileSync(file, 'utf8');
  const sandbox = { window: {}, console: console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: file });
  if (globalName) {
    return sandbox[globalName] || (sandbox.window && sandbox.window[globalName]);
  }
  return sandbox;
}

function loadFeederData() {
  return loadBrowserGlobal(path.join(STAGE13, 'scene', 'feeder_data.js'), 'FEEDER_DATA');
}

function loadGenevaData() {
  const f = path.join(REPO_ROOT,
    'experiments', 'MechanicalAnimationGeneralization01', 'scene', 'geneva_data.js');
  return loadBrowserGlobal(f, 'GENEVA_DATA');
}

function loadSceneConfig() {
  // UMD detects module.exports? In vm there is no module, so it attaches to globalThis.
  const ctx = loadBrowserGlobal(path.join(STAGE13, 'config', 'scene_config.js'), null);
  return ctx.MULTI_SCENE_CONFIG || (ctx.window && ctx.window.MULTI_SCENE_CONFIG);
}

function loadStage13Module(relPath, globalName) {
  const file = path.join(STAGE13, relPath);
  const mod = require(file); // UMD: module.exports in Node
  return mod;
}

module.exports = {
  REPO_ROOT,
  STAGE13,
  loadBrowserGlobal,
  loadFeederData,
  loadGenevaData,
  loadSceneConfig,
  loadStage13Module
};
