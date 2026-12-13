import bpy
import csv
import json
import math
import os
import sys
from mathutils import Vector

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalFourBar01"
sys.path.insert(0, os.path.join(BASE, "scripts"))
from fourbar_kinematics import GROUND_AD, CRANK_AB, COUPLER_BC, ROCKER_CD  # noqa: E402

DOCS = os.path.join(BASE, "docs")
os.makedirs(DOCS, exist_ok=True)

scene = bpy.context.scene
crank = bpy.data.objects["Crank_AB"]
coupler = bpy.data.objects["Coupler_BC"]
rocker = bpy.data.objects["Rocker_CD"]
ground = bpy.data.objects["Ground_AD"]


def end_point(obj, x):
    return obj.matrix_world @ Vector((x, 0.0, 0.0))


def point2(v):
    return (float(v.x), float(v.z))


def angle_between(v1, v2):
    n1 = math.hypot(v1[0], v1[1])
    n2 = math.hypot(v2[0], v2[1])
    c = max(-1.0, min(1.0, (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2)))
    return math.degrees(math.acos(c))


def unwrap(prev, cur):
    while cur - prev > 180.0:
        cur -= 360.0
    while cur - prev < -180.0:
        cur += 360.0
    return cur


rows = []
prev_out = None
prev_coupler = None
max_link_err = 0.0
max_closure = 0.0
max_joint_gap = 0.0
max_fixed_drift = 0.0
branch_jumps = 0
max_out_step = 0.0
dead_frames = []
last_out = None

for f in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(f)
    bpy.context.view_layer.update()

    A = point2(end_point(ground, 0.0))
    D = point2(end_point(ground, GROUND_AD))
    Bcrank = point2(end_point(crank, CRANK_AB))
    Bcoupler = point2(end_point(coupler, 0.0))
    Ccoupler = point2(end_point(coupler, COUPLER_BC))
    Crocker = point2(end_point(rocker, ROCKER_CD))
    Dr = point2(end_point(rocker, 0.0))

    AB = math.dist(A, Bcrank)
    BC = math.dist(Bcoupler, Ccoupler)
    CD = math.dist(Dr, Crocker)
    DA = math.dist(A, D)
    length_err = max(
        abs(AB - CRANK_AB),
        abs(BC - COUPLER_BC),
        abs(CD - ROCKER_CD),
        abs(DA - GROUND_AD),
    )
    closure = max(length_err, math.dist(Bcrank, Bcoupler), math.dist(Ccoupler, Crocker))
    max_link_err = max(max_link_err, length_err)
    max_closure = max(max_closure, closure)
    max_joint_gap = max(
        max_joint_gap,
        math.dist(Bcrank, Bcoupler),
        math.dist(Ccoupler, Crocker),
        math.dist(A, point2(end_point(crank, 0.0))),
        math.dist(D, Dr),
    )
    max_fixed_drift = max(
        max_fixed_drift,
        math.dist(A, (0.0, 1.9)),
        math.dist(D, (GROUND_AD, 1.9)),
    )

    input_angle = -math.degrees(crank.rotation_euler.y)
    out_raw = math.degrees(math.atan2(Crocker[1] - D[1], Crocker[0] - D[0]))
    if prev_out is None:
        out = out_raw
    else:
        out = unwrap(prev_out, out_raw)
    prev_out = out

    coupler_raw = math.degrees(math.atan2(Ccoupler[1] - Bcoupler[1], Ccoupler[0] - Bcoupler[0]))
    if prev_coupler is None:
        coupler_angle = coupler_raw
    else:
        coupler_angle = unwrap(prev_coupler, coupler_raw)
    prev_coupler = coupler_angle

    ab = (Bcrank[0] - A[0], Bcrank[1] - A[1])
    bc = (Ccoupler[0] - Bcoupler[0], Ccoupler[1] - Bcoupler[1])
    cb = (-bc[0], -bc[1])
    cd = (D[0] - Ccoupler[0], D[1] - Ccoupler[1])
    col = angle_between(ab, bc)
    mu = angle_between(cb, cd)
    mu_eff = min(mu, 180.0 - mu)
    dead_dist = min(col, 180.0 - col)
    if dead_dist < 1.0:
        dead_frames.append({"frame": f, "input_angle_deg": round(input_angle, 6), "crank_coupler_deg": round(col, 6), "output_angle_deg": round(out, 6)})

    rows.append({
        "frame": f,
        "time_s": round((f - 1) / scene.render.fps, 6),
        "input_angle_deg": round(input_angle, 6),
        "cycle_angle_deg": round(input_angle % 360.0, 6),
        "output_angle_deg": round(out, 6),
        "coupler_angle_deg": round(coupler_angle, 6),
        "crank_coupler_deg": round(col, 6),
        "transmission_deg": round(mu, 6),
        "transmission_effective_deg": round(mu_eff, 6),
        "closure_error_m": closure,
        "AB_len": AB,
        "BC_len": BC,
        "CD_len": CD,
        "DA_len": DA,
        "A_x": A[0], "A_z": A[1],
        "B_x": Bcrank[0], "B_z": Bcrank[1],
        "C_x": Ccoupler[0], "C_z": Ccoupler[1],
        "D_x": D[0], "D_z": D[1],
        "rocker_omega_deg_s": 0.0,
        "branch_jump": 0,
    })

