"""Build the worm-gear Blender scene and optionally render 96 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import WormSpec, build_worm_assembly  # noqa: E402

SPEC = WormSpec(
    pitch_m=0.012, starts=2, worm_diameter_m=0.022,
    worm_length_m=0.120, wheel_teeth=40,
    wheel_radius_m=0.075, wheel_width_m=0.020, segments=64,
)
TURNS = 4.0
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


def mesh_object(name, md, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(md.vertices, [], md.faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for p in mesh.polygons:
        p.use_smooth = True
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build() -> None:
    clear_scene()
    asm = build_worm_assembly(SPEC)
    steel = material("worm_steel", (0.40, 0.44, 0.50), 0.4)
    thread = material("worm_thread", (0.10, 0.38, 0.78), 0.2)
    wheel = material("wheel_body", (0.55, 0.22, 0.06), 0.1)
    tooth = material("wheel_teeth", (0.92, 0.55, 0.10), 0.0)
    marker = material("marker_red", (0.92, 0.06, 0.04), 0.0)
    floor_mat = material("floor", (0.09, 0.10, 0.12), 0.0, 0.8)

    worm_root = bpy.data.objects.new("worm_root", None)
    worm_root.location = (-SPEC.worm_length_m / 2.0, 0.0, 0.0)
    bpy.context.collection.objects.link(worm_root)
    wheel_root = bpy.data.objects.new("wheel_root", None)
    wheel_root.location = (0.0, 0.0, -SPEC.center_distance_m)
    bpy.context.collection.objects.link(wheel_root)

    mesh_object("worm_core", asm.core, steel).parent = worm_root
    for i, md in enumerate(asm.threads):
        if md.vertices:
            mesh_object(f"worm_thread_{i}", md, thread).parent = worm_root
    mesh_object("wheel_disc", asm.wheel_disc, wheel).parent = wheel_root
    mesh_object("wheel_teeth", asm.wheel_teeth, tooth).parent = wheel_root

    # Wheel axle along +Y makes the crossed-axis relationship visible.
    bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=0.110,
                                        location=(0.0, 0.0, 0.0))
    axle = bpy.context.active_object
    axle.name = "wheel_axle"
    axle.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    axle.data.materials.append(steel)
    axle.parent = wheel_root

    bpy.ops.mesh.primitive_cube_add(size=0.0035, location=(0.028, 0.0, SPEC.worm_radius_m + 0.002))
    wm = bpy.context.active_object
    wm.name = "worm_marker"
    wm.data.materials.append(marker)
    wm.parent = worm_root

    bpy.ops.mesh.primitive_cube_add(size=0.0045,
                                     location=(SPEC.wheel_radius_m + 0.003, 0.0, 0.0))
    rm = bpy.context.active_object
    rm.name = "wheel_marker"
    rm.data.materials.append(marker)
    rm.parent = wheel_root

    bpy.ops.mesh.primitive_plane_add(size=0.55, location=(0.0, 0.0, -0.170))
    floor = bpy.context.active_object
    floor.name = "floor"
    floor.data.materials.append(floor_mat)

    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.200, -0.330, 0.100)
    cam_data.lens = 52
    look_at(cam, (0.0, 0.0, -0.040))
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "worm_")

    # Compound output: worm 4 turns, wheel 4 * 18 deg = 72 deg.
    for frame, theta in ((1, 0.0), (FRAMES, TURNS * 2.0 * math.pi)):
        worm_root.rotation_euler = (theta, 0.0, 0.0)
        worm_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        wheel_root.rotation_euler = (0.0, theta * SPEC.starts / SPEC.wheel_teeth, 0.0)
        wheel_root.keyframe_insert(data_path="rotation_euler", frame=frame)
    for obj in (worm_root, wheel_root):
        if obj.animation_data and obj.animation_data.action:
            for fc in obj.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalWormGear01_B.blend"))

    samples = []
    for frame in (1, 24, 48, 72, 96):
        scene.frame_set(frame)
        samples.append({
            "frame": frame,
            "worm_theta_deg": math.degrees(worm_root.rotation_euler[0]),
            "wheel_theta_deg": math.degrees(wheel_root.rotation_euler[1]),
            "expected_wheel_theta_deg": math.degrees(worm_root.rotation_euler[0] * SPEC.starts / SPEC.wheel_teeth),
            "worm_x_m": worm_root.location[0],
            "wheel_z_m": wheel_root.location[2],
            "center_distance_m": SPEC.center_distance_m,
        })
    (ROOT / "validation" / "blender_motion.json").write_text(
        json.dumps({"spec": {"pitch_m": SPEC.pitch_m, "starts": SPEC.starts,
                             "lead_m": SPEC.lead_m, "wheel_teeth": SPEC.wheel_teeth,
                             "lead_angle_deg": SPEC.lead_angle_deg,
                             "center_distance_m": SPEC.center_distance_m},
                    "axes": {"worm": "+X", "wheel": "+Y", "crossed_deg": 90},
                    "fps": FPS, "frames": FRAMES, "samples": samples}, indent=2),
        encoding="utf-8",
    )


def render() -> None:
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        render()
