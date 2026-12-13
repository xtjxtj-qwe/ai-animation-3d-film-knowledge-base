#!/usr/bin/env python3
"""Run the archive acceptance tests A-E and write an actual test log.

Tests:
A. Independent execution of the minimal example without Blender.
B. Two base radii (1.5 m and 2.0 m).
C. 3-4-5 and harmonic laws, including phase and endpoint behavior.
D. Geometric contact validation from a generated working profile.
E. Dependency scan for absolute paths, Blender object coupling and imports.

The script writes validation/test_results.txt.  It prints PASS/FAIL and exits
non-zero if any check fails; it never turns a failed check into a pass.
"""

from __future__ import annotations

import ast
import json
import math
import re
import subprocess
import sys
import traceback
from datetime import datetime
from pathlib import Path

EXP_ROOT = Path(__file__).resolve().parents[1]
REUSABLE = EXP_ROOT / "reusable"
EXAMPLE = REUSABLE / "examples" / "minimal_example.py"
TEST_LOG = EXP_ROOT / "validation" / "test_results.txt"

sys.path.insert(0, str(REUSABLE))

from cam_motion import CamMotion  # noqa: E402
from cam_profile import CamProfile, unsigned_acute_pressure_angle_deg  # noqa: E402
from cam_validation import validate_contact  # noqa: E402

LINES: list[str] = []
FAILURES: list[str] = []


def record(name: str, ok: bool, detail: str) -> None:
    status = "PASS" if ok else "FAIL"
    LINES.append(f"[{status}] {name}: {detail}")
    print(f"[{status}] {name}: {detail}")
    if not ok:
        FAILURES.append(name)


def test_a() -> dict:
    try:
        completed = subprocess.run(
            [sys.executable, str(EXAMPLE)],
            cwd=str(EXP_ROOT),
            capture_output=True,
            text=True,
            timeout=120,
        )
        output = completed.stdout.strip()
        payload = json.loads(output)
        ok = (
            completed.returncode == 0
            and payload["geometry"]["profile_samples"] == 1440
            and payload["geometry"]["profile_self_intersections"] == 0
            and payload["contact"]["passes_tolerance"] is True
        )
        record("A 独立调用", ok, f"exit={completed.returncode}, JSON parsed, contact_pass={payload['contact']['passes_tolerance']}")
        return payload
    except Exception as exc:
        record("A 独立调用", False, f"{type(exc).__name__}: {exc}")
        LINES.append(traceback.format_exc())
        return {}


def test_b() -> None:
    for rb in (1.5, 2.0):
        try:
            motion = CamMotion(law="345", lift_m=1.0, omega_rad_s=math.pi)
            profile = CamProfile(motion, base_radius_m=rb, roller_radius_m=0.25)
            stats = profile.statistics(count=1440)
            ok = (
                stats["profile_samples"] == 1440
                and stats["profile_self_intersections"] == 0
                and stats["closure_error_m"] <= 1e-9
                and stats["min_curvature_radius_m"] > 0.25
                and not stats["roller_radius_is_larger_than_min_curvature"]
            )
            record(
                f"B 参数变化 Rb={rb}",
                ok,
                f"samples={stats['profile_samples']}, self={stats['profile_self_intersections']}, "
                f"closure={stats['closure_error_m']:.3e}, min_curvature={stats['min_curvature_radius_m']:.6f}, "
                f"max_pressure={stats['max_pressure_angle_deg']:.6f}",
            )
        except Exception as exc:
            record(f"B 参数变化 Rb={rb}", False, f"{type(exc).__name__}: {exc}")


