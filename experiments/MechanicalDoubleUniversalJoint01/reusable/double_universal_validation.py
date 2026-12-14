"""Checks for the double Cardan joint model.

Three operating cases from the stage-5 brief:

* A  equal angles, in-phase yokes  -> should behave as a constant-velocity joint;
* B  equal angles, yokes 90 deg apart -> fluctuation must NOT cancel;
* C  unequal angles, in-phase yokes  -> residual fluctuation proportional to the mismatch.
"""

from __future__ import annotations

import math

from .double_universal_geometry import (
    DoubleUJSpec,
    dot,
    mid_shaft_rotation,
    out_shaft_rotation,
    unit,
    wrap,
    yoke_local_roll,
)
from .double_universal_kinematics import DoubleUniversalJoint

DEG = math.radians

CASE_A = DoubleUJSpec(angle_a_rad=DEG(20.0), angle_b_rad=DEG(20.0), phase_rad=0.0)
CASE_B = DoubleUJSpec(angle_a_rad=DEG(20.0), angle_b_rad=DEG(20.0), phase_rad=DEG(90.0))
CASE_C = DoubleUJSpec(angle_a_rad=DEG(15.0), angle_b_rad=DEG(25.0), phase_rad=0.0)
CASE_FLAT = DoubleUJSpec(angle_a_rad=0.0, angle_b_rad=0.0, phase_rad=0.0)


def spec_summary(spec: DoubleUJSpec) -> dict:
    joint = DoubleUniversalJoint(spec)
    scan = joint.ratio_scan()
    return {
        "angle_a_deg": round(spec.angle_a_deg, 6),
        "angle_b_deg": round(spec.angle_b_deg, 6),
        "phase_deg": round(spec.phase_deg, 6),
        "ratio_min": round(scan["ratio_min"], 9),
        "ratio_max": round(scan["ratio_max"], 9),
        "fluctuation": round(scan["fluctuation"], 9),
        "uniformity_error": joint.output_uniformity_error(),
        "offset_deg": round(math.degrees(joint.total_phase_offset()), 9),
    }


