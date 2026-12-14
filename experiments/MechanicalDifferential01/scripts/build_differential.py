"""Build the open-differential Blender scene and optionally render 96 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import DifferentialSpec, OpenDifferential, build_differential  # noqa: E402

SPEC = DifferentialSpec(module_m=0.020, side_teeth=16, planet_teeth=16, segments=72)
CARRIER_TURNS = 2.0
RELATIVE_FRACTION = -0.5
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
    asm = build_differential(SPEC)
    side_mat = material("side_gear_blue", (0.16, 0.40, 0.72), 0.35)
    planet_mat = material("planet_orange", (0.90, 0.48, 0.08), 0.20)
    planet_bot_mat = material("planet_teal", (0.10, 0.55, 0.46), 0.20)
    frame_mat = material("carrier_grey", (0.46, 0.48, 0.52), 0.55)
    shaft_mat = material("shaft_grey", (0.60, 0.62, 0.66), 0.50)
    marker = material("marker_red", (0.92, 0.04, 0.03), 0.0)
    floor_mat = material("floor", (0.07, 0.08, 0.10), 0.0, 0.85)

    carrier = bpy.data.objects.new("carrier_root", None)
    bpy.context.collection.objects.link(carrier)
    left = bpy.data.objects.new("left_root", None)
    bpy.context.collection.objects.link(left)
    right = bpy.data.objects.new("right_root", None)
    bpy.context.collection.objects.link(right)
    planet_top = bpy.data.objects.new("planet_top_root", None)
    planet_top.parent = carrier
    bpy.context.collection.objects.link(planet_top)
    planet_bot = bpy.data.objects.new("planet_bottom_root", None)
    planet_bot.parent = carrier
    bpy.context.collection.objects.link(planet_bot)

    mesh_object("carrier_frame", asm.carrier, frame_mat).parent = carrier
    mesh_object("cross_pin", asm.cross_pin, shaft_mat).parent = carrier
    mesh_object("right_side_gear", asm.right_side, side_mat, smooth=False).parent = right
    mesh_object("left_side_gear", asm.left_side, side_mat, smooth=False).parent = left
    mesh_object("top_planet", asm.top_planet, planet_mat, smooth=False).parent = planet_top
    mesh_object("bottom_planet", asm.bottom_planet, planet_bot_mat, smooth=False).parent = planet_bot
    mesh_object("right_shaft", asm.right_shaft, shaft_mat).parent = right
    mesh_object("left_shaft", asm.left_shaft, shaft_mat).parent = left

    # Markers on output gears and planet rims.
    for name, loc, parent in (
        ("right_marker", (0.162, 0.0, 0.172), right),
        ("left_marker", (-0.162, 0.0, 0.172), left),
        ("top_marker", (0.130, 0.0, 0.168), planet_top),
        ("bottom_marker", (0.130, 0.0, -0.168), planet_bot),
    ):
        bpy.ops.mesh.primitive_cube_add(size=0.020, location=loc)
        obj = bpy.context.active_object
        obj.name = name
        obj.data.materials.append(marker)
        obj.parent = parent

    # Carrier spoke marker so carrier rotation is visible.
    bpy.ops.mesh.primitive_cube_add(size=0.022, location=(0.255, 0.0, 0.305))
    cm = bpy.context.active_object
    cm.name = "carrier_marker"
    cm.data.materials.append(marker)
    cm.parent = carrier

    bpy.ops.mesh.primitive_plane_add(size=0.95, location=(0.0, 0.0, -0.36))
    floor = bpy.context.active_object
    floor.name = "floor"
    floor.data.materials.append(floor_mat)

    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.78, -0.95, 0.52)
    cam_data.lens = 46
    look_at(cam, (0.0, 0.0, 0.0))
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
    scene.world.color = (0.030, 0.035, 0.045)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(ROOT / "renders" / "frames" / "diff_")

    # Carrier 2 turns; left 1 turn, right 3 turns; planet relative spin 1 turn.
    pair = OpenDifferential(SPEC, omega_carrier_rad_s=CARRIER_TURNS * 2.0 * math.pi / (FRAMES / FPS),
                            relative_fraction=RELATIVE_FRACTION)
    for frame in (1, FRAMES):
        t = (frame - 1) / FPS
        s = pair.sample(t)
        carrier.rotation_euler = (s.theta_carrier_rad, 0.0, 0.0)
        carrier.keyframe_insert(data_path="rotation_euler", frame=frame)
        left.rotation_euler = (s.theta_left_rad, 0.0, 0.0)
        left.keyframe_insert(data_path="rotation_euler", frame=frame)
        right.rotation_euler = (s.theta_right_rad, 0.0, 0.0)
        right.keyframe_insert(data_path="rotation_euler", frame=frame)
        planet_top.rotation_euler = (0.0, 0.0, s.theta_planet_rad)
        planet_top.keyframe_insert(data_path="rotation_euler", frame=frame)
        planet_bot.rotation_euler = (0.0, 0.0, s.theta_planet_rad)
        planet_bot.keyframe_insert(data_path="rotation_euler", frame=frame)
    for obj in (carrier, left, right, planet_top, planet_bot):
        if obj.animation_data and obj.animation_data.action:
            for fc in obj.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalDifferential01.blend"))

    samples = []
    for frame in (1, 24, 48, 72, 96):
        scene.frame_set(frame)
        t = (frame - 1) / FPS
        exp = pair.sample(t)
        samples.append({
            "frame": frame, "t_s": t,
            "carrier_theta_deg": math.degrees(carrier.rotation_euler[0]),
            "left_theta_deg": math.degrees(left.rotation_euler[0]),
            "right_theta_deg": math.degrees(right.rotation_euler[0]),
            "planet_theta_deg": math.degrees(planet_top.rotation_euler[2]),
            "expected_carrier_deg": math.degrees(exp.theta_carrier_rad),
            "expected_left_deg": math.degrees(exp.theta_left_rad),
            "expected_right_deg": math.degrees(exp.theta_right_rad),
            "expected_planet_deg": math.degrees(exp.theta_planet_rad),
            "residual_deg": abs(math.degrees(left.rotation_euler[0] + right.rotation_euler[0]
                                              - 2.0 * carrier.rotation_euler[0])
                                - math.degrees(exp.theta_left_rad + exp.theta_right_rad
                                               - 2.0 * exp.theta_carrier_rad)),
        })
    summary = {
        "spec": {"m": SPEC.module_m, "side_teeth": SPEC.side_teeth,
                 "planet_teeth": SPEC.planet_teeth,
                 "side_cone_distance_m": SPEC.side_cone_distance_m,
                 "planet_cone_distance_m": SPEC.planet_cone_distance_m,
                 "carrier_radius_m": SPEC.carrier_radius_m,
                 "cone_angle_deg": SPEC.cone_angle_deg},
        "operating_case": "B_left_turn" if RELATIVE_FRACTION < 0 else "C_right_turn",
        "relative_fraction": RELATIVE_FRACTION,
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS,
        "carrier_turns": CARRIER_TURNS,
        "left_turns": CARRIER_TURNS * (1.0 + RELATIVE_FRACTION),
        "right_turns": CARRIER_TURNS * (1.0 - RELATIVE_FRACTION),
        "planet_turns_relative": -RELATIVE_FRACTION * CARRIER_TURNS,
        "max_residual_deg": max(s["residual_deg"] for s in samples),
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
