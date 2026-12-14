"""Build the toggle / over-centre Blender scene and optionally render 108 frames."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import ToggleDrive, ToggleSpec, build_assembly, link_between  # noqa: E402

SPEC = ToggleSpec(over_center_stop_rad=0.160)
FPS = 24
FRAMES = 108
MOVE_END_T = 3.0
PHI_START = -0.300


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


def set_bar(bar, name, p, q, width, thickness, y, mat=None):
    dx, dz = q[0] - p[0], q[1] - p[1]
    length = math.hypot(dx, dz)
    bar.name = name
    bar.location = ((p[0] + q[0]) / 2.0, y, (p[1] + q[1]) / 2.0)
    bar.rotation_euler = (0.0, -math.atan2(dz, dx), 0.0)
    bar.scale = (length, thickness, width)
    return bar


def build() -> None:
    clear_scene()
    asm = build_assembly(SPEC)
    steel = material("link_steel", (0.55, 0.58, 0.62), 0.55)
    red = material("crank_red", (0.72, 0.10, 0.08), 0.25)
    orange = material("pin_orange", (0.96, 0.50, 0.05), 0.20)
    blue = material("clamp_blue", (0.12, 0.30, 0.62), 0.25)
    dark = material("frame", (0.10, 0.11, 0.13), 0.0, 0.8)
    work_mat = material("workpiece", (0.80, 0.72, 0.35), 0.0, 0.7)

    # Fixed pivot boss and top frame.
    bpy.ops.mesh.primitive_cylinder_add(radius=0.018, depth=0.060,
                                        location=(0.0, 0.026, SPEC.fixed_pivot[1]))
    boss = bpy.context.active_object
    boss.name = "fixed_pivot_boss"
    boss.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    boss.data.materials.append(steel)

    # Crank.
    crank_root = bpy.data.objects.new("crank_root", None)
    crank_root.location = (0.0, -0.024, SPEC.crank_pivot_y_m)
    bpy.context.collection.objects.link(crank_root)
    mesh_object("crank_disk", asm["crank_disk"], red, smooth=True).parent = crank_root
    bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=0.085,
                                        location=(0.000, 0.000, -SPEC.crank_radius_m))
    pin = bpy.context.active_object
    pin.name = "crank_pin"
    pin.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    pin.data.materials.append(orange)
    pin.parent = crank_root

    # Links are unit cubes scaled/oriented from model points every frame.
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    link_fj = bpy.context.active_object
    link_fj.data.materials.append(steel)
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    link_sj = bpy.context.active_object
    link_sj.data.materials.append(steel)

    # Joint pin, clamp pad and workpiece.
    bpy.ops.mesh.primitive_cylinder_add(radius=0.009, depth=0.080, location=(0.0, 0.0, 0.01))
    joint_pin = bpy.context.active_object
    joint_pin.name = "joint_pin"
    joint_pin.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    joint_pin.data.materials.append(orange)

    pad_root = bpy.data.objects.new("pad_root", None)
    bpy.context.collection.objects.link(pad_root)
    mesh_object("clamp_pad", asm["clamp_pad"], blue, smooth=False).parent = pad_root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.015, SPEC.workpiece_top_y_m))
    work = bpy.context.active_object
    work.name = "workpiece"
    work.scale = (0.150, 0.020, 0.030)
    work.location.z = SPEC.workpiece_top_y_m - 0.015
    work.data.materials.append(work_mat)

    # Over-centre stop block.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.012, 0.020, 0.025))
    stop = bpy.context.active_object
    stop.name = "over_center_stop"
    stop.scale = (0.006, 0.020, 0.016)
    stop.data.materials.append(dark)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.040, -0.070))
    base = bpy.context.active_object
    base.name = "base"
    base.scale = (0.130, 0.020, 0.012)
    base.data.materials.append(dark)

    # Dead-centre reference line at x=0.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.042, 0.020))
    ref = bpy.context.active_object
    ref.name = "dead_center_line"
    ref.scale = (0.0012, 0.012, 0.095)
    ref.data.materials.append(red)

    cam_data = bpy.data.cameras.new("Camera")
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.20, -0.50, 0.10)
    cam_data.lens = 55
    look_at(cam_obj, (0.0, 0.0, 0.030))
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "toggle_")

    drive = ToggleDrive(SPEC, allow_over_center=True)
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        if t < MOVE_END_T:
            phi = PHI_START + (SPEC.over_center_stop_rad - PHI_START) * (t / MOVE_END_T)
        else:
            phi = SPEC.over_center_stop_rad
        st = drive.sample(phi)
        crank_root.rotation_euler = (0.0, -phi, 0.0)
        crank_root.keyframe_insert(data_path="rotation_euler", frame=frame)

        fp = SPEC.fixed_pivot
        j = st.joint
        p = st.pin
        set_bar(link_fj, "input_link", fp, j, SPEC.bar_width_m, SPEC.bar_thickness_m, 0.026)
        set_bar(link_sj, "output_link", p, j, SPEC.bar_width_m, SPEC.bar_thickness_m, 0.000)
        for bar in (link_fj, link_sj):
            bar.keyframe_insert(data_path="location", frame=frame)
            bar.keyframe_insert(data_path="rotation_euler", frame=frame)
            bar.keyframe_insert(data_path="scale", frame=frame)

        joint_pin.location = (j[0], 0.0, j[1])
        joint_pin.keyframe_insert(data_path="location", frame=frame)
        pad_root.location = (j[0], 0.012, j[1])
        pad_root.keyframe_insert(data_path="location", frame=frame)

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalToggleLinkage01.blend"))

    samples = []
    for phi in (PHI_START, -0.15, -0.05, -0.005, 0.0, 0.05, SPEC.over_center_stop_rad):
        st = drive.sample(phi)
        samples.append({
            "phi_deg": math.degrees(phi), "joint": list(st.joint),
            "pin": list(st.pin), "clamp_gap_m": st.clamp_gap_m,
            "gain": st.mechanical_gain, "over_center": st.over_center, "locked": st.locked,
        })
    summary = {
        "spec": {"fixed_pivot": list(SPEC.fixed_pivot), "dead_joint": list(SPEC.dead_joint),
                 "input_link_m": SPEC.input_link_m, "output_link_m": SPEC.output_link_m,
                 "over_center_stop_deg": math.degrees(SPEC.over_center_stop_rad)},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS,
        "move_end_s": MOVE_END_T, "samples": samples,
    }
    (ROOT / "validation" / "blender_motion.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
