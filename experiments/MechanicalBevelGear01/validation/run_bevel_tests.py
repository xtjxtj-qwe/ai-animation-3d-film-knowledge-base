"""Reproducible tests for the straight bevel gear experiment."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import BevelPair, BevelSpec, build_bevel_pair, build_shaft, validate_bevel_pair  # noqa: E402

SPEC_A = BevelSpec(0.02, 20, 40)
SPEC_B = BevelSpec(0.025, 30, 30)

RESULTS: list[dict] = []


def expect(group: str, name: str, ok: bool, detail=None) -> None:
    RESULTS.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})
    print(f"{'PASS' if ok else 'FAIL'} [{group}] {name}" + ("" if ok else f" :: {detail}"))


def add_validation(group: str, result: dict) -> None:
    for c in result["checks"]:
        expect(group, c["name"], c["pass"], c["detail"])


def valid_faces(mesh) -> bool:
    n = len(mesh.vertices)
    return all(0 <= i < n for f in mesh.faces for i in f)


def main() -> None:
    for label, spec in (("A", SPEC_A), ("B", SPEC_B)):
        asm = build_bevel_pair(spec)
        result = validate_bevel_pair(spec, asm)
        add_validation(label, result)
        expect(label, "pinion_faces_valid", valid_faces(asm.pinion))
        expect(label, "wheel_faces_valid", valid_faces(asm.wheel))
        expect(label, "shaft_faces_valid", valid_faces(asm.pinion_shaft) and valid_faces(asm.wheel_shaft))
        expect(label, "positive_cone_distance", spec.cone_distance_m > 0)

    expect("A", "ratio_2", abs(SPEC_A.ratio - 2.0) < 1e-12)
    expect("A", "delta1_26_565", abs(SPEC_A.pinion_cone_angle_deg - 26.56505117707799) < 1e-9)
    expect("A", "delta2_63_435", abs(SPEC_A.wheel_cone_angle_deg - 63.43494882292201) < 1e-9)
    expect("A", "R_04472136", abs(SPEC_A.cone_distance_m - 0.4472135954999579) < 1e-9)
    expect("B", "ratio_1", abs(SPEC_B.ratio - 1.0) < 1e-12)
    expect("B", "delta_45_45", abs(SPEC_B.pinion_cone_angle_deg - 45.0) < 1e-9
           and abs(SPEC_B.wheel_cone_angle_deg - 45.0) < 1e-9)
    expect("B", "R_05303301", abs(SPEC_B.cone_distance_m - 0.5303300858899106) < 1e-9)

    # Parameter sweep, including non-integer ratio.
    for z1, z2 in ((15, 45), (25, 25), (12, 60)):
        spec = BevelSpec(0.02, z1, z2)
        expect("sweep", f"ratio_{z1}_{z2}", abs(spec.ratio - z2 / z1) < 1e-12)
        expect("sweep", f"sum_{z1}_{z2}", abs(spec.pinion_cone_angle_deg + spec.wheel_cone_angle_deg - 90.0) < 1e-9)

    # Motion continuity and integration.
    pair = BevelPair(SPEC_A, 2.0 * math.pi)
    ts = [0.0, 0.25, 0.5, 1.0, 2.0]
    states = [pair.sample(t) for t in ts]
    expect("motion", "pinion_linear", all(abs(s.theta_pinion_rad - 2.0 * math.pi * t) < 1e-12
                                          for s, t in zip(states, ts)))
    expect("motion", "wheel_half_linear", all(abs(s.theta_wheel_rad + math.pi * t) < 1e-12
                                               for s, t in zip(states, ts)))
    expect("motion", "wheel_two_rev_per_pinion_rev", abs(states[-1].theta_pinion_rad + 2.0 * states[-1].theta_wheel_rad) < 1e-9)
    expect("motion", "speed_ratio", abs(states[1].omega_pinion_rad_s / states[1].omega_wheel_rad_s + 2.0) < 1e-12)
    expect("motion", "equal_pitch_speed",
           abs(abs(states[1].omega_pinion_rad_s) * SPEC_A.pitch_radius_pinion_m
               - abs(states[1].omega_wheel_rad_s) * SPEC_A.pitch_radius_wheel_m) < 1e-9)
    expect("motion", "reverse_velocity", pair.sample(1.0).omega_pinion_rad_s == -BevelPair(SPEC_A, 2.0 * math.pi, -1).sample(1.0).omega_pinion_rad_s)
    expect("motion", "zero_time", pair.sample(0.0).theta_pinion_rad == 0.0 and pair.sample(0.0).theta_wheel_rad == 0.0)
    expect("motion", "B_same_speed", abs(BevelPair(SPEC_B, 2.0 * math.pi).sample(1.0).omega_wheel_rad_s + 2.0 * math.pi) < 1e-12)

    # Phase and geometry variation.
    asm_a = build_bevel_pair(SPEC_A)
    asm_shift = build_bevel_pair(SPEC_A, pinion_phase_rad=math.pi / 40.0)
    expect("phase", "same_vertex_count", asm_shift.pinion.vertex_count == asm_a.pinion.vertex_count)
    expect("phase", "vertices_move", any(abs(x[0] - y[0]) + abs(x[1] - y[1]) + abs(x[2] - y[2]) > 1e-6
                                         for x, y in zip(asm_a.pinion.vertices, asm_shift.pinion.vertices)))
    expect("phase", "footprint_preserved", abs(asm_a.pinion.bounds()["max"][0] - asm_shift.pinion.bounds()["max"][0]) < 0.02 * SPEC_A.cone_distance_m)

    shaft = build_shaft("pinion", SPEC_A)
    expect("shaft", "along_x", shaft.bounds()["max"][0] > shaft.bounds()["max"][2])
    expect("shaft", "finite", all(math.isfinite(c) for v in shaft.vertices for c in v))

    # Input rejection.
    for bad in (lambda: BevelSpec(0.0, 20, 40),
                lambda: BevelSpec(-0.02, 20, 40),
                lambda: BevelSpec(0.02, 5, 40),
                lambda: BevelSpec(0.02, 20, 5),
                lambda: BevelSpec(0.02, 20, 40, face_width_ratio=0.5),
                lambda: BevelSpec(0.02, 20, 40, inner_ratio=0.1)):
        try:
            bad()
            expect("guard", "invalid_spec_rejected", False, "no exception")
        except ValueError:
            expect("guard", "invalid_spec_rejected", True)
    try:
        BevelPair(SPEC_A, 1.0, direction_sign=0)
        expect("guard", "invalid_direction_rejected", False)
    except ValueError:
        expect("guard", "invalid_direction_rejected", True)

    # Broad-phase interference screen: axes and cone bands must not coincide.
    b1, b2 = asm_a.pinion.bounds(), asm_a.wheel.bounds()
    overlap = [min(b1["max"][i], b2["max"][i]) - max(b1["min"][i], b2["min"][i]) for i in range(3)]
    expect("geometry", "aabb_overlap_reported", all(v > 0 for v in overlap), overlap)
    expect("geometry", "axis_direction_separated",
           abs(SPEC_A.pinion_cone_angle_rad - SPEC_A.wheel_cone_angle_rad) > 0.1)
    expect("geometry", "outer_face_radii",
           abs((b2["max"][0] - b2["min"][0]) - 2.0 * (b1["max"][1] - b1["min"][1])) < 0.01)

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["pass"])
    summary = {"total": total, "pass": passed, "fail": total - passed}
    out = {
        "experiment": "MechanicalBevelGear01",
        "specs": {
            "A": {"m": 0.02, "z1": 20, "z2": 40, "delta1_deg": SPEC_A.pinion_cone_angle_deg,
                  "delta2_deg": SPEC_A.wheel_cone_angle_deg, "R": SPEC_A.cone_distance_m, "ratio": SPEC_A.ratio},
            "B": {"m": 0.025, "z1": 30, "z2": 30, "delta1_deg": SPEC_B.pinion_cone_angle_deg,
                  "delta2_deg": SPEC_B.wheel_cone_angle_deg, "R": SPEC_B.cone_distance_m, "ratio": SPEC_B.ratio},
        },
        "summary": summary,
        "checks": RESULTS,
        "evidence_level": {"theory": "formulas", "code": "this run", "blender": "motion checked separately", "engineering": "NONE"},
    }
    (HERE / "bevel_validation_results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"{'PASS' if r['pass'] else 'FAIL'} [{r['group']}] {r['name']}" for r in RESULTS]
    lines.append(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    (HERE / "bevel_test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    if total != passed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
