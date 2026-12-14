"""Reproducible tests for the open bevel-gear differential."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    DifferentialSpec,
    OpenDifferential,
    build_differential,
    output_speeds,
    validate_differential,
)

RESULTS: list[dict] = []
SPEC = DifferentialSpec(module_m=0.020, side_teeth=16, planet_teeth=16)


def expect(group: str, name: str, ok: bool, detail=None) -> None:
    RESULTS.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})
    print(f"{'PASS' if ok else 'FAIL'} [{group}] {name}" + ("" if ok else f" :: {detail}"))


def main() -> None:
    asm = build_differential(SPEC)
    result = validate_differential(SPEC, asm)
    for c in result["checks"]:
        expect("validation", c["name"], c["pass"], c["detail"])

    # Willis identity across a dense sweep.
    for k in [i / 10.0 for i in range(-10, 11)]:
        d = OpenDifferential(SPEC, 4.0, k)
        s = d.sample(1.7)
        expect("willis", f"sum_{k:+.1f}", abs(s.omega_left_rad_s + s.omega_right_rad_s
                                              - 2.0 * s.omega_carrier_rad_s) < 1e-12)
        expect("willis", f"planet_{k:+.1f}", abs(s.omega_planet_rad_s + s.omega_relative_rad_s) < 1e-12)

    # Four operating cases, analytic values.
    cases = {
        "A_straight": (0.0, 2.0, 2.0, 0.0),
        "B_left_turn": (-0.5, 1.0, 3.0, 1.0),
        "C_right_turn": (0.5, 3.0, 1.0, -1.0),
        "D_left_fixed": (-1.0, 0.0, 4.0, 2.0),
    }
    for name, (k, left, right, planet) in cases.items():
        s = OpenDifferential(SPEC, 2.0, k).sample(1.0)
        expect("cases", f"{name}_left", abs(s.omega_left_rad_s - left) < 1e-12)
        expect("cases", f"{name}_right", abs(s.omega_right_rad_s - right) < 1e-12)
        expect("cases", f"{name}_planet", abs(s.omega_planet_rad_s - planet) < 1e-12)
        expect("cases", f"{name}_average", abs((s.omega_left_rad_s + s.omega_right_rad_s) / 2.0 - 2.0) < 1e-12)

    # Time integration and linearity.
    d = OpenDifferential(SPEC, 2.0, -0.5)
    for t in (0.0, 0.5, 1.0, 2.0, 4.0):
        s = d.sample(t)
        expect("integration", f"left_{t}", abs(s.theta_left_rad - s.omega_left_rad_s * t) < 1e-12)
        expect("integration", f"right_{t}", abs(s.theta_right_rad - s.omega_right_rad_s * t) < 1e-12)
        expect("integration", f"carrier_{t}", abs(s.theta_carrier_rad - s.omega_carrier_rad_s * t) < 1e-12)
        expect("integration", f"sum_{t}", abs(s.theta_left_rad + s.theta_right_rad
                                              - 2.0 * s.theta_carrier_rad) < 1e-12)

    residuals = []
    for i in range(201):
        s = d.sample(i / 50.0)
        residuals.append(abs(s.theta_left_rad + s.theta_right_rad - 2.0 * s.theta_carrier_rad))
    expect("residual", "max_theta_residual", max(residuals) < 1e-12, max(residuals))

    # Geometry details not covered by validate_differential.
    b = asm.right_side.bounds()
    bl = asm.left_side.bounds()
    bt = asm.top_planet.bounds()
    bb = asm.bottom_planet.bounds()
    expect("geometry", "right_max_x", b["max"][0] > 0.68 * SPEC.side_cone_distance_m)
    expect("geometry", "left_min_x", bl["min"][0] < -0.68 * SPEC.side_cone_distance_m)
    expect("geometry", "top_max_z", bt["max"][2] > 0.68 * SPEC.planet_cone_distance_m)
    expect("geometry", "bottom_min_z", bb["min"][2] < -0.68 * SPEC.planet_cone_distance_m)
    expect("geometry", "mirror_x_symmetry", abs(b["max"][0] + bl["min"][0]) < 1e-12)
    expect("geometry", "mirror_z_symmetry", abs(bt["max"][2] + bb["min"][2]) < 1e-12)
    expect("geometry", "carrier_frame_radius", asm.carrier.bounds()["max"][1] > 0.95 * SPEC.carrier_radius_m)
    expect("geometry", "carrier_axial_width", abs(asm.carrier.bounds()["max"][0] - SPEC.carrier_half_length_m) < 0.1 * SPEC.carrier_radius_m)
    expect("geometry", "cross_pin_along_z", asm.cross_pin.bounds()["max"][2] > asm.cross_pin.bounds()["max"][0])

    # Tooth counts are encoded by mesh size.
    expect("geometry", "side_vertex_count", asm.right_side.vertex_count > 200)
    expect("geometry", "planet_vertex_count", asm.top_planet.vertex_count > 200)
    expect("geometry", "carrier_vertex_count", asm.carrier.vertex_count > 300)
    expect("geometry", "cross_pin_vertex_count", asm.cross_pin.vertex_count > 40)

    # Mirrors keep finite coordinates.
    expect("geometry", "mirror_finite", all(math.isfinite(c) for m in asm.all_meshes()
                                            for v in m.vertices for c in v))

    # Guard tests.
    guards = [
        lambda: DifferentialSpec(module_m=0.0),
        lambda: DifferentialSpec(module_m=-0.02),
        lambda: DifferentialSpec(module_m=0.02, side_teeth=6, planet_teeth=6),
        lambda: DifferentialSpec(module_m=0.02, side_teeth=16, planet_teeth=12),
        lambda: DifferentialSpec(module_m=0.02, side_teeth=16, planet_teeth=16, carrier_radius_ratio=0.5),
        lambda: OpenDifferential(SPEC, 2.0, -1.2),
        lambda: OpenDifferential(SPEC, 2.0, 1.2),
    ]
    for g in guards:
        try:
            g()
            expect("guard", "invalid_input_rejected", False, "no exception")
        except ValueError:
            expect("guard", "invalid_input_rejected", True)

    # Output helper agrees with the class.
    l, r = output_speeds(2.0, 0.25)
    expect("helper", "output_speeds", abs(l - 2.5) < 1e-12 and abs(r - 1.5) < 1e-12)
    expect("helper", "fixed_flag", OpenDifferential(SPEC, 2.0, -1.0).sample(0.0).left_fixed)

    total = len(RESULTS)
    passed = sum(1 for x in RESULTS if x["pass"])
    summary = {"total": total, "pass": passed, "fail": total - passed}
    out = {
        "experiment": "MechanicalDifferential01",
        "spec": {"module_m": SPEC.module_m, "side_teeth": SPEC.side_teeth,
                 "planet_teeth": SPEC.planet_teeth,
                 "side_cone_distance_m": SPEC.side_cone_distance_m,
                 "planet_cone_distance_m": SPEC.planet_cone_distance_m,
                 "carrier_radius_m": SPEC.carrier_radius_m},
        "cases": {k: {"k": v[0], "omega_left": v[1], "omega_right": v[2], "omega_planet": v[3]}
                  for k, v in cases.items()},
        "summary": summary,
        "checks": RESULTS,
        "evidence_level": {"theory": "willis", "code": "this run", "blender": "separate", "engineering": "NONE"},
    }
    (HERE / "differential_validation_results.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"{'PASS' if x['pass'] else 'FAIL'} [{x['group']}] {x['name']}" for x in RESULTS]
    lines.append(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    (HERE / "differential_test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    if total != passed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
