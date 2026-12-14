"""Blender builder for stage-9 planned cases.

Run (per case):
  blender -b --python scripts/build_blender_scene.py -- --case CASE_A --render

Inputs: validation/<CASE>_assembly.json + <CASE>_poses.json + scenes/<CASE>_scene.json
Output: blend/<CASE>.blend ; renders/<CASE>/main_####.png (with --render)

Keyframes serialise mechanism-solved world poses. Blender parenting is NOT used
as a mechanical constraint; the mechanical source of truth stays in the planner.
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
BUILDER = REPO / "experiments" / "MechanicalSceneAutoAssembly01" / "scripts" / "build_scene.py"

spec = importlib.util.spec_from_file_location("stage06_builder", BUILDER)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
RECIPE_MESH, MATERIAL = mod.recipe_mesh, mod.material

MAT_BY_PART = {
    "BasePlate": "frame", "Worktable": "frame", "GuideRail": "frame",
    "Motor": "dark", "ClampBase": "dark",
    "Crank": "accent", "ClampArm": "steel", "ConnectingRod": "steel",
    "TransferRail": "steel", "Slider": "brass", "ClampPad": "brass",
    "Workpiece": "work",
}


def make_camera(cfg):
    data = bpy.data.cameras.new(cfg["name"])
    data.lens = float(cfg.get("lens", 42.0))
    obj = bpy.data.objects.new(cfg["name"], data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(cfg["location"])
    direction = Vector(cfg["target"]) - obj.location
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = direction.to_track_quat("-Z", "Y")
    return obj


def collect_parts(node: dict, out: dict) -> None:
    if node["kind"] == "part":
        out[node["id"]] = node
    for child in node.get("children", []):
        collect_parts(child, out)


def build_objects(assembly: dict):
    parts = {}
    collect_parts(assembly["assembly"], parts)
    objects = {}
    for name, node in parts.items():
        recipe = node["mesh"]
        verts, faces = RECIPE_MESH(recipe["recipe"], recipe.get("params", {}))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
        mesh.validate()
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.data.materials.append(MATERIAL(MAT_BY_PART.get(name, "steel")))
        obj.rotation_mode = "QUATERNION"
        obj["planned_part"] = name
        obj["mesh_recipe"] = recipe["recipe"]
        obj["planning_stage"] = "09"
        objects[name] = obj
    return objects


def apply_pose(obj, entry, previous):
    x, y, z, w = entry["quaternion"]
    q = Quaternion((w, x, y, z)).normalized()
    if previous is not None and previous.dot(q) < 0:
        q = Quaternion((-q.w, -q.x, -q.y, -q.z))
    obj.location = Vector(entry["position"])
    obj.rotation_quaternion = q
    return q


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--case", required=True, choices=["CASE_A", "CASE_B"])
    parser.add_argument("--render", action="store_true")
    args = parser.parse_args(argv)

    assembly = json.loads((STAGE / "validation" / f"{args.case}_assembly.json").read_text(encoding="utf-8"))
    poses = json.loads((STAGE / "validation" / f"{args.case}_poses.json").read_text(encoding="utf-8"))
    cfg = json.loads((STAGE / "scenes" / f"{args.case}_scene.json").read_text(encoding="utf-8"))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x, scene.render.resolution_y = cfg["output"]["resolution"]
    scene.render.resolution_percentage = 100
    scene.render.fps = int(cfg["fps"])
    scene.render.image_settings.file_format = "PNG"
    scene.frame_start, scene.frame_end = 1, int(cfg["output"]["frames"])
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = "BOTH"
    scene.display.render_aa = "8"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("World")
    world.color = (0.86, 0.87, 0.89)
    scene.world = world

    objects = build_objects(assembly)
    scene.camera = make_camera(cfg["camera_rig"][0])

    previous = {}
    for frame_doc in poses["frames"]:
        f = int(frame_doc["frame"])
        for name, obj in objects.items():
            previous[name] = apply_pose(obj, frame_doc["poses"][name], previous.get(name))
            obj.keyframe_insert("location", frame=f)
            obj.keyframe_insert("rotation_quaternion", frame=f)
    for action in bpy.data.actions:
        for curve in action.fcurves:
            for key in curve.keyframe_points:
                key.interpolation = "LINEAR"

    scene["planning_case"] = args.case
    scene["pose_source"] = f"validation/{args.case}_poses.json"
    scene["assembly_source"] = f"validation/{args.case}_assembly.json"
    scene["mechanical_parenting_used"] = False
    scene["unit"] = "m"
    scene.frame_set(1)

    out_blend = STAGE / "blend" / f"{args.case}.blend"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print("[stage9_blender] " + json.dumps({
        "case": args.case, "blend": str(out_blend), "parts": len(objects),
        "frames": scene.frame_end, "resolution": [scene.render.resolution_x, scene.render.resolution_y],
    }, ensure_ascii=False))

    if args.render:
        render_dir = STAGE / "renders" / args.case
        render_dir.mkdir(parents=True, exist_ok=True)
        for f in range(scene.frame_start, scene.frame_end + 1):
            scene.frame_set(f)
            scene.render.filepath = str(render_dir / f"main_{f:04d}.png")
            bpy.ops.render.render(write_still=True)
        print(f"[stage9_blender] rendered {scene.frame_end} frames for {args.case}")


if __name__ == "__main__":
    main()
