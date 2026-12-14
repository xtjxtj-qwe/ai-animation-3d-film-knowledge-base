"""Build the ratchet/pawl Blender scene and optionally render 108 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import RatchetDrive, RatchetSpec, build_assembly  # noqa: E402

SPEC = RatchetSpec(teeth=24)
TEETH_PER_STEP = 1
FPS = 24
FRAMES = 108
DRIVE_TIME = 0.45
RESET_TIME = 0.15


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
    asm = build_assembly(SPEC)
    wheel_mat = material("ratchet_steel", (0.42, 0.46, 0.52), 0.45)
    pawl_mat = material("pawl_orange", (0.92, 0.46, 0.06), 0.15)
    lock_mat = material("lock_red", (0.82, 0.12, 0.08), 0.10)
    base_mat = material("base", (0.10, 0.11, 0.13), 0.0, 0.8)

    wheel_root = bpy.data.objects.new("wheel_root", None)
    bpy.context.collection.objects.link(wheel_root)
    mesh_object("ratchet_wheel", asm["wheel"], wheel_mat, smooth=False).parent = wheel_root

    # Asymmetric face marker so a 6-tooth rotation is visually readable.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.056, -0.016, 0.0))
    marker = bpy.context.active_object
    marker.name = "wheel_marker"
    marker.scale = (0.042, 0.004, 0.006)
    marker.data.materials.append(pawl_mat)
    marker.parent = wheel_root
    bpy.ops.mesh.primitive_cylinder_add(radius=0.011, depth=0.006,
                                        location=(0.098, -0.016, 0.0))
    dot = bpy.context.active_object
    dot.name = "wheel_marker_dot"
    dot.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    dot.data.materials.append(pawl_mat)
    dot.parent = wheel_root

    drive_root = bpy.data.objects.new("drive_pawl_root", None)
    drive_root.location = (asm["drive_pivot"][0], 0.026, asm["drive_pivot"][2])
    bpy.context.collection.objects.link(drive_root)
    mesh_object("drive_pawl", asm["drive_pawl"], pawl_mat, smooth=False).parent = drive_root
    lock_root = bpy.data.objects.new("lock_pawl_root", None)
    lock_root.location = (asm["lock_pivot"][0], 0.026, asm["lock_pivot"][2])
    bpy.context.collection.objects.link(lock_root)
    mesh_object("lock_pawl", asm["lock_pawl"], lock_mat, smooth=False).parent = lock_root

    for name, pivot, mat in (("drive_pivot_pin", asm["drive_pivot"], pawl_mat),
                             ("lock_pivot_pin", asm["lock_pivot"], lock_mat)):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.012, depth=0.050,
                                            location=(pivot[0], 0.026, pivot[2]))
        pin = bpy.context.active_object
        pin.name = name
        pin.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        pin.data.materials.append(mat)

    # Axle and base plate sit behind the wheel (negative Y).
    bpy.ops.mesh.primitive_cylinder_add(radius=0.018, depth=0.055,
                                        location=(0.0, 0.0, 0.0))
    axle = bpy.context.active_object
    axle.name = "axle"
    axle.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    axle.data.materials.append(wheel_mat)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.050, -0.135))
    base = bpy.context.active_object
    base.name = "base"
    base.scale = (0.145, 0.030, 0.020)
    base.data.materials.append(base_mat)

    # Direction arrow on the base: a triangular prism pointing to +Y (out of page).
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.016, depth=0.045,
                                    location=(0.0, -0.040, -0.160))
    arrow = bpy.context.active_object
    arrow.name = "direction_arrow"
    arrow.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    arrow.data.materials.append(pawl_mat)

    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.40, -0.55, 0.34)
    cam_data.lens = 42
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "ratchet_")

    drive = RatchetDrive(SPEC, TEETH_PER_STEP, DRIVE_TIME, RESET_TIME)
    # Key every frame so the pawl arc follows the state exactly; this is still model-driven.
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        s = drive.sample(t)
        wheel_root.rotation_euler = (0.0, s.wheel_angle_rad, 0.0)
        wheel_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        drive_root.rotation_euler = (0.0, s.drive_pawl_angle_rad, 0.0)
        drive_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        lock_root.rotation_euler = (0.0, s.lock_pawl_angle_rad, 0.0)
        lock_root.keyframe_insert(data_path="rotation_euler", frame=frame)

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalRatchetPawl01.blend"))

    samples = []
    for frame in (1, 13, 15, 22, 54, 108):
        scene.frame_set(frame)
        t = (frame - 1) / FPS
        s = drive.sample(t)
        samples.append({
            "frame": frame, "t_s": t, "phase": s.phase,
            "wheel_deg": math.degrees(wheel_root.rotation_euler[1]),
            "expected_wheel_deg": math.degrees(s.wheel_angle_rad),
            "drive_pawl_deg": math.degrees(drive_root.rotation_euler[1]),
            "lock_pawl_deg": math.degrees(lock_root.rotation_euler[1]),
            "lift_deg": math.degrees(s.lift_angle_rad),
            "wheel_error_deg": abs(math.degrees(wheel_root.rotation_euler[1])
                                   - math.degrees(s.wheel_angle_rad)),
        })
    summary = {
        "spec": {"teeth": SPEC.teeth, "tooth_deg": SPEC.tooth_angle_deg,
                 "teeth_per_step": TEETH_PER_STEP,
                 "step_deg": math.degrees(SPEC.step_angle(TEETH_PER_STEP))},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS,
        "max_wheel_error_deg": max(x["wheel_error_deg"] for x in samples),
        "samples": samples,
    }
    (ROOT / "validation" / "blender_motion.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


def render() -> None:
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        render()
