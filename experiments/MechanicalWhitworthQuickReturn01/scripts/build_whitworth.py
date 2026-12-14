"""Build the Whitworth quick-return Blender scene and optionally render 108 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import WhitworthDrive, WhitworthSpec, build_assembly  # noqa: E402

SPEC = WhitworthSpec()
FPS = 24
FRAMES = 108
REV_TIME = 2.25  # seconds per crank revolution, 2 turns in 4.5 s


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
    lever_mat = material("lever_steel", (0.50, 0.53, 0.58), 0.55)
    crank_mat = material("crank_red", (0.72, 0.10, 0.08), 0.25)
    pin_mat = material("pin_orange", (0.96, 0.50, 0.05), 0.20)
    slider_mat = material("slider_blue", (0.12, 0.30, 0.62), 0.25)
    guide_mat = material("guide", (0.12, 0.13, 0.15), 0.0, 0.8)

    lever_root = bpy.data.objects.new("lever_root", None)
    lever_root.location = (0.0, 0.020, SPEC.pivot_height_m)
    bpy.context.collection.objects.link(lever_root)
    mesh_object("slotted_lever", asm["lever"], lever_mat, smooth=False).parent = lever_root

    crank_root = bpy.data.objects.new("crank_root", None)
    crank_root.location = (0.0, -0.020, 0.0)
    bpy.context.collection.objects.link(crank_root)
    mesh_object("crank_disk", asm["crank_disk"], crank_mat, smooth=True).parent = crank_root
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(SPEC.crank_radius_m / 2.0, -0.020, 0.0))
    crank_arm = bpy.context.active_object
    crank_arm.name = "crank_arm"
    crank_arm.scale = (SPEC.crank_radius_m / 2.0, 0.007, 0.010)
    crank_arm.data.materials.append(crank_mat)
    crank_arm.parent = crank_root
    bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=0.075,
                                        location=(SPEC.crank_radius_m, -0.002, 0.0))
    pin = bpy.context.active_object
    pin.name = "drive_pin"
    pin.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    pin.data.materials.append(pin_mat)
    pin.parent = crank_root
    bpy.ops.mesh.primitive_cylinder_add(radius=0.015, depth=0.050, location=(0.0, -0.020, 0.0))
    hub = bpy.context.active_object
    hub.name = "crank_hub"
    hub.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    hub.data.materials.append(crank_mat)
    hub.parent = crank_root

    # Pivot boss.
    bpy.ops.mesh.primitive_cylinder_add(radius=0.016, depth=0.060,
                                        location=(0.0, 0.020, SPEC.pivot_height_m))
    boss = bpy.context.active_object
    boss.name = "pivot_boss"
    boss.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    boss.data.materials.append(lever_mat)

    slider_root = bpy.data.objects.new("slider_root", None)
    slider_root.location = (0.0, 0.012, SPEC.slider_y_m)
    bpy.context.collection.objects.link(slider_root)
    mesh_object("slider", asm["slider"], slider_mat, smooth=False).parent = slider_root

    # Fixed guide rail behind the slider.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.035, SPEC.slider_y_m - 0.020))
    guide = bpy.context.active_object
    guide.name = "guide_rail"
    guide.scale = (0.210, 0.020, 0.010)
    guide.data.materials.append(guide_mat)

    # Connecting link, rebuilt per frame from E to S.
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    link = bpy.context.active_object
    link.name = "connecting_link"
    link.data.materials.append(pin_mat)

    cam_data = bpy.data.cameras.new("Camera")
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.30, -0.46, 0.12)
    cam_data.lens = 50
    look_at(cam_obj, (0.0, 0.0, 0.004))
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "whitworth_")

    drive = WhitworthDrive(SPEC)
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        theta = 2.0 * math.pi * t / REV_TIME
        st = drive.sample(theta)
        crank_root.rotation_euler = (0.0, theta, 0.0)
        crank_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        lever_root.rotation_euler = (0.0, -st.lever_angle_rad - math.pi / 2.0, 0.0)
        lever_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        slider_root.location = (st.slider_x_m, 0.012, SPEC.slider_y_m)
        slider_root.keyframe_insert(data_path="location", frame=frame)

        ex, ey = st.lever_end
        ex_y = 0.020
        sx = st.slider_x_m
        sz = SPEC.slider_y_m
        dx, dz = sx - ex, sz - ey
        length = math.hypot(dx, dz)
        link.location = ((ex + sx) / 2.0, -0.002, (ey + sz) / 2.0)
        link.rotation_euler = (0.0, -math.atan2(dz, dx), 0.0)
        link.scale = (length / 2.0, 0.006, 0.007)
        link.keyframe_insert(data_path="location", frame=frame)
        link.keyframe_insert(data_path="rotation_euler", frame=frame)
        link.keyframe_insert(data_path="scale", frame=frame)

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalWhitworthQuickReturn01.blend"))

    sample_angles = [0.0, SPEC.beta_rad, math.pi / 2, math.pi - SPEC.beta_rad, math.pi, 2 * math.pi]
    samples = []
    for th in sample_angles:
        st = drive.sample(th)
        samples.append({
            "theta_deg": math.degrees(th), "phase": st.phase,
            "lever_deg": math.degrees(st.lever_angle_rad),
            "slider_x_m": st.slider_x_m,
            "link_deg": math.degrees(st.link_angle_rad),
            "pin": list(st.pin),
        })
    summary = {
        "spec": {"crank_radius_m": SPEC.crank_radius_m, "pivot_height_m": SPEC.pivot_height_m,
                 "beta_deg": math.degrees(SPEC.beta_rad), "quick_ratio": SPEC.quick_ratio,
                 "work_arc_deg": math.degrees(drive.work_arc_rad),
                 "return_arc_deg": math.degrees(drive.return_arc_rad),
                 "stroke_m": drive.slider_stroke()},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS, "turns": (FRAMES / FPS) / REV_TIME,
        "samples": samples,
    }
    (ROOT / "validation" / "blender_motion.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)

