"""Checks for the Oldham coupling model.

A/B/C are the offset cases from the stage-5 brief: e = 2 mm, 5 mm, 10 mm.
Everything is derived from the two slot constraints, so the checks are mostly
"does the closed form agree with the constraint geometry".
"""

from __future__ import annotations

import math

from .oldham_geometry import OldhamSpec
from .oldham_motion import OldhamCoupling

CASES = {"A_2mm": 0.002, "B_5mm": 0.005, "C_10mm": 0.010}


def spec_summary(spec: OldhamSpec) -> dict:
    joint = OldhamCoupling(spec)
    m = joint.measures()
    return {
        "offset_m": spec.offset_m,
        "orbit_radius_expected_m": round(spec.orbit_radius_m, 12),
        "orbit_radius_measured_m": round(m["orbit_radius_measured_m"], 12),
        "centre_period_rad": round(m["centre_return_period_rad"], 9),
        "slide_input_amplitude_m": round(m["slide_input_amplitude_m"], 12),
        "slide_output_amplitude_m": round(m["slide_output_amplitude_m"], 12),
        "peak_slide_speed_m_per_rad": round(m["peak_slide_speed_m_per_rad"], 12),
        "speed_ratio": joint.output_ratio(1.234),
        "slot_width_m": round(spec.slot_width_m, 12),
        "required_slot_length_m": round(spec.required_slot_length_m, 12),
    }


