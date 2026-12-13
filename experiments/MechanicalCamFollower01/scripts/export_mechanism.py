import bpy
import csv
import json
import math
import os
import sys

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
sys.path.insert(0, os.path.join(BASE, "scripts"))
import cam_kinematics as ck  # noqa: E402

BLEND = os.path.join(BASE, "blend", "MechanicalCamFollower01.blend")
DOCS = os.path.join(BASE, "docs")
os.makedirs(DOCS, exist_ok=True)

FRAME_START = 1
FRAME_END = 192
ANGLE_PER_FRAME = 7.5
RR = ck.RR
RB = ck.RB


def write_csv(path, rows, fields):
    with open(path, "w", newline="", encoding="utf-8") as fp:
        w = csv.DictWriter(fp, fieldnames=fields)
        w.writeheader()
        for row in rows:
            w.writerow({k: row[k] for k in fields})


def point_segment_distance(px, pz, ax, az, bx, bz):
    vx, vz = bx - ax, bz - az
    wx, wz = px - ax, pz - az
    vv = vx * vx + vz * vz
    if vv < 1e-15:
        return math.hypot(px - ax, pz - az), ax, az
    t = max(0.0, min(1.0, (wx * vx + wz * vz) / vv))
    qx, qz = ax + t * vx, az + t * vz
    return math.hypot(px - qx, pz - qz), qx, qz


