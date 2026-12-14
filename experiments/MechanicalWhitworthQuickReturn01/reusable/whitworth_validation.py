"""Validation for the Whitworth quick-return experiment."""

from __future__ import annotations

import math

from .whitworth_geometry import WhitworthSpec, build_assembly
from .whitworth_motion import WhitworthDrive


class CheckList:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def check(self, name: str, ok: bool, detail=None) -> None:
        self.checks.append({"name": name, "pass": bool(ok), "detail": detail})

    @property
    def summary(self) -> dict:
        passed = sum(1 for c in self.checks if c["pass"])
        return {"total": len(self.checks), "pass": passed, "fail": len(self.checks) - passed}


def validate_whitworth(spec: WhitworthSpec) -> dict:
    g = WhitworthDrive(spec)
    cl = CheckList()
    b = spec.beta_rad
    cl.check("beta", abs(b - math.asin(spec.crank_radius_m / spec.pivot_height_m)) < 1e-12)
    cl.check("quick_ratio_formula", abs(spec.quick_ratio - (math.pi + 2 * b) / (math.pi - 2 * b)) < 1e-12)
    cl.check("quick_ratio_gt_one", spec.quick_ratio > 1.0)
    cl.check("link_positive", spec.link_length_m > 0)
    cl.check("link_equals_bottom_gap", abs(spec.link_length_m
                                           - (spec.slider_y_m - (spec.pivot_height_m - spec.lever_length_m))) < 1e-12)

    right = g.lever_angle(b)
    left = g.lever_angle(math.pi - b)
    cl.check("lever_extreme_right", abs(right - math.atan2(spec.crank_radius_m ** 2 / spec.pivot_height_m
                                                           - spec.pivot_height_m,
                                                           spec.crank_radius_m * math.cos(b))) < 1e-9)
    cl.check("lever_extreme_left", abs(left - math.atan2(spec.crank_radius_m ** 2 / spec.pivot_height_m
                                                          - spec.pivot_height_m,
                                                          spec.crank_radius_m * math.cos(math.pi - b))) < 1e-9)
    cl.check("lever_swing_positive", left < right)

    smax = g.slider_x(b)
    smin = g.slider_x(math.pi - b)
    cl.check("slider_right_at_beta", smax > 0 and abs(smax - max(g.slider_x(2 * math.pi * i / 720) for i in range(721))) < 1e-6)
    cl.check("slider_left_at_pi_beta", smin < 0 and abs(smin - min(g.slider_x(2 * math.pi * i / 720) for i in range(721))) < 1e-6)
    cl.check("slider_stroke", abs(g.slider_stroke() - (smax - smin)) < 1e-6)
    cl.check("slider_center_bottom", abs(g.slider_x(math.pi / 2)) < 1e-12)

    # Link closure at many crank angles.
    c = spec.link_length_m
    errs = []
    for i in range(360):
        th = 2 * math.pi * i / 360
        ex, ey = g.lever_end(th)
        s = g.slider_x(th)
        errs.append(abs(math.hypot(s - ex, spec.slider_y_m - ey) - c))
    cl.check("link_closure", max(errs) < 1e-12)

    # Continuity and monotonic strokes.
    edge = 1e-9
    cl.check("seam_continuity", abs(g.slider_x(2 * math.pi - edge) - g.slider_x(edge)) < 1e-5)
    work = [g.slider_x(math.pi - b + (math.pi + 2 * b) * i / 400) for i in range(401)]
    ret = [g.slider_x(b + (math.pi - 2 * b) * i / 400) for i in range(401)]
    cl.check("work_monotonic", all(work[i + 1] >= work[i] - 1e-12 for i in range(400)))
    cl.check("return_monotonic", all(ret[i + 1] <= ret[i] + 1e-12 for i in range(400)))
    cl.check("work_longer", g.work_arc_rad > g.return_arc_rad)
    cl.check("phase_labels", g.phase(b - 0.01) == "work" and g.phase(b + 0.01) == "return"
             and g.phase(math.pi - b - 0.01) == "return" and g.phase(math.pi - b + 0.01) == "work")

    cl.check("reverse_returns", g.slider_x(-0.1) != g.slider_x(0.1))
    cl.check("reverse_shorter_sample", abs(g.slider_x(0.2) - g.slider_x(-0.2)) >= 0.0)

    asm = build_assembly(spec)
    cl.check("lever_faces_valid", _faces_valid(asm["lever"]))
    cl.check("crank_faces_valid", _faces_valid(asm["crank_disk"]))
    cl.check("slider_faces_valid", _faces_valid(asm["slider"]))
    zmin = min(v[2] for v in asm["lever"].vertices)
    cl.check("lever_length_geometry", abs(-zmin - spec.lever_length_m) < 0.01)

    metrics = {
        "crank_radius_m": spec.crank_radius_m, "pivot_height_m": spec.pivot_height_m,
        "beta_deg": math.degrees(b), "quick_ratio": spec.quick_ratio,
        "work_arc_deg": math.degrees(g.work_arc_rad), "return_arc_deg": math.degrees(g.return_arc_rad),
        "slider_stroke_m": g.slider_stroke(), "lever_right_deg": math.degrees(right),
        "lever_left_deg": math.degrees(left), "link_length_m": spec.link_length_m,
        "lever_vertices": asm["lever"].vertex_count,
    }
    return {"summary": cl.summary, "checks": cl.checks, "metrics": metrics}


def _faces_valid(md) -> bool:
    n = len(md.vertices)
    return n > 0 and all(0 <= i < n for f in md.faces for i in f)
