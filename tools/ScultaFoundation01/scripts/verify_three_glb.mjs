// Validate Sculta GLBs with three.js r160 GLTFLoader in Node (no DOM/WebGL render).
// Usage: node scripts/verify_three_glb.mjs <models_dir> <out_json>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "../.sculta-env/node_modules/three/build/three.module.js";
import { GLTFLoader } from "../.sculta-env/node_modules/three/examples/jsm/loaders/GLTFLoader.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const modelsDir = process.argv[2] ?? path.join(root, "models");
const outJson = process.argv[3] ?? path.join(root, "evidence/raw/three_glb_import.json");

// GLTFLoader's parse() path may touch these browser globals even for untextured geometry.
if (!globalThis.ProgressEvent) globalThis.ProgressEvent = class ProgressEvent { constructor(type) { this.type = type; } };

const loader = new GLTFLoader();
const results = { three_revision: THREE.REVISION, node: process.version, files: {} };

for (const name of fs.readdirSync(modelsDir).sort()) {
  if (!name.endsWith(".glb") || name.endsWith("_v1_warn.glb")) continue;
  const buf = fs.readFileSync(path.join(modelsDir, name));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  try {
    const gltf = await new Promise((resolve, reject) => loader.parse(ab, "", resolve, reject));
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const size = new THREE.Vector3(); box.getSize(size);
    let meshes = 0, tris = 0;
    const names = []; const materials = [];
    gltf.scene.traverse((o) => {
      if (o.isMesh) {
        meshes++; names.push(o.name);
        const g = o.geometry;
        tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) materials.push({ name: m.name, type: m.type, color_hex: m.color ? m.color.getHexString() : null, metalness: m.metalness, roughness: m.roughness });
      }
    });
    results.files[name] = {
      ok: true, scene_children: gltf.scene.children.length, mesh_count: meshes, mesh_names: names,
      triangles: tris, bbox_min: box.min.toArray().map((v) => +v.toFixed(4)), bbox_max: box.max.toArray().map((v) => +v.toFixed(4)),
      size_threejs_xyz_m: size.toArray().map((v) => +v.toFixed(4)), materials,
      animations: gltf.animations.length, cameras: gltf.cameras.length,
    };
  } catch (err) {
    results.files[name] = { ok: false, error: String(err && err.stack || err) };
  }
}
fs.writeFileSync(outJson, JSON.stringify(results, null, 2));
console.log("THREE_GLB_VERIFY_DONE", outJson);