def validate_oldham(spec: OldhamSpec | None = None) -> dict:
    checks: list = []

    def check(group: str, name: str, ok: bool, detail=None) -> None:
        entry = {"group": group, "name": name, "ok": bool(ok)}
        if detail is not None:
            entry["detail"] = detail
        checks.append(entry)

    spec = spec or OldhamSpec(offset_m=CASES["B_5mm"])
    joint = OldhamCoupling(spec)

    # ---------------- geometry ------------------------------------------
    check("geometry", "axis_offset_equals_e", abs(spec.axis_offset_m - spec.offset_m) < 1e-12,
          spec.axis_offset_m)
    check("geometry", "orbit_radius_is_half_offset",
          abs(spec.orbit_radius_m - 0.5 * spec.offset_m) < 1e-12, spec.orbit_radius_m)
    check("geometry", "slot_width_is_tongue_plus_clearance",
          abs(spec.slot_width_m - spec.tongue_width_m - 2.0 * spec.slot_clearance_m) < 1e-12,
          spec.slot_width_m)
    check("geometry", "jaw_fits_tongue_at_max_offset",
          spec.jaw_radius_m >= spec.offset_m + spec.disc_radius_m - 1e-12)
    check("geometry", "required_slot_length", spec.required_slot_length_m >
          2.0 * spec.disc_radius_m, spec.required_slot_length_m)
    check("geometry", "tongue_narrower_than_disc", spec.tongue_width_m < 2.0 * spec.disc_radius_m)

    worst_in = worst_out = worst_perp = 0.0
    for i in range(72):
        theta = 2.0 * math.pi * i / 72.0
        res = joint.slot_residual(theta)
        worst_in = max(worst_in, abs(res["input_slot_m"]))
        worst_out = max(worst_out, abs(res["output_slot_m"]))
        worst_perp = max(worst_perp, abs(joint.tongue_perpendicularity(theta)))
    check("geometry", "disc_centre_on_input_slot", worst_in < 1e-12, worst_in)
    check("geometry", "disc_centre_on_output_slot", worst_out < 1e-12, worst_out)
    check("geometry", "tongues_perpendicular", worst_perp < 1e-15, worst_perp)

    # ---------------- constant velocity ---------------------------------
    check("velocity", "ratio_exactly_one", all(abs(joint.output_ratio(0.1 * i) - 1.0) < 1e-15
                                               for i in range(60)))
    check("velocity", "numeric_ratio_one",
          max(abs(joint.numeric_output_ratio(0.1 * i) - 1.0) for i in range(60)) < 1e-8)  # float subtraction limit at h=1e-6
    check("velocity", "same_direction",
          all(joint.output_angle(0.1 * (i + 1)) > joint.output_angle(0.1 * i) for i in range(60)))
    check("velocity", "output_equals_input_angle",
          max(abs(joint.output_angle(0.1 * i) - 0.1 * i) for i in range(60)) < 1e-15)
    check("velocity", "disc_twist_equals_shaft",
          max(abs(joint.disc_twist(0.1 * i) - 0.1 * i) for i in range(60)) < 1e-15)

    # ---------------- disc centre orbit ---------------------------------
    m = joint.measures()
    check("orbit", "radius_half_offset",
          abs(m["orbit_radius_measured_m"] - spec.orbit_radius_m) < 1e-9,
          m["orbit_radius_measured_m"])
    check("orbit", "orbit_period_pi", abs(m["centre_return_period_rad"] - math.pi) < 1e-6,
          m["centre_return_period_rad"])
    check("orbit", "orbit_is_twice_frequency",
          abs(m["centre_return_period_rad"] - math.pi) < 1e-6 and
          math.hypot(*joint.centre(0.0)) > 1e-9)
    check("orbit", "centre_never_leaves_circle",
          max(abs(math.hypot(*joint.centre(0.01 * i)) - spec.orbit_radius_m) for i in range(628))
          < 1e-9)
    check("orbit", "centre_passes_through_both_axes",
          math.hypot(joint.centre(0.0)[0] - spec.output_axis_xy[0],
                     joint.centre(0.0)[1] - spec.output_axis_xy[1]) < 1e-12,
          joint.centre(0.0))

    # ---------------- sliding -------------------------------------------
    check("slide", "input_slide_amplitude_e", abs(m["slide_input_amplitude_m"] - spec.offset_m) < 1e-9,
          m["slide_input_amplitude_m"])
    check("slide", "output_slide_amplitude_e", abs(m["slide_output_amplitude_m"] - spec.offset_m) < 1e-9,
          m["slide_output_amplitude_m"])
    check("slide", "peak_speed_e_omega",
          abs(m["peak_slide_speed_m_per_rad"] - spec.offset_m) < 1e-9,
          m["peak_slide_speed_m_per_rad"])
    check("slide", "slides_ninety_degrees_apart",
          abs(joint.slide_input(0.0)) > 0.9 * spec.offset_m and
          abs(joint.slide_output(0.0)) < 1e-12)
    check("slide", "slide_derivative_matches_numeric",
          max(abs(joint.slide_speed_input(0.05 * i) -
                  (joint.slide_input(0.05 * i + 1e-6) - joint.slide_input(0.05 * i - 1e-6)) / 2e-6)
              for i in range(40)) < 1e-7)
    check("slide", "output_slide_derivative_matches_numeric",
          max(abs(joint.slide_speed_output(0.05 * i) -
                  (joint.slide_output(0.05 * i + 1e-6) - joint.slide_output(0.05 * i - 1e-6)) / 2e-6)
              for i in range(40)) < 1e-7)
    # Independent re-derivation: project (C - O2) onto the output slot direction.
    check("slide", "output_slide_equals_projection",
          max(abs((joint.centre(t)[0] - spec.output_axis_xy[0]) * (-math.sin(t)) +
                  (joint.centre(t)[1] - spec.output_axis_xy[1]) * math.cos(t)
                  - joint.slide_output(t)) for t in (0.1 * i for i in range(63))) < 1e-12)

    # ---------------- the three offset cases ----------------------------
    for name, offset in CASES.items():
        case_spec = OldhamSpec(offset_m=offset)
        case_joint = OldhamCoupling(case_spec)
        cm = case_joint.measures(samples=360)
        check(name, "ratio_one", abs(case_joint.output_ratio(0.7) - 1.0) < 1e-15)
        check(name, "orbit_radius", abs(cm["orbit_radius_measured_m"] - offset / 2.0) < 1e-9,
              cm["orbit_radius_measured_m"])
        check(name, "slide_amplitude", abs(cm["slide_input_amplitude_m"] - offset) < 1e-9,
              cm["slide_input_amplitude_m"])
        check(name, "slot_fits", case_spec.jaw_radius_m >= offset + case_spec.disc_radius_m)

    # ---------------- degenerate collinear ------------------------------
    flat = OldhamCoupling(OldhamSpec(offset_m=0.0))
    check("flat", "ratio_one", abs(flat.output_ratio(1.0) - 1.0) < 1e-15)
    check("flat", "centre_at_origin", math.hypot(*flat.centre(0.4)) < 1e-12)
    check("flat", "no_sliding", abs(flat.slide_input(0.4)) < 1e-12 and
          abs(flat.slide_output(0.4)) < 1e-12)
    check("flat", "flag_collinear", OldhamSpec(offset_m=0.0).is_collinear)

    # ---------------- guard ---------------------------------------------
    for kwargs, label in (
        ({"offset_m": -0.001}, "reject_negative_offset"),
        ({"disc_radius_m": 0.060}, "reject_disc_over_jaw"),
        ({"tongue_width_m": 0.100}, "reject_tongue_wider_than_disc"),
        ({"jaw_radius_m": 0.040}, "reject_jaw_too_small_for_offset"),
        ({"slot_clearance_m": 0.0}, "reject_zero_clearance"),
        ({"shaft_radius_m": 0.0}, "reject_zero_shaft"),
    ):
        try:
            OldhamSpec(**kwargs)
        except ValueError:
            check("guard", label, True)
        else:
            check("guard", label, False, "no exception")

    total = len(checks)
    passed = sum(1 for c in checks if c["ok"])
    return {
        "experiment": "MechanicalOldhamCoupling01",
        "spec": spec_summary(spec),
        "cases": {name: spec_summary(OldhamSpec(offset_m=v)) for name, v in CASES.items()},
        "summary": {"total": total, "pass": passed, "fail": total - passed},
        "checks": checks,
    }


if __name__ == "__main__":
    result = validate_oldham()
    for entry in result["checks"]:
        mark = "PASS" if entry["ok"] else "FAIL"
        detail = f" detail={entry['detail']}" if "detail" in entry else ""
        print(f"{mark} [{entry['group']}] {entry['name']}{detail}")
    s = result["summary"]
    print(f"SUMMARY: {s['pass']} PASS, {s['fail']} FAIL")

