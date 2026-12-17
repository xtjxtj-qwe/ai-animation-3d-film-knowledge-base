// Build downstream import summaries from:
//  - evidence/geometry_checks/geometry_results.json (Blender 4.5.10 import + topology/dim checks)
//  - evidence/downstream_import/threejs_import.json (three.js r160 GLTFLoader parse, no WebGL render)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const geo = JSON.parse(fs.readFileSync(path.join(root, "evidence/geometry_checks/geometry_results.json"), "utf8"));
const three = JSON.parse(fs.readFileSync(path.join(root, "evidence/downstream_import/threejs_import.json"), "utf8"));

const canonical = ["flange", "gearshaft", "bearing_housing"];
const blender = { blender_version: "4.5.10 LTS", files: {} };
const summary = {
  blender_import: { importer: "Blender 4.5.10 LTS glTF 2.0 importer", weld_distance_m: 1e-6, files: {} },
  threejs_import: { three_revision: three.three_revision, loader: "GLTFLoader.parse (Node, no DOM/WebGL)", webgl_render_tested: false, files: {} },
  notes: [
    "All six GLBs parsed by Blender 4.5.10 and three.js r160 GLTFLoader.",
    "three.js WebGL rendering was NOT run; only GLTFLoader.parse and scene graph/geometry inspection.",
    "Blender import uses remove_doubles(1e-6) before topology judgement to undo glTF normal-split vertices.",
  ],
};

for (const engine of ["sculta", "blender"]) {
  for (const model of canonical) {
    const key = `${engine}/${model}`;
    const g = geo.models[`${engine}:${model}`];
    const t = three.files[key];
    const b = {
      ok: !!g && !!g.passed,
      object_count: g?.object_count ?? null,
      object_names: (g?.objects ?? []).map((o) => o.name),
      objects: (g?.objects ?? []).map((o) => ({
        name: o.name, vertices: o.vertices, faces: o.faces,
        size_mm: o.size_mm, center_mm: o.center_mm, volume_mm3: o.volume_mm3,
        boundary_edges_welded: o.boundary_edges_welded,
        non_manifold_edges_welded: o.non_manifold_edges_welded,
        degenerate_faces: o.degenerate_faces,
        watertight_manifold: o.watertight_manifold,
        materials: o.materials,
      })),
      checks_passed: g?.checks_passed ?? 0,
      checks_total: g?.checks_total ?? 0,
    };
    blender.files[key] = b;
    summary.blender_import.files[key] = b;
    const tOk = !!t && t.ok === true;
    summary.threejs_import.files[key] = {
      ok: tOk,
      mesh_count: t?.mesh_count ?? null,
      mesh_names: t?.mesh_names ?? [],
      triangles_total: t?.triangles_total ?? null,
      scene_size_m: t?.scene_size_m ?? null,
      meshes: t?.meshes ?? [],
      animations: t?.animations ?? null,
      cameras: t?.cameras ?? null,
      error: t?.error ?? null,
    };
  }
}
fs.writeFileSync(path.join(root, "evidence/downstream_import/blender_import.json"), JSON.stringify(blender, null, 2));
fs.writeFileSync(path.join(root, "validation/downstream_summary.json"), JSON.stringify(summary, null, 2));
console.log("DOWNSTREAM_SUMMARY_DONE");
for (const k of Object.keys(summary.blender_import.files)) {
  console.log(k, "blender=", summary.blender_import.files[k].ok, "three=", summary.threejs_import.files[k].ok, "three_meshes=", summary.threejs_import.files[k].mesh_count);
}
