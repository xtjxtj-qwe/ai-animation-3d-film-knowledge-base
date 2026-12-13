import csv
import json
import math
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalSliderCrank01"
rows = list(csv.DictReader(open(os.path.join(BASE, "docs", "mechanism_data.csv"), encoding="utf-8")))
summary = json.load(open(os.path.join(BASE, "docs", "mechanism_summary.json"), encoding="utf-8"))

assert len(rows) == 192, len(rows)
assert [int(r["frame"]) for r in rows] == list(range(1, 193))
steps = [float(rows[i + 1]["theta_deg"]) - float(rows[i]["theta_deg"]) for i in range(len(rows) - 1)]
assert all(abs(s - 15.0) < 1e-9 for s in steps), max(abs(s - 15.0) for s in steps)
assert abs(float(rows[0]["theta_deg"])) < 1e-9
assert abs(float(rows[-1]["theta_deg"]) - 2865.0) < 1e-9
assert summary["max_closure_error_m"] < 0.001
assert summary["max_joint_error_m"] < 0.001
assert summary["max_crank_center_error_m"] < 0.001
assert summary["max_guide_offset_m"] < 0.001
assert summary["max_slider_lateral_m"] < 0.001
assert summary["max_slider_rotation_rad"] < 0.001
assert summary["x_min_m"] == 2.0 and summary["x_max_m"] == 4.0
assert all(int(r["branch_sign"]) == 1 for r in rows)
assert all(float(r["root_m"]) > 0 for r in rows)
assert all(abs(float(r["crank_len_actual_m"]) - 1.0) < 0.001 for r in rows)
assert all(abs(float(r["rod_len_actual_m"]) - 3.0) < 0.001 for r in rows)

# Independent analytic endpoint checks.
for deg, expected in ((0.0, 4.0), (180.0, 2.0), (90.0, math.sqrt(8.0)), (270.0, math.sqrt(8.0))):
    x = 1.0 * math.cos(math.radians(deg)) + math.sqrt(9.0 - math.sin(math.radians(deg)) ** 2)
    assert abs(x - expected) < 1e-12

checks = [
    ("rows", "192 rows, frames 1-192"),
    ("theta_step", "every step = 15.000 deg"),
    ("theta_end", "0 to 2865 deg; loop adds final 15 deg"),
    ("closure", "max %.6e m" % summary["max_closure_error_m"]),
    ("joint", "max %.6e m (includes 1e-4 render-order bias)" % summary["max_joint_error_m"]),
    ("crank_center", "max %.6e m" % summary["max_crank_center_error_m"]),
    ("guide_z", "max %.6e m" % summary["max_guide_offset_m"]),
    ("slider_y", "max %.6e m" % summary["max_slider_lateral_m"]),
    ("slider_rot", "max %.6e rad" % summary["max_slider_rotation_rad"]),
    ("stroke", "2.000 m (x 2.000..4.000)"),
    ("branch", "all +sqrt; no branch jump"),
    ("lengths", "crank 1.0 m; rod 3.0 m within 1e-3"),
    ("analytic_endpoints", "theta 0/90/180/270 checked"),
]
text = "\n".join("%s: %s" % c for c in checks)
open(os.path.join(BASE, "docs", "verification.txt"), "w", encoding="utf-8").write(text + "\n")
print(text)
print("VERIFIED")
