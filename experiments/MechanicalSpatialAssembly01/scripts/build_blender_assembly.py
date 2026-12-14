"""Blender visualization builder for the stage-08 mechanical assembly.

Inputs (all produced by scripts/build_assembly.py):
  validation/assembly.json   tree + joints + base local transforms
  validation/poses.json      per-frame world poses solved from joints + reused mechanisms
  scenes/assembly_scene.json camera rig, render settings, mesh recipes

Outputs:
  blend/MechanicalSpatialAssembly01.blend
  renders/main_####.png       (with --render)

Important boundary
------------------
This script does NOT compute motion and does NOT use Blender parenting as a
mechanical constraint.  It only serialises already-solved world poses into
keyframes so a .blend file can be reopened and read back.  The mechanical source
of truth is assembly.json + joints + the reused mechanism modules.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
REPO = STAGE.parents[1]
STAGE06_BUILDER = (REPO / "experiments" / "MechanicalSceneAutoAssembly01"
                   / "scripts" / "build_scene.py")


def load_stage06_recipes():
    """Reuse the existing mesh recipes; do not duplicate geometry code."""
    if not STAGE06_BUILDER.exists():
        raise SystemExit(f"stage-06 builder not found: {STAGE06_BUILDER}")
    spec = importlib.util.spec_from_file_location("stage06_builder", STAGE06_BUILDER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.recipe_mesh, module.material


RECIPE_MESH, MATERIAL_FN = load_stage06_recipes()

MAT_BY_PART = {
    "BasePlate": "frame", "Table": "frame",
    "BearingBlockDriver": "dark", "BearingBlockDriven": "dark", "GuideRail": "dark",
    "Motor": "dark", "GearDriver": "steel", "GearDriven": "brass", "Shaft": "steel",
    "Crank": "accent", "ConnectingRod": "steel", "Slider": "steel",
    "Workpiece": "work", "ClampArm": "dark", "ClampPad": "accent", "CamDisc": "brass",
}


def add_camera(name, location, target, lens=50.0):
    data = bpy.data.cameras.new(name)
    data.lens = float(lens)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(location)
    direction = Vector(target) - obj.location
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = direction.to_track_quat("-Z", "Y")
    return obj


def make_part_object(name, node, joints, collection):
    recipe = node["mesh"]
    verts, faces = RECIPE_MESH(recipe["recipe"], recipe.get("params", {}))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.data.materials.append(MATERIAL_FN(MAT_BY_PART.get(name, "steel")))
    obj.rotation_mode = "QUATERNION"

    # Provenance metadata.  These are labels only - no Blender parenting.
    obj["assembly_id"] = name
    obj["assembly_kind"] = node["kind"]
    obj["assembly_local_transform"] = json.dumps(node["local_transform"])
    obj["assembly_mesh_recipe"] = recipe["recipe"]
    obj["joint_ids"] = ",".join(j["id"] for j in joints if j.get("child") == name)
    return obj


def build_collections(assembly, joints):
    scene = bpy.context.scene
    root = assembly["assembly"]
    parts = {}

    def create_node(node, parent_col):
        kind = node["kind"]
        if kind in ("assembly", "subassembly"):
            col = bpy.data.collections.new(node["id"])
            parent_col.children.link(col)
            target = col
        else:
            target = parent_col
        for child in node.get("children", []):
            create_node(child, target)
        if kind == "part":
            parts[node["id"]] = make_part_object(node["id"], node, joints, parent_col)

    machine_col = bpy.data.collections.new(root["id"])
    scene.collection.children.link(machine_col)
    for child in root.get("children", []):
        create_node(child, machine_col)
    return parts


def apply_pose(obj, pose, previous):
    p = pose["position"]
    x, y, z, w = pose["quaternion"]
    q = Quaternion((w, x, y, z)).normalized()
    if previous is not None and previous.dot(q) < 0.0:
        q = Quaternion((-q.w, -q.x, -q.y, -q.z))
    obj.location = Vector(p)
    obj.rotation_quaternion = q
    return q


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--render", action="store_true")
    parser.add_argument("--blend-name", default="MechanicalSpatialAssembly01")
    args = parser.parse_args(argv)

    scene_cfg = json.loads((STAGE / "scenes" / "assembly_scene.json").read_text(encoding="utf-8"))
    assembly = json.loads((STAGE / "validation" / "assembly.json").read_text(encoding="utf-8"))
    motion = json.loads((STAGE / "validation" / "poses.json").read_text(encoding="utf-8"))
    joints = assembly.get("joints", [])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = int(scene_cfg["output"]["resolution"][0])
    scene.render.resolution_y = int(scene_cfg["output"]["resolution"][1])
    scene.render.resolution_percentage = 100
    scene.render.fps = int(scene_cfg["fps"])
    scene.render.image_settings.file_format = "PNG"
    scene.frame_start = 1
    scene.frame_end = int(scene_cfg["output"]["frames"])
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = "BOTH"
    scene.display.shading.show_shadows = True
    scene.display.render_aa = "8"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("World")
    world.color = (0.86, 0.87, 0.89)
    scene.world = world

    parts = build_collections(assembly, joints)

    cams = {}
    for cfg in scene_cfg["camera_rig"]:
        cams[cfg["name"]] = add_camera(cfg["name"], cfg["location"], cfg["target"],
                                       cfg.get("lens", 50.0))
    main_cam = next((cams[c["name"]] for c in scene_cfg["camera_rig"] if c.get("main")),
                    next(iter(cams.values())))
    scene.camera = main_cam

    previous = {}
    for frame_doc in motion["frames"]:
        frame_no = int(frame_doc["frame"])
        for name, obj in parts.items():
            pose = frame_doc["poses"][name]
            previous[name] = apply_pose(obj, pose, previous.get(name))
            obj.keyframe_insert("location", frame=frame_no)
            obj.keyframe_insert("rotation_quaternion", frame=frame_no)

    # Solver poses are already sampled on every frame; do not smooth between them.
    for action in bpy.data.actions:
        for curve in action.fcurves:
            for key in curve.keyframe_points:
                key.interpolation = "LINEAR"

    scene["assembly_source"] = "validation/assembly.json"
    scene["pose_source"] = "validation/poses.json (joints + reused mechanisms)"
    scene["unit"] = "m"
    scene["mechanical_parenting_used"] = False
    scene.frame_set(1)

    out_blend = STAGE / "blend" / f"{args.blend_name}.blend"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))

    result = {
        "blend": str(out_blend),
        "part_objects": len(parts),
        "collections": [c.name for c in bpy.data.collections],
        "frames": scene.frame_end,
        "resolution": [scene.render.resolution_x, scene.render.resolution_y],
        "mechanical_parenting_used": False,
        "note": "Keyframes are a serialisation of solved poses; they are not the motion source.",
    }
    print("[build_blender_assembly] " + json.dumps(result, ensure_ascii=False))

    if args.render:
        render_dir = STAGE / "renders"
        render_dir.mkdir(parents=True, exist_ok=True)
        for frame_no in range(scene.frame_start, scene.frame_end + 1):
            scene.frame_set(frame_no)
            scene.render.filepath = str(render_dir / f"main_{frame_no:04d}.png")
            bpy.ops.render.render(write_still=True)
        print(f"[build_blender_assembly] rendered {scene.frame_end} frames")


if __name__ == "__main__":
    main()
