#!/usr/bin/env node
// TASK-DOUBAO-WORK-01: Verify local Three.js + GLTFLoader can import the probe GLB.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const repoRoot = path.resolve(process.argv[2] || '.');
const glbPath = path.join(repoRoot, 'tools/DoubaoWorkFoundation01/evidence/minimal_tests/geometry_probe/probe_model.glb');
const outPath = path.join(repoRoot, 'tools/DoubaoWorkFoundation01/evidence/environment/three_probe_glb_check.json');
const threeDir = path.join(repoRoot, 'tools/ScultaFoundation01/.sculta-env/node_modules/three');
if (!globalThis.ProgressEvent) globalThis.ProgressEvent = class ProgressEvent { constructor(type) { this.type = type; } };
const THREE = await import(pathToFileURL(path.join(threeDir, 'build/three.module.js')).href);
const { GLTFLoader } = await import(pathToFileURL(path.join(threeDir, 'examples/jsm/loaders/GLTFLoader.js')).href);
const buf = fs.readFileSync(glbPath);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const loader = new GLTFLoader();
const gltf = await new Promise((resolve, reject) => loader.parse(ab, '', resolve, reject));
const box = new THREE.Box3().setFromObject(gltf.scene);
const size = new THREE.Vector3(); box.getSize(size);
const meshes = [];
gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o.name || '(unnamed)'); });
const result = {
  probe_id: 'three_gltf_loader_probe',
  privacy_redaction: 'REDACTED_FOR_PRIVACY: glb_path is repository-relative; local absolute paths are not written.',
  generated_at_utc: new Date().toISOString(),
  glb_path: 'tools/DoubaoWorkFoundation01/evidence/minimal_tests/geometry_probe/probe_model.glb',
  three_revision: THREE.REVISION,
  glb_bytes: buf.length,
  mesh_count: meshes.length,
  mesh_names: meshes,
  scene_size_m: size.toArray().map((v) => +v.toFixed(6)),
  ok: meshes.length === 1,
};
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
process.exit(result.ok ? 0 : 1);