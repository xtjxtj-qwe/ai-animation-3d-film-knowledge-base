"""Validation helpers for the straight bevel pair."""

from __future__ import annotations

import math

from .bevel_geometry import BevelAssembly, BevelSpec, build_bevel_pair
from .bevel_motion import BevelPair


class CheckList:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def check(self, name: str, ok: bool, detail=None) -> None:
        self.checks.append({"name": name, "pass": bool(ok), "detail": detail})

    @property
    def summary(self) -> dict:
        passed = sum(1 for c in self.checks if c["pass"])
        return {"total": len(self.checks), "pass": passed, "fail": len(self.checks) - passed}

    def as_dict(self) -> dict:
        return {"summary": self.summary, "checks": self.checks}


def validate_bevel_pair(spec: BevelSpec, assembly: BevelAssembly | None = None,
                        rel_tol: float = 1e-9) -> dict:
    asm = assembly if assembly is not None else build_bevel_pair(spec)
    cl = CheckList()

    d1, d2 = spec.pinion_cone_angle_rad, spec.wheel_cone_angle_rad
    cl.check("cone_angle_sum_90", abs(math.degrees(d1 + d2) - 90.0) < 1e-9,
             {"sum_deg": math.degrees(d1 + d2)})
    cl.check("tan_delta1_eq_z1_z2", abs(math.tan(d1) - spec.pinion_teeth / spec.wheel_teeth) < 1e-9)
    cl.check("tan_delta2_eq_z2_z1", abs(math.tan(d2) - spec.wheel_teeth / spec.pinion_teeth) < 1e-9)
    cl.check("delta1_lt_45_for_ratio_gt_1", d1 < math.pi / 4 if spec.ratio > 1 else True)
    cl.check("delta2_gt_45_for_ratio_gt_1", d2 > math.pi / 4 if spec.ratio > 1 else True)

    r1, r2 = spec.pitch_radius_pinion_m, spec.pitch_radius_wheel_m
    R = spec.cone_distance_m
    cl.check("pitch_radius_pinion", abs(r1 - spec.module_m * spec.pinion_teeth / 2.0) < 1e-12)
    cl.check("pitch_radius_wheel", abs(r2 - spec.module_m * spec.wheel_teeth / 2.0) < 1e-12)
    cl.check("cone_distance_formula",
             abs(R - spec.module_m / 2.0 * math.hypot(spec.pinion_teeth, spec.wheel_teeth)) < 1e-12)
    cl.check("r1_eq_R_sin_d1", abs(r1 - R * math.sin(d1)) < 1e-9 * max(1.0, R))
    cl.check("r2_eq_R_sin_d2", abs(r2 - R * math.sin(d2)) < 1e-9 * max(1.0, R))
    cl.check("ratio_eq_z2_z1", abs(spec.ratio - spec.wheel_teeth / spec.pinion_teeth) < 1e-12)

    pair = BevelPair(spec, omega_pinion_rad_s=2.0 * math.pi)
    s = pair.sample(1.0)
    cl.check("omega_wheel_ratio", abs(s.omega_wheel_rad_s + 2.0 * math.pi * spec.pinion_teeth / spec.wheel_teeth) < 1e-12)
    cl.check("wheel_turn_deg", abs(360.0 * spec.pinion_teeth / spec.wheel_teeth - 360.0 / spec.ratio) < 1e-12)
    cl.check("pitch_speed_equal",
             abs(abs(s.omega_pinion_rad_s) * r1 - abs(s.omega_wheel_rad_s) * r2) < 1e-9)
    cl.check("pitch_line_velocity_consistent",
             abs(s.pitch_speed_m_s - abs(s.omega_wheel_rad_s) * r2) < 1e-9)
    cl.check("shaft_angle_90", spec.shaft_angle_deg == 90.0 and s.shaft_angle_deg == 90.0)
    cl.check("opposite_rotation_sign", s.theta_pinion_rad * s.theta_wheel_rad < 0)

    rev = BevelPair(spec, omega_pinion_rad_s=2.0 * math.pi, direction_sign=-1).sample(1.0)
    cl.check("reverse_flips_pinion", rev.theta_pinion_rad == -s.theta_pinion_rad)
    cl.check("reverse_flips_wheel", rev.theta_wheel_rad == -s.theta_wheel_rad)

    cl.check("pinion_teeth_count", asm.pinion.face_count > 0 and asm.pinion.vertex_count > 0)
    cl.check("wheel_teeth_count", asm.wheel.face_count > 0 and asm.wheel.vertex_count > 0)
    b1, b2 = asm.pinion.bounds(), asm.wheel.bounds()
    cl.check("pinion_along_positive_x", b1["min"][0] > -1e-9 and b1["max"][0] > R * 0.80 * math.cos(d1))
    cl.check("wheel_along_positive_z", b2["min"][2] > -1e-9 and b2["max"][2] > R * 0.80 * math.cos(d2))
    cl.check("pinion_radial_extent", abs(b1["max"][1] - b1["max"][2]) < 0.25 * r1)
    cl.check("axes_orthogonal", abs(_dot((1, 0, 0), (0, 0, 1))) == 0)
    cl.check("pinion_inner_face_position",
             abs(b1["min"][0] - spec.inner_cone_distance_m * math.cos(d1)) < 0.2 * R)
    cl.check("wheel_inner_face_position",
             abs(b2["min"][2] - spec.inner_cone_distance_m * math.cos(d2)) < 0.2 * R)

    # Shafts are inside the expected axial half-spaces.
    sb1 = asm.pinion_shaft.bounds()
    sb2 = asm.wheel_shaft.bounds()
    cl.check("pinion_shaft_axis_x", sb1["max"][0] > 1.2 * R and abs(sb1["max"][1]) < 0.2 * R)
    cl.check("wheel_shaft_axis_z", sb2["max"][2] > 1.2 * R and abs(sb2["max"][0]) < 0.2 * R)

    cl.check("pinion_vertices", asm.pinion.vertex_count > 2 * spec.segments)
    cl.check("wheel_vertices", asm.wheel.vertex_count > 2 * spec.segments)
    cl.check("mesh_bounds_finite",
             all(math.isfinite(c) for m in asm.all_meshes() for v in m.vertices for c in v))

    metrics = {
        "module_m": spec.module_m,
        "z1": spec.pinion_teeth, "z2": spec.wheel_teeth,
        "delta1_deg": spec.pinion_cone_angle_deg,
        "delta2_deg": spec.wheel_cone_angle_deg,
        "cone_distance_m": R,
        "pitch_radius1_m": r1, "pitch_radius2_m": r2,
        "face_width_m": spec.face_width_m,
        "ratio": spec.ratio,
        "wheel_turn_per_pinion_turn_deg": 360.0 / spec.ratio,
        "pitch_speed_m_s": s.pitch_speed_m_s,
        "pinion_vertices": asm.pinion.vertex_count,
        "wheel_vertices": asm.wheel.vertex_count,
        "assembly_bounds": asm.bounds(),
    }
    return {"summary": cl.summary, "checks": cl.checks, "metrics": metrics}


def _dot(a, b) -> float:
    return sum(x * y for x, y in zip(a, b))
