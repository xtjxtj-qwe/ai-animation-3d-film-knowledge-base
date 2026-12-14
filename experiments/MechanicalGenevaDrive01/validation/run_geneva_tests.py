"""Reproducible tests for the external Geneva drive experiment."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import GenevaDrive, GenevaSpec, build_assembly, validate_geneva  # noqa: E402

RESULTS: list[dict] = []
A = GenevaSpec(slots=4)
B = GenevaSpec(slots=6)


def expect(group: str, name: str, ok: bool, detail=None) -> None:
    RESULTS.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})
    print(f"{'PASS' if ok else 'FAIL'} [{group}] {name}" + ("" if ok else f" :: {detail}"))


def main() -> None:
    for label, spec in (("A", A), ("B", B)):
        for c in validate_geneva(spec)["checks"]:
            expect(label, c["name"], c["pass"], c["detail"])

    g4 = GenevaDrive(A)
    g6 = GenevaDrive(B)
    expect("params", "A_index_90", abs(math.degrees(A.index_angle_rad) - 90) < 1e-12)
    expect("params", "B_index_60", abs(math.degrees(B.index_angle_rad) - 60) < 1e-12)
    expect("params", "A_crank_index_90", abs(math.degrees(2 * A.crank_half_angle_rad) - 90) < 1e-12)
    expect("params", "B_crank_index_120", abs(math.degrees(2 * B.crank_half_angle_rad) - 120) < 1e-12)
    expect("params", "A_pin_orbit", abs(A.pin_orbit_radius_m - A.center_distance_m * math.sin(math.pi / 4)) < 1e-12)
    expect("params", "B_pin_orbit", abs(B.pin_orbit_radius_m - B.center_distance_m * 0.5) < 1e-12)

    # Increment per full crank revolution.
    for label, g, spec in (("A", g4, A), ("B", g6, B)):
        b = spec.crank_half_angle_rad
        for k in range(1, 5):
            expect(label, f"cycle{k}_one_delta", abs(g.wheel_at(-b + 2 * math.pi * k)
                                                       - g.wheel_at(-b) + k * spec.index_angle_rad) < 1e-8)

    # Dwell holds through each gap.
    for label, g, spec in (("A", g4, A), ("B", g6, B)):
        b = spec.crank_half_angle_rad
        for k in range(2):
            base = 2 * math.pi * k + b
            seq = [g.wheel_at(base + i * (2 * math.pi - 2 * b) / 30) for i in range(31)]
            expect(label, f"dwell{k}_flat", max(seq) - min(seq) < 1e-9)

    # Direction: reverse crank drives the wheel back.
    expect("reverse", "reverse_returns", abs(g4.wheel_at(-A.crank_half_angle_rad)
                                              - g4.wheel_at(A.crank_half_angle_rad) - A.index_angle_rad) < 1e-9)
    expect("reverse", "forward_progresses", g4.wheel_at(0) < g4.wheel_at(-A.crank_half_angle_rad))

    # No discontinuous jumps over fine sampling.
    ts = [-A.crank_half_angle_rad + i * (2 * math.pi + 2 * A.crank_half_angle_rad) / 800 for i in range(801)]
    ws = [g4.wheel_at(t) for t in ts]
    max_step = max(abs(ws[i + 1] - ws[i]) for i in range(800))
    expect("continuity", "max_step_small", max_step < 0.03, max_step)

    # Geometry.
    asm = build_assembly(A)
    expect("geometry", "wheel_vertices", asm["wheel"].vertex_count == 2 * 4 * 7 + 2)
    expect("geometry", "lock_face_count", len(asm["lock_cam"].faces) == 2 * 36 + 2)
    expect("geometry", "pin_inside_slot", 2 * A.pin_radius_m < 2 * A.wheel_radius_m * math.sin(A.slot_half_width_rad))

    # Guards.
    for bad in (lambda: GenevaSpec(slots=2),
                lambda: GenevaSpec(slots=4, center_distance_m=0.0),
                lambda: GenevaSpec(slots=4, slot_half_width_rad=0.0),
                lambda: GenevaSpec(slots=4, slot_half_width_rad=1.2),
                lambda: GenevaSpec(slots=4, pin_radius_m=0.0),
                lambda: GenevaSpec(slots=4, thickness_m=-0.01)):
        try:
            bad()
            expect("guard", "invalid_rejected", False, "no exception")
        except ValueError:
            expect("guard", "invalid_rejected", True)

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["pass"])
    out = {
        "experiment": "MechanicalGenevaDrive01",
        "groups": {
            "A": {"slots": 4, "index_deg": 90.0, "dwell_deg": 270.0},
            "B": {"slots": 6, "index_deg": 60.0, "dwell_deg": 300.0},
        },
        "summary": {"total": total, "pass": passed, "fail": total - passed},
        "checks": RESULTS,
        "evidence_level": {"theory": "exact external Geneva", "code": "this run", "blender": "separate", "engineering": "NONE"},
    }
    (HERE / "geneva_validation_results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"{'PASS' if r['pass'] else 'FAIL'} [{r['group']}] {r['name']}" for r in RESULTS]
    lines.append(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    (HERE / "geneva_test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    if passed != total:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
