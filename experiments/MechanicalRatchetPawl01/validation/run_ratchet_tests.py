"""Reproducible tests for the ratchet and pawl experiment."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import RatchetDrive, RatchetSpec, build_assembly, total_angle, validate_ratchet  # noqa: E402

RESULTS: list[dict] = []
A = RatchetSpec(teeth=24)
B = RatchetSpec(teeth=36)


def expect(group: str, name: str, ok: bool, detail=None) -> None:
    RESULTS.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})
    print(f"{'PASS' if ok else 'FAIL'} [{group}] {name}" + ("" if ok else f" :: {detail}"))


def main() -> None:
    for label, spec, k in (("A", A, 1), ("B", B, 2)):
        result = validate_ratchet(spec, k)
        for c in result["checks"]:
            expect(label, c["name"], c["pass"], c["detail"])

    expect("params", "A_tooth_15", abs(A.tooth_angle_deg - 15.0) < 1e-12)
    expect("params", "B_tooth_10", abs(B.tooth_angle_deg - 10.0) < 1e-12)
    expect("params", "B_two_tooth_step_20", abs(math.degrees(B.step_angle(2)) - 20.0) < 1e-12)
    expect("params", "A_five_steps_75", abs(math.degrees(total_angle(A, 5, 1)) - 75.0) < 1e-12)
    expect("params", "B_five_steps_100", abs(math.degrees(total_angle(B, 5, 2)) - 100.0) < 1e-12)

    # Stepwise behavior over several cycles.
    drive = RatchetDrive(A, 1, 0.45, 0.15)
    for cycle in range(4):
        t0 = cycle * drive.period
        before = drive.sample(t0).wheel_angle_rad
        at_reset = drive.sample(t0 + 0.451).wheel_angle_rad
        after = drive.sample(t0 + 0.59).wheel_angle_rad
        expect("steps", f"cycle{cycle}_advance", abs(at_reset - before - A.step_angle(1)) < 1e-12)
        expect("steps", f"cycle{cycle}_holds", abs(after - at_reset) < 1e-12)
    expect("steps", "five_cycle_total", abs(drive.sample(5 * drive.period - 1e-9).wheel_angle_rad
                                                  - 5 * A.step_angle(1)) < 1e-12)
    expect("steps", "no_negative_step", all(drive.sample(i / 100.0).wheel_angle_rad >= 0 for i in range(601)))

    # Pawl phases.
    expect("pawl", "lift_zero_in_drive", drive.sample(0.225).lift_angle_rad == 0.0)
    expect("pawl", "lift_peak_in_reset", abs(drive.sample(0.525).lift_angle_rad - math.radians(A.lift_deg)) < 1e-12)
    expect("pawl", "pawl_returns", abs((drive.sample(0.599).drive_pawl_angle_rad
                                        - drive.sample(0.0).drive_pawl_angle_rad)) < 0.05)
    expect("pawl", "lock_pawl_limited", abs(drive.sample(0.525).lock_pawl_angle_rad
                                            - drive.sample(0.0).lock_pawl_angle_rad) < 0.5 * math.radians(A.lift_deg))
    expect("pawl", "reverse_no_motion", drive.reverse_request(0.3, 2.0) == drive.sample(0.3).wheel_angle_rad)

    # Geometry checks.
    asm = build_assembly(A)
    expect("geometry", "wheel_vertices", asm["wheel"].vertex_count == 8 * A.teeth + 2)
    expect("geometry", "pawl_vertices", asm["drive_pawl"].vertex_count == 10)
    expect("geometry", "wheel_centered", abs(sum(v[0] for v in asm["wheel"].vertices)) < 1e-9)
    expect("geometry", "pawl_tip_radius", abs(A.pawl_pivot_radius_m - A.pawl_length_m
                                              - 0.110) < 1e-12)

    # Input guards.
    for bad in (lambda: RatchetSpec(teeth=6),
                lambda: RatchetSpec(teeth=24, root_radius_m=0.0),
                lambda: RatchetSpec(teeth=24, outer_radius_m=0.104, root_radius_m=0.120),
                lambda: RatchetSpec(teeth=24, pawl_pivot_radius_m=0.110),
                lambda: RatchetDrive(A, 0),
                lambda: RatchetDrive(A, 25),
                lambda: RatchetDrive(A, 1, 0.0, 0.15)):
        try:
            bad()
            expect("guard", "invalid_rejected", False, "no exception")
        except ValueError:
            expect("guard", "invalid_rejected", True)

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["pass"])
    summary = {"total": total, "pass": passed, "fail": total - passed}
    out = {
        "experiment": "MechanicalRatchetPawl01",
        "groups": {
            "A": {"teeth": 24, "tooth_deg": A.tooth_angle_deg, "step_teeth": 1, "step_deg": math.degrees(A.step_angle(1))},
            "B": {"teeth": 36, "tooth_deg": B.tooth_angle_deg, "step_teeth": 2, "step_deg": math.degrees(B.step_angle(2))},
        },
        "summary": summary, "checks": RESULTS,
        "evidence_level": {"theory": "ideal indexing", "code": "this run", "blender": "separate", "engineering": "NONE"},
    }
    (HERE / "ratchet_validation_results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    lines = [f"{'PASS' if r['pass'] else 'FAIL'} [{r['group']}] {r['name']}" for r in RESULTS]
    lines.append(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    (HERE / "ratchet_test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"SUMMARY: {passed} PASS, {total - passed} FAIL")
    if total != passed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
