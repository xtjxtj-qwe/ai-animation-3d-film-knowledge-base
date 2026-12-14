"""Validation for external Geneva geometry and motion."""

from __future__ import annotations

import math

from .geneva_geometry import GenevaSpec, build_assembly
from .geneva_motion import GenevaDrive


class CheckList:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def check(self, name: str, ok: bool, detail=None) -> None:
        self.checks.append({"name": name, "pass": bool(ok), "detail": detail})

    @property
    def summary(self) -> dict:
        passed = sum(1 for c in self.checks if c["pass"])
        return {"total": len(self.checks), "pass": passed, "fail": len(self.checks) - passed}


def validate_geneva(spec: GenevaSpec) -> dict:
    g = GenevaDrive(spec)
    cl = CheckList()
    a = spec.alpha_rad
    beta = spec.crank_half_angle_rad
    delta = spec.index_angle_rad
    r = spec.pin_orbit_radius_m

    cl.check("alpha", abs(a - math.pi / spec.slots) < 1e-12)
    cl.check("index_angle", abs(delta - 2 * math.pi / spec.slots) < 1e-12)
    cl.check("pin_radius", abs(r - spec.center_distance_m * math.sin(a)) < 1e-12)
    cl.check("crank_half_angle", abs(beta - (math.pi / 2 - a)) < 1e-12)
    cl.check("wheel_radius", abs(spec.wheel_radius_m - (r + 0.06 * spec.center_distance_m)) < 1e-12)
    cl.check("lock_radius_positive", spec.lock_radius_m > 0)
    cl.check("lock_gap", spec.lock_radius_m + spec.wheel_radius_m < spec.center_distance_m)
    cl.check("slot_width_fits_pin", 2 * spec.pin_radius_m < 2 * spec.wheel_radius_m * math.sin(spec.slot_half_width_rad))

    cl.check("entry_phi", abs(g.sample(-beta).slot_angle_rad - (math.pi + a)) < 1e-9)
    cl.check("mid_phi", abs(g.sample(0).slot_angle_rad - math.pi) < 1e-9)
    cl.check("exit_phi", abs(g.sample(beta).slot_angle_rad - (math.pi - a)) < 1e-9)

    cl.check("entry_wheel_zero", abs(g.wheel_at(-beta)) < 1e-9)
    cl.check("mid_wheel_half", abs(g.wheel_at(0) + a) < 1e-9)
    cl.check("exit_wheel_delta", abs(g.wheel_at(beta) + delta) < 1e-9)

    dwell = [g.wheel_at(beta + 0.01 + i * (2 * math.pi - 2 * beta - 0.02) / 20) for i in range(21)]
    cl.check("dwell_holds", max(dwell) - min(dwell) < 1e-9)
    cl.check("dwell_at_exit_value", abs(dwell[0] + delta) < 1e-9)

    edge = 1e-6
    cl.check("entry_continuity", abs(g.wheel_at(-beta - edge) - g.wheel_at(-beta + edge)) < 1e-5)
    cl.check("exit_continuity", abs(g.wheel_at(beta - edge) - g.wheel_at(beta + edge)) < 1e-5)
    cl.check("next_entry_continuity", abs(g.wheel_at(2 * math.pi - beta - edge)
                                          - g.wheel_at(2 * math.pi - beta + edge)) < 1e-5)

    samples = [g.wheel_at(-beta + 2 * beta * i / 200) for i in range(201)]
    cl.check("index_monotonic", all(samples[i + 1] <= samples[i] + 1e-12 for i in range(200)))
    cl.check("index_one_delta", abs(samples[-1] - samples[0] + delta) < 1e-4)
    cl.check("one_cycle_delta", abs(g.wheel_at(-beta + 2 * math.pi) + delta) < 1e-9)
    cl.check("three_cycle_delta", abs(g.wheel_at(-beta + 6 * math.pi) + 3 * delta) < 1e-9)

    peak = max(abs(g.output_omega(theta, 1.0)) for theta in [-beta + 2 * beta * i / 400 for i in range(401)])
    cl.check("peak_ratio_reasonable", 0.95 < peak < 3.0)
    cl.check("omega_zero_entry", abs(g.output_omega(-beta, 1.0)) < 1e-9)
    cl.check("omega_zero_exit", abs(g.output_omega(beta, 1.0)) < 1e-9)
    cl.check("omega_zero_dwell", abs(g.output_omega(math.pi, 1.0)) < 1e-12)

    n = 2000
    dt = 2 * beta / n
    integral = sum(abs(g.output_omega(-beta + (i + 0.5) * dt, 1.0)) for i in range(n)) * dt
    cl.check("integral_equals_delta", abs(integral - delta) < 2e-3)

    st_rev = g.sample(-0.01)
    st_fwd = g.sample(0.01)
    cl.check("reverse_sign", st_rev.wheel_angle_rad > st_fwd.wheel_angle_rad - 1e-12)

    asm = build_assembly(spec)
    wb = asm["wheel"].bounds()
    cl.check("wheel_outer_limit", abs(max(math.hypot(v[0], v[2]) for v in asm["wheel"].vertices) - spec.wheel_radius_m) < 1e-9)
    cl.check("wheel_thickness", abs(wb["max"][1] - wb["min"][1] - spec.thickness_m) < 1e-12)
    cl.check("wheel_faces_valid", _faces_valid(asm["wheel"]))
    cl.check("cam_faces_valid", _faces_valid(asm["lock_cam"]))
    cl.check("arm_faces_valid", _faces_valid(asm["crank_arm"]))
    cl.check("wheel_has_slots", asm["wheel"].vertex_count == 2 * spec.slots * 7 + 2)

    metrics = {
        "slots": spec.slots, "alpha_deg": math.degrees(a), "index_deg": math.degrees(delta),
        "pin_orbit_m": r, "wheel_radius_m": spec.wheel_radius_m,
        "lock_radius_m": spec.lock_radius_m, "index_crank_deg": math.degrees(2 * beta),
        "dwell_crank_deg": math.degrees(2 * math.pi - 2 * beta),
        "peak_ratio": peak, "integral_delta_err": abs(integral - delta),
        "wheel_vertices": asm["wheel"].vertex_count,
    }
    return {"summary": cl.summary, "checks": cl.checks, "metrics": metrics}


def _faces_valid(md) -> bool:
    n = len(md.vertices)
    return n > 0 and all(0 <= i < n for f in md.faces for i in f)
