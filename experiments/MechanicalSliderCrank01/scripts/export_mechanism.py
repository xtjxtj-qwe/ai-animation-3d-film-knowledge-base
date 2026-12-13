import bpy
import csv
import math
import os
import sys

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalSliderCrank01"
sys.path.insert(0, os.path.join(BASE, "scripts"))
from slider_kinematics import CRANK_R, ROD_L, solve, unwrap_deg  # noqa: E402

FRAME_START = 1
FRAME_END = 192
FPS = 24
GUIDE_Z = 2.40
ANGLE_PER_FRAME = 360.0 / FPS

scene = bpy.context.scene
crank = bpy.data.objects["Crank_AB"]
rod = bpy.data.objects["ConnectingRod_BC"]
slider = bpy.data.objects["Slider_C"]
pin_c = bpy.data.objects["Joint_C"]

rows = []
prev_rod = None
theta_values = []
x_values = []

for frame in range(FRAME_START, FRAME_END + 1):
    scene.frame_set(frame)
    theta = ANGLE_PER_FRAME * (frame - FRAME_START)
    p = solve(theta)

    a_world = crank.matrix_world.translation.copy()
    b_world = (crank.matrix_world @ bpy.data.objects["Joint_B"].location).copy()
    c_world = slider.matrix_world.translation.copy()
    rod_tip = rod.matrix_world @ __import__("mathutils").Vector((ROD_L, 0.0, 0.0))
    rod_origin = rod.matrix_world.translation.copy()

    crank_len_actual = (b_world - a_world).length
    rod_len_actual = (c_world - rod_origin).length
    joint_error = max((rod_origin - b_world).length, (rod_tip - c_world).length)
    crank_center_error = math.hypot(a_world.x, a_world.z - GUIDE_Z)
    guide_offset = c_world.z - GUIDE_Z
    slider_lateral = c_world.y
    slider_rot = abs(slider.rotation_euler.x) + abs(slider.rotation_euler.y) + abs(slider.rotation_euler.z)

    rod_angle = math.degrees(math.atan2(rod_tip.z - rod_origin.z, rod_tip.x - rod_origin.x))
    if prev_rod is not None:
        rod_angle = unwrap_deg(prev_rod, rod_angle)
    prev_rod = rod_angle

    theta_values.append(theta)
    x_values.append(c_world.x)
    rows.append({
        "frame": frame,
        "time_s": (frame - FRAME_START) / FPS,
        "theta_deg": theta,
        "crank_angle_deg": math.degrees(math.atan2(b_world.z - a_world.z, b_world.x - a_world.x)) % 360.0,
        "A_x": a_world.x,
        "A_y": a_world.y,
        "A_z": a_world.z,
        "B_x": b_world.x,
        "B_y": b_world.y,
        "B_z": b_world.z,
        "C_x": c_world.x,
        "C_y": c_world.y,
        "C_z": c_world.z,
        "rod_tip_x": rod_tip.x,
        "rod_tip_y": rod_tip.y,
        "rod_tip_z": rod_tip.z,
        "slider_x": c_world.x,
        "slider_y": c_world.y,
        "slider_z": c_world.z,
        "crank_len_actual_m": crank_len_actual,
        "rod_len_actual_m": rod_len_actual,
        "closure_error_m": max(abs(crank_len_actual - CRANK_R), abs(rod_len_actual - ROD_L)),
        "joint_error_m": joint_error,
        "crank_center_error_m": crank_center_error,
        "guide_offset_m": guide_offset,
        "slider_lateral_m": slider_lateral,
        "slider_rotation_rad": slider_rot,
        "rod_angle_deg": rod_angle,
        "x_analytic_m": p["x"],
        "root_m": p["root"],
        "branch_sign": p["branch_sign"],
        "v_analytic_m_s": p["v"],
        "a_analytic_m_s2": p["a"],
        "v_numeric_m_s": None,
        "a_numeric_m_s2": None,
    })

