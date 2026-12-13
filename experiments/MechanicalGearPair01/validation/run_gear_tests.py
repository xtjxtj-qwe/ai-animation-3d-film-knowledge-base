"""Automated tests for the reusable MechanicalGearPair01 modules.

Run from the experiment directory:
    python validation/run_gear_tests.py

The script deliberately avoids Blender.  It exercises geometry, kinematics,
interference screening and the minimal example.  Results are written to
validation/gear_validation_results.json and validation/test_results.txt.
"""

from __future__ import annotations

import csv
import importlib
import json
import math
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
REUSABLE = BASE / "reusable"
sys.path.insert(0, str(REUSABLE))

import gear_geometry as gg  # noqa: E402
import gear_motion as gm  # noqa: E402
import gear_validation as gv  # noqa: E402

RESULTS = {}


def check(name: str, condition: bool, detail: str = "") -> None:
    RESULTS[name] = {"pass": bool(condition), "detail": detail}
    print(("PASS" if condition else "FAIL"), name, detail)


def test_a_geometry() -> None:
    pair = gm.standard_external_pair(0.02, 20, 30)
    r = gv.validate_pair(pair, interference_steps=36)
    check("A_center_distance", abs(r["center_distance_error_m"]) < 1e-12,
          f"a={r['actual_center_distance_m']:.12f} m, error={r['center_distance_error_m']:.3e}")
    check("A_ratio", abs(r["ratio_error"]) < 1e-12,
          f"i={r['ratio_abs']:.12f}, expected=1.5")
    check("A_direction", r["direction_ok"],
          f"omega2={r['driven_omega_rad_s']:.12f} rad/s")
    check("A_no_self_intersections", all(v == 0 for v in r["self_intersections"].values()),
          f"{r['self_intersections']}")
    check("A_no_local_overlap", r["interference_scan"]["max_overlap_points"] == 0,
          f"max overlap points={r['interference_scan']['max_overlap_points']}")
    check("A_tip_space", all(v > 0 for v in r["tip_space_deg"].values()),
          f"{r['tip_space_deg']}")
    RESULTS["A_profile_points"] = {
        "driver": len(pair.driver.profile_points()),
        "driven": len(pair.driven.profile_points()),
    }
    RESULTS["A_full"] = r


def test_b_parameters() -> None:
    cases = [
        ("B_18_24_m003", 0.03, 18, 24),
        ("C_20_30_m0025", 0.025, 20, 30),
    ]
    for name, m, z1, z2 in cases:
        pair = gm.standard_external_pair(m, z1, z2)
        r = gv.validate_pair(pair, interference_steps=36)
        check(f"{name}_geometry_pass", r["passes"],
              f"a={r['actual_center_distance_m']:.9f}, i={r['ratio_abs']:.9f}, "
              f"overlap={r['interference_scan']['max_overlap_points']}")
        RESULTS[name] = r


def test_c_motion_laws() -> None:
    pair = gm.standard_external_pair(0.02, 20, 30)
    s = pair.sample(math.radians(90.0), math.pi / 2.0)
    check("C_90deg_angle", abs(s["driven_angle_rad"] - math.radians(-60.0)) < 1e-12,
          f"theta2={math.degrees(s['driven_angle_rad']):.9f} deg")
    check("C_90deg_omega", abs(s["driven_omega_rad_s"] + (math.pi / 3.0)) < 1e-12,
          f"omega2={s['driven_omega_rad_s']:.9f} rad/s")
    check("C_direction", s["directions_opposite"], "omega1 * omega2 < 0")
    check("C_ratio", abs(abs(math.radians(90.0) / s["driven_angle_rad"]) - 1.5) < 1e-12,
          "abs(theta_driver/theta_driven)=1.5 = z2/z1")
    cycle = pair.sample_cycle(steps=96, omega_driver_rad_s=math.pi / 2.0)
    check("C_cycle_length", len(cycle) == 97, f"{len(cycle)} samples including duplicate endpoint")
    check("C_endpoint_mod", abs(cycle[-1]["driven_angle_rad"] + 4.0 * math.pi / 3.0) < 1e-12,
          "one driver revolution -> -240 deg driven")


def test_d_blender_export() -> None:
    path = BASE / "validation" / "blender_motion.csv"
    if not path.exists():
        check("D_blender_csv", False, "missing blender_motion.csv")
        return
    rows = list(csv.DictReader(path.open(encoding="utf-8")))
    if not rows:
        check("D_blender_csv", False, "empty blender_motion.csv")
        return

    def unwrap(values: list[float]) -> list[float]:
        out = [values[0]]
        for value in values[1:]:
            delta = value - out[-1]
            delta = (delta + 180.0) % 360.0 - 180.0
            out.append(out[-1] + delta)
        return out

    d1 = unwrap([float(r["driver_angle_measured_deg"]) for r in rows])
    d2 = unwrap([float(r["driven_angle_measured_deg"]) for r in rows])
    span1 = d1[-1] - d1[0]
    span2 = d2[-1] - d2[0]
    check("D_frames_96", len(rows) == 96, f"{len(rows)} frames")
    check("D_driver_span", abs(span1 - 360.0) < 1e-3, f"{span1:.9f} deg")
    check("D_driven_span_opposite", abs(span2 + 240.0) < 1e-2, f"{span2:.9f} deg")
    check("D_measured_ratio", abs(abs(span1 / span2) - 1.5) < 1e-5,
          f"abs(driver/driven)={abs(span1/span2):.9f}")
    RESULTS["D_blender_measurement"] = {
        "frames": len(rows),
        "driver_span_deg": span1,
        "driven_span_deg": span2,
        "speed_ratio_abs": abs(span1 / span2),
    }


def test_e_dependencies() -> None:
    modules = [gg.__file__, gm.__file__, gv.__file__]
    check("E_no_absolute_windows_paths", all("G:\\" not in Path(p).read_text(encoding="utf-8") for p in modules),
          "source text scan")
    check("E_no_blender_import", all("import bpy" not in Path(p).read_text(encoding="utf-8") for p in modules),
          "pure-Python modules")

    proc = subprocess.run(
        [sys.executable, str(BASE / "reusable" / "examples" / "minimal_example.py")],
        cwd=str(BASE), capture_output=True, text=True, timeout=60,
    )
    check("E_minimal_example_runs", proc.returncode == 0 and "MINIMAL_EXAMPLE_OK" in proc.stdout,
          f"returncode={proc.returncode}")
    RESULTS["E_minimal_stdout"] = proc.stdout
    if proc.stderr:
        RESULTS["E_minimal_stderr"] = proc.stderr


def main() -> int:
    print("MechanicalGearPair01 reusable-module tests")
    test_a_geometry()
    test_b_parameters()
    test_c_motion_laws()
    test_d_blender_export()
    test_e_dependencies()

    passed = sum(1 for item in RESULTS.values() if isinstance(item, dict) and item.get("pass") is True)
    failed = sum(1 for item in RESULTS.values() if isinstance(item, dict) and item.get("pass") is False)
    print(f"SUMMARY: {passed} PASS, {failed} FAIL")
    out = BASE / "validation" / "gear_validation_results.json"
    out.write_text(json.dumps(RESULTS, indent=2, ensure_ascii=False), encoding="utf-8")
    print("wrote", out)
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
