"""Test suite for the screw-drive reusable modules."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    ScrewDrive,
    ScrewSpec,
    build_screw_assembly,
    linear_speed,
    rotation_to_linear,
    validate_screw,
)

PASS = 0
FAIL = 0
LINES = []


def check(name: str, condition: bool, detail: object = "") -> None:
    global PASS, FAIL
    if condition:
        PASS += 1
        LINES.append(f"PASS | {name}")
    else:
        FAIL += 1
        LINES.append(f"FAIL | {name} | {detail}")


def close(a: float, b: float, tol: float = 1e-9) -> bool:
    return abs(a - b) <= tol


def main() -> int:
    A = ScrewSpec(pitch_m=0.005, starts=1, major_diameter_m=0.020,
                  length_m=0.120, nut_length_m=0.025)
    B = ScrewSpec(pitch_m=0.004, starts=4, major_diameter_m=0.030,
                  length_m=0.160, nut_length_m=0.030)

    for name, spec in (("A", A), ("B", B)):
        asm = build_screw_assembly(spec)
        r = validate_screw(spec, asm)
        for c in r["checks"]:
            check(f"{name} " + c["name"], c["passed"], c["detail"])

    check("A lead 0.005", close(A.lead_m, 0.005, 1e-12), A.lead_m)
    check("B lead 0.016", close(B.lead_m, 0.016, 1e-12), B.lead_m)
    check("A single start", A.starts == 1, A.starts)
    check("B four starts", B.starts == 4, B.starts)
    check("A thread count", len(build_screw_assembly(A).threads) == 1)
    check("B thread count", len(build_screw_assembly(B).threads) == 4)
    check("A lead angle ~4.94 deg", close(A.lead_angle_deg, 4.943622938865305, 1e-6), A.lead_angle_deg)
    check("B lead angle ~10.38 deg", close(B.lead_angle_deg, 10.381462992410018, 1e-6), B.lead_angle_deg)

    one_a = ScrewDrive(A, 2 * math.pi).sample(1.0)
    one_b = ScrewDrive(B, 2 * math.pi).sample(1.0)
    check("A one turn 5 mm", close(one_a.relative_displacement_m, 0.005, 1e-12), one_a.relative_displacement_m)
    check("B one turn 16 mm", close(one_b.relative_displacement_m, 0.016, 1e-12), one_b.relative_displacement_m)
    check("A half turn 2.5 mm", close(rotation_to_linear(math.pi, A.lead_m), 0.0025, 1e-12))
    check("B half turn 8 mm", close(rotation_to_linear(math.pi, B.lead_m), 0.008, 1e-12))
    check("A linear speed", close(linear_speed(2 * math.pi, A.lead_m), 0.005, 1e-12))
    check("B linear speed", close(linear_speed(2 * math.pi, B.lead_m), 0.016, 1e-12))

    left = ScrewSpec(0.004, 2, 0.024, 0.12, hand="left")
    ls = ScrewDrive(left, 2 * math.pi).sample(1.0)
    check("left hand positive rotation negative displacement", ls.relative_displacement_m < 0,
          ls.relative_displacement_m)
    check("left hand one turn lead magnitude", close(abs(ls.relative_displacement_m), 0.008, 1e-12))

    rev = ScrewDrive(B, -2 * math.pi).sample(1.0)
    check("B reverse negative", rev.relative_displacement_m < 0, rev.relative_displacement_m)
    check("B reverse magnitude lead", close(abs(rev.relative_displacement_m), 0.016, 1e-12))

    nut = ScrewDrive(B, 2 * math.pi, mode="nut_moving").sample(1.0)
    scr = ScrewDrive(B, 2 * math.pi, mode="screw_moving").sample(1.0)
    check("nut moving equals relative", close(nut.nut_displacement_m, nut.relative_displacement_m, 1e-12))
    check("screw moving equals negative relative",
          close(scr.screw_displacement_m, -scr.relative_displacement_m, 1e-12))
    check("screw fixed in nut mode", close(nut.screw_displacement_m, 0.0, 1e-12))
    check("nut fixed in screw mode", close(scr.nut_displacement_m, 0.0, 1e-12))

    # Simple self-locking indicator, not a real engineering claim.
    check("A simple locking margin negative at mu=0.10", A.self_locking_margin(0.10) < 0,
          A.self_locking_margin(0.10))
    check("B simple locking margin positive at mu=0.10", B.self_locking_margin(0.10) > 0,
          B.self_locking_margin(0.10))

    # Backlash dead band.
    bl = ScrewDrive(A, 2 * math.pi, backlash_m=0.001)
    check("backlash start zero", close(bl.sample(0.0).relative_displacement_m, 0.0, 1e-12))
    ta = 0.05 * 0.001 / A.lead_m
    check("backlash dead band until take-up", close(bl.sample(ta).relative_displacement_m, 0.0, 1e-12),
          bl.sample(ta).relative_displacement_m)
    check("backlash moves after take-up", bl.sample(2.0 * 0.001 / A.lead_m).relative_displacement_m > 0)

    # Mesh and bounds.
    asmA = build_screw_assembly(A)
    check("A core x span", close(asmA.core.bounds()["x"][0], 0.0, 1e-9)
          and close(asmA.core.bounds()["x"][1], A.length_m, 1e-9), asmA.core.bounds()["x"])
    check("B nut x span", close(build_screw_assembly(B).nut.bounds()["x"][0], -B.nut_length_m / 2, 1e-9),
          build_screw_assembly(B).nut.bounds()["x"])
    check("B thread vertices positive",
          all(t.vertex_count > 0 for t in build_screw_assembly(B).threads))

    rejected = 0
    for fn in [
        lambda: ScrewSpec(0.0, 1, 0.02, 0.1),
        lambda: ScrewSpec(0.004, 0, 0.02, 0.1),
        lambda: ScrewSpec(0.004, 1, 0.02, 0.1, hand="middle"),
        lambda: ScrewDrive(A, 2 * math.pi, mode="bad"),
    ]:
        try:
            fn()
        except ValueError:
            rejected += 1
    check("invalid specs rejected", rejected == 4, rejected)

    out = {
        "A": validate_screw(A, asmA),
        "B": validate_screw(B, build_screw_assembly(B)),
        "extra": {
            "A_lead_m": A.lead_m, "B_lead_m": B.lead_m,
            "A_lead_angle_deg": A.lead_angle_deg, "B_lead_angle_deg": B.lead_angle_deg,
            "left_one_turn_m": ls.relative_displacement_m,
            "self_locking_margin_A_mu_0.10": A.self_locking_margin(0.10),
            "self_locking_margin_B_mu_0.10": B.self_locking_margin(0.10),
        },
        "summary": {"pass": PASS, "fail": FAIL},
    }
    (HERE / "screw_validation_results.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (HERE / "screw_test_results.txt").write_text(
        "\n".join(LINES) + f"\nSUMMARY: {PASS} PASS, {FAIL} FAIL\n", encoding="utf-8"
    )
    print(f"SUMMARY: {PASS} PASS, {FAIL} FAIL")
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
