"""Tests for worm and worm-wheel reusable modules."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    WormDrive,
    WormSpec,
    build_worm_assembly,
    validate_worm,
    wheel_turn_per_worm_turn_deg,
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
    A = WormSpec(0.011, 1, 0.020, 0.100, 30, 0.065, 0.018)
    B = WormSpec(0.012, 2, 0.022, 0.120, 40, 0.075, 0.020)

    for name, spec in (("A", A), ("B", B)):
        r = validate_worm(spec, build_worm_assembly(spec))
        for c in r["checks"]:
            check(f"{name} " + c["name"], c["passed"], c["detail"])

    check("A lead 0.011", close(A.lead_m, 0.011, 1e-12), A.lead_m)
    check("B lead 0.024", close(B.lead_m, 0.024, 1e-12), B.lead_m)
    check("A ratio 30", close(A.ratio, 30.0, 1e-12), A.ratio)
    check("B ratio 20", close(B.ratio, 20.0, 1e-12), B.ratio)
    check("A lead angle ~9.93", close(A.lead_angle_deg, 9.930161302918542, 1e-6), A.lead_angle_deg)
    check("B lead angle ~19.15", close(B.lead_angle_deg, 19.149411962642247, 1e-6), B.lead_angle_deg)
    check("A center distance 0.075", close(A.center_distance_m, 0.075, 1e-12))
    check("B center distance 0.086", close(B.center_distance_m, 0.086, 1e-12))
    check("A one worm turn 12 deg", close(wheel_turn_per_worm_turn_deg(A), 12.0, 1e-12))
    check("B one worm turn 18 deg", close(wheel_turn_per_worm_turn_deg(B), 18.0, 1e-12))

    sa = WormDrive(A, 2 * math.pi).sample(1.0)
    sb = WormDrive(B, 2 * math.pi).sample(1.0)
    check("A wheel one turn angle", close(math.degrees(sa.theta_wheel_rad), 12.0, 1e-9),
          math.degrees(sa.theta_wheel_rad))
    check("B wheel one turn angle", close(math.degrees(sb.theta_wheel_rad), 18.0, 1e-9),
          math.degrees(sb.theta_wheel_rad))
    check("A wheel angular speed", close(sa.omega_wheel_rad_s, 2 * math.pi / 30, 1e-12),
          sa.omega_wheel_rad_s)
    check("B wheel angular speed", close(sb.omega_wheel_rad_s, 2 * math.pi / 20, 1e-12),
          sb.omega_wheel_rad_s)

    rev = WormDrive(B, -2 * math.pi).sample(1.0)
    check("B reverse wheel sign", rev.theta_wheel_rad < 0, rev.theta_wheel_rad)
    check("B reverse magnitude", close(abs(rev.theta_wheel_rad), sb.theta_wheel_rad, 1e-12))

    back = WormDrive(B, 2 * math.pi, input_member="wheel").sample(1.0)
    check("B wheel input worm angle 20 turns", close(back.theta_worm_rad, 20 * 2 * math.pi, 1e-9),
          back.theta_worm_rad)

    left = WormSpec(0.012, 2, 0.022, 0.120, 40, 0.075, 0.020, hand="left")
    check("left hand wheel angle negative",
          WormDrive(left, 2 * math.pi).sample(1.0).theta_wheel_rad < 0,
          WormDrive(left, 2 * math.pi).sample(1.0).theta_wheel_rad)

    check("A locking margin positive at mu=.10", A.self_locking_margin(0.10) > 0,
          A.self_locking_margin(0.10))
    check("A locking margin negative at mu=.40", A.self_locking_margin(0.40) < 0,
          A.self_locking_margin(0.40))
    check("B locking margin positive at mu=.30", B.self_locking_margin(0.30) > 0,
          B.self_locking_margin(0.30))

    asmA = build_worm_assembly(A)
    asmB = build_worm_assembly(B)
    check("A one thread", len(asmA.threads) == 1, len(asmA.threads))
    check("B two threads", len(asmB.threads) == 2, len(asmB.threads))
    check("A wheel teeth 30 blocks", asmA.wheel_teeth.vertex_count == 30 * 8,
          asmA.wheel_teeth.vertex_count)
    check("B wheel teeth 40 blocks", asmB.wheel_teeth.vertex_count == 40 * 8,
          asmB.wheel_teeth.vertex_count)
    check("A worm x span", close(asmA.core.bounds()["x"][1], A.worm_length_m, 1e-9),
          asmA.core.bounds()["x"])
    check("B wheel y width", close(asmB.wheel_disc.bounds()["y"][0], -B.wheel_width_m / 2, 1e-9)
          and close(asmB.wheel_disc.bounds()["y"][1], B.wheel_width_m / 2, 1e-9),
          asmB.wheel_disc.bounds()["y"])

    rejected = 0
    for fn in [
        lambda: WormSpec(0.0, 1, 0.02, 0.1, 30, 0.06, 0.02),
        lambda: WormSpec(0.01, 0, 0.02, 0.1, 30, 0.06, 0.02),
        lambda: WormSpec(0.01, 1, 0.02, 0.1, 7, 0.06, 0.02),
        lambda: WormSpec(0.01, 1, 0.02, 0.1, 30, 0.06, 0.02, hand="bad"),
        lambda: WormDrive(A, 2 * math.pi, input_member="bad"),
    ]:
        try:
            fn()
        except ValueError:
            rejected += 1
    check("invalid inputs rejected", rejected == 5, rejected)

    out = {"A": validate_worm(A, asmA), "B": validate_worm(B, asmB),
           "extra": {"A_lead_angle_deg": A.lead_angle_deg, "B_lead_angle_deg": B.lead_angle_deg,
                     "A_ratio": A.ratio, "B_ratio": B.ratio,
                     "A_one_turn_wheel_deg": wheel_turn_per_worm_turn_deg(A),
                     "B_one_turn_wheel_deg": wheel_turn_per_worm_turn_deg(B)},
           "summary": {"pass": PASS, "fail": FAIL}}
    (HERE / "worm_validation_results.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    (HERE / "worm_test_results.txt").write_text(
        "\n".join(LINES) + f"\nSUMMARY: {PASS} PASS, {FAIL} FAIL\n", encoding="utf-8")
    print(f"SUMMARY: {PASS} PASS, {FAIL} FAIL")
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
