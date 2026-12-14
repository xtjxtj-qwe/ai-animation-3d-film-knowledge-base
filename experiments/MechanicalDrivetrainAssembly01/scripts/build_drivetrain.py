"""Build and render the drivetrain assembly (stage 5, task 5).

Layout: motor -> Cardan joint (12 deg) -> mid shaft -> Oldham coupling (e = 8 mm)
-> clutch pack -> load shaft with brake disc, caliper and flywheel, on one base
plate with three bearing pedestals.

Every transform comes from the reusable modules: the joint angle from
`MechanicalUniversalJoint01`, the Oldham disc centre from
`MechanicalOldhamCoupling01`, the load angle and the plate stack from
`MechanicalClutchBrake01`, all scheduled by `CycleSchedule`.

The sample is 7.5 s at 24 fps (181 frames) and shows three complete
engage -> drive -> release -> brake cycles without cutting the camera.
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

from experiments.MechanicalClutchBrake01.reusable.clutch_geometry import (  # noqa: E402
    clutch_stack_offsets,
)
from experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry import (  # noqa: E402
    build_cross,
    build_fork,
    build_tube,
    cross_trunnion_axes,
)
from experiments.MechanicalDrivetrainAssembly01.reusable.drivetrain_controller import (  # noqa: E402
    CycleSchedule,
)
from experiments.MechanicalDrivetrainAssembly01.reusable.drivetrain_geometry import (  # noqa: E402
    DrivetrainSpec,
    box,
    cylinder_x,
    ring_x,
    slotted_ring,
)
from experiments.MechanicalDrivetrainAssembly01.reusable.drivetrain_motion import (  # noqa: E402
    Drivetrain,
)

SPEC = DrivetrainSpec()
SCHEDULE = CycleSchedule()
FPS = 24
FRAMES = 180
DURATION = (FRAMES - 1) / FPS        # 7.458 s modelled, 180 frames = 7.5 s of video
DT = 2e-4
MOTOR_SPEED = 6.0                    # rad/s, slow enough to read
PAD_TRAVEL = 0.006                   # teaching exaggeration, real is ~0.3 mm
FLANGE_S = SPEC.clutch_flange_s_m
OFFSET = SPEC.offset_m


def material(name, color, metallic=0.0, rough=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    mat.diffuse_color = (*color, 1.0)
    return mat


def mesh_object(name, parts, mat, smooth=False):
    verts, faces = [], []
    for v, f in parts:
        base = len(verts)
        verts.extend(v)
        faces.extend(tuple(i + base for i in face) for face in f)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    return obj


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


def axis_placement(origin, angle, x_axis=None, y_axis=None):
    """Translation to ``origin`` times [x=axis, y=perp, z=up] times Rx(angle)."""
    x = Vector(x_axis if x_axis else (1.0, 0.0, 0.0))
    y = Vector(y_axis if y_axis else (0.0, 1.0, 0.0))
    z = x.cross(y)
    m = frame_matrix(x, y, z) @ Matrix.Rotation(angle, 4, "X")
    m.translation = Vector(origin)
    return m


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    axis = SPEC.axis
    perp = SPEC.perp
    origin = Vector(SPEC.origin)

    steel = material("steel", (0.56, 0.59, 0.63), 0.6, 0.32)
    dark_steel = material("dark_steel", (0.26, 0.28, 0.31), 0.5, 0.45)
    blue = material("motor_blue", (0.13, 0.31, 0.62), 0.35, 0.34)
    red = material("load_red", (0.66, 0.17, 0.13), 0.35, 0.34)
    orange = material("joint_orange", (0.92, 0.50, 0.06), 0.40, 0.32)
    gold = material("oldham_gold", (0.80, 0.62, 0.16), 0.55, 0.30)
    bronze = material("friction_bronze", (0.60, 0.40, 0.16), 0.30, 0.45)
    pad_mat = material("pad", (0.44, 0.31, 0.27), 0.10, 0.75)
    base_mat = material("base", (0.15, 0.16, 0.18), 0.20, 0.70)
    floor_mat = material("floor", (0.062, 0.066, 0.076), 0.0, 0.85)

    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0.30, 0.02, SPEC.base_z_m - 0.002))
    floor = bpy.context.active_object
    floor.name = "floor"
    floor.data.materials.append(floor_mat)

    st = SPEC.stations
    # ---- base plate, spanning the whole footprint ------------------------
    s_lo, s_hi = st["motor_centre"] - 0.5 * SPEC.motor_length_m - 0.010, st["shaft_end"] + 0.012
    base = mesh_object("base_plate", [box(s_lo, s_hi,
                                          -SPEC.base_width_m * 0.5, SPEC.base_width_m * 0.5,
                                          SPEC.base_z_m - SPEC.origin[2],
                                          SPEC.base_z_m - SPEC.origin[2] + SPEC.base_thickness_m)],
                       base_mat)
    base.matrix_world = Matrix.Translation(origin) @ frame_matrix(axis, perp, (0.0, 0.0, 1.0))

    # ---- motor: static housing + rotating stub ---------------------------
    housing_s = st["motor_centre"]
    motor = mesh_object("motor_housing", [cylinder_x(SPEC.motor_radius_m,
                                                     housing_s - 0.5 * SPEC.motor_length_m,
                                                     housing_s + 0.5 * SPEC.motor_length_m, 40)],
                        blue, smooth=True)
    motor.matrix_world = Matrix.Translation(origin)
    cap = mesh_object("motor_cap", [cylinder_x(SPEC.motor_radius_m * 1.04,
                                               housing_s - 0.5 * SPEC.motor_length_m - 0.010,
                                               housing_s - 0.5 * SPEC.motor_length_m, 40)],
                      dark_steel, smooth=True)
    cap.matrix_world = Matrix.Translation(origin)
    # four fins so the (static) motor is recognisable
    for k in range(4):
        ang = k * math.pi / 2.0
        fin = mesh_object(f"motor_fin{k}", [box(housing_s - 0.030, housing_s + 0.034,
                                                -0.004, 0.004,
                                                SPEC.motor_radius_m - 0.002,
                                                SPEC.motor_radius_m + 0.012)], blue)
        fin.matrix_world = Matrix.Translation(origin) @ Matrix.Rotation(ang, 4, "X")

    motor_root = empty("motor_root")
    motor_root.matrix_world = Matrix.Translation(origin)
    motor_root.rotation_mode = "QUATERNION"
    stub = mesh_object("motor_stub", [cylinder_x(0.011,
                                                 housing_s + 0.5 * SPEC.motor_length_m,
                                                 -0.020, 24)], steel, smooth=True)
    stub.parent = motor_root
    key = mesh_object("motor_key", [box(housing_s + 0.028, housing_s + 0.042,
                                        0.008, 0.026, -0.004, 0.004)], orange)
    key.parent = motor_root

    # ---- universal joint --------------------------------------------------
    uj = SPEC.uj
    in_yoke = mesh_object("uj_input_yoke", [(build_fork(uj, 1, arm_axis="Z").vertices,
                                             build_fork(uj, 1, arm_axis="Z").faces)], orange)
    in_yoke.parent = motor_root
    cross = mesh_object("uj_cross", [(build_cross(uj).vertices, build_cross(uj).faces)],
                        gold, smooth=True)
    cross.rotation_mode = "QUATERNION"

    uj_out_root = empty("uj_out_root")
    uj_out_root.matrix_world = (Matrix.Translation(origin)
                                @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z"))
    uj_out_root.rotation_mode = "QUATERNION"
    out_yoke = mesh_object("uj_output_yoke", [(build_fork(uj, -1, arm_axis="Y").vertices,
                                               build_fork(uj, -1, arm_axis="Y").faces)], steel)
    out_yoke.parent = uj_out_root
    mid_shaft = mesh_object("mid_shaft", [(build_tube(uj, st["mid_shaft_end"], direction=1).vertices,
                                           build_tube(uj, st["mid_shaft_end"], direction=1).faces)],
                            red, smooth=True)
    mid_shaft.parent = uj_out_root
    mid_marker = mesh_object("mid_marker", [box(0.100, 0.116, -0.030, -0.014, -0.004, 0.004)], orange)
    mid_marker.parent = uj_out_root

    # ---- oldham coupling --------------------------------------------------
    jr = SPEC.oldham.jaw_radius_m
    jt = SPEC.oldham.jaw_thickness_m
    slot_half = 0.5 * (SPEC.oldham.tongue_width_m + 2.0 * SPEC.oldham.slot_clearance_m)
    s_old = st["oldham"]

    in_jaw = mesh_object("oldham_input_jaw",
                         [slotted_ring(SPEC.oldham.shaft_radius_m, jr, slot_half,
                                       -0.5 * jt, 0.5 * jt)], steel, smooth=True)
    in_jaw.parent = uj_out_root
    in_jaw.location = (s_old, 0.0, 0.0)

    disc = mesh_object("oldham_disc",
                       [ring_x(SPEC.oldham.shaft_radius_m * 0.8, SPEC.oldham.disc_radius_m,
                               -0.5 * SPEC.oldham.disc_thickness_m,
                               0.5 * SPEC.oldham.disc_thickness_m)], gold, smooth=True)
    tongue_a = mesh_object("oldham_tongue_a",
                           [box(-0.5 * SPEC.oldham.tongue_thickness_m,
                                0.5 * SPEC.oldham.tongue_thickness_m,
                                -0.5 * SPEC.oldham.tongue_width_m, 0.5 * SPEC.oldham.tongue_width_m,
                                SPEC.oldham.disc_radius_m - 0.006, SPEC.oldham.disc_radius_m + 0.004)],
                           gold)
    tongue_a.parent = disc
    tongue_b = mesh_object("oldham_tongue_b",
                           [box(-0.5 * SPEC.oldham.tongue_thickness_m,
                                0.5 * SPEC.oldham.tongue_thickness_m,
                                SPEC.oldham.disc_radius_m - 0.006, SPEC.oldham.disc_radius_m + 0.004,
                                -0.5 * SPEC.oldham.tongue_width_m, 0.5 * SPEC.oldham.tongue_width_m)],
                           gold)
    tongue_b.parent = disc
    disc.rotation_mode = "QUATERNION"

    # ---- clutch pack + load shaft ----------------------------------------
    clutch = SPEC.clutch
    clutch_in_root = empty("clutch_in_root")
    clutch_in_root.matrix_world = (Matrix.Translation(origin + Vector(axis) * FLANGE_S
                                                     + Vector(perp) * OFFSET)
                                   @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z"))
    clutch_in_root.rotation_mode = "QUATERNION"
    load_root = empty("load_root")
    load_root.matrix_world = (Matrix.Translation(origin + Vector(axis) * FLANGE_S
                                                + Vector(perp) * OFFSET)
                              @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z"))
    load_root.rotation_mode = "QUATERNION"

    out_jaw = mesh_object("oldham_output_jaw",
                          [slotted_ring(SPEC.oldham.shaft_radius_m, jr, slot_half,
                                        -0.5 * jt, 0.5 * jt)], steel, smooth=True)
    out_jaw.parent = clutch_in_root
    out_jaw.location = (s_old - FLANGE_S, 0.0, 0.0)

    members = clutch.stack_members
    offsets_open = clutch_stack_offsets(clutch, 0.0)
    drv_radius = clutch.r_outer_m + 0.003
    plates = []
    for idx in range(members):
        driven = idx % 2 == 1
        pressure = idx == members - 1
        if driven:
            geo = ring_x(clutch.r_inner_m, clutch.r_outer_m,
                         -0.5 * clutch.plate_thickness_m, 0.5 * clutch.plate_thickness_m)
            mat, name = bronze, f"driven_plate_{idx // 2 + 1}"
        else:
            geo = ring_x(clutch.r_inner_m, drv_radius,
                         -0.5 * clutch.plate_thickness_m, 0.5 * clutch.plate_thickness_m)
            mat = steel if pressure else blue
            name = "pressure_plate" if pressure else f"drive_plate_{idx // 2 + 1}"
        obj = mesh_object(name, [geo], mat, smooth=True)
        obj.parent = load_root if driven else clutch_in_root
        obj.location = (offsets_open[idx], 0.0, 0.0)
        plates.append((idx, obj, driven, pressure))

        if not driven:
            for k in range(3):
                a = k * 2.0 * math.pi / 3.0 + math.pi / 6.0
                cy, cz = drv_radius * math.cos(a), drv_radius * math.sin(a)
                lug = mesh_object(f"{name}_lug{k}",
                                  [box(-0.5 * clutch.plate_thickness_m, 0.5 * clutch.plate_thickness_m,
                                       cy - 0.006, cy + 0.006, cz - 0.006, cz + 0.006)], mat)
                lug.parent = obj

    load_hub = mesh_object("load_hub", [cylinder_x(0.016, 0.0, st["shaft_end"] - FLANGE_S, 28)],
                           red, smooth=True)
    load_hub.parent = load_root
    load_shaft = mesh_object("load_shaft", [cylinder_x(SPEC.shaft_radius_m,
                                                       clutch.pack_length_closed_m - 0.004,
                                                       st["shaft_end"] - FLANGE_S, 28)],
                            red, smooth=True)
    load_shaft.parent = load_root

    # ---- brake disc, caliper, flywheel -----------------------------------
    brake = SPEC.brake
    s_br = st["brake"] - FLANGE_S
    disc_brake = mesh_object("brake_disc", [ring_x(0.016, brake.disc_radius_m,
                                                   -0.5 * brake.disc_thickness_m,
                                                   0.5 * brake.disc_thickness_m)], dark_steel,
                             smooth=True)
    disc_brake.parent = load_root
    disc_brake.location = (s_br, 0.0, 0.0)
    for k in range(6):
        a = k * math.pi / 3.0
        cy, cz = 0.048 * math.cos(a), 0.048 * math.sin(a)
        bolt = mesh_object(f"disc_bolt_{k}",
                           [cylinder_x(0.005, -0.5 * brake.disc_thickness_m - 0.002,
                                       0.5 * brake.disc_thickness_m + 0.002, 10)], steel, smooth=True)
        bolt.parent = disc_brake
        bolt.location = (0.0, cy, cz)

    s_fw = st["flywheel"] - FLANGE_S
    flywheel = mesh_object("flywheel", [cylinder_x(SPEC.flywheel_radius_m,
                                                   -0.5 * SPEC.flywheel_thickness_m,
                                                   0.5 * SPEC.flywheel_thickness_m, 44)],
                           dark_steel, smooth=True)
    flywheel.parent = load_root
    flywheel.location = (s_fw, 0.0, 0.0)

    caliper = empty("caliper_root")
    caliper.matrix_world = Matrix.Translation(origin + Vector(axis) * st["brake"]
                                             + Vector(perp) * OFFSET) @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z")
    pad_r_mid = 0.5 * (brake.pad_r_outer_m + brake.pad_r_inner_m)
    half_disc = 0.5 * brake.disc_thickness_m
    body = mesh_object("caliper_body", [
        box(-0.020, 0.020, -0.016, 0.016, brake.disc_radius_m - 0.004, brake.disc_radius_m + 0.020),
        box(-0.020, 0.020, -0.026, 0.026, brake.disc_radius_m * 0.55, brake.disc_radius_m * 0.66),
    ], orange)
    body.parent = caliper
    pad_pos = mesh_object("pad_pos", [box(-half_disc - 0.006, -half_disc,
                                         -0.020, 0.020, pad_r_mid - 0.026, pad_r_mid + 0.026)], pad_mat)
    pad_pos.parent = caliper
    pad_neg = mesh_object("pad_neg", [box(half_disc, half_disc + 0.006,
                                          -0.020, 0.020, pad_r_mid - 0.026, pad_r_mid + 0.026)], pad_mat)
    pad_neg.parent = caliper

    # ---- bearing pedestals ------------------------------------------------
    for name, s_pos in (("brg_mid", 0.120), ("brg_load_a", 0.320), ("brg_load_b", 0.430)):
        lateral = OFFSET if s_pos > st["oldham"] else 0.0
        ring = mesh_object(name, [ring_x(SPEC.shaft_radius_m + 0.0015, 0.030,
                                         -0.009, 0.009, 28)], steel, smooth=True)
        ring.matrix_world = (Matrix.Translation(origin + Vector(axis) * s_pos
                                               + Vector(perp) * lateral)
                             @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z"))
        top = SPEC.base_z_m + SPEC.base_thickness_m - SPEC.origin[2]
        ped = mesh_object(name + "_pedestal",
                          [box(s_pos - 0.012, s_pos + 0.012, -0.014 + lateral, 0.014 + lateral,
                               top, -0.026)],
                          base_mat)
        ped.matrix_world = Matrix.Translation(origin) @ frame_matrix(axis, perp, (0.0, 0.0, 1.0))

    # ---- camera and render settings --------------------------------------
    cam_obj = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (-0.010, -0.560, 0.330)
    cam_obj.data.lens = 42
    look_at(cam_obj, (0.270, 0.040, 0.010))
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
    scene.render.filepath = str(EXP / "renders" / "frames" / "drive_")
    (EXP / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    (EXP / "blend").mkdir(parents=True, exist_ok=True)

    # ---- the animation ---------------------------------------------------
    train = Drivetrain(SPEC, SCHEDULE)
    run = train.run(DURATION, DT, motor_profile=lambda t: MOTOR_SPEED)
    log = []
    base_frame = Matrix.Translation(origin)
    out_base = Matrix.Translation(origin) @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z")

    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        state = run.at(t)

        motor_root.rotation_quaternion = Matrix.Rotation(state.theta_motor, 4, "X").to_quaternion()
        motor_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        uj_out_root.rotation_quaternion = (Matrix.Rotation(SPEC.alpha_rad, 4, "Z")
                                          @ Matrix.Rotation(state.phi_uj, 4, "X")).to_quaternion()
        uj_out_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        a_axis, b_axis = cross_trunnion_axes(uj, state.theta_motor,
                                             train.uj.phi_raw(state.theta_motor))
        x_axis = (b_axis[1] * a_axis[2] - b_axis[2] * a_axis[1],
                  b_axis[2] * a_axis[0] - b_axis[0] * a_axis[2],
                  b_axis[0] * a_axis[1] - b_axis[1] * a_axis[0])
        cross.matrix_world = Matrix.Translation(origin) @ frame_matrix(x_axis, b_axis, a_axis)
        cross.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # Oldham: disc centre orbits, disc spin is 1:1 with the shaft
        phi = state.phi_uj
        cx, cy = train.oldham.centre(phi)
        centre_world = (origin + Vector(axis) * s_old
                        + Vector(perp) * (OFFSET * 0.5 + cx) + Vector((0.0, 0.0, cy)))
        disc.matrix_world = (Matrix.Translation(centre_world)
                             @ Matrix.Rotation(SPEC.alpha_rad, 4, "Z")
                             @ Matrix.Rotation(phi, 4, "X"))
        disc.keyframe_insert(data_path="location", frame=frame)
        disc.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # clutch driven side
        load_root.rotation_quaternion = (Matrix.Rotation(SPEC.alpha_rad, 4, "Z")
                                         @ Matrix.Rotation(state.theta_load, 4, "X")).to_quaternion()
        load_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        # clutch driving side follows the joint output (after the 1:1 Oldham)
        clutch_in_root.rotation_quaternion = (Matrix.Rotation(SPEC.alpha_rad, 4, "Z")
                                              @ Matrix.Rotation(state.phi_uj, 4, "X")).to_quaternion()
        clutch_in_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        # plate stack: driven plates ride the load root, drive plates the clutch input
        offsets_now = clutch_stack_offsets(clutch, state.engagement)
        for idx, obj, driven, _pressure in plates:
            obj.location = (offsets_now[idx], 0.0, 0.0)
            obj.keyframe_insert(data_path="location", frame=frame)

        gap = PAD_TRAVEL * (0.0 if state.braking else 1.0)
        pad_pos.location = (-gap, 0.0, 0.0)
        pad_neg.location = (gap, 0.0, 0.0)
        pad_pos.keyframe_insert(data_path="location", frame=frame)
        pad_neg.keyframe_insert(data_path="location", frame=frame)

        if frame % 9 == 1 or frame == FRAMES:
            log.append({
                "frame": frame,
                "t": round(t, 4),
                "cycle": state.cycle,
                "phase": state.phase,
                "theta_motor_deg": round(math.degrees(state.theta_motor), 3),
                "phi_uj_deg": round(math.degrees(state.phi_uj), 3),
                "theta_load_deg": round(math.degrees(state.theta_load), 3),
                "omega_load": round(state.omega_load, 5),
                "slip": round(state.slip, 5),
                "engagement": round(state.engagement, 4),
                "braking": state.braking,
                "pad_gap_mm": round(gap * 1000.0, 3),
            })

    bpy.ops.wm.save_as_mainfile(filepath=str(EXP / "blend" / "MechanicalDrivetrainAssembly01.blend"))
    (EXP / "validation" / "blender_motion.json").write_text(json.dumps({
        "source": "Blender 4.5.10 LTS keyframes from the reusable drivetrain modules",
        "spec": SPEC.summary,
        "schedule": SCHEDULE.summary,
        "fps": FPS, "frames": FRAMES, "duration_s": round(DURATION, 6),
        "motor_speed_rad_s": MOTOR_SPEED,
        "pad_travel_mm": round(PAD_TRAVEL * 1000.0, 3),
        "samples": log,
        "note": "Model-side expectation only; check_drivetrain.py reads the stored transforms back.",
    }, indent=2), encoding="utf-8")
    print("DRIVETRAIN_BUILD_OK")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
        print("DRIVETRAIN_RENDER_OK")