# Numeric derivatives from the actual animated samples.
dt = 1.0 / FPS
for i, row in enumerate(rows):
    if 0 < i < len(rows) - 1:
        row["v_numeric_m_s"] = (rows[i + 1]["slider_x"] - rows[i - 1]["slider_x"]) / (2.0 * dt)
        row["a_numeric_m_s2"] = (rows[i + 1]["slider_x"] - 2.0 * rows[i]["slider_x"] + rows[i - 1]["slider_x"]) / (dt * dt)
    elif i == 0:
        row["v_numeric_m_s"] = (rows[i + 1]["slider_x"] - rows[i]["slider_x"]) / dt
        row["a_numeric_m_s2"] = (rows[i + 2]["slider_x"] - 2.0 * rows[i + 1]["slider_x"] + rows[i]["slider_x"]) / (dt * dt)
    else:
        row["v_numeric_m_s"] = (rows[i]["slider_x"] - rows[i - 1]["slider_x"]) / dt
        row["a_numeric_m_s2"] = (rows[i]["slider_x"] - 2.0 * rows[i - 1]["slider_x"] + rows[i - 2]["slider_x"]) / (dt * dt)
    row["v_error_m_s"] = row["v_numeric_m_s"] - row["v_analytic_m_s"]
    row["a_error_m_s2"] = row["a_numeric_m_s2"] - row["a_analytic_m_s2"]

os.makedirs(os.path.join(BASE, "docs"), exist_ok=True)
csv_path = os.path.join(BASE, "docs", "mechanism_data.csv")
with open(csv_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)

# Parameter comparison: A = r1/L3, B = r1/L2. Same angle samples.
comp = []
for row in rows:
    theta = row["theta_deg"]
    a = solve(theta, r=1.0, rod_l=3.0)
    b = solve(theta, r=1.0, rod_l=2.0)
    comp.append({
        "theta_deg": theta,
        "x_L3_m": a["x"],
        "x_L2_m": b["x"],
        "v_L3_m_s": a["v"],
        "v_L2_m_s": b["v"],
        "a_L3_m_s2": a["a"],
        "a_L2_m_s2": b["a"],
        "rod_angle_L3_deg": a["rod_angle_deg"],
        "rod_angle_L2_deg": b["rod_angle_deg"],
        "root_L3_m": a["root"],
        "root_L2_m": b["root"],
    })
comp_path = os.path.join(BASE, "docs", "ratio_comparison.csv")
with open(comp_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=list(comp[0].keys()))
    writer.writeheader()
    writer.writerows(comp)

# Summary for the report, computed from the exported rows, not hand-authored.
summary = {
    "frames": len(rows),
    "duration_s": len(rows) / FPS,
    "theta_start_deg": rows[0]["theta_deg"],
    "theta_end_deg": rows[-1]["theta_deg"],
    "x_min_m": min(r["slider_x"] for r in rows),
    "x_max_m": max(r["slider_x"] for r in rows),
    "x_stroke_m": max(r["slider_x"] for r in rows) - min(r["slider_x"] for r in rows),
    "max_closure_error_m": max(r["closure_error_m"] for r in rows),
    "max_joint_error_m": max(r["joint_error_m"] for r in rows),
    "max_crank_len_error_m": max(abs(r["crank_len_actual_m"] - CRANK_R) for r in rows),
    "max_rod_len_error_m": max(abs(r["rod_len_actual_m"] - ROD_L) for r in rows),
    "max_crank_center_error_m": max(r["crank_center_error_m"] for r in rows),
    "max_guide_offset_m": max(abs(r["guide_offset_m"]) for r in rows),
    "max_slider_lateral_m": max(abs(r["slider_lateral_m"]) for r in rows),
    "max_slider_rotation_rad": max(r["slider_rotation_rad"] for r in rows),
    "max_v_numeric_abs_m_s": max(abs(r["v_numeric_m_s"]) for r in rows),
    "max_a_numeric_abs_m_s2": max(abs(r["a_numeric_m_s2"]) for r in rows),
    "v_rms_error_m_s": (sum(r["v_error_m_s"] ** 2 for r in rows) / len(rows)) ** 0.5,
    "a_rms_error_m_s2": (sum(r["a_error_m_s2"] ** 2 for r in rows) / len(rows)) ** 0.5,
    "max_root_L2_minus_L3_m": max(
        abs(solve(r["theta_deg"], rod_l=2.0)["root"] - solve(r["theta_deg"], rod_l=3.0)["root"]) for r in rows
    ),
}
import json
with open(os.path.join(BASE, "docs", "mechanism_summary.json"), "w", encoding="utf-8") as f:
    json.dump(summary, f, indent=2, ensure_ascii=False)

print("CSV", csv_path)
print("COMP", comp_path)
print(json.dumps(summary, indent=2, ensure_ascii=False))
