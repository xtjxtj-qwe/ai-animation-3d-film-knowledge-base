"""Tests for the phase-consistent polygon chain model."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    AverageSpeedChainDrive,
    PolygonChainDrive,
    inverse_polygon_displacement,
    make_polygon_chain_path,
    polygon_displacement,
    validate_polygon_chain,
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
    p1, z1, z2 = 0.0127, 15, 30
    a = make_polygon_chain_path(p1, z1, z2, 0.30)
    da = PolygonChainDrive(a, 2.0 * math.pi)
    ra = validate_polygon_chain(a, da, samples=32, integrate_samples=4096)
    for c in ra["checks"]:
        check(c["name"], c["passed"], c["detail"])

    check("A polygon path link count", a.link_count == 70, a.link_count)
    check("A center distance close nominal", abs(a.center_distance_error_m) < 0.001, a.center_distance_error_m)
    check("A engaged teeth", a.teeth_on_a == 7 and a.teeth_on_b == 16, (a.teeth_on_a, a.teeth_on_b))
    check("A one tooth advance equals p",
          close(polygon_displacement(2 * math.pi / z1, p1, z1), p1, 1e-12))
    check("A one revolution advance z p",
          close(polygon_displacement(2 * math.pi, p1, z1), z1 * p1, 1e-12))
    check("A inverse roundtrip at half pitch",
          close(polygon_displacement(inverse_polygon_displacement(p1 / 2, p1, z1), p1, z1), p1 / 2, 1e-12))
    check("A driven angle average ratio",
          close(abs(da.theta_b(1.0)) / (2 * math.pi) * z2 / z1, 1.0, 1e-9))

    # Legacy average model vs refined position.
    legacy = AverageSpeedChainDrive(a, 2.0 * math.pi)
    t = 0.25
    s_avg = legacy.displacement(t)
    s_poly = da.displacement(t)
    check("legacy average displacement differs from polygon", abs(s_avg - s_poly) > 1e-6,
          {"average": s_avg, "polygon": s_poly})
    check("polygon displacement endpoint one revolution",
          close(abs(da.displacement(2.0 * math.pi / da.omega_a)), z1 * p1, 1e-9),
          da.displacement(2.0 * math.pi / da.omega_a))

    # B group.
    p2, z3, z4 = 0.015875, 18, 36
    b = make_polygon_chain_path(p2, z3, z4, 0.40)
    db = PolygonChainDrive(b, 2.0 * math.pi)
    rb = validate_polygon_chain(b, db, samples=24, integrate_samples=4096)
    for c in rb["checks"]:
        check("B " + c["name"], c["passed"], c["detail"])
    check("B polygon link count", b.link_count == 78, b.link_count)
    check("B one tooth p", close(polygon_displacement(2 * math.pi / z3, p2, z3), p2, 1e-12))
    check("B one rev z p", close(polygon_displacement(2 * math.pi, p2, z3), z3 * p2, 1e-12))

    # Phase continuity around a tooth boundary for the driven sprocket.
    eps = 1e-8
    theta = 2 * math.pi / z1
    s_before = da.displacement((theta - eps) / da.omega_a)
    s_after = da.displacement((theta + eps) / da.omega_a)
    check("A displacement continuous at boundary", abs(s_before - p1) < 1e-7 and abs(s_after - p1) < 1e-7,
          (s_before, s_after))
    thb_before = da.theta_b((theta - eps) / da.omega_a)
    thb_after = da.theta_b((theta + eps) / da.omega_a)
    check("A driven angle continuous at boundary", abs(thb_after - thb_before) < 1e-5,
          thb_after - thb_before)

    # Reverse: same magnitude, opposite sign, inverse phase.
    rev = PolygonChainDrive(a, -2.0 * math.pi)
    check("reverse displacement negative", rev.displacement(1.0) < 0.0, rev.displacement(1.0))
    check("reverse speed negative", rev.speed(0.0) < 0.0, rev.speed(0.0))
    check("reverse theta_b negative", rev.theta_b(1.0) < 0.0, rev.theta_b(1.0))

    # Invalid input.
    rejected = 0
    for fn in [
        lambda: make_polygon_chain_path(0.0127, 15, 30, 0.30, link_count=9),
        lambda: PolygonChainDrive(a, 0.0),
    ]:
        try:
            fn()
        except ValueError:
            rejected += 1
    check("invalid inputs rejected", rejected == 2, rejected)

    out = {"A": ra, "B": rb, "summary": {"pass": PASS, "fail": FAIL}}
    (HERE / "polygon_refine_results.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (HERE / "polygon_test_results.txt").write_text(
        "\n".join(LINES) + f"\nSUMMARY: {PASS} PASS, {FAIL} FAIL\n", encoding="utf-8"
    )
    print(f"SUMMARY: {PASS} PASS, {FAIL} FAIL")
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
