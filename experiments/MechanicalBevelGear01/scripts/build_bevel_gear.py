"""Build the straight bevel gear Blender scene and optionally render 96 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import BevelPair, BevelSpec, build_bevel_pair  # noqa: E402

SPEC = BevelSpec(module_m=0.02, pinion_teeth=20, wheel_teeth=40, segments=72)
PINION_TURNS = 2.0
FPS = 24
FRAMES = 96


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.materials):
        for item in list(collection):
            if item.users == 0:
                collection.remove(item)


def material(name, color, metallic=0.0, roughness=0.45):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1.0)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return m


def mesh_object(name, md, mat, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(md.vertices, [], md.faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = smooth
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build() -> None:
    clear_scene()
    asm = build_bevel_pair(SPEC)
    pinion_mat = material("pinion_steel", (0.16, 0.40, 0.72), 0.35)
    wheel_mat = material("wheel_bronze", (0.78, 0.42, 0.10), 0.25)
    shaft_mat = material("shaft_grey", (0.48, 0.50, 0.54), 0.5)
    marker = material("marker_red", (0.92, 0.05, 0.03), 0.0)
    floor_mat = material("floor", (0.08, 0.09, 0.11), 0.0, 0.85)

    pinion_root = bpy.data.objects.new("pinion_root", None)
    pinion_root.location = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(pinion_root)
    wheel_root = bpy.data.objects.new("wheel_root", None)
    wheel_root.location = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(wheel_root)

    mesh_object("pinion_gear", asm.pinion, pinion_mat, smooth=False).parent = pinion_root
    mesh_object("pinion_shaft", asm.pinion_shaft, shaft_mat).parent = pinion_root
    mesh_object("wheel_gear", asm.wheel, wheel_mat, smooth=False).parent = wheel_root
    mesh_object("wheel_shaft", asm.wheel_shaft, shaft_mat).parent = wheel_root

    # Markers make rotation and the 2:1 ratio visible.
    bpy.ops.mesh.primitive_cube_add(size=0.026, location=(0.39, 0.0, 0.13))
    m1 = bpy.context.active_object
    m1.name = "pinion_marker"
    m1.data.materials.append(marker)
    m1.parent = pinion_root

    bpy.ops.mesh.primitive_cube_add(size=0.018, location=(0.30, 0.0, 0.130))
    m2 = bpy.context.active_object
    m2.name = "wheel_marker"
    m2.data.materials.append(marker)
    m2.parent = wheel_root

    # Static base and two bearing posts; they do not rotate.
    bpy.ops.mesh.primitive_plane_add(size=0.80, location=(0.0, 0.0, -0.085))
    floor = bpy.context.active_object
    floor.name = "floor"
    floor.data.materials.append(floor_mat)
    for name, loc in (("base_x", (0.34, 0.0, -0.035)), ("base_z", (0.0, 0.0, 0.30))):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        post = bpy.context.active_object
        post.name = name
        post.scale = (0.040, 0.040, 0.045) if name == "base_x" else (0.045, 0.045, 0.040)
        post.data.materials.append(shaft_mat)

    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.82, -0.86, 0.02)
    cam_data.lens = 52
    look_at(cam, (0.18, 0.0, 0.19))
    bpy.context.scene.camera = cam

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = FRAMES
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_shadows = True
    scene.display.shading.show_cavity = True
    scene.display.render_aa = "8"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    scene.world.color = (0.035, 0.040, 0.050)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(ROOT / "renders" / "frames" / "bevel_")

    # Pinion +2 turns, wheel -1 turn.  The IK sign is enforced by BevelPair.
    pair = BevelPair(SPEC, omega_pinion_rad_s=PINION_TURNS * 2.0 * math.pi / (FRAMES / FPS))
    for frame in (1, FRAMES):
        t = (frame - 1) / FPS
        state = pair.sample(t)
        pinion_root.rotation_euler = (state.theta_pinion_rad, 0.0, 0.0)
        pinion_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        wheel_root.rotation_euler = (0.0, 0.0, state.theta_wheel_rad)
        wheel_root.keyframe_insert(data_path="rotation_euler", frame=frame)
    for obj in (pinion_root, wheel_root):
        if obj.animation_data and obj.animation_data.action:
            for fc in obj.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalBevelGear01_A.blend"))

    samples = []
    for frame in (1, 24, 48, 72, 96):
        scene.frame_set(frame)
        t = (frame - 1) / FPS
        exp = pair.sample(t)
        samples.append({
            "frame": frame,
            "t_s": t,
            "pinion_theta_deg": math.degrees(pinion_root.rotation_euler[0]),
            "wheel_theta_deg": math.degrees(wheel_root.rotation_euler[2]),
            "expected_pinion_theta_deg": math.degrees(exp.theta_pinion_rad),
            "expected_wheel_theta_deg": math.degrees(exp.theta_wheel_rad),
            "pinion_error_deg": abs(math.degrees(pinion_root.rotation_euler[0]) - math.degrees(exp.theta_pinion_rad)),
            "wheel_error_deg": abs(math.degrees(wheel_root.rotation_euler[2]) - math.degrees(exp.theta_wheel_rad)),
            "pinion_axis": "+X",
            "wheel_axis": "+Z",
            "shaft_angle_deg": 90.0,
        })
    summary = {
        "spec": {"m": SPEC.module_m, "z1": SPEC.pinion_teeth, "z2": SPEC.wheel_teeth,
                 "delta1_deg": SPEC.pinion_cone_angle_deg, "delta2_deg": SPEC.wheel_cone_angle_deg,
                 "cone_distance_m": SPEC.cone_distance_m, "ratio": SPEC.ratio,
                 "face_width_m": SPEC.face_width_m},
        "axes": {"pinion": "+X", "wheel": "+Z", "shaft_angle_deg": 90},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS,
        "pinion_turns": PINION_TURNS, "wheel_turns": -PINION_TURNS / SPEC.ratio,
        "max_pinion_error_deg": max(s["pinion_error_deg"] for s in samples),
        "max_wheel_error_deg": max(s["wheel_error_deg"] for s in samples),
        "samples": samples,
    }
    (ROOT / "validation" / "blender_motion.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8")


def render() -> None:
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        render()
