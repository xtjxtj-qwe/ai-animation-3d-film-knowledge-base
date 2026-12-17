#!/usr/bin/env node
// TASK-DOUBAO-WORK-02: Three.js GLTFLoader parse check for the Agent-generated flange GLB.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(taskRoot, '../..');
const glbPath = path.join(taskRoot, 'evidence/agent/flange_model.glb');
const outPath = path.join(taskRoot, 'evidence/agent/three_gltf_check.json');
const threeDir = path.join(repoRoot, 'tools/ScultaFoundation01/.sculta-env/node_modules/three');
if (!globalThis.ProgressEvent) globalThis.ProgressEvent = class ProgressEvent { constructor(type) { this.type = type; } };

const THREE = await import(pathToFileURL(path.join(threeDir, 'build/three.module.js')).href);
const { GLTFLoader } = await import(pathToFileURL(path.join(threeDir, 'examples/jsm/loaders/GLTFLoader.js')).href);
const buf = fs.readFileSync(glbPath);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();
const gltf = await new Promise((resolve, reject) => loader.parse(ab, '', resolve, reject));
const box = new THREE.Box3().setFromObject(gltf.scene);
const size = new THREE.Vector3();
box.getSize(size);
const meshes = [];
const meshDetails = [];
gltf.scene.traverse((o) => {
  if (o.isMesh) {
    meshes.push(o.name || '(unnamed)');
    const pos = o.geometry?.getAttribute?.('position');
    const idx = o.geometry?.getIndex?.();
    meshDetails.push({
      name: o.name || '(unnamed)',
      vertices: pos ? pos.count : 0,
      triangles: idx ? idx.count / 3 : (pos ? pos.count / 3 : 0),
    });
  }
});
const sortedSizeMm = size.toArray().map((v) => +(v * 1000).toFixed(3)).sort((a, b) => a - b);
const dimsOk = sortedSizeMm.length === 3 && [12, 100, 100].every((v, i) => Math.abs(v - sortedSizeMm[i]) <= 0.05);
const result = {
  check: 'three_gltf_loader_check',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: glb_path is repository-relative; local absolute paths are not written.',
  generated_at_utc: new Date().toISOString(),
  glb_path: 'tools/DoubaoWorkFoundation02/evidence/agent/flange_model.glb',
  three_revision: THREE.REVISION,
  glb_bytes: buf.length,
  mesh_count: meshes.length,
  mesh_names: meshes,
  mesh_details: meshDetails,
  scene_size_m: size.toArray().map((v) => +v.toFixed(6)),
  sorted_size_mm: sortedSizeMm,
  expected_sorted_size_mm: [12, 100, 100],
  dimensions_match_100x100x12mm: dimsOk,
  ok: meshes.length >= 1 && dimsOk,
};
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(result));
process.exit(result.ok ? 0 : 1);