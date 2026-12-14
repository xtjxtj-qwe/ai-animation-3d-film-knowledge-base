"""Build and render the clutch + brake rig.

Layout along +X: input shaft -> clutch pack (7 plates) -> output shaft -> brake
disc + caliper.  The plate stack closes as the clutch engages, the driven plates
(and the output) spin up, then the pads clamp and the disc slows to a stop.

Every keyframe comes from ``CombinedDrive``; the scene only turns angles into
quaternions and a closing fraction into an axial offset.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

EXP = Path(__file__).resolve().parents[1]
REPO = EXP.parents[1]
sys.path.insert(0, str(REPO))

from experiments.MechanicalClutchBrake01.reusable.brake_geometry import BrakeSpec  # noqa: E402
from experiments.MechanicalClutchBrake01.reusable.clutch_brake_drive import CombinedDrive  # noqa: E402
from experiments.MechanicalClutchBrake01.reusable.clutch_geometry import (  # noqa: E402
    ClutchSpec,
    clutch_stack_offsets,
)

CLUTCH = ClutchSpec(plate_thickness_m=0.004, plate_gap_m=0.0040)   # exaggerated gaps for legibility
BRAKE = BrakeSpec(clamp_force_n=400.0, disc_inertia_kgm2=2.5, disc_thickness_m=0.014)
INERTIA = 2.5              # driven side + flywheel, kg*m^2
OMEGA_IN = 6.0             # rad/s, slow enough to read on screen
FPS = 24
FRAMES = 108
DURATION = FRAMES / FPS    # 4.5 s
DT = 1e-4

PACK_X0 = -0.030           # fixed flange face
DISC_X = 0.150             # brake disc centre
SHAFT_END = 0.225


def engagement(t: float) -> float:
    if t < 0.40:
        return 0.0
    if t < 1.00:
        return (t - 0.40) / 0.60
    if t < 2.20:
        return 1.0
    if t < 2.50:
        return 1.0 - (t - 2.20) / 0.30
    if t < 3.55:
        return 0.0
    if t < 4.10:
        return (t - 3.55) / 0.55
    return 1.0


def braking(t: float) -> bool:
    return 2.20 <= t <= 3.35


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


def cyl_x(radius, x0, x1, segments=32):
    verts = []
    for x in (x0, x1):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            verts.append((x, radius * math.cos(a), radius * math.sin(a)))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j))
        faces.append((i, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(range(segments, 2 * segments)))
    return verts, faces


def ring_x(r_in, r_out, x0, x1, segments=40):
    verts = []
    for x in (x0, x1):
        for r in (r_in, r_out):
            for i in range(segments):
                a = 2.0 * math.pi * i / segments
                verts.append((x, r * math.cos(a), r * math.sin(a)))
    faces = []
    inner0, outer0 = 0, segments
    inner1, outer1 = 2 * segments, 3 * segments
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((outer0 + i, outer0 + j, outer1 + j, outer1 + i))
        faces.append((inner0 + i, inner1 + i, inner1 + j, inner0 + j))
        faces.append((outer0 + i, inner0 + i, inner0 + j, outer0 + j))
        faces.append((outer1 + i, outer1 + j, inner1 + j, inner1 + i))
    return verts, faces


def box(x0, x1, y0, y1, z0, z1):
    verts = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
             (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return verts, faces


def empty(name, loc=(0.0, 0.0, 0.0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    blue = material("input_blue", (0.12, 0.29, 0.60), 0.35, 0.34)
    bronze = material("friction_bronze", (0.62, 0.40, 0.14), 0.30, 0.45)
    light_steel = material("pressure_steel", (0.70, 0.73, 0.78), 0.60, 0.28)
    red = material("output_red", (0.66, 0.16, 0.13), 0.30, 0.36)
    dark = material("brake_dark", (0.40, 0.43, 0.47), 0.55, 0.40)
    pad_mat = material("pad_grey", (0.42, 0.30, 0.26), 0.10, 0.75)
    orange = material("caliper_orange", (0.82, 0.42, 0.10), 0.25, 0.40)
    floor_mat = material("floor", (0.062, 0.066, 0.076), 0.0, 0.85)

    bpy.ops.mesh.primitive_plane_add(size=3.0, location=(0.0, 0.0, -0.125))
    bpy.context.active_object.name = "floor"
    bpy.context.active_object.data.materials.append(floor_mat)

    # ---- input side -----------------------------------------------------
    in_root = empty("input_root")
    mesh_object("input_shaft", [cyl_x(0.013, -0.205, PACK_X0 + 0.002)], blue,
                smooth=True).parent = in_root
    # radial key so the input rotation is readable on a plain cylinder
    key = mesh_object("input_key", [box(-0.150, -0.120, 0.010, 0.030, -0.004, 0.004)], blue)
    key.parent = in_root

    # ---- output side ----------------------------------------------------
    out_root = empty("output_root")
    mesh_object("output_shaft", [cyl_x(0.013, PACK_X0 + 0.030, SHAFT_END)], red,
                smooth=True).parent = out_root
    mesh_object("output_hub", [cyl_x(0.026, PACK_X0 + 0.004, DISC_X + 0.008)], red,
                smooth=True).parent = out_root

    # ---- clutch pack: flange, D/P/D/P/D, pressure plate -----------------
    members = CLUTCH.stack_members
    offsets = clutch_stack_offsets(CLUTCH, 0.0)
    drv_radius = CLUTCH.r_outer_m + 0.004
    plates = []
    for idx in range(members):
        is_driven = idx % 2 == 1
        is_pressure = idx == members - 1
        x_local = offsets[idx]
        parent = out_root if is_driven else in_root
        if is_driven:
            geo = ring_x(CLUTCH.r_inner_m, CLUTCH.r_outer_m, -0.5 * CLUTCH.plate_thickness_m,
                         0.5 * CLUTCH.plate_thickness_m)
            mat = bronze
            name = f"driven_plate_{idx // 2 + 1}"
        else:
            geo = ring_x(CLUTCH.r_inner_m, drv_radius, -0.5 * CLUTCH.plate_thickness_m,
                         0.5 * CLUTCH.plate_thickness_m)
            mat = light_steel if is_pressure else blue
            name = "pressure_plate" if is_pressure else f"drive_plate_{idx // 2 + 1}"
        obj = mesh_object(name, [geo], mat, smooth=True)
        obj.parent = parent
        obj.location = (PACK_X0 + x_local, 0.0, 0.0)
        plates.append((idx, obj, is_pressure))

        # drum lugs on the driving members so rotation is obvious
        if not is_driven:
            lug_r = drv_radius
            for k in range(4):
                a = k * math.pi / 2.0 + math.pi / 4.0
                cx, cy = lug_r * math.cos(a), lug_r * math.sin(a)
                lug = mesh_object(f"{name}_lug{k}",
                                  [box(-0.5 * CLUTCH.plate_thickness_m, 0.5 * CLUTCH.plate_thickness_m,
                                       cx - 0.008, cx + 0.008, cy - 0.008, cy + 0.008)], mat)
                lug.parent = obj
                lug.location = (0.0, 0.0, 0.0)

    # ---- brake disc + caliper -------------------------------------------
    disc = mesh_object("brake_disc", [ring_x(0.014, BRAKE.disc_radius_m,
                                             -0.5 * BRAKE.disc_thickness_m,
                                             0.5 * BRAKE.disc_thickness_m)], dark, smooth=True)
    disc.parent = out_root
    disc.location = (DISC_X, 0.0, 0.0)
    hub_boss = mesh_object("disc_boss", [cyl_x(0.030, -0.010, 0.010)], dark, smooth=True)
    hub_boss.parent = disc
    hub_boss.location = (0.0, 0.0, 0.0)
    # six bolt bosses: without them a smooth disc gives no rotation cue
    for k in range(6):
        a = k * math.pi / 3.0
        r_bolt = 0.062
        cy, cz = r_bolt * math.cos(a), r_bolt * math.sin(a)
        bolt = mesh_object(f"disc_bolt_{k}",
                           [cyl_x(0.006, -0.5 * BRAKE.disc_thickness_m - 0.003,
                                  0.5 * BRAKE.disc_thickness_m + 0.003, segments=12)], light_steel,
                           smooth=True)
        bolt.parent = disc
        bolt.location = (0.0, cy, cz)

    eye = empty("caliper_root")
    eye.location = (DISC_X, 0.0, 0.0)
    pad_thick = 0.008
    r_pad = 0.5 * (BRAKE.pad_r_outer_m + BRAKE.pad_r_inner_m)
    half_disc = 0.5 * BRAKE.disc_thickness_m
    body = mesh_object("caliper_body", [
        box(-0.024, 0.024, -0.020, 0.020, BRAKE.disc_radius_m - 0.004, BRAKE.disc_radius_m + 0.026),
        box(-0.024, 0.024, -0.032, 0.032, BRAKE.disc_radius_m * 0.58, BRAKE.disc_radius_m * 0.70),
    ], orange)
    body.parent = eye
    pad_up = mesh_object("pad_pos", [box(-half_disc - pad_thick, -half_disc,
                                         -0.026, 0.026, r_pad - 0.032, r_pad + 0.032)], pad_mat)
    pad_up.parent = eye
    pad_dn = mesh_object("pad_neg", [box(half_disc, half_disc + pad_thick,
                                         -0.026, 0.026, r_pad - 0.032, r_pad + 0.032)], pad_mat)
    pad_dn.parent = eye

    # ---- camera and render settings -------------------------------------
    cam_obj = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.345, -0.315, 0.190)
    cam_obj.data.lens = 48
    look_at(cam_obj, (0.045, 0.0, 0.015))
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
    scene.render.filepath = str(EXP / "renders" / "frames" / "clutch_")
    (EXP / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    (EXP / "blend").mkdir(parents=True, exist_ok=True)

    drive = CombinedDrive(CLUTCH, BRAKE, inertia_kgm2=INERTIA)
    result = drive.run(DURATION, DT, lambda t: OMEGA_IN, engagement, braking)

    pad_travel = 0.008
    log = []
    for frame in range(1, FRAMES + 1):
        t = (frame - 1) / FPS
        st = result.at(t)
        theta_in = OMEGA_IN * t
        closing = st.engagement

        for root, angle in ((in_root, theta_in), (out_root, st.theta)):
            root.rotation_mode = "QUATERNION"
            root.rotation_quaternion = (math.cos(angle / 2.0), math.sin(angle / 2.0), 0.0, 0.0)
            root.keyframe_insert(data_path="rotation_quaternion", frame=frame)

        offsets_now = clutch_stack_offsets(CLUTCH, closing)
        for idx, obj, is_pressure in plates:
            shift = offsets_now[idx] - offsets[idx]
            obj.location = (PACK_X0 + offsets[idx] + shift, 0.0, 0.0)
            obj.keyframe_insert(data_path="location", frame=frame)

        gap = pad_travel * (0.0 if st.braking else 1.0)
        pad_up.location = (-gap, 0.0, 0.0)
        pad_dn.location = (gap, 0.0, 0.0)
        pad_up.keyframe_insert(data_path="location", frame=frame)
        pad_dn.keyframe_insert(data_path="location", frame=frame)

        if frame % 6 == 1 or frame == FRAMES:
            log.append({
                "frame": frame,
                "t": round(t, 5),
                "theta_in_rad": round(theta_in, 6),
                "theta_out_rad": round(st.theta, 6),
                "omega_out_rad_s": round(st.omega, 6),
                "slip_rad_s": round(st.slip, 6),
                "engagement": round(st.engagement, 5),
                "braking": st.braking,
                "pad_gap_m": round(gap, 6),
            })

    bpy.ops.wm.save_as_mainfile(filepath=str(EXP / "blend" / "MechanicalClutchBrake01.blend"))
    (EXP / "validation" / "blender_motion.json").write_text(json.dumps({
        "source": "Blender 4.5.10 LTS keyframes from reusable modules",
        "clutch": CLUTCH.summary,
        "brake": BRAKE.summary,
        "inertia_kgm2": INERTIA,
        "omega_in_rad_s": OMEGA_IN,
        "fps": FPS, "frames": FRAMES, "duration_s": DURATION,
        "schedule": {
            "engagement": "0 until 0.40 s, ramp to 1 by 1.00 s, hold to 2.20 s, "
                          "down to 0 by 2.50 s, 0 until 3.55 s, ramp to 1 by 4.10 s",
            "brake": "applied 2.20 - 3.35 s",
        },
        "samples": log,
        "note": "Model-side expectation only; check_clutch_brake.py reads the stored transforms back.",
    }, indent=2), encoding="utf-8")
    print("CLUTCH_BUILD_OK")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
        print("CLUTCH_RENDER_OK")