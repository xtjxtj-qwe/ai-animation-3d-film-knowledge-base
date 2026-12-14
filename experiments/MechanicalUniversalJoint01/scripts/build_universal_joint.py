"""Build and render the single Cardan joint (C group, 30 deg).

Input shaft along -X, output shaft along (cos a, sin a, 0).  The 108-frame
sample runs two input revolutions so the twice-per-turn speed fluctuation is
visible twice per revolution.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    UJSpec,
    UniversalJoint,
    build_cross,
    build_fork,
    build_tube,
    cross_trunnion_axes,
)

SPEC = UJSpec(angle_rad=math.radians(30.0), fork_radius_m=0.050, cross_half_span_m=0.068, fork_arm_width_m=0.013,
               tube_radius_m=0.017, input_length_m=0.145, output_length_m=0.145)
UJ = UniversalJoint(SPEC)
FPS = 24
FRAMES = 108
TURNS = 2.0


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


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def frame_matrix(x_axis, y_axis, z_axis):
    m = Matrix.Identity(4)
    for i in range(3):
        m[i][0] = x_axis[i]
        m[i][1] = y_axis[i]
        m[i][2] = z_axis[i]
    return m


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    steel = material("steel", (0.55, 0.58, 0.62), 0.6, 0.32)
    dark = material("frame", (0.10, 0.11, 0.13), 0.2, 0.75)
    blue = material("input_blue", (0.13, 0.31, 0.62), 0.35, 0.32)
    red = material("output_red", (0.68, 0.16, 0.12), 0.35, 0.32)
    orange = material("cross_orange", (0.96, 0.52, 0.06), 0.45, 0.30)

    # Plain studio floor: large and dark so the shadows read as contact shadows.
    floor_mat = material("floor", (0.062, 0.066, 0.076), 0.0, 0.85)
    bpy.ops.mesh.primitive_plane_add(size=3.0, location=(0.0, 0.0, -0.150))
    floor = bpy.context.active_object
    floor.name = "floor"
    floor.data.materials.append(floor_mat)

    # Input side: shaft tube along -X, yoke arms reaching towards +X.
    in_root = bpy.data.objects.new("input_root", None)
    bpy.context.collection.objects.link(in_root)
    mesh_object("input_shaft", build_tube(SPEC, SPEC.input_length_m, direction=-1), blue)
    bpy.data.objects["input_shaft"].parent = in_root
    mesh_object("input_yoke", build_fork(SPEC, 1, arm_axis="Z"), blue).parent = in_root
    # Phase marker on one input arm.
    cube("input_marker", (0.012, 0.0, -SPEC.fork_radius_m * 0.88),
         (0.012, 0.009, 0.009), orange).parent = in_root

    # Output side.
    out_root = bpy.data.objects.new("output_root", None)
    bpy.context.collection.objects.link(out_root)
    out_root.matrix_world = Matrix.Rotation(SPEC.angle_rad, 4, "Z")
    mesh_object("output_shaft", build_tube(SPEC, SPEC.output_length_m, direction=1), red).parent = out_root
    mesh_object("output_yoke", build_fork(SPEC, -1, arm_axis="Y"), red).parent = out_root
    cube("output_marker", (-0.012, SPEC.fork_radius_m * 0.88, 0.0),
         (0.012, 0.009, 0.009), orange).parent = out_root

    # Cross.
    cross = mesh_object("cross", build_cross(SPEC), orange, smooth=True)
    cross.rotation_mode = "QUATERNION"

    cam_obj = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.082, -0.318, 0.258)
    cam_obj.data.lens = 47
    look_at(cam_obj, (0.004, 0.040, -0.006))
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
    scene.render.filepath = str(ROOT / "renders" / "frames" / "uj_")
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    (ROOT / "blend").mkdir(parents=True, exist_ok=True)

    log = []
    for frame in range(1, FRAMES + 1):
        theta = TURNS * 2.0 * math.pi * (frame - 1) / (FRAMES - 1)
        state = UJ.sample(theta)
        phi = state.phi_out_unwrapped_rad

        in_root.rotation_mode = "XYZ"
        in_root.rotation_euler = (theta, 0.0, 0.0)
        in_root.keyframe_insert(data_path="rotation_euler", frame=frame)

        out_root.rotation_mode = "QUATERNION"
        out_root.rotation_quaternion = (Matrix.Rotation(SPEC.angle_rad, 4, "Z")
                                        @ Matrix.Rotation(phi, 4, "X")).to_quaternion()
        out_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        a, b = cross_trunnion_axes(SPEC, theta, state.phi_out_rad)
        x_axis = (b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0])
        cross.matrix_world = frame_matrix(x_axis, b, a)
        cross.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        if frame % 12 == 1 or frame == FRAMES:
            log.append({
                "frame": frame,
                "theta_deg": round(math.degrees(theta), 4),
                "phi_deg": round(math.degrees(phi), 4),
                "ratio": round(state.ratio, 6),
            })

    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalUniversalJoint01.blend"))
    (ROOT / "validation" / "blender_motion.json").write_text(json.dumps({
        "source": "Blender 4.5.10 LTS keyframes generated from reusable modules",
        "spec": {"angle_deg": SPEC.angle_deg, "fork_radius_m": SPEC.fork_radius_m,
                 "cross_half_span_m": SPEC.cross_half_span_m,
                 "tube_radius_m": SPEC.tube_radius_m},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS, "input_turns": TURNS,
        "samples": log,
        "note": "Angles are written from the Python model; readback in check_universal_joint.py verifies the stored transforms.",
    }, indent=2), encoding="utf-8")
    print("UJ_BUILD_OK")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
        print("UJ_RENDER_OK")




