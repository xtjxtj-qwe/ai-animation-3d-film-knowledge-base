"""Build the external Geneva Blender scene and optionally render 108 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import GenevaDrive, GenevaSpec, build_assembly  # noqa: E402

SPEC = GenevaSpec(slots=4)
FPS = 24
FRAMES = 108
REV_TIME = 1.8  # seconds per crank revolution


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
    wheel_mat = material("geneva_wheel_steel", (0.55, 0.58, 0.62), 0.55)
    cam_mat = material("lock_cam_red", (0.72, 0.10, 0.08), 0.25)
    pin_mat = material("pin_orange", (0.95, 0.48, 0.05), 0.20)
    arm_mat = material("crank_arm_blue", (0.12, 0.26, 0.55), 0.30)
    base_mat = material("base", (0.10, 0.11, 0.13), 0.0, 0.8)

    wheel_root = bpy.data.objects.new("wheel_root", None)
    wheel_root.location = (SPEC.center_distance_m, 0.016, 0.0)
    bpy.context.collection.objects.link(wheel_root)
    mesh_object("geneva_wheel", asm["wheel"], wheel_mat, smooth=False).parent = wheel_root

    # Face marker for rotation readability, deliberately off a slot centerline.
    bpy.ops.mesh.primitive_cylinder_add(radius=0.014, depth=0.008,
                                        location=(0.104, -0.021, 0.028))
    marker = bpy.context.active_object
    marker.name = "wheel_marker"
    marker.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    marker.data.materials.append(pin_mat)
    marker.parent = wheel_root

    crank_root = bpy.data.objects.new("crank_root", None)
    crank_root.location = (0.0, -0.018, 0.0)
    bpy.context.collection.objects.link(crank_root)
    cam = mesh_object("lock_cam", asm["lock_cam"], cam_mat, smooth=True)
    cam.parent = crank_root
    arm = mesh_object("crank_arm", asm["crank_arm"], arm_mat, smooth=False)
    arm.parent = crank_root

    bpy.ops.mesh.primitive_cylinder_add(radius=SPEC.pin_radius_m, depth=0.075,
                                        location=(asm["pin_orbit_radius"], -0.006, 0.0))
    pin = bpy.context.active_object
    pin.name = "drive_pin"
    pin.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    pin.data.materials.append(pin_mat)
    pin.parent = crank_root

    bpy.ops.mesh.primitive_cylinder_add(radius=0.012, depth=0.060,
                                        location=(0.0, -0.018, 0.0))
    hub = bpy.context.active_object
    hub.name = "crank_hub"
    hub.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    hub.data.materials.append(cam_mat)
    hub.parent = crank_root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(SPEC.center_distance_m / 2.0, 0.035, -0.175))
    base = bpy.context.active_object
    base.name = "base"
    base.scale = (0.205, 0.025, 0.018)
    base.data.materials.append(base_mat)

    cam_data = bpy.data.cameras.new("Camera")
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.42, -0.60, 0.33)
    cam_data.lens = 42
    look_at(cam_obj, (0.17, 0.0, 0.0))
    bpy.context.scene.camera = cam_obj

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "geneva_")

    drive = GenevaDrive(SPEC)
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        theta = 2.0 * math.pi * t / REV_TIME
        s = drive.sample(theta)
        crank_root.rotation_euler = (0.0, theta, 0.0)
        crank_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        wheel_root.rotation_euler = (0.0, s.wheel_angle_rad, 0.0)
        wheel_root.keyframe_insert(data_path="rotation_euler", frame=frame)

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalGenevaDrive01.blend"))

    beta = SPEC.crank_half_angle_rad
    sample_thetas = [-beta, -beta / 2, 0.0, beta, beta + 0.05, math.pi, 2 * math.pi]
    samples = []
    for th in sample_thetas:
        st = drive.sample(th)
        samples.append({
            "theta_deg": math.degrees(th), "phase": st.phase,
            "wheel_deg": math.degrees(st.wheel_angle_rad),
            "slot_deg": math.degrees(st.slot_angle_rad),
            "index_fraction": st.index_fraction,
            "omega_ratio": st.output_omega_ratio,
        })
    summary = {
        "spec": {"slots": SPEC.slots, "index_deg": math.degrees(SPEC.index_angle_rad),
                 "pin_orbit_m": SPEC.pin_orbit_radius_m, "wheel_radius_m": SPEC.wheel_radius_m,
                 "lock_radius_m": SPEC.lock_radius_m},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS,
        "crank_turns": (FRAMES / FPS) / REV_TIME,
        "samples": samples,
    }
    (ROOT / "validation" / "blender_motion.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)

