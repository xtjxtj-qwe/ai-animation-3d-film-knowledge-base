"""Validation for the toggle / over-centre experiment."""

from __future__ import annotations

import math

from .toggle_geometry import ToggleSpec, build_assembly
from .toggle_motion import ToggleDrive


class CheckList:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def check(self, name: str, ok: bool, detail=None) -> None:
        self.checks.append({"name": name, "pass": bool(ok), "detail": detail})

    @property
    def summary(self) -> dict:
        passed = sum(1 for c in self.checks if c["pass"])
        return {"total": len(self.checks), "pass": passed, "fail": len(self.checks) - passed}


def validate_toggle(spec: ToggleSpec) -> dict:
    cl = CheckList()
    d = ToggleDrive(spec, allow_over_center=False)
    b = ToggleDrive(spec, allow_over_center=True)
    fx, fy = spec.fixed_pivot
    dead = spec.dead_joint
    cl.check("fixed_pivot", abs(fy - (spec.crank_pivot_y_m - spec.crank_radius_m
                                     + spec.output_link_m + spec.input_link_m)) < 1e-12)
    cl.check("dead_joint_on_axis", abs(dead[0]) < 1e-12)
    cl.check("dead_joint_y", abs(dead[1] - (spec.crank_pivot_y_m - spec.crank_radius_m
                                            + spec.output_link_m)) < 1e-12)
    cl.check("dead_distance", abs(math.hypot(dead[0] - fx, dead[1] - fy) - spec.input_link_m) < 1e-12)
    cl.check("dead_pin_distance", abs(math.hypot(dead[0] - 0.0, dead[1] - (spec.crank_pivot_y_m
                                                                         - spec.crank_radius_m))
                                      - spec.output_link_m) < 1e-12)

    # Link closure at representative angles.
    errs = []
    for i in range(-40, 11):
        phi = i * 0.005
        p = d.pin(phi)
        j = d.joint(phi)
        errs.append(abs(math.hypot(j[0] - fx, j[1] - fy) - spec.input_link_m))
        errs.append(abs(math.hypot(j[0] - p[0], j[1] - p[1]) - spec.output_link_m))
    cl.check("link_closure", max(errs) < 1e-10)

    cl.check("joint_axis_at_dead", abs(d.joint(0.0)[0]) < 1e-6)
    cl.check("joint_negative_side", d.joint(-0.05)[0] < 0)
    cl.check("joint_positive_side", d.joint(0.05)[0] > 0)
    cl.check("over_center_flag", b.sample(0.05).over_center and not d.sample(0.0).over_center)

    gains = [d.gain(p) for p in (-0.2, -0.15, -0.1, -0.05, -0.01)]
    cl.check("gain_rises", all(gains[i + 1] > gains[i] for i in range(len(gains) - 1)))
    cl.check("gain_large_near_dead", d.gain(-0.01) > 50)
    cl.check("gain_capped_dead", d.gain(0.0) >= 1e6 - 1)

    cl.check("clamp_gap_min_dead", d.sample(0.0).clamp_gap_m <= min(d.sample(-0.2).clamp_gap_m,
                                                                     d.sample(-0.1).clamp_gap_m) + 1e-12)
    cl.check("clamp_gap_small", 0 <= d.sample(0.0).clamp_gap_m < 0.001)
    cl.check("B_stop_limit", b.sample(0.3).crank_angle_rad == spec.over_center_stop_rad)
    cl.check("B_locked", b.sample(0.3).locked)
    cl.check("A_stop_at_dead", d.sample(0.1).crank_angle_rad == 0.0)
    cl.check("A_not_locked", not d.sample(0.1).locked)

    asm = build_assembly(spec)
    cl.check("pad_faces_valid", _faces_valid(asm["clamp_pad"]))
    cl.check("crank_faces_valid", _faces_valid(asm["crank_disk"]))
    cl.check("workpiece_faces_valid", _faces_valid(asm["workpiece"]))
    wb = asm["workpiece"].bounds()
    cl.check("workpiece_top", abs(wb["max"][2] - spec.workpiece_top_y_m) < 1e-12)

    metrics = {
        "fixed_pivot_y": fy, "dead_joint_y": dead[1],
        "input_link_m": spec.input_link_m, "output_link_m": spec.output_link_m,
        "dead_gap_m": d.sample(0.0).clamp_gap_m,
        "gain_at_01": d.gain(-0.01), "gain_at_20": d.gain(-0.2),
        "over_center_stop_rad": spec.over_center_stop_rad,
        "B_joint_at_stop": b.sample(0.1).joint,
    }
    return {"summary": cl.summary, "checks": cl.checks, "metrics": metrics}


def _faces_valid(md) -> bool:
    n = len(md.vertices)
    return n > 0 and all(0 <= i < n for f in md.faces for i in f)
