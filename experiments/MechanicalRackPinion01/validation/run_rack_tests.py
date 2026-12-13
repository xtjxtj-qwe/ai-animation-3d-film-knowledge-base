"""Automated tests for the reusable MechanicalRackPinion01 modules.

Run from the experiment directory:
    python validation/run_rack_tests.py
"""

from __future__ import annotations

import csv
import json
import math
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / "reusable"))

import rack_geometry as rg  # noqa: E402
import rack_motion as rm  # noqa: E402
import rack_validation as rv  # noqa: E402

RESULTS = {}


def check(name: str, condition: bool, detail: str = "") -> None:
    RESULTS[name] = {"pass": bool(condition), "detail": detail}
    print(("PASS" if condition else "FAIL"), name, detail)


def test_a_geometry() -> None:
    pair = rm.standard_rack_pinion(0.02, 20, 1.25)
    r = rv.validate_pair(pair, interference_steps=36)
    check("A_center_height", abs(r["center_height_error_m"]) < 1e-12,
          f"r={r['center_height_m']:.12f}, error={r['center_height_error_m']:.3e}")
    check("A_pitch", abs(r["pitch_m"] - math.pi * 0.02) < 1e-12,
          f"p={r['pitch_m']:.12f}")
    check("A_x_equals_r_theta", max(r["x_errors_m"]) < 1e-12,
          f"max_error={max(r['x_errors_m']):.3e} m")
    check("A_v_equals_r_omega", max(r["v_errors_m_s"]) < 1e-12,
          f"max_error={max(r['v_errors_m_s']):.3e} m/s")
    check("A_self_intersections", all(v == 0 for v in r["self_intersections"].values()),
          f"{r['self_intersections']}")
    check("A_local_overlap", r["interference_scan"]["max_overlap_points"] == 0,
          f"max_overlap={r['interference_scan']['max_overlap_points']}")
    check("A_phase", r["phase_errors"]["pinion_tooth_at_minus_z_error_deg"] < 1e-9
          and r["phase_errors"]["rack_gap_at_x_zero_error_m"] < 1e-9,
          f"{r['phase_errors']}")
    RESULTS["A_full"] = r


def test_b_parameters() -> None:
    cases = [
        ("B_18_m003", 0.03, 18, 1.2),
        ("C_24_m0025", 0.025, 24, 1.4),
    ]
    for name, m, z, length in cases:
        pair = rm.standard_rack_pinion(m, z, length)
        r = rv.validate_pair(pair, interference_steps=36)
        check(f"{name}_geometry", r["passes"],
              f"r={pair.pinion.pitch_radius_m:.6f}, pitch={pair.pitch_m:.6f}, "
              f"length={pair.rack.length_m:.6f}, overlap={r['interference_scan']['max_overlap_points']}")
        RESULTS[name] = r


def test_c_motion() -> None:
    pair = rm.standard_rack_pinion(0.02, 20, 1.25)
    theta = math.radians(90.0)
    omega = math.pi / 2.0
    s = pair.sample(theta, omega)
    check("C_x", abs(s["rack_x_m"] - pair.pinion.pitch_radius_m * theta) < 1e-12,
          f"x={s['rack_x_m']:.12f} m")
    check("C_v", abs(s["rack_v_m_s"] - pair.pinion.pitch_radius_m * omega) < 1e-12,
          f"v={s['rack_v_m_s']:.12f} m/s")
    check("C_positive_x", s["rack_x_m"] > 0.0, "positive theta -> positive X")
    reverse = pair.sample(-theta, omega)
    check("C_reverse", reverse["rack_x_m"] < 0.0,
          f"negative theta -> x={reverse['rack_x_m']:.12f} m")
    cycle = pair.sample_cycle(96, omega)
    check("C_cycle_length", len(cycle) == 97, f"{len(cycle)} samples")
    check("C_one_rev_pitch_travel",
          abs(cycle[-1]["rack_x_m"] - 2.0 * math.pi * pair.pinion.pitch_radius_m) < 1e-12,
          f"one rev x={cycle[-1]['rack_x_m']:.9f} m = z*pitch")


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
            delta = (value - out[-1] + 180.0) % 360.0 - 180.0
            out.append(out[-1] + delta)
        return out

    measured = unwrap([float(r["pinion_angle_measured_deg"]) for r in rows])
    nominal = [float(r["theta_nominal_deg"]) for r in rows]
    rack_measured = [float(r["rack_x_measured_m"]) for r in rows]
    rack_nominal = [float(r["rack_x_nominal_m"]) for r in rows]
    angle_error = max(abs(a - b) for a, b in zip(measured, nominal))
    rack_error = max(abs(a - b) for a, b in zip(rack_measured, rack_nominal))
    check("D_frames_96", len(rows) == 96, f"{len(rows)} frames")
    check("D_pinion_angle_tracking", angle_error < 1e-4, f"max_error={angle_error:.3e} deg")
    check("D_rack_tracking", rack_error < 1e-6, f"max_error={rack_error:.3e} m")
    check("D_forward", rack_measured[24] > 0.30, f"x(f25)={rack_measured[24]:.6f} m")
    check("D_reverse", rack_measured[72] < -0.30, f"x(f73)={rack_measured[72]:.6f} m")
    RESULTS["D_blender_measurement"] = {
        "frames": len(rows),
        "pinion_angle_error_deg": angle_error,
        "rack_x_error_m": rack_error,
        "x_at_f25_m": rack_measured[24],
        "x_at_f73_m": rack_measured[72],
    }


def test_e_dependencies() -> None:
    modules = [rg.__file__, rm.__file__, rv.__file__]
    check("E_no_absolute_windows_paths",
          all("G:\\" not in Path(p).read_text(encoding="utf-8") for p in modules),
          "source scan")
    check("E_no_blender_import",
          all("import bpy" not in Path(p).read_text(encoding="utf-8") for p in modules),
          "pure Python")
    proc = subprocess.run(
        [sys.executable, str(BASE / "reusable" / "examples" / "minimal_example.py")],
        cwd=str(BASE), capture_output=True, text=True, timeout=60,
    )
    check("E_minimal_example_runs",
          proc.returncode == 0 and "MINIMAL_EXAMPLE_OK" in proc.stdout,
          f"returncode={proc.returncode}")
    RESULTS["E_minimal_stdout"] = proc.stdout
    if proc.stderr:
        RESULTS["E_minimal_stderr"] = proc.stderr


def main() -> int:
    print("MechanicalRackPinion01 reusable-module tests")
    test_a_geometry()
    test_b_parameters()
    test_c_motion()
    test_d_blender_export()
    test_e_dependencies()
    passed = sum(1 for item in RESULTS.values()
                 if isinstance(item, dict) and item.get("pass") is True)
    failed = sum(1 for item in RESULTS.values()
                 if isinstance(item, dict) and item.get("pass") is False)
    print(f"SUMMARY: {passed} PASS, {failed} FAIL")
    out = BASE / "validation" / "rack_validation_results.json"
    out.write_text(json.dumps(RESULTS, indent=2, ensure_ascii=False), encoding="utf-8")
    print("wrote", out)
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
