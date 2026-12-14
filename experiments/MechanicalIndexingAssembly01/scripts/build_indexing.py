"""Build the indexed feeding assembly and render an 8 s sample."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(REPO / "experiments" / "MechanicalGenevaDrive01" / "reusable"))

from reusable.indexing_assembly_geometry import IndexingSpec  # noqa: E402
from reusable.indexing_assembly_motion import IndexingAssemblyDrive  # noqa: E402
from experiments.MechanicalGenevaDrive01.reusable.geneva_geometry import (  # noqa: E402
    build_crank_arm,
    build_geneva_wheel,
    build_lock_cam,
)

SPEC = IndexingSpec()
DRIVE = IndexingAssemblyDrive(SPEC)
FPS = 24
FRAMES = 192
TABLE_SIDE = -0.020


def material(name, color, metallic=0.0, rough=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    mat.diffuse_color = (*color, 1.0)
    return mat


def mesh_object(name, md, mat, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(md.vertices, [], md.faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    return obj


def cube(name, loc, scale, mat, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    return obj


def cylinder(name, radius, depth, loc, mat, axis="Y"):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if axis == "Y":
        obj.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    elif axis == "Z":
        obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.data.materials.append(mat)
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    steel = material("steel", (0.55, 0.58, 0.62), 0.55, 0.35)
    dark = material("frame", (0.10, 0.11, 0.13), 0.2, 0.7)
    orange = material("pin", (0.96, 0.50, 0.05), 0.2, 0.3)
    blue = material("table_blue", (0.12, 0.30, 0.62), 0.25, 0.35)
    work = material("workpiece", (0.80, 0.72, 0.35), 0.0, 0.55)
    pusher_mat = material("pusher", (0.68, 0.16, 0.12), 0.25, 0.35)
    chute_mat = material("chute", (0.30, 0.32, 0.36), 0.4, 0.5)

    cube("base", (0.22, 0.0, -0.300), (0.42, 0.10, 0.012), dark)
    cube("driver_base", (0.0, 0.0, -0.260), (0.08, 0.08, 0.012), dark)

    # Table: hub, four arms, station pads. All rotate about the Y axis.
    table_root = bpy.data.objects.new("table_root", None)
    table_root.location = (SPEC.table_center[0], 0.0, 0.0)
    bpy.context.collection.objects.link(table_root)
    cylinder("table_hub", 0.040, 0.050, (0.0, TABLE_SIDE, 0.0), blue).parent = table_root
    for k in range(4):
        ang = k * math.pi / 2.0
        arm = cube(
            f"table_arm_{k}",
            (0.5 * 0.225 * math.cos(ang), TABLE_SIDE, 0.5 * 0.225 * math.sin(ang)),
            (0.225, 0.012, 0.045),
            blue,
            rot=(0.0, -ang, 0.0),
        )
        arm.parent = table_root
        pad = cube(
            f"station_pad_{k}",
            (SPEC.station_radius_m * math.cos(ang), TABLE_SIDE - 0.012,
             SPEC.station_radius_m * math.sin(ang)),
            (0.058, 0.008, 0.058),
            steel,
            rot=(0.0, -ang, 0.0),
        )
        pad.parent = table_root

    wheel_root = bpy.data.objects.new("wheel_root", None)
    wheel_root.location = (0.0, 0.018, 0.0)
    bpy.context.collection.objects.link(wheel_root)
    mesh_object("geneva_wheel", build_geneva_wheel(SPEC.geneva), steel).parent = wheel_root
    wheel_root.parent = table_root

    # Driver: locking cam, arm and pin on the main input shaft.
    crank_root = bpy.data.objects.new("crank_root", None)
    crank_root.location = (0.0, -0.012, 0.0)
    bpy.context.collection.objects.link(crank_root)
    mesh_object("lock_cam", build_lock_cam(SPEC.geneva), pusher_mat).parent = crank_root
    mesh_object("crank_arm", build_crank_arm(SPEC.geneva), blue).parent = crank_root
    pin = cylinder("geneva_pin", SPEC.geneva.pin_radius_m, 0.060, (0.0, -0.016, 0.0), orange)
    pin.parent = crank_root

    # Cam on the same shaft, pusher rod to the right.
    cam = cylinder("pusher_cam", 0.055, 0.030, (0.0, -0.115, 0.0), pusher_mat)
    cylinder("pusher_cam_lobe", 0.020, 0.030, (0.030, -0.115, 0.0), orange).parent = cam
    cube("pusher_guide", (0.290, -0.115, 0.0), (0.030, 0.050, 0.050), dark)
    rod = cube("pusher_rod", (0.180, -0.115, 0.0), (0.240, 0.018, 0.018), pusher_mat)
    head = cube("pusher_head", (0.330, -0.115, 0.0), (0.018, 0.050, 0.070), orange)

    # Feed chute above and exit chute at the right.
    cube("feed_chute_l", (0.220, -0.050, 0.270), (0.008, 0.060, 0.100), chute_mat)
    cube("feed_chute_r", (0.260, -0.050, 0.270), (0.008, 0.060, 0.100), chute_mat)
    cube("exit_chute_l", (0.485, -0.050, -0.130), (0.008, 0.060, 0.180), chute_mat)
    cube("exit_chute_r", (0.525, -0.050, -0.130), (0.008, 0.060, 0.180), chute_mat)

    block = cube("workpiece", (0.220, -0.070, 0.160), (SPEC.block_size_m,) * 3, work)

    cam_obj = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.18, -1.25, 0.42)
    cam_obj.data.lens = 50
    look_at(cam_obj, (0.240, 0.0, 0.010))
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "indexing_")
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    (ROOT / "blend").mkdir(parents=True, exist_ok=True)

    log = []
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        st = DRIVE.sample(t)
        theta_c = 2.0 * math.pi * t / SPEC.cycle_seconds
        table_root.rotation_euler = (0.0, -st.table_angle_rad, 0.0)
        table_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        crank_root.rotation_euler = (0.0, -theta_c, 0.0)
        crank_root.keyframe_insert(data_path="rotation_euler", frame=frame)

        px, pz = DRIVE.geneva.pin_position(theta_c - SPEC.geneva.crank_half_angle_rad)
        pin.location = (px, -0.016, pz)
        pin.keyframe_insert(data_path="location", frame=frame)

        cam.rotation_euler = (0.0, -theta_c, 0.0)
        cam.keyframe_insert(data_path="rotation_euler", frame=frame)

        head.location = (st.pusher_x_m, -0.115, 0.0)
        head.keyframe_insert(data_path="location", frame=frame)
        length = max(st.pusher_x_m - 0.060, 0.001)
        rod.location = (0.060 + length / 2.0, -0.115, 0.0)
        rod.scale = (length, 0.018, 0.018)
        rod.keyframe_insert(data_path="location", frame=frame)
        rod.keyframe_insert(data_path="scale", frame=frame)

        wp = st.workpieces[0]
        block.location = (wp.x_m, -0.070, wp.z_m)
        ang = math.atan2(wp.z_m - 0.0, wp.x_m - SPEC.table_center[0])
        block.rotation_euler = (0.0, -ang, 0.0)
        block.keyframe_insert(data_path="location", frame=frame)
        block.keyframe_insert(data_path="rotation_euler", frame=frame)

        if frame % 24 == 1 or frame == FRAMES:
            log.append({
                "frame": frame, "time_s": round(t, 4),
                "cycle": st.cycle_index, "phase": st.phase,
                "table_deg": round(math.degrees(st.table_angle_rad), 5),
                "cam_lift_m": round(st.cam_lift_m, 6),
                "pusher_x_m": round(st.pusher_x_m, 6),
                "block_x_m": round(wp.x_m, 6), "block_z_m": round(wp.z_m, 6),
                "released": wp.released,
            })

    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalIndexingAssembly01.blend"))
    (ROOT / "validation" / "blender_motion.json").write_text(json.dumps({
        "source": "Blender 4.5.10 LTS keyframes generated from reusable modules",
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS,
        "cycle_seconds": SPEC.cycle_seconds,
        "samples": log,
        "note": "Workpiece positions are keyed from the Python model; this file records the generated scene, not a contact solve.",
    }, indent=2), encoding="utf-8")
    print("INDEXING_BUILD_OK")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
        print("INDEXING_RENDER_OK")
