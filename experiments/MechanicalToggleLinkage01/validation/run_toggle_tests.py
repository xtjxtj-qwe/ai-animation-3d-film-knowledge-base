"""Reproducible tests for the toggle / over-centre experiment."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import ToggleDrive, ToggleSpec, validate_toggle  # noqa: E402

RESULTS: list[dict] = []
A = ToggleSpec()
B = ToggleSpec()


def expect(group: str, name: str, ok: bool, detail=None) -> None:
    RESULTS.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})
    print(f"{'PASS' if ok else 'FAIL'} [{group}] {name}" + ("" if ok else f" :: {detail}"))


def main() -> None:
    for label in ("A", "B"):
        for c in validate_toggle(A)["checks"]:
            expect(label, c["name"], c["pass"], c["detail"])

    da = ToggleDrive(A, allow_over_center=False)
    db = ToggleDrive(B, allow_over_center=True)
    expect("drive", "A_stop_is_dead", da.sample(1.0).crank_angle_rad == 0.0)
    expect("drive", "B_stop_is_over", abs(db.sample(1.0).crank_angle_rad - B.over_center_stop_rad) < 1e-12)
    expect("drive", "B_over_center_joint_positive", db.sample(B.over_center_stop_rad).joint[0] > 0)
    expect("drive", "A_never_over", not da.sample(0.0).over_center)
    expect("drive", "B_locked_at_stop", db.sample(B.over_center_stop_rad).locked)
    expect("drive", "B_not_locked_before", not db.sample(0.0).locked)

    # Gain curve.
    vals = [(p, da.gain(p)) for p in (-0.3, -0.2, -0.15, -0.1, -0.05, -0.02, -0.01)]
    expect("gain", "monotonic_rise", all(vals[i + 1][1] > vals[i][1] for i in range(len(vals) - 1)))
    expect("gain", "gain_at_03_gt_3_5", da.gain(-0.3) > 3.5, da.gain(-0.3))
    expect("gain", "gain_at_01_gt_100", da.gain(-0.01) > 100, da.gain(-0.01))
    expect("gain", "gain_cap_at_dead", da.gain(0.0) == 1e6)

    # Clamp gap monotone toward dead.
    gaps = [da.sample(p).clamp_gap_m for p in (-0.3, -0.2, -0.1, -0.05, -0.01, 0.0)]
    expect("clamp", "gap_decreases", all(gaps[i + 1] <= gaps[i] + 1e-12 for i in range(len(gaps) - 1)))
    expect("clamp", "gap_min_valid", 0.0 < gaps[-1] < 0.0002, gaps[-1])
    expect("clamp", "gap_B_near", db.sample(B.over_center_stop_rad).clamp_gap_m < 0.001)

    # Alternative link length changes dead geometry.
    alt = ToggleSpec(output_link_m=0.085)
    expect("variant", "alt_dead_y", abs(alt.dead_joint[1] - 0.020) < 1e-12)
    expect("variant", "alt_fixed_y", abs(alt.fixed_pivot[1] - 0.115) < 1e-12)
    expect("variant", "alt_closure", max(abs(math.hypot(ToggleDrive(alt).joint(p * 0.01)[0] - alt.fixed_pivot[0],
                                                         ToggleDrive(alt).joint(p * 0.01)[1] - alt.fixed_pivot[1])
                                            - alt.input_link_m) for p in range(-30, 5)) < 1e-10)

    # Guards.
    for bad in (lambda: ToggleSpec(crank_radius_m=0.0),
                lambda: ToggleSpec(input_link_m=0.0),
                lambda: ToggleSpec(input_link_m=0.01, output_link_m=0.01, crank_radius_m=0.035),
                lambda: ToggleSpec(bar_width_m=0.0),
                lambda: ToggleSpec(bar_thickness_m=-0.01),
                lambda: ToggleSpec(over_center_stop_rad=2.0),
                lambda: ToggleSpec(near_dead_stop_rad=0.1)):
        try:
            bad()
            expect("guard", "invalid_rejected", False, "no exception")
        except ValueError:
            expect("guard", "invalid_rejected", True)

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["pass"])
    out = {
        "experiment": "MechanicalToggleLinkage01",
        "groups": {
            "A": {"stop": "dead", "gain_at_0.01": da.gain(-0.01), "gap": da.sample(0).clamp_gap_m},
            "B": {"stop_rad": B.over_center_stop_rad, "joint": db.sample(B.over_center_stop_rad).joint},
        },
        "summary": {"total": total, "pass": passed, "fail": total - passed},
        "checks": RESULTS,
        "evidence_level": {"theory": "closed chain + virtual work", "code": "this run", "blender": "separate", "engineering": "NONE"},
    }
    (HERE / "toggle_validation_results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"{'PASS' if r['pass'] else 'FAIL'} [{r['group']}] {r['name']}" for r in RESULTS]
    lines.append(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    (HERE / "toggle_test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    if passed != total:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