# Angular velocity from the unwrapped output angle; central difference inside.
dt = 1.0 / scene.render.fps
for i in range(len(rows)):
    if i == 0:
        omega = (rows[1]["output_angle_deg"] - rows[0]["output_angle_deg"]) / dt
    elif i == len(rows) - 1:
        omega = (rows[-1]["output_angle_deg"] - rows[-2]["output_angle_deg"]) / dt
    else:
        omega = (rows[i + 1]["output_angle_deg"] - rows[i - 1]["output_angle_deg"]) / (2.0 * dt)
    rows[i]["rocker_omega_deg_s"] = round(omega, 6)

# A change over 10 deg per frame is a branch-jump indicator, not normal travel.
for i in range(1, len(rows)):
    step = abs(rows[i]["output_angle_deg"] - rows[i - 1]["output_angle_deg"])
    rows[i]["branch_jump"] = 1 if step > 10.0 else 0
    branch_jumps += rows[i]["branch_jump"]
    max_out_step = max(max_out_step, step)

csv_path = os.path.join(DOCS, "mechanism_data.csv")
with open(csv_path, "w", newline="", encoding="utf-8") as fh:
    writer = csv.DictWriter(fh, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)

# First-revolution interval: f=1..96 in this 192-frame, two-revolution animation.
# The angle at f96 is 360 deg, so f1..f96 is the first full revolution.
first = [r for r in rows if r["frame"] <= 96]
stats = {
    "frames": len(rows),
    "fps": scene.render.fps,
    "duration_s": scene.render.fps and (len(rows) - 1) / scene.render.fps,
    "revolutions": 2,
    "input_start_deg": rows[0]["input_angle_deg"],
    "input_end_deg": rows[-1]["input_angle_deg"],
    "max_link_length_error_m": max_link_err,
    "max_closure_error_m": max_closure,
    "max_joint_gap_m": max_joint_gap,
    "max_fixed_pivot_drift_m": max_fixed_drift,
    "max_rod_scale_deviation": max(abs(s - 1.0) for ob in (ground, crank, coupler, rocker) for s in ob.scale),
    "max_output_step_deg": max_out_step,
    "branch_jumps": branch_jumps,
    "output_min_deg": min(r["output_angle_deg"] for r in rows),
    "output_max_deg": max(r["output_angle_deg"] for r in rows),
    "output_range_deg": max(r["output_angle_deg"] for r in rows) - min(r["output_angle_deg"] for r in rows),
    "max_rocker_omega_deg_s": max(abs(r["rocker_omega_deg_s"]) for r in rows),
    "transmission_min_deg": min(r["transmission_deg"] for r in rows),
    "transmission_max_deg": max(r["transmission_deg"] for r in rows),
    "transmission_effective_min_deg": min(r["transmission_effective_deg"] for r in rows),
    "transmission_effective_max_deg": max(r["transmission_effective_deg"] for r in rows),
    "dead_frames": dead_frames,
    "first_revolution": {
        "frames": len(first),
        "input_start_deg": first[0]["input_angle_deg"],
        "input_end_deg": first[-1]["input_angle_deg"],
        "output_min_deg": min(r["output_angle_deg"] for r in first),
        "output_max_deg": max(r["output_angle_deg"] for r in first),
        "dead_frames": [d for d in dead_frames if d["frame"] <= 96],
    },
}
with open(os.path.join(DOCS, "mechanism_check.json"), "w", encoding="utf-8") as fh:
    json.dump(stats, fh, indent=2, ensure_ascii=False)

print("CSV", csv_path)
print("STATS", json.dumps(stats, indent=2, ensure_ascii=False))