def validate_double_universal_joint(spec: DoubleUJSpec | None = None) -> dict:
    checks: list = []

    def check(group: str, name: str, ok: bool, detail=None) -> None:
        entry = {"group": group, "name": name, "ok": bool(ok)}
        if detail is not None:
            entry["detail"] = detail
        checks.append(entry)

    spec = spec or CASE_A
    joint = DoubleUniversalJoint(spec)

    # ---------------- geometry ------------------------------------------
    check("geometry", "input_axis_unit", abs(dot(spec.input_axis, spec.input_axis) - 1.0) < 1e-12)
    check("geometry", "middle_axis_unit", abs(dot(spec.middle_axis, spec.middle_axis) - 1.0) < 1e-12)
    check("geometry", "output_axis_unit", abs(dot(spec.output_axis, spec.output_axis) - 1.0) < 1e-12)
    mid_angle = math.degrees(math.acos(max(-1.0, min(1.0, dot(spec.input_axis, spec.middle_axis)))))
    check("geometry", "joint_a_angle", abs(mid_angle - spec.angle_a_deg) < 1e-9, mid_angle)
    out_angle = math.degrees(math.acos(max(-1.0, min(1.0, dot(spec.middle_axis, spec.output_axis)))))
    check("geometry", "joint_b_angle", abs(out_angle - spec.angle_b_deg) < 1e-9, out_angle)
    span = math.dist(spec.joint_a_centre, spec.joint_b_centre)
    check("geometry", "centre_distance", abs(span - spec.middle_length_m) < 1e-12, span)
    check("geometry", "joints_distinct", span > 4.0 * spec.fork_radius_m, span)
    check("geometry", "parallel_axis_detected", spec.is_equal_angle and
          abs(math.degrees(wrap(math.atan2(spec.output_axis[1], spec.output_axis[0])
                                - math.atan2(spec.input_axis[1], spec.input_axis[0])))) < 1e-9)
    rolls = yoke_local_roll(spec)
    arm_local = (0.0, -math.sin(rolls["input"]), math.cos(rolls["input"]))
    check("geometry", "input_yoke_roll", abs(arm_local[2] - 1.0) < 1e-12, rolls["input"])
    for key in ("middle_at_a", "middle_at_b", "output"):
        arm = (0.0, -math.sin(rolls[key]), math.cos(rolls[key]))
        check("geometry", f"{key}_roll_unit", abs(math.sqrt(sum(c * c for c in arm)) - 1.0) < 1e-12)

    # trunnion structure at a few angles
    worst_a = worst_b = 0.0
    worst_phase = 0.0
    for i in range(24):
        theta = 2.0 * math.pi * i / 24.0
        errs = joint.perpendicularity_errors(theta)
        worst_a = max(worst_a, errs["joint_a"])
        worst_b = max(worst_b, errs["joint_b"])
        if spec.is_in_phase:
            worst_phase = max(worst_phase, errs["b1_a2_phase"])
    check("geometry", "trunnions_perpendicular_joint_a", worst_a < 1e-12, worst_a)
    check("geometry", "trunnions_perpendicular_joint_b", worst_b < 1e-12, worst_b)
    check("geometry", "in_phase_yokes_aligned", worst_phase < 1e-9, worst_phase)
    phases = [joint.perpendicularity_errors(2.0 * math.pi * i / 24.0)["b1_a2_phase"] for i in range(24)]
    check("geometry", "phase_offset_constant", max(phases) - min(phases) < 1e-9)

    # ---------------- case A: constant velocity --------------------------
    a = DoubleUniversalJoint(CASE_A)
    check("A_inphase", "uniformity_error_zero", a.output_uniformity_error() < 1e-9,
          a.output_uniformity_error())
    check("A_inphase", "offset_constant", a.output_offset_spread() < 1e-9, a.output_offset_spread())
    check("A_inphase", "offset_is_minus_90", abs(math.degrees(a.total_phase_offset()) + 90.0) < 1e-9,
          math.degrees(a.total_phase_offset()))
    mid_scan = [a.mid_ratio(2.0 * math.pi * i / 360.0) for i in range(360)]
    check("A_inphase", "mid_ratio_min_is_cos", abs(min(mid_scan) - math.cos(CASE_A.angle_a_rad)) < 1e-9,
          min(mid_scan))
    check("A_inphase", "mid_ratio_max_is_sec",
          abs(max(mid_scan) - 1.0 / math.cos(CASE_A.angle_a_rad)) < 1e-9, max(mid_scan))
    check("A_inphase", "mid_shaft_fluctuates", (max(mid_scan) - min(mid_scan)) > 0.05,
          max(mid_scan) - min(mid_scan))
    check("A_inphase", "numeric_ratio_matches",
          max(abs(a.numeric_ratio(0.1 * i) - a.ratio(0.1 * i)) for i in range(40)) < 1e-8)
    check("A_inphase", "numeric_mid_matches",
          max(abs(a.numeric_mid_ratio(0.1 * i) - a.mid_ratio(0.1 * i)) for i in range(40)) < 1e-7)
    check("A_inphase", "output_continuous",
          max(abs(a.phi_out_unwrapped(0.01 * (i + 1)) - a.phi_out_unwrapped(0.01 * i)) for i in range(628))
          < 1.02 * a.ratio_scan()["ratio_max"] * 0.01)
    turns = a.phi_out_unwrapped(2.0 * math.pi) - a.phi_out_unwrapped(0.0)
    check("A_inphase", "one_turn_out_per_turn_in", abs(turns - 2.0 * math.pi) < 1e-9, turns)
    integral = sum(a.ratio(2.0 * math.pi * i / 2048.0) for i in range(2048)) * (2.0 * math.pi / 2048.0)
    check("A_inphase", "integral_ratio_one_turn", abs(integral - 2.0 * math.pi) < 1e-6, integral)
    check("A_inphase", "flag_constant_velocity", CASE_A.is_constant_velocity)

    # ---------------- case B: wrong phase -------------------------------
    b = DoubleUniversalJoint(CASE_B)
    bscan = b.ratio_scan()
    check("B_phase90", "fluctuation_not_cancelled", bscan["fluctuation"] > 0.20, bscan["fluctuation"])
    check("B_phase90", "uniformity_error_large", b.output_uniformity_error() > 0.10,
          b.output_uniformity_error())
    check("B_phase90", "ratio_stays_positive", bscan["ratio_min"] > 0.5, bscan["ratio_min"])
    check("B_phase90", "numeric_ratio_matches",
          max(abs(b.numeric_ratio(0.07 * i) - b.ratio(0.07 * i)) for i in range(60)) < 1e-8)
    check("B_phase90", "output_continuous",
          max(abs(b.phi_out_unwrapped(0.01 * (i + 1)) - b.phi_out_unwrapped(0.01 * i)) for i in range(628))
          < 1.02 * bscan["ratio_max"] * 0.01)
    check("B_phase90", "not_constant_velocity_flag", not CASE_B.is_constant_velocity)
    check("B_phase90", "mid_shaft_unchanged", abs(b.mid_ratio(1.0) - a.mid_ratio(1.0)) < 1e-12)

    # ---------------- case C: unequal angles ----------------------------
    c = DoubleUniversalJoint(CASE_C)
    cscan = c.ratio_scan()
    check("C_unequal", "residual_fluctuation", cscan["fluctuation"] > 0.10, cscan["fluctuation"])
    check("C_unequal", "less_than_case_b", cscan["fluctuation"] < bscan["fluctuation"],
          cscan["fluctuation"])
    check("C_unequal", "uniformity_error_positive", c.output_uniformity_error() > 0.05,
          c.output_uniformity_error())
    check("C_unequal", "ratio_positive", cscan["ratio_min"] > 0.5, cscan["ratio_min"])
    check("C_unequal", "not_constant_velocity_flag", not CASE_C.is_constant_velocity)
    check("C_unequal", "numeric_ratio_matches",
          max(abs(c.numeric_ratio(0.09 * i) - c.ratio(0.09 * i)) for i in range(60)) < 1e-8)
    check("C_unequal", "output_angle_end_to_end",
          abs((c.phi_out_unwrapped(2.0 * math.pi) - c.phi_out_unwrapped(0.0)) - 2.0 * math.pi) < 1e-6)

    # ---------------- degenerate all-straight ---------------------------
    f = DoubleUniversalJoint(CASE_FLAT)
    check("flat", "ratio_is_one", abs(f.ratio(1.234) - 1.0) < 1e-12, f.ratio(1.234))
    check("flat", "phi_equals_theta_minus_90",
          abs(math.degrees(wrap(f.phi_out_unwrapped(0.5) - 0.5)) + 90.0) < 1e-9)
    check("flat", "uniform", f.output_uniformity_error() < 1e-12)
    check("flat", "flag_constant_velocity", CASE_FLAT.is_constant_velocity)

    # ---------------- guard ---------------------------------------------
    for bad, label in (
        ({"angle_a_rad": DEG(-1.0)}, "reject_negative_angle_a"),
        ({"angle_b_rad": DEG(46.0)}, "reject_angle_b_over_45"),
        ({"middle_length_m": 0.05}, "reject_short_middle"),
        ({"cross_half_span_m": 0.030}, "reject_short_cross"),
        ({"tube_radius_m": 0.060}, "reject_fat_tube"),
        ({"phase_rad": -0.5}, "reject_negative_phase"),
    ):
        try:
            DoubleUJSpec(**bad)
        except ValueError:
            check("guard", label, True)
        else:
            check("guard", label, False, "no exception")

    total = len(checks)
    passed = sum(1 for c in checks if c["ok"])
    summary = {"total": total, "pass": passed, "fail": total - passed}
    return {"experiment": "MechanicalDoubleUniversalJoint01",
            "spec": spec_summary(spec),
            "cases": {"A_equal_in_phase": spec_summary(CASE_A),
                      "B_equal_phase_90": spec_summary(CASE_B),
                      "C_unequal_angles": spec_summary(CASE_C),
                      "flat": spec_summary(CASE_FLAT)},
            "summary": summary,
            "checks": checks}


if __name__ == "__main__":
    result = validate_double_universal_joint()
    for entry in result["checks"]:
        mark = "PASS" if entry["ok"] else "FAIL"
        detail = f" detail={entry['detail']}" if "detail" in entry else ""
        print(f"{mark} [{entry['group']}] {entry['name']}{detail}")
    s = result["summary"]
    print(f"SUMMARY: {s['pass']} PASS, {s['fail']} FAIL")

