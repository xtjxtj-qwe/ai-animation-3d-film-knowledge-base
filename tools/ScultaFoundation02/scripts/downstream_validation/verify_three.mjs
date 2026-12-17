// TASK-SCULTA-02: Parse all six GLBs with three.js r160 GLTFLoader in Node (no WebGL render).
// Usage: node scripts/downstream_validation/verify_three.mjs <models_root> <out_json>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const phase1Three = path.resolve(root, "../ScultaFoundation01/.sculta-env/node_modules/three");
const modelsRoot = process.argv[2] ?? path.join(root, "models");
const outJson = process.argv[3] ?? path.join(root, "evidence/downstream_import/threejs_import.json");

const THREE = await import(pathToFileURL(path.join(phase1Three, "build/three.module.js")).href);
const { GLTFLoader } = await import(pathToFileURL(path.join(phase1Three, "examples/jsm/loaders/GLTFLoader.js")).href);
if (!globalThis.ProgressEvent) globalThis.ProgressEvent = class ProgressEvent { constructor(type) { this.type = type; } };
const loader = new GLTFLoader();

const results = { three_revision: THREE.REVISION, node: process.version, webgl_render_tested: false, files: {} };
const modelList = ["flange", "gearshaft", "bearing_housing"];

for (const engine of ["sculta", "blender"]) {
  for (const model of modelList) {
    const key = `${engine}/${model}`;
    const file = path.join(modelsRoot, engine, `${model}.glb`);
    if (!fs.existsSync(file)) {
      results.files[key] = { ok: false, error: "missing file" };
      continue;
    }
    const buf = fs.readFileSync(file);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    try {
      const gltf = await new Promise((resolve, reject) => loader.parse(ab, "", resolve, reject));
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3(); box.getSize(size);
      const meshes = [];
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry;
        const tris = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
        const mb = new THREE.Box3().setFromObject(o);
        const msz = new THREE.Vector3(); mb.getSize(msz);
        const wp = new THREE.Vector3(); o.getWorldPosition(wp);
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        meshes.push({
          name: o.name,
          triangles: tris,
          world_position_m: wp.toArray().map((v) => +v.toFixed(6)),
          world_size_m: msz.toArray().map((v) => +v.toFixed(6)),
          materials: mats.map((m) => ({
            name: m.name, type: m.type,
            color_hex: m.color ? m.color.getHexString() : null,
            metalness: m.metalness, roughness: m.roughness,
          })),
        });
      });
      results.files[key] = {
        ok: true,
        file_bytes: buf.length,
        mesh_count: meshes.length,
        mesh_names: meshes.map((m) => m.name),
        triangles_total: meshes.reduce((a, m) => a + m.triangles, 0),
        meshes,
        scene_bbox_min_m: box.min.toArray().map((v) => +v.toFixed(6)),
        scene_bbox_max_m: box.max.toArray().map((v) => +v.toFixed(6)),
        scene_size_m: size.toArray().map((v) => +v.toFixed(6)),
        animations: gltf.animations.length,
        cameras: gltf.cameras.length,
      };
    } catch (err) {
      results.files[key] = { ok: false, error: String((err && err.stack) || err) };
    }
  }
}
fs.mkdirSync(path.dirname(outJson), { recursive: true });
fs.writeFileSync(outJson, JSON.stringify(results, null, 2));
console.log("THREE_DOWNSTREAM_DONE", outJson);
for (const [k, v] of Object.entries(results.files)) console.log(k, v.ok ? `meshes=${v.mesh_count} tris=${v.triangles_total}` : `ERROR ${v.error}`);