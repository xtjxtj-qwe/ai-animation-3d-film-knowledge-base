"""Checks for the single Cardan joint."""

from __future__ import annotations

import math

from .universal_joint_geometry import (
    UJSpec,
    build_cross,
    build_fork,
    build_tube,
    cross_trunnion_axes,
    dot,
)
from .universal_joint_kinematics import UniversalJoint

ANGLES_DEG = (0.0, 15.0, 30.0)


def _phi_from_tan(theta: float, alpha: float) -> float:
    """Independent re-derivation: solve tan(phi)=cos(a) tan(theta) by quadrants."""
    c, s = math.cos(theta), math.sin(theta)
    if abs(c) < 1e-12:
        base = math.pi / 2.0 if s > 0 else -math.pi / 2.0
    else:
        base = math.atan(math.cos(alpha) * s / c)
        if c < 0:
            base += math.pi
    return (base + math.pi) % (2.0 * math.pi) - math.pi


def validate_universal_joint(spec: UJSpec | None = None) -> dict:
    spec = spec or UJSpec()
    checks: list[dict] = []

    def check(group: str, name: str, ok: bool, detail=None) -> None:
        checks.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})

    # Geometry.
    n1, n2 = spec.input_axis, spec.output_axis
    check("geometry", "input_axis_unit", abs(math.sqrt(dot(n1, n1)) - 1.0) < 1e-12)
    check("geometry", "output_axis_unit", abs(math.sqrt(dot(n2, n2)) - 1.0) < 1e-12)
    check("geometry", "axis_angle", abs(math.acos(max(-1.0, min(1.0, dot(n1, n2)))) - spec.angle_rad) < 1e-12)
    check("geometry", "cross_centre_at_origin", spec.joint_centre == (0.0, 0.0, 0.0))

    max_perp_a = max_perp_b = max_cross_dot = 0.0
    for i in range(361):
        theta = 2.0 * math.pi * i / 360.0
        a, b = cross_trunnion_axes(spec, theta)
        max_perp_a = max(max_perp_a, abs(dot(a, n1)))
        max_perp_b = max(max_perp_b, abs(dot(b, n2)))
        max_cross_dot = max(max_cross_dot, abs(dot(a, b)))
    check("geometry", "trunnion_a_perp_input", max_perp_a < 1e-12, max_perp_a)
    check("geometry", "trunnion_b_perp_output", max_perp_b < 1e-12, max_perp_b)
    check("geometry", "trunnions_perpendicular", max_cross_dot < 1e-12, max_cross_dot)
    check("geometry", "cross_span_clears_fork", spec.cross_half_span_m > spec.fork_radius_m)
    check("geometry", "fork_mesh_nonempty", build_fork(spec).vertex_count > 0)
    check("geometry", "cross_mesh_nonempty", build_cross(spec).vertex_count > 0)
    check("geometry", "tube_mesh_nonempty", build_tube(spec, spec.output_length_m).vertex_count > 0)

    # Per-angle kinematics.
    for deg in ANGLES_DEG:
        s = UJSpec(angle_rad=math.radians(deg))
        uj = UniversalJoint(s)
        g = f"{deg:.0f}deg"

        quadrant_err = 0.0
        for i in range(721):
            theta = -math.pi + 2.0 * math.pi * i / 720.0
            ref = _phi_from_tan(theta, s.angle_rad)
            # Angle differences must be compared modulo 2*pi on the unit circle,
            # otherwise the +/-pi boundary looks like a 180 deg error.
            d = math.atan2(math.sin(uj.phi_raw(theta) - ref), math.cos(uj.phi_raw(theta) - ref))
            quadrant_err = max(quadrant_err, abs(d))
        check(g, "atan2_matches_tan_reference", quadrant_err < 1e-9, quadrant_err)

        # One full revolution, unwrapped, no jumps.
        steps = 720
        prev = uj.phi_unwrapped(0.0)
        max_step = 0.0
        for i in range(1, steps + 1):
            t = 2.0 * math.pi * i / steps
            cur = uj.phi_unwrapped(t)
            max_step = max(max_step, abs(cur - prev))
            prev = cur
        check(g, "output_continuous", max_step < 0.05, max_step)
        check(g, "one_rev_out_per_rev_in", abs(uj.phi_unwrapped(2.0 * math.pi) - 2.0 * math.pi) < 1e-9)

        # Analytic vs numeric ratio.
        num_err = max(
            abs(uj.numeric_ratio(2.0 * math.pi * i / 360.0) - uj.ratio(2.0 * math.pi * i / 360.0))
            for i in range(360)
        )
        check(g, "ratio_numeric_matches_analytic", num_err < 1e-5, num_err)

        avg = uj.average_ratio(4096)
        check(g, "average_ratio_is_one", abs(avg - 1.0) < 1e-9, avg)

        rmin = min(uj.ratio(2.0 * math.pi * i / 720.0) for i in range(720))
        rmax = max(uj.ratio(2.0 * math.pi * i / 720.0) for i in range(720))
        if deg == 0.0:
            check(g, "constant_velocity", abs(rmin - 1.0) < 1e-12 and abs(rmax - 1.0) < 1e-12)
            check(g, "phi_equals_theta", all(
                abs(uj.phi_raw(t) - t) < 1e-12 for t in (0.0, 0.7, 1.9, -2.4, 3.0)))
        else:
            check(g, "ratio_min_is_cos", abs(rmin - math.cos(s.angle_rad)) < 1e-9, rmin)
            check(g, "ratio_max_is_sec", abs(rmax - 1.0 / math.cos(s.angle_rad)) < 1e-6, rmax)
            check(g, "ratio_peaks_at_90deg", abs(uj.ratio(math.pi / 2) - rmax) < 1e-12)
            check(g, "ratio_period_pi", abs(uj.ratio(0.4) - uj.ratio(0.4 + math.pi)) < 1e-12)
            check(g, "ratio_all_positive", all(uj.ratio(2.0 * math.pi * i / 720.0) > 0 for i in range(720)))

        # Integral identity: the output must advance exactly 2*pi per input turn.
        n = 4096
        integral = sum(uj.ratio(2.0 * math.pi * (i + 0.5) / n) for i in range(n)) * (2.0 * math.pi / n)
        check(g, "integral_ratio_is_one_turn", abs(integral - 2.0 * math.pi) < 1e-9, integral)

        # Reciprocity: averaged over the OUTPUT angle, dtheta/dphi must be 1.
        inv_sum = 0.0
        for i in range(n):
            phi = 2.0 * math.pi * i / n
            theta = math.atan2(math.sin(phi), math.cos(s.angle_rad) * math.cos(phi))
            inv_sum += 1.0 / uj.ratio(theta)
        check(g, "inverse_ratio_mean_one", abs(inv_sum / n - 1.0) < 1e-6, inv_sum / n)

    # Spec guards.
    for bad in (-0.1, math.radians(46.0)):
        try:
            UJSpec(angle_rad=bad)
            check("guard", f"reject_angle_{bad:.3f}", False)
        except ValueError:
            check("guard", f"reject_angle_{bad:.3f}", True)
    try:
        UJSpec(cross_half_span_m=0.01)
        check("guard", "reject_short_cross", False)
    except ValueError:
        check("guard", "reject_short_cross", True)
    try:
        UJSpec(tube_radius_m=0.5)
        check("guard", "reject_fat_tube", False)
    except ValueError:
        check("guard", "reject_fat_tube", True)
    check("guard", "zero_angle_flag", UJSpec(angle_rad=0.0).is_constant_velocity)

    # Monotone mapping: dphi/dtheta > 0 everywhere.
    s30 = UJSpec(angle_rad=math.radians(30.0))
    uj30 = UniversalJoint(s30)
    check("monotone", "positive_slope", all(
        uj30.numeric_ratio(2.0 * math.pi * i / 360.0) > 0 for i in range(360)))

    fail = sum(1 for c in checks if not c["pass"])
    return {
        "experiment": "MechanicalUniversalJoint01",
        "angle_cases_deg": list(ANGLES_DEG),
        "summary": {"total": len(checks), "pass": len(checks) - fail, "fail": fail},
        "checks": checks,
    }