def test_c() -> None:
    for law in ("345", "harmonic"):
        try:
            motion = CamMotion(law=law, lift_m=1.0, omega_rad_s=math.pi)
            states = {a: motion.sample(a) for a in (0.0, 90.0, 150.0, 270.0, 360.0)}
            s_ok = (
                abs(states[0.0].s_m) < 1e-12
                and abs(states[90.0].s_m - 1.0) < 1e-12
                and abs(states[150.0].s_m - 1.0) < 1e-12
                and abs(states[270.0].s_m) < 1e-12
                and abs(states[360.0].s_m) < 1e-12
            )
            phase_ok = (
                states[0.0].phase == "rise"
                and states[90.0].phase == "dwell_high"
                and states[150.0].phase == "return"
                and states[270.0].phase == "dwell_low"
                and states[360.0].phase == "dwell_low"
            )
            if law == "345":
                endpoint_ok = all(abs(states[a].v_m_s) < 1e-9 and abs(states[a].a_m_s2) < 1e-9
                                  for a in (0.0, 90.0, 150.0, 270.0, 360.0))
                # Near the rise/high-dwell boundary the polynomial remains continuous.
                near = motion.sample(90.0 - 1e-6)
                continuity_ok = abs(near.a_m_s2 - states[90.0].a_m_s2) < 1e-5
                detail = f"s_ok={s_ok}, phase_ok={phase_ok}, endpoint_v/a_zero={endpoint_ok}, near_boundary_a={abs(near.a_m_s2):.3e}"
                ok = s_ok and phase_ok and endpoint_ok and continuity_ok
            else:
                peak_a = abs(states[0.0].a_m_s2)
                near = motion.sample(90.0 - 1e-6)
                jump = abs(near.a_m_s2 - states[90.0].a_m_s2)
                ok = s_ok and phase_ok and peak_a > 19.0 and jump > 19.0
                detail = f"s_ok={s_ok}, phase_ok={phase_ok}, start_a={peak_a:.6f}, boundary_a_jump={jump:.6f}"
            record(f"C 运动规律 {law}", ok, detail)
        except Exception as exc:
            record(f"C 运动规律 {law}", False, f"{type(exc).__name__}: {exc}")


def test_d() -> None:
    try:
        motion = CamMotion(law="345", lift_m=1.0, omega_rad_s=math.pi)
        profile = CamProfile(motion, base_radius_m=1.5, roller_radius_m=0.25)
        report = validate_contact(profile, sample_count=720, profile_samples=1440, tolerance_m=0.001)

        # Cross-check the generated profile coordinates against the audited
        # profile CSV.  This is a validation-time comparison only; the reusable
        # modules themselves never read experiment outputs.
        source_rows = []
        source_path = EXP_ROOT / "docs" / "cam_profile.csv"
        with source_path.open("r", encoding="utf-8", newline="") as fp:
            import csv
            source_rows = list(csv.DictReader(fp))
        generated = profile.samples(1440)
        if len(source_rows) != len(generated):
            profile_coordinate_delta = float("inf")
        else:
            profile_coordinate_delta = max(
                max(abs(float(row["profile_x_m"]) - sample.profile_x_m),
                    abs(float(row["profile_z_m"]) - sample.profile_z_m))
                for row, sample in zip(source_rows, generated)
            )

        ok = (
            report.passes_tolerance
            and report.max_penetration_m < 0.001
            and report.max_separation_m < 0.001
            and report.max_pressure_angle_deg < 30.0
            and profile_coordinate_delta < 1e-12
        )
        record(
            "D 接触验证",
            ok,
            f"samples={len(report.samples)}, max_penetration={report.max_penetration_m:.3e}, "
            f"max_separation={report.max_separation_m:.3e}, max_pressure={report.max_pressure_angle_deg:.6f}, "
            f"profile_vs_csv={profile_coordinate_delta:.3e}",
        )
    except Exception as exc:
        record("D 接触验证", False, f"{type(exc).__name__}: {exc}")


