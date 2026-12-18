#!/usr/bin/env node
/**
 * Stage D part 6: real Three.js 0.160.0 GLTFLoader parse of the user-generated GLB.
 * Uses the SCULTA isolated env three@0.160.0. Parse only (NOT WebGL render).
 * Usage (from SCULTA env dir or with absolute import path):
 *   node scripts/parse_threejs.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TASK, '../../../..'); // task -> agent_execution -> ScultaFoundation02 -> tools -> repo root
const ENV = path.join(ROOT, 'tools/ScultaFoundation01/.sculta-env');
const THREE = path.join(ENV, 'node_modules/three');
const THREE_VER = JSON.parse(fs.readFileSync(path.join(THREE, 'package.json'), 'utf8')).version;
const GLB = path.join(TASK, 'output/flange_model.glb');

const { GLTFLoader } = await import(pathToFileURL(path.join(THREE, 'examples/jsm/loaders/GLTFLoader.js')).href);

const buf = fs.readFileSync(GLB);
const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();
const warnings = [];
const result = { task: 'TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01', stage: 'D - Three.js GLTFLoader parse (NOT render)', three_version: THREE_VER, glb_path: 'output/flange_model.glb', parse: 'GLTFLoader.parse(arrayBuffer)' };
try {
  const gltf = await new Promise((resolve, reject) => loader.parse(arrayBuffer, '', resolve, reject));
  result.parse_success = true;
  const scene = gltf.scene;
  let meshCount = 0, vertexCount = 0, triangleCount = 0;
  const meshes = [];
  scene.traverse((o) => {
    if (o.isMesh) {
      meshCount++;
      const g = o.geometry;
      const pos = g.getAttribute('position');
      if (pos) { vertexCount += pos.count; triangleCount += g.index ? g.index.count / 3 : pos.count / 3; g.computeBoundingBox(); }
      meshes.push({ name: o.name, vertices: pos ? pos.count : 0, material: o.material && o.material.name });
    }
  });
  result.mesh_count = meshCount;
  result.vertex_count = vertexCount;
  result.triangle_count = triangleCount;
  result.meshes = meshes;
  result.animations = gltf.animations ? gltf.animations.length : 0;
  result.warnings = warnings;
  result.bbox = { note: 'glTF Y-up; sizes in meters', gltf_yup: true };
} catch (e) {
  result.parse_success = false;
  result.error = String(e && e.message || e);
  result.warnings = warnings;
}
result.webgl_render = 'NOT_TESTED (parse only; no browser/canvas used)';
console.log(JSON.stringify(result, null, 2));
fs.mkdirSync(path.join(TASK, 'evidence/threejs'), { recursive: true });
fs.writeFileSync(path.join(TASK, 'evidence/threejs/parse_result.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
process.exit(result.parse_success ? 0 : 1);
