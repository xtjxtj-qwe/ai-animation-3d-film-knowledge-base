"""Reproducible tests for the Whitworth quick-return experiment."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import WhitworthDrive, WhitworthSpec, validate_whitworth  # noqa: E402

RESULTS: list[dict] = []
A = WhitworthSpec()
B = WhitworthSpec(crank_radius_m=0.065, pivot_height_m=0.100)


def expect(group: str, name: str, ok: bool, detail=None) -> None:
    RESULTS.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})
    print(f"{'PASS' if ok else 'FAIL'} [{group}] {name}" + ("" if ok else f" :: {detail}"))


def main() -> None:
    for label, spec in (("A", A), ("B", B)):
        for c in validate_whitworth(spec)["checks"]:
            expect(label, c["name"], c["pass"], c["detail"])

    ga, gb = WhitworthDrive(A), WhitworthDrive(B)
    expect("params", "A_K_2_178", abs(A.quick_ratio - 2.17836) < 1e-4)
    expect("params", "B_K_2_639", abs(B.quick_ratio - 2.63942) < 1e-4, B.quick_ratio)
    expect("params", "B_more_quick", B.quick_ratio > A.quick_ratio)
    expect("params", "A_work_246_7", abs(math.degrees(ga.work_arc_rad) - 246.734) < 1e-3)
    expect("params", "A_return_113_3", abs(math.degrees(ga.return_arc_rad) - 113.266) < 1e-3)
    expect("params", "timing_ratio_equals_K", abs(ga.work_arc_rad / ga.return_arc_rad - A.quick_ratio) < 1e-12)
    expect("params", "B_timing_ratio_equals_K", abs(gb.work_arc_rad / gb.return_arc_rad - B.quick_ratio) < 1e-12)

    # Extreme slider positions occur at the tangent crank angles.
    for label, g, spec in (("A", ga, A), ("B", gb, B)):
        b = spec.beta_rad
        expect(label, "extreme_right", abs(g.slider_x(b) - max(g.slider_x(2 * math.pi * i / 720) for i in range(721))) < 1e-6)
        expect(label, "extreme_left", abs(g.slider_x(math.pi - b) - min(g.slider_x(2 * math.pi * i / 720) for i in range(721))) < 1e-6)
        expect(label, "stroke_positive", 0.2 < g.slider_stroke() < 0.5, g.slider_stroke())

    # No jumps.
    for label, g in (("A", ga), ("B", gb)):
        ts = [2 * math.pi * i / 1000 for i in range(1001)]
        xs = [g.slider_x(t) for t in ts]
        max_step = max(abs(xs[i + 1] - xs[i]) for i in range(1000))
        expect(label, "slider_step_small", max_step < 0.005, max_step)

    # Guards.
    for bad in (lambda: WhitworthSpec(crank_radius_m=0.1, pivot_height_m=0.1),
                lambda: WhitworthSpec(crank_radius_m=0.0),
                lambda: WhitworthSpec(lever_length_m=0.09),
                lambda: WhitworthSpec(slider_y_m=-0.09),
                lambda: WhitworthSpec(slot_width_m=0.0),
                lambda: WhitworthSpec(rail_width_m=-0.01),
                lambda: WhitworthSpec(thickness_m=0.0)):
        try:
            bad()
            expect("guard", "invalid_rejected", False, "no exception")
        except ValueError:
            expect("guard", "invalid_rejected", True)

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["pass"])
    out = {
        "experiment": "MechanicalWhitworthQuickReturn01",
        "groups": {"A": {"r": A.crank_radius_m, "K": A.quick_ratio, "stroke": ga.slider_stroke()},
                   "B": {"r": B.crank_radius_m, "K": B.quick_ratio, "stroke": gb.slider_stroke()}},
        "summary": {"total": total, "pass": passed, "fail": total - passed},
        "checks": RESULTS,
        "evidence_level": {"theory": "closed geometry", "code": "this run", "blender": "separate", "engineering": "NONE"},
    }
    (HERE / "whitworth_validation_results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"{'PASS' if r['pass'] else 'FAIL'} [{r['group']}] {r['name']}" for r in RESULTS]
    lines.append(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    (HERE / "whitworth_test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    if passed != total:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
