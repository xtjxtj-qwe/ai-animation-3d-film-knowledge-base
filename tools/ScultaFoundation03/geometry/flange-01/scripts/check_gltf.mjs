#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-01 - real Three.js 0.160 GLTFLoader parse of the flange GLB.
// Uses the SAME isolated Three.js 0.160 environment validated in EXEC-04 / local-exec-01.
// This is PARSE ONLY, not WebGL rendering. Render status is reported NOT_TESTED.
// Exit 0 = parse succeeded with >=1 mesh; 1 = failure.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TASK, '../../../..'); // geometry/flange-01 -> geometry -> ScultaFoundation03 -> tools -> repo
const ENV = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env');
const GLB = process.env.GLB_PATH || path.join(TASK, 'evidence/raw/sculta/flange_model.glb');
const OUT = process.env.OUT_PATH || path.join(TASK, 'evidence/threejs_parse.json');
const THREE = path.join(ENV, 'node_modules/three');
const GLTF_LOADER = pathToFileURL(path.join(THREE, 'examples/jsm/loaders/GLTFLoader.js')).href;
const THREE_CORE = pathToFileURL(path.join(THREE, 'build/three.module.js')).href;

const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-01',
  tool: 'check_gltf.mjs',
  glb_path: 'evidence/raw/sculta/flange_model.glb',
  status: 'RUNNING',
  three_version: null,
  parse_success: false,
  webgl_render: 'NOT_TESTED',
};

let exitCode = 0;
try {
  const threePkg = JSON.parse(fs.readFileSync(path.join(THREE, 'package.json'), 'utf8'));
  result.three_version = threePkg.version;
  const { GLTFLoader } = await import(GLTF_LOADER);
  // GLTFLoader.parse needs a binary ArrayBuffer; THREE core for Box3
  const THREEmod = await import(THREE_CORE);
  if (!fs.existsSync(GLB)) throw new Error('GLB not found: ' + GLB);
  const buf = fs.readFileSync(GLB);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await new Promise((resolve, reject) => {
    new GLTFLoader().parse(ab, '', resolve, reject);
  });
  result.parse_success = true;
  const meshes = [];
  let box = new THREEmod.Box3();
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
  box.setFromObject(gltf.scene);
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
  result.error = String(e && e.message ? e.message : e);
  result.stack = e && e.stack ? e.stack : null;
  exitCode = 1;
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ status: result.status, three: result.three_version, meshes: result.mesh_count, webgl: result.webgl_render }));
process.exit(exitCode);