def nearest_on_profile(px, pz, pts):
    best = (1e30, 0.0, 0.0, -1)
    for i in range(len(pts) - 1):
        d, qx, qz = point_segment_distance(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
        if d < best[0]:
            best = (d, qx, qz, i)
    return best


bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
cam = bpy.data.objects["Cam"]
roller = bpy.data.objects["Roller"]
follower = bpy.data.objects["FollowerRod"]
shaft = bpy.data.objects["CamShaft"]

# The front face has the 1440 profile vertices, in theta order.
n_profile = 1440
front_local = [v.co.copy() for v in cam.data.vertices[:n_profile]]
profile_pts_local = [(v.x, v.z) for v in front_local]
profile_pts_local.append(profile_pts_local[0])

# Geometry checks on the actual Blender profile.
self_count, self_examples = ck.segment_intersections(profile_pts_local)
curv = ck.curvature(profile_pts_local)
kappa_values = [k for _, k, _ in curv]
curv_radii = [r for _, _, r in curv]
min_curvature_radius = min(curv_radii)
max_abs_kappa = max(abs(k) for k in kappa_values)

# Profile point angles relative to the cam local origin.
profile_radii = [math.hypot(x, z) for x, z in profile_pts_local[:-1]]
profile_angles = [math.degrees(math.atan2(z, x)) % 360.0 for x, z in profile_pts_local[:-1]]

# Analytic pressure angle over the full cycle at 0.25 deg spacing.
pressure_samples = []
max_pressure = (-1.0, None)
for i in range(1441):
    theta = 0.25 * i
    st = ck.state(theta)
    pressure_samples.append(st)
    if st["pressure_angle_deg"] > max_pressure[0]:
        max_pressure = (st["pressure_angle_deg"], theta)

# Baseline B (Rb=2.0) comparison samples.
B_samples = []
B_max_pressure = (-1.0, None)
B_curv = []
for i in range(1441):
    theta = 0.25 * i
    stb = ck.state(theta, rb=2.0)
    B_samples.append(stb)
    if stb["pressure_angle_deg"] > B_max_pressure[0]:
        B_max_pressure = (stb["pressure_angle_deg"], theta)
pts_b = ck.profile_points(1440, rb=2.0)
B_self, _ = ck.segment_intersections(pts_b)
B_curv = ck.curvature(pts_b)
B_min_curv = min(k[2] for k in B_curv)
B_gaps = []
for f in range(FRAME_START, FRAME_END + 1):
    theta = ANGLE_PER_FRAME * (f - FRAME_START)
    stb = ck.state(theta, rb=2.0)
    tr = math.radians(theta)
    px = stb["R_pitch"] * math.sin(tr)
    pz = stb["R_pitch"] * math.cos(tr)
    bd, _, _, _ = nearest_on_profile(px, pz, pts_b)
    B_gaps.append(bd - RR)

# Harmonic law numeric comparison.
law_rows = []
for i in range(1441):
    theta = 0.25 * i
    st345 = ck.state(theta, law="345")
    sth = ck.state(theta, law="harmonic")
    law_rows.append({
        "theta_deg": theta,
        "phase": st345["phase"],
        "s_345": st345["s"],
        "v_345": st345["v"],
        "a_345": st345["a"],
        "s_harmonic": sth["s"],
        "v_harmonic": sth["v"],
        "a_harmonic": sth["a"],
    })

# Frame measurements.  The profile points are taken from the actual cam mesh.
frame_rows = []
contact_rows = []
for f in range(FRAME_START, FRAME_END + 1):
    scene.frame_set(f)
    theta = ANGLE_PER_FRAME * (f - FRAME_START)
    st = ck.state(theta)
    tsec = (f - FRAME_START) / 24.0

    cam_mw = cam.matrix_world.copy()
    pts_world = [cam_mw @ v for v in front_local]
    pts_world.append(pts_world[0])
    pts2 = [(p.x, p.z) for p in pts_world[:-1]]
    pts2.append(pts2[0])

    rloc = roller.matrix_world.translation
    floc = follower.matrix_world.translation
    contact_dist, qx, qz, seg_i = nearest_on_profile(rloc.x, rloc.z, pts2)
    gap = contact_dist - RR
    ex = rloc.x - qx
    ez = rloc.z - qz
    elen = math.hypot(ex, ez)
    if elen > 1e-12:
        nx, nz = ex / elen, ez / elen
    else:
        nx, nz = 0.0, 1.0
    actual_pressure = math.degrees(math.acos(max(-1.0, min(1.0, nz))))
    cam_angle = -math.degrees(cam.rotation_euler.y) % 360.0
    cam_origin = cam.matrix_world.translation
    follower_rot = follower.rotation_euler
    roller_rot = roller.rotation_euler
    follower_x = floc.x
    follower_y = floc.y
    follower_z = floc.z
    roller_x = rloc.x
    roller_y = rloc.y
    roller_z = rloc.z

    row = {
        "frame": f,
        "time_s": tsec,
        "theta_deg": theta,
        "theta_mod_deg": theta % 360.0,
        "phase": st["phase"],
        "s_m": st["s"],
        "v_m_s": st["v"],
        "a_m_s2": st["a"],
        "roller_x_m": roller_x,
        "roller_y_m": roller_y,
        "roller_z_m": roller_z,
        "follower_origin_x_m": follower_x,
        "follower_origin_y_m": follower_y,
        "follower_origin_z_m": follower_z,
        "follower_rot_x_deg": math.degrees(follower_rot.x),
        "follower_rot_y_deg": math.degrees(follower_rot.y),
        "follower_rot_z_deg": math.degrees(follower_rot.z),
        "roller_rot_x_deg": math.degrees(roller_rot.x),
        "roller_rot_y_deg": math.degrees(roller_rot.y),
        "roller_rot_z_deg": math.degrees(roller_rot.z),
        "cam_rotation_y_deg": math.degrees(cam.rotation_euler.y),
        "cam_angle_measured_deg": cam_angle,
        "cam_origin_x_m": cam_origin.x,
        "cam_origin_y_m": cam_origin.y,
        "cam_origin_z_m": cam_origin.z,
        "cam_origin_error_m": math.hypot(cam_origin.x, cam_origin.y, cam_origin.z - 2.0),
        "contact_distance_m": contact_dist,
        "contact_gap_m": gap,
        "penetration_m": max(0.0, -gap),
        "separation_m": max(0.0, gap),
        "contact_point_x_m": qx,
        "contact_point_z_m": qz,
        "contact_segment": seg_i,
        "pressure_angle_actual_deg": actual_pressure,
        "pressure_angle_analytic_deg": st["pressure_angle_deg"],
    }
    frame_rows.append(row)
    contact_rows.append({
        "frame": f,
        "theta_deg": theta,
        "phase": st["phase"],
        "roller_center_x_m": roller_x,
        "roller_center_z_m": roller_z,
        "contact_point_x_m": qx,
        "contact_point_z_m": qz,
        "distance_m": contact_dist,
        "gap_m": gap,
        "penetration_m": max(0.0, -gap),
        "separation_m": max(0.0, gap),
        "pressure_angle_deg": actual_pressure,
        "contact_normal_x": nx,
        "contact_normal_z": nz,
    })

# Full cam profile table (1440 sampled points, no duplicate closure).
cam_profile_rows = []
for i in range(1440):
    theta = 0.25 * i
    st = ck.state(theta)
    kp = curv[i]
    cam_profile_rows.append({
        "theta_deg": theta,
        "phase": st["phase"],
        "s_m": st["s"],
        "ds_dtheta_m_per_rad": st["ds_dtheta"],
        "R_pitch_m": st["R_pitch"],
        "pitch_x_m": st["pitch_x"],
        "pitch_z_m": st["pitch_z"],
        "normal_x": st["normal_x"],
        "normal_z": st["normal_z"],
        "profile_x_m": st["profile_x"],
        "profile_z_m": st["profile_z"],
        "profile_radius_m": st["profile_radius"],
        "curvature_radius_m": kp[2],
        "signed_curvature_1_m": kp[1],
        "pressure_angle_deg": st["pressure_angle_deg"],
    })

pressure_rows = []
for st in pressure_samples:
    pressure_rows.append({
        "theta_deg": st["theta_deg"],
        "phase": st["phase"],
        "s_m": st["s"],
        "pressure_angle_deg": st["pressure_angle_deg"],
        "normal_x": st["normal_x"],
        "normal_z": st["normal_z"],
        "follower_direction_x": math.sin(math.radians(st["theta_deg"])),
        "follower_direction_z": math.cos(math.radians(st["theta_deg"])),
    })

ratio_rows = []
for i in range(1441):
    theta = 0.25 * i
    a = ck.state(theta, rb=1.5)
    b = ck.state(theta, rb=2.0)
    ratio_rows.append({
        "theta_deg": theta,
        "phase": a["phase"],
        "s_m": a["s"],
        "pressure_A_deg": a["pressure_angle_deg"],
        "pressure_B_deg": b["pressure_angle_deg"],
        "profile_radius_A_m": a["profile_radius"],
        "profile_radius_B_m": b["profile_radius"],
        "normal_A_x": a["normal_x"],
        "normal_A_z": a["normal_z"],
        "normal_B_x": b["normal_x"],
        "normal_B_z": b["normal_z"],
    })

write_csv(os.path.join(DOCS, "mechanism_data.csv"), frame_rows, list(frame_rows[0].keys()))
write_csv(os.path.join(DOCS, "contact_analysis.csv"), contact_rows, list(contact_rows[0].keys()))
write_csv(os.path.join(DOCS, "cam_profile.csv"), cam_profile_rows, list(cam_profile_rows[0].keys()))
write_csv(os.path.join(DOCS, "pressure_angle_analysis.csv"), pressure_rows, list(pressure_rows[0].keys()))
write_csv(os.path.join(DOCS, "ratio_comparison.csv"), ratio_rows, list(ratio_rows[0].keys()))
write_csv(os.path.join(DOCS, "law_comparison.csv"), law_rows, list(law_rows[0].keys()))

max_gap = max(r["gap_m"] for r in contact_rows)
min_gap = min(r["gap_m"] for r in contact_rows)
max_penetration = max(r["penetration_m"] for r in contact_rows)
max_separation = max(r["separation_m"] for r in contact_rows)
max_actual_pressure = max(r["pressure_angle_actual_deg"] for r in frame_rows)
max_actual_pressure_frame = max(frame_rows, key=lambda r: r["pressure_angle_actual_deg"])["frame"]
max_cam_origin = max(r["cam_origin_error_m"] for r in frame_rows)
max_follower_x = max(abs(r["follower_origin_x_m"]) for r in frame_rows)
max_follower_y = max(abs(r["follower_origin_y_m"]) for r in frame_rows)
max_follower_rot = max(max(abs(r["follower_rot_x_deg"]), abs(r["follower_rot_y_deg"]), abs(r["follower_rot_z_deg"])) for r in frame_rows)
max_roller_x = max(abs(r["roller_x_m"]) for r in frame_rows)
max_roller_rot = max(max(abs(r["roller_rot_y_deg"]), abs(r["roller_rot_z_deg"])) for r in frame_rows)
max_angle_step_error = max(abs((float(frame_rows[i + 1]["theta_deg"]) - float(frame_rows[i]["theta_deg"])) - ANGLE_PER_FRAME) for i in range(len(frame_rows) - 1))
max_pressure_delta = max(abs(r["pressure_angle_actual_deg"] - r["pressure_angle_analytic_deg"]) for r in frame_rows)
# The 0.25-degree table captures the analytic extrema better than the 7.5-degree render sampling.
a345_min = min(r["a_345"] for r in law_rows if r["theta_deg"] <= 720.0)
a345_max = max(r["a_345"] for r in law_rows if r["theta_deg"] <= 720.0)

summary = {
    "law": "3-4-5 polynomial, rise 0-90, dwell 90-150, return 150-270, dwell 270-360",
    "parameters": {"Rb": 1.5, "Rr": 0.25, "h": 1.0, "rev_s": 0.5, "duration_s": 8.0, "fps": 24, "frames": 192},
    "profile_samples": 1440,
    "profile_self_intersections": self_count,
    "profile_self_intersection_examples": self_examples,
    "profile_min_curvature_radius_m": min_curvature_radius,
    "profile_max_abs_curvature_1_per_m": max_abs_kappa,
    "profile_radius_min_m": min(profile_radii),
    "profile_radius_max_m": max(profile_radii),
    "profile_x_min_m": min(x for x, z in profile_pts_local),
    "profile_x_max_m": max(x for x, z in profile_pts_local),
    "profile_z_min_m": min(z for x, z in profile_pts_local),
    "profile_z_max_m": max(z for x, z in profile_pts_local),
    "max_pressure_angle_deg": max_pressure[0],
    "max_pressure_angle_at_theta_deg": max_pressure[1],
    "max_actual_pressure_angle_deg": max_actual_pressure,
    "max_actual_pressure_angle_frame": max_actual_pressure_frame,
    "contact_gap_min_m": min_gap,
    "contact_gap_max_m": max_gap,
    "max_penetration_m": max_penetration,
    "max_separation_m": max_separation,
    "max_cam_origin_error_m": max_cam_origin,
    "max_follower_x_error_m": max_follower_x,
    "max_follower_y_error_m": max_follower_y,
    "max_follower_rotation_deg": max_follower_rot,
    "max_roller_x_error_m": max_roller_x,
    "max_roller_rotation_deg": max_roller_rot,
    "max_cam_angle_step_error_deg": max_angle_step_error,
    "max_pressure_analytic_actual_delta_deg": max_pressure_delta,
    "s_min_m": min(r["s_m"] for r in frame_rows),
    "s_max_m": max(r["s_m"] for r in frame_rows),
    "v_min_m_s": min(r["v_m_s"] for r in frame_rows),
    "v_max_m_s": max(r["v_m_s"] for r in frame_rows),
    "a_min_frame_m_s2": min(r["a_m_s2"] for r in frame_rows),
    "a_max_frame_m_s2": max(r["a_m_s2"] for r in frame_rows),
    "a_min_analytic_m_s2": a345_min,
    "a_max_analytic_m_s2": a345_max,
    "B_self_intersections": B_self,
    "B_min_curvature_radius_m": B_min_curv,
    "B_max_pressure_angle_deg": B_max_pressure[0],
    "B_max_pressure_angle_at_theta_deg": B_max_pressure[1],
    "B_contact_gap_min_m": min(B_gaps),
    "B_contact_gap_max_m": max(B_gaps),
    "timestamp_utc": "2026-12-14",
}

with open(os.path.join(DOCS, "mechanism_summary.json"), "w", encoding="utf-8") as fp:
    json.dump(summary, fp, indent=2)
print(json.dumps(summary, indent=2))
print("WROTE", DOCS)
