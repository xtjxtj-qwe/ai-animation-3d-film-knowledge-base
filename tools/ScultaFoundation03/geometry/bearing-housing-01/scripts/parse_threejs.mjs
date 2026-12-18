#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02 - real Three.js 0.160 GLTFLoader parse.
// Uses the same isolated env validated in EXEC-04 / local-exec-01 / flange-01.
// PARSE ONLY, not WebGL rendering. webgl_render is always NOT_TESTED.
// FIX-01-B: Three.js must be exactly 0.160.0; mismatch => status=FAIL,
//           non-zero exit, with required_version and actual version recorded.
// Exit 0 = parse succeeded with >=1 mesh; 1 = failure; 2 = version mismatch.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TASK, '../../../..');
const ENV = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env');
const GLB = process.env.GLB_PATH || path.join(TASK, 'evidence/raw/sculta/bearing_housing.glb');
const OUT = process.env.OUT_PATH || path.join(TASK, 'evidence/threejs_parse.json');
const THREE = path.join(ENV, 'node_modules/three');
const GLTF_LOADER = pathToFileURL(path.join(THREE, 'examples/jsm/loaders/GLTFLoader.js')).href;
const THREE_CORE = pathToFileURL(path.join(THREE, 'build/three.module.js')).href;

const REQUIRED_VERSION = '0.160.0';
const versionMatches = (v) => {
  if (typeof v !== 'string') return false;
  const m = v.trim().match(/^(\d+\.\d+\.\d+)/);
  return !!m && m[1] === REQUIRED_VERSION;
};

const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02',
  tool: 'parse_threejs.mjs',
  fix: 'FIX-01',
  glb_path: 'evidence/raw/sculta/bearing_housing.glb',
  required_version: REQUIRED_VERSION,
  status: 'RUNNING',
  three_version: null,
  version_ok: false,
  parse_success: false,
  webgl_render: 'NOT_TESTED',
};
let exitCode = 0;

try {
  const threePkg = JSON.parse(fs.readFileSync(path.join(THREE, 'package.json'), 'utf8'));
  result.three_version = threePkg.version;
  result.version_ok = versionMatches(threePkg.version);
  if (!result.version_ok) {
    // FIX-01-B: stop before parse; never overwrite FAIL with PASS.
    result.status = 'FAIL';
    result.error = 'Three.js version mismatch: required ' + REQUIRED_VERSION + ', got ' + threePkg.version;
    exitCode = 2;
    throw new Error('THREE_VERSION_MISMATCH');
  }
  const { GLTFLoader } = await import(GLTF_LOADER);
  const THREEmod = await import(THREE_CORE);
  if (!fs.existsSync(GLB)) throw new Error('GLB not found: ' + GLB);
  const buf = fs.readFileSync(GLB);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await new Promise((resolve, reject) => {
    new GLTFLoader().parse(ab, '', resolve, reject);
  });
  result.parse_success = true;
  const meshes = [];
  gltf.scene.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry;
      meshes.push({
        name: o.name || '(unnamed)',
        vertices: g.attributes.position ? g.attributes.position.count : 0,
        triangles: g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0),
      });
    }
  });
  const box = new THREEmod.Box3().setFromObject(gltf.scene);
  result.meshes = meshes;
  result.mesh_count = meshes.length;
  result.scene_bbox = {
    min: [box.min.x, box.min.y, box.min.z],
    max: [box.max.x, box.max.y, box.max.z],
  };
  result.warnings = [];
  result.status = meshes.length >= 1 ? 'PASS' : 'FAIL';
  if (meshes.length < 1) exitCode = 1;
  result.note = 'GLTFLoader.parse succeeded. WebGL rendering NOT executed; parse != render.';
} catch (e) {
  result.status = 'FAIL';
  if (result.version_ok) {
    // Genuine parse failure only; keep the version-mismatch report intact.
    result.error = String(e && e.message ? e.message : e);
    result.stack = e && e.stack ? e.stack : null;
    exitCode = 1;
  }
  // version_ok===false => error + exitCode=2 already set above; do not overwrite.
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ status: result.status, three: result.three_version, meshes: result.mesh_count, webgl: result.webgl_render }));
process.exit(exitCode);
