"""Import Sculta-exported GLBs into Blender headless and record geometry facts.

Usage:
  blender -b --factory-startup --python scripts/verify_blender_glb.py -- <glb_dir> <out_json>
"""
import json
import os
import sys

import bmesh
import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
glb_dir, out_json = argv[0], argv[1]

results = {"blender_version": bpy.app.version_string, "files": {}}

for name in sorted(os.listdir(glb_dir)):
    if not name.lower().endswith(".glb") or name.endswith("_v1_warn.glb"):
        continue
    path = os.path.join(glb_dir, name)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.import_scene.gltf(filepath=path)
    except Exception as exc:  # noqa: BLE001
        results["files"][name] = {"error": repr(exc)}
        continue

    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    info = {
        "bytes": os.path.getsize(path),
        "mesh_objects": len(objs),
        "object_names": [o.name for o in objs],
        "materials": sorted({m.name for o in objs for m in o.data.materials if m}),
        "objects": [],
    }
    all_min = [float("inf")] * 3
    all_max = [float("-inf")] * 3
    for o in objs:
        mw = o.matrix_world
        corners = [mw @ v.co for v in o.data.vertices]
        mn = [min(c[i] for c in corners) for i in range(3)]
        mx = [max(c[i] for c in corners) for i in range(3)]
        for i in range(3):
            all_min[i] = min(all_min[i], mn[i])
            all_max[i] = max(all_max[i], mx[i])
        bm = bmesh.new()
        bm.from_mesh(o.data)
        non_manifold_edges = sum(1 for e in bm.edges if not e.is_manifold)
        boundary_edges = sum(1 for e in bm.edges if e.is_boundary)
        # glTF stores split vertices per normal/UV seam; weld coincident vertices
        # before judging topological watertightness.
        welded = bmesh.new()
        welded.from_mesh(o.data)
        bmesh.ops.remove_doubles(welded, verts=welded.verts, dist=1e-6)
        welded_non_manifold = sum(1 for e in welded.edges if not e.is_manifold)
        welded_boundary = sum(1 for e in welded.edges if e.is_boundary)
        welded_verts = len(welded.verts)
        welded_faces = len(welded.faces)
        welded_volume = abs(welded.calc_volume(signed=False))
        bm.free()
        welded.free()
        info["objects"].append({
            "name": o.name,
            "dimensions_blender_xyz": [round(v, 4) for v in o.dimensions],
            "world_min": [round(v, 4) for v in mn],
            "world_max": [round(v, 4) for v in mx],
            "verts": len(o.data.vertices),
            "polygons": len(o.data.polygons),
            "triangles": sum(len(p.vertices) - 2 for p in o.data.polygons),
            "non_manifold_edges_raw_import": non_manifold_edges,
            "boundary_edges_raw_import": boundary_edges,
            "after_weld_1e-6": {
                "verts": welded_verts,
                "faces": welded_faces,
                "non_manifold_edges": welded_non_manifold,
                "boundary_edges": welded_boundary,
                "volume_blender_units_cubed": round(welded_volume, 9),
            },
        })
    info["scene_bbox_min"] = [round(v, 4) for v in all_min]
    info["scene_bbox_max"] = [round(v, 4) for v in all_max]
    info["scene_size_blender_xyz"] = [round(all_max[i] - all_min[i], 4) for i in range(3)]
    results["files"][name] = info

with open(out_json, "w", encoding="utf-8") as fh:
    json.dump(results, fh, indent=2, ensure_ascii=False)

print("BLENDER_GLB_VERIFY_DONE", out_json)