def test_e() -> None:
    try:
        python_files = sorted(REUSABLE.glob("*.py")) + sorted((REUSABLE / "examples").glob("*.py"))
        absolute_path_pattern = re.compile(r"\b[A-Za-z]:[\\/]")
        problems: list[str] = []
        allowed_modules = {
            "cam_motion", "cam_profile", "cam_validation", "__future__",
            "math", "dataclasses", "typing", "pathlib", "json", "sys",
            "os", "subprocess", "datetime", "hashlib", "csv", "ast", "re",
            "traceback",
        }
        for path in python_files:
            text = path.read_text(encoding="utf-8")
            if absolute_path_pattern.search(text):
                problems.append(f"{path.name}: absolute Windows path literal")
            if "bpy" in text or "bpy.data" in text:
                problems.append(f"{path.name}: Blender/bpy dependency")
            tree = ast.parse(text, filename=str(path))
            for node in ast.walk(tree):
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        root = alias.name.split(".")[0]
                        if root not in allowed_modules:
                            problems.append(f"{path.name}: undeclared import {alias.name}")
                elif isinstance(node, ast.ImportFrom):
                    root = (node.module or "").split(".")[0]
                    if node.level == 0 and root and root not in allowed_modules:
                        problems.append(f"{path.name}: undeclared import {node.module}")
        ok = not problems
        record("E 模块依赖", ok, f"files={len(python_files)}, problems={problems if problems else 'none'}")
    except Exception as exc:
        record("E 模块依赖", False, f"{type(exc).__name__}: {exc}")


def test_f() -> None:
    try:
        synthetic = {
            -1.0: 0.0,
            -0.5: 60.0,
            0.0: 90.0,
            0.5: 60.0,
            1.0: 0.0,
        }
        helper_ok = all(abs(unsigned_acute_pressure_angle_deg(dot) - expected) < 1e-9
                        for dot, expected in synthetic.items())
        motion = CamMotion(law="345", lift_m=1.0, omega_rad_s=math.pi)
        profile = CamProfile(motion, base_radius_m=1.5, roller_radius_m=0.25)
        samples = profile.samples(1440)
        range_ok = all(0.0 <= s.pressure_angle_deg <= 90.0 + 1e-12 for s in samples)
        max_pressure = max(s.pressure_angle_deg for s in samples)
        snapshot_ok = abs(max_pressure - 28.4772226848801) < 1e-9
        contact = validate_contact(profile, sample_count=720, profile_samples=1440)
        contact_range_ok = 0.0 <= contact.max_pressure_angle_deg <= 90.0
        ok = helper_ok and range_ok and snapshot_ok and contact_range_ok
        record(
            "F 压力角边界",
            ok,
            f"dot(-1/0/+1)={unsigned_acute_pressure_angle_deg(-1.0):.0f}/"
            f"{unsigned_acute_pressure_angle_deg(0.0):.0f}/{unsigned_acute_pressure_angle_deg(1.0):.0f}, "
            f"max_profile={max_pressure:.9f}, range_0_90={range_ok}, contact_max={contact.max_pressure_angle_deg:.6f}",
        )
    except Exception as exc:
        record("F 压力角边界", False, f"{type(exc).__name__}: {exc}")


def main() -> int:
    LINES.append("MechanicalCamFollower01 reusable asset tests")
    LINES.append(f"run_at_local={datetime.now().astimezone().isoformat(timespec='seconds')}")
    LINES.append(f"python={sys.version.split()[0]}")
    LINES.append("")

    test_a()
    test_b()
    test_c()
    test_d()
    test_e()
    test_f()

    LINES.append("")
    LINES.append("RESULT=" + ("PASS" if not FAILURES else "FAIL"))
    if FAILURES:
        LINES.append("FAILED=" + ", ".join(FAILURES))
    TEST_LOG.write_text("\n".join(LINES) + "\n", encoding="utf-8")
    print(f"RESULT={'PASS' if not FAILURES else 'FAIL'}")
    print(f"WROTE {TEST_LOG}")
    return 0 if not FAILURES else 1


if __name__ == "__main__":
    raise SystemExit(main())
