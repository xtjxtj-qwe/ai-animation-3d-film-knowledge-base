"""Build and render the double Cardan joint (equal angles, in-phase yokes).

Three shaft lines: input along -X, intermediate at +20 deg, output back to +X.
With the yokes in phase the output is a constant-velocity follower of the input
while the intermediate shaft visibly speeds up and slows down twice per turn.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

EXP = Path(__file__).resolve().parents[1]
REPO = EXP.parents[1]
sys.path.insert(0, str(REPO))

from experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry import (  # noqa: E402
    UJSpec,
    build_cross,
    build_fork,
    build_tube,
)
from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_geometry import (  # noqa: E402
    DoubleUJSpec,
    apply,
    mid_shaft_rotation,
    out_shaft_rotation,
    rot_z,
    trunnion_axes,
    yoke_local_roll,
)
from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_kinematics import (  # noqa: E402
    DoubleUniversalJoint,
)

DEG = math.radians
SPEC = DoubleUJSpec(angle_a_rad=DEG(20.0), angle_b_rad=DEG(20.0), phase_rad=0.0,
                    middle_length_m=0.190, fork_radius_m=0.046,
                    fork_arm_width_m=0.013, cross_half_span_m=0.062,
                    tube_radius_m=0.016, end_length_m=0.120)
UJ = DoubleUniversalJoint(SPEC)
# Mesh sizes reuse the single-joint builder; angle is irrelevant for meshing.
MESH_SPEC = UJSpec(angle_rad=0.0, fork_radius_m=SPEC.fork_radius_m,
                   fork_arm_width_m=SPEC.fork_arm_width_m,
                   cross_pin_radius_m=SPEC.cross_pin_radius_m,
                   cross_half_span_m=SPEC.cross_half_span_m,
                   tube_radius_m=SPEC.tube_radius_m,
                   input_length_m=SPEC.middle_length_m, output_length_m=SPEC.middle_length_m)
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


def cube(name, loc, scale, mat):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def empty(name):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    return obj


def frame_matrix(x_axis, y_axis, z_axis):
    m = Matrix.Identity(4)
    for i in range(3):
        m[i][0] = x_axis[i]
        m[i][1] = y_axis[i]
        m[i][2] = z_axis[i]
    return m


def mat_to_matrix(m3):
    m = Matrix.Identity(4)
    for i in range(3):
        for j in range(3):
            m[i][j] = m3[i][j]
    return m


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    blue = material("input_blue", (0.13, 0.31, 0.62), 0.30, 0.34)
    green = material("middle_green", (0.16, 0.48, 0.30), 0.30, 0.34)
    red = material("output_red", (0.68, 0.17, 0.13), 0.30, 0.34)
    gold = material("cross_gold", (0.95, 0.55, 0.08), 0.45, 0.30)

    floor_mat = material("floor", (0.062, 0.066, 0.076), 0.0, 0.85)
    bpy.ops.mesh.primitive_plane_add(size=3.0, location=(0.0, 0.0, -0.085))
    bpy.context.active_object.name = "floor"
    bpy.context.active_object.data.materials.append(floor_mat)

    centre_b = Vector(SPEC.joint_b_centre)
    rolls = yoke_local_roll(SPEC)

    # ---- input side -----------------------------------------------------
    in_root = empty("input_root")
    shaft = mesh_object("input_shaft", build_tube(MESH_SPEC, SPEC.end_length_m, direction=-1), blue)
    shaft.parent = in_root
    fork_in = mesh_object("input_yoke", build_fork(MESH_SPEC, 1, arm_axis="Z"), blue)
    fork_in.parent = in_root
    fork_in.rotation_euler = (rolls["input"], 0.0, 0.0)
    cube("input_marker", (-0.050, 0.0, SPEC.tube_radius_m * 0.9),
         (0.018, 0.007, 0.006), gold).parent = in_root

    # ---- intermediate shaft --------------------------------------------
    mid_root = empty("middle_root")
    mid_root.location = (0.0, 0.0, 0.0)
    mid_shaft = mesh_object("middle_shaft", build_tube(MESH_SPEC, SPEC.middle_length_m, direction=1), green)
    mid_shaft.parent = mid_root
    fork_ma = mesh_object("middle_yoke_a", build_fork(MESH_SPEC, -1, arm_axis="Z"), green)
    fork_ma.parent = mid_root
    fork_ma.rotation_euler = (rolls["middle_at_a"], 0.0, 0.0)
    fork_mb = mesh_object("middle_yoke_b", build_fork(MESH_SPEC, 1, arm_axis="Z"), green)
    fork_mb.parent = mid_root
    fork_mb.location = (SPEC.middle_length_m - 0.42 * SPEC.fork_radius_m, 0.0, 0.0)
    fork_mb.rotation_euler = (rolls["middle_at_b"], 0.0, 0.0)
    cube("middle_marker", (SPEC.middle_length_m * 0.55, 0.0, SPEC.tube_radius_m * 0.9),
         (0.014, 0.007, 0.006), gold).parent = mid_root

    # ---- output side ----------------------------------------------------
    out_root = empty("output_root")
    out_root.location = centre_b
    out_shaft = mesh_object("output_shaft", build_tube(MESH_SPEC, SPEC.end_length_m, direction=1), red)
    out_shaft.parent = out_root
    fork_out = mesh_object("output_yoke", build_fork(MESH_SPEC, -1, arm_axis="Z"), red)
    fork_out.parent = out_root
    fork_out.rotation_euler = (rolls["output"], 0.0, 0.0)
    cube("output_marker", (0.050, 0.0, SPEC.tube_radius_m * 0.9),
         (0.018, 0.007, 0.006), gold).parent = out_root

    cross_a = mesh_object("cross_a", build_cross(MESH_SPEC), gold, smooth=True)
    cross_a.rotation_mode = "QUATERNION"
    cross_b = mesh_object("cross_b", build_cross(MESH_SPEC), gold, smooth=True)
    cross_b.rotation_mode = "QUATERNION"

    cam_obj = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.100, -0.560, 0.375)
    cam_obj.data.lens = 42
    look_at(cam_obj, (0.088, 0.022, -0.008))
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
    scene.render.filepath = str(EXP / "renders" / "frames" / "duj_")
    (EXP / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    (EXP / "blend").mkdir(parents=True, exist_ok=True)

    log = []
    for frame in range(1, FRAMES + 1):
        theta = TURNS * 2.0 * math.pi * (frame - 1) / (FRAMES - 1)
        state = UJ.sample(theta)
        phi_mid = state.phi_mid_unwrapped_rad
        phi_out = state.phi_out_unwrapped_rad

        in_root.rotation_mode = "XYZ"
        in_root.rotation_euler = (theta, 0.0, 0.0)
        in_root.keyframe_insert(data_path="rotation_euler", frame=frame)

        mid_root.rotation_mode = "QUATERNION"
        mid_root.rotation_quaternion = mat_to_matrix(
            mid_shaft_rotation(SPEC, phi_mid)).to_quaternion()
        mid_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        out_root.rotation_mode = "QUATERNION"
        out_root.rotation_quaternion = mat_to_matrix(
            out_shaft_rotation(SPEC, phi_out)).to_quaternion()
        out_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        axes = trunnion_axes(SPEC, theta, phi_mid, phi_out)
        for name, obj, a_key, b_key in (("cross_a", cross_a, "a1", "b1"),
                                       ("cross_b", cross_b, "a2", "b2")):
            a_vec, b_vec = axes[a_key], axes[b_key]
            x_vec = (b_vec[1] * a_vec[2] - b_vec[2] * a_vec[1],
                     b_vec[2] * a_vec[0] - b_vec[0] * a_vec[2],
                     b_vec[0] * a_vec[1] - b_vec[1] * a_vec[0])
            obj.matrix_world = frame_matrix(x_vec, b_vec, a_vec)
            obj.location = (0.0, 0.0, 0.0) if name == "cross_a" else centre_b
            obj.keyframe_insert(data_path="rotation_quaternion", frame=frame)
            obj.keyframe_insert(data_path="location", frame=frame)

        if frame % 12 == 1 or frame == FRAMES:
            log.append({
                "frame": frame,
                "theta_deg": round(math.degrees(theta), 4),
                "phi_mid_deg": round(math.degrees(phi_mid), 4),
                "phi_out_deg": round(math.degrees(phi_out), 4),
                "mid_ratio": round(state.mid_ratio, 6),
                "total_ratio": round(state.out_ratio, 6),
            })

    bpy.ops.wm.save_as_mainfile(filepath=str(EXP / "blend" / "MechanicalDoubleUniversalJoint01.blend"))
    (EXP / "validation" / "blender_motion.json").write_text(json.dumps({
        "source": "Blender 4.5.10 LTS keyframes generated from reusable modules",
        "spec": {"angle_a_deg": SPEC.angle_a_deg, "angle_b_deg": SPEC.angle_b_deg,
                 "phase_deg": SPEC.phase_deg, "middle_length_m": SPEC.middle_length_m,
                 "fork_radius_m": SPEC.fork_radius_m, "cross_half_span_m": SPEC.cross_half_span_m},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS, "input_turns": TURNS,
        "samples": log,
        "note": "Model-side expectation only; check_double_universal_joint.py reads the stored transforms back.",
    }, indent=2), encoding="utf-8")
    print("DUJ_BUILD_OK")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
        print("DUJ_RENDER_OK")

