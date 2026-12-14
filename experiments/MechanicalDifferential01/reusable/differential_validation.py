"""Validation for the open differential."""

from __future__ import annotations

import math

from .differential_geometry import DifferentialAssembly, DifferentialSpec, build_differential
from .differential_motion import OpenDifferential, output_speeds


class CheckList:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def check(self, name: str, ok: bool, detail=None) -> None:
        self.checks.append({"name": name, "pass": bool(ok), "detail": detail})

    @property
    def summary(self) -> dict:
        passed = sum(1 for c in self.checks if c["pass"])
        return {"total": len(self.checks), "pass": passed, "fail": len(self.checks) - passed}


def validate_differential(spec: DifferentialSpec,
                          assembly: DifferentialAssembly | None = None) -> dict:
    asm = assembly if assembly is not None else build_differential(spec)
    cl = CheckList()

    cl.check("side_cone_angle_45", spec.side_spec.pinion_cone_angle_deg == 45.0)
    cl.check("planet_cone_angle_45", spec.planet_spec.pinion_cone_angle_deg == 45.0)
    cl.check("equal_teeth", spec.side_teeth == spec.planet_teeth)
    cl.check("side_pitch_radius", abs(spec.side_pitch_radius_m - spec.module_m * spec.side_teeth / 2.0) < 1e-12)
    cl.check("planet_pitch_radius", abs(spec.planet_pitch_radius_m - spec.module_m * spec.planet_teeth / 2.0) < 1e-12)

    # Kinematic identity over all cases.
    for k in (-1.0, -0.6, 0.0, 0.35, 1.0):
        d = OpenDifferential(spec, 2.0 * math.pi, k)
        s = d.sample(1.0)
        cl.check(f"willis_sum_k{k:+.1f}", abs(s.omega_left_rad_s + s.omega_right_rad_s
                                                - 2.0 * s.omega_carrier_rad_s) < 1e-12)
        cl.check(f"left_formula_k{k:+.1f}", abs(s.omega_left_rad_s - (1.0 + k) * 2.0 * math.pi) < 1e-12)
        cl.check(f"right_formula_k{k:+.1f}", abs(s.omega_right_rad_s - (1.0 - k) * 2.0 * math.pi) < 1e-12)
        cl.check(f"planet_spin_k{k:+.1f}", abs(s.omega_planet_rad_s + s.omega_relative_rad_s
                                                 * spec.side_teeth / spec.planet_teeth) < 1e-12)

    straight = OpenDifferential(spec, 2.0 * math.pi, 0.0).sample(2.0)
    cl.check("straight_equal", abs(straight.omega_left_rad_s - straight.omega_right_rad_s) < 1e-15)
    cl.check("straight_planet_zero", abs(straight.omega_planet_rad_s) < 1e-15)
    cl.check("straight_theta_equal", abs(straight.theta_left_rad - straight.theta_right_rad) < 1e-15)

    left_turn = OpenDifferential(spec, 2.0 * math.pi, -0.3).sample(1.0)
    cl.check("left_turn_left_slower", left_turn.omega_left_rad_s < left_turn.omega_carrier_rad_s)
    cl.check("left_turn_right_faster", left_turn.omega_right_rad_s > left_turn.omega_carrier_rad_s)
    cl.check("left_turn_average", abs((left_turn.omega_left_rad_s + left_turn.omega_right_rad_s) / 2.0
                                      - left_turn.omega_carrier_rad_s) < 1e-12)
    cl.check("left_turn_planet_positive", left_turn.omega_planet_rad_s > 0)

    right_turn = OpenDifferential(spec, 2.0 * math.pi, 0.3).sample(1.0)
    cl.check("right_turn_right_slower", right_turn.omega_right_rad_s < right_turn.omega_carrier_rad_s)
    cl.check("right_turn_left_faster", right_turn.omega_left_rad_s > right_turn.omega_carrier_rad_s)
    cl.check("right_turn_planet_negative", right_turn.omega_planet_rad_s < 0)

    fixed = OpenDifferential(spec, 2.0 * math.pi, -1.0).sample(3.0)
    cl.check("one_side_fixed", abs(fixed.omega_left_rad_s) < 1e-15 and fixed.left_fixed)
    cl.check("other_side_double", abs(fixed.omega_right_rad_s - 2.0 * fixed.omega_carrier_rad_s) < 1e-12)
    cl.check("fixed_planet_equals_carrier", abs(fixed.omega_planet_rad_s - fixed.omega_carrier_rad_s) < 1e-12)

    # Numeric residual over time samples.
    d = OpenDifferential(spec, 3.0, -0.45)
    residuals = []
    for i in range(101):
        t = i / 25.0
        s = d.sample(t)
        residuals.append(abs(s.theta_left_rad + s.theta_right_rad - 2.0 * s.theta_carrier_rad))
    cl.check("theta_residual", max(residuals) < 1e-12, max(residuals))

    # Geometry.
    rights = asm.right_side.bounds()
    lefts = asm.left_side.bounds()
    tops = asm.top_planet.bounds()
    bots = asm.bottom_planet.bounds()
    cl.check("right_side_positive_x", rights["max"][0] > 0.7 * spec.side_cone_distance_m
             and rights["min"][0] > 0.0)
    cl.check("left_side_negative_x", lefts["min"][0] < -0.7 * spec.side_cone_distance_m
             and lefts["max"][0] < 0.0)
    cl.check("top_planet_positive_z", tops["max"][2] > 0.7 * spec.planet_cone_distance_m
             and tops["min"][2] > 0.0)
    cl.check("bottom_planet_negative_z", bots["min"][2] < -0.7 * spec.planet_cone_distance_m
             and bots["max"][2] < 0.0)
    cl.check("side_gear_equal_vertex_count", asm.right_side.vertex_count == asm.left_side.vertex_count)
    cl.check("planet_equal_vertex_count", asm.top_planet.vertex_count == asm.bottom_planet.vertex_count)
    cl.check("carrier_radius", abs(spec.carrier_radius_m - 1.35 * spec.side_cone_distance_m) < 1e-12)
    cl.check("carrier_wraps_sides", spec.carrier_half_length_m > spec.side_cone_distance_m)
    cl.check("cross_pin_span", asm.cross_pin.bounds()["max"][2] >= 0.95 * spec.carrier_radius_m
             and asm.cross_pin.bounds()["min"][2] <= -0.95 * spec.carrier_radius_m)

    cl.check("mesh_valid_right", _faces_valid(asm.right_side))
    cl.check("mesh_valid_left", _faces_valid(asm.left_side))
    cl.check("mesh_valid_planets", _faces_valid(asm.top_planet) and _faces_valid(asm.bottom_planet))
    cl.check("mesh_valid_frame", _faces_valid(asm.carrier) and _faces_valid(asm.cross_pin))
    cl.check("finite_bounds", all(math.isfinite(c) for m in asm.all_meshes()
                                 for v in m.vertices for c in v))
    cl.check("no_output_rotation_at_zero", d.sample(0.0).theta_left_rad == 0.0
             and d.sample(0.0).theta_right_rad == 0.0)
    cl.check("outputs_opposite_for_left_turn",
             left_turn.theta_left_rad != left_turn.theta_right_rad)

    metrics = {
        "module_m": spec.module_m,
        "side_teeth": spec.side_teeth,
        "planet_teeth": spec.planet_teeth,
        "side_cone_distance_m": spec.side_cone_distance_m,
        "planet_cone_distance_m": spec.planet_cone_distance_m,
        "carrier_radius_m": spec.carrier_radius_m,
        "carrier_half_length_m": spec.carrier_half_length_m,
        "side_vertices": asm.right_side.vertex_count,
        "planet_vertices": asm.top_planet.vertex_count,
        "carrier_vertices": asm.carrier.vertex_count,
        "cross_pin_vertices": asm.cross_pin.vertex_count,
        "straight_left": straight.omega_left_rad_s,
        "straight_right": straight.omega_right_rad_s,
        "left_turn_planet": left_turn.omega_planet_rad_s,
        "fixed_planet": fixed.omega_planet_rad_s,
        "output_speeds_k_03": output_speeds(1.0, 0.3),
    }
    return {"summary": cl.summary, "checks": cl.checks, "metrics": metrics}


def _faces_valid(mesh) -> bool:
    n = len(mesh.vertices)
    return n > 0 and all(0 <= i < n for f in mesh.faces for i in f)
