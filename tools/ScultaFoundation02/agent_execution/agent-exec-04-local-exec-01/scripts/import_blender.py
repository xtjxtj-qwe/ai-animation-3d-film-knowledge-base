# Blender 4.5.10 headless GLB import verification (stage D).
# Real import via bpy.ops.import_scene.gltf; writes JSON evidence. No modeling/rebuild.
import bpy
import json
import os
import sys
import math

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out_path = argv[0] if argv else "evidence/blender/import_result.json"

# Reset to empty scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

glb = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "output", "flange_model.glb"))
result = {"blender_version": bpy.app.version_string, "glb_path": glb, "import_op": "bpy.ops.import_scene.gltf"}

try:
    bpy.ops.import_scene.gltf(filepath=glb)
    result["exit_code"] = 0
except Exception as e:
    result["exit_code"] = 1
    result["error"] = str(e)

objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
result["object_count"] = len(objs)
meshes = []
all_coords = []
for o in objs:
    me = o.data
    coords = [(o.matrix_world @ v.co) for v in me.vertices]
    all_coords.extend(coords)
    meshes.append({
        "name": o.name,
        "vertices": len(me.vertices),
        "edges": len(me.edges),
        "polygons": len(me.polygons),
        "materials": [m.name for m in me.materials if m],
    })
result["mesh_stats"] = meshes

if all_coords:
    xs = [c.x for c in all_coords]; ys = [c.y for c in all_coords]; zs = [c.z for c in all_coords]
    result["bbox"] = {
        "min": [min(xs), min(ys), min(zs)],
        "max": [max(xs), max(ys), max(zs)],
        # glTF stores meters; report both m and mm equivalent
        "size_m": [max(xs)-min(xs), max(ys)-min(ys), max(zs)-min(zs)],
        "size_mm_equiv": [(max(xs)-min(xs))*1000, (max(ys)-min(ys))*1000, (max(zs)-min(zs))*1000],
    }
    result["bbox_mm"] = result["bbox"]["size_mm_equiv"]

task_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
full = out_path if os.path.isabs(out_path) else os.path.join(task_dir, out_path)
os.makedirs(os.path.dirname(full), exist_ok=True)
with open(full, "w", encoding="utf-8") as f:
    json.dump(result, f, indent=2, ensure_ascii=False)
print("BLENDER_IMPORT_RESULT " + json.dumps(result, ensure_ascii=False))
