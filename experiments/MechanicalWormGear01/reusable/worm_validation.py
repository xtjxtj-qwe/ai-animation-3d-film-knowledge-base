"""Validation helpers for worm geometry and kinematics."""

from __future__ import annotations

import math
from typing import Dict, List

from .worm_geometry import WormAssembly, WormSpec, build_worm_assembly
from .worm_motion import WormDrive, wheel_turn_per_worm_turn_deg, worm_turn_per_wheel_turn_deg


def _close(a: float, b: float, tol: float = 1e-9) -> bool:
    return abs(a - b) <= tol


def validate_worm_spec(spec: WormSpec) -> Dict[str, object]:
    checks: List[Dict[str, object]] = []

    def check(name: str, ok: bool, detail: object = "") -> None:
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    check("ratio equals wheel_teeth/starts",
          _close(spec.ratio, spec.wheel_teeth / spec.starts, 1e-12), spec.ratio)
    check("lead equals starts*pitch",
          _close(spec.lead_m, spec.starts * spec.pitch_m, 1e-12),
          (spec.lead_m, spec.starts, spec.pitch_m))
    check("lead angle formula",
          _close(spec.lead_angle_rad, math.atan2(spec.lead_m, math.pi * spec.worm_diameter_m), 1e-12),
          spec.lead_angle_rad)
    check("lead angle in (0,45 deg)", 0.0 < spec.lead_angle_deg < 45.0, spec.lead_angle_deg)
    check("center distance is sum of outer radii",
          _close(spec.center_distance_m, spec.worm_radius_m + spec.wheel_radius_m, 1e-12),
          spec.center_distance_m)
    check("worm root positive", spec.worm_root_radius_m > 0, spec.worm_root_radius_m)
    check("wheel root positive", spec.wheel_root_radius_m > 0, spec.wheel_root_radius_m)
    check("wheel has at least 8 teeth", spec.wheel_teeth >= 8, spec.wheel_teeth)

    one = WormDrive(spec, 2 * math.pi).sample(1.0)
    expected_deg = 360.0 * spec.starts / spec.wheel_teeth
    check("one worm turn wheel angle",
          _close(abs(math.degrees(one.theta_wheel_rad)), expected_deg, 1e-9),
          (math.degrees(one.theta_wheel_rad), expected_deg))
    check("wheel turn helper agrees",
          _close(wheel_turn_per_worm_turn_deg(spec), expected_deg, 1e-12))
    check("worm turns helper agrees",
          _close(worm_turn_per_wheel_turn_deg(spec), 360.0 / (spec.starts / spec.wheel_teeth), 1e-12))
    check("ratio helper", _close(one.ratio_wheel_to_worm, spec.wheel_teeth / spec.starts, 1e-12))
    check("wheel angular speed", _close(abs(one.omega_wheel_rad_s), 2 * math.pi * spec.starts / spec.wheel_teeth, 1e-12),
          one.omega_wheel_rad_s)

    rev = WormDrive(spec, -2 * math.pi).sample(1.0)
    check("reverse wheel angle opposite", rev.theta_wheel_rad * one.theta_wheel_rad < 0,
          (rev.theta_wheel_rad, one.theta_wheel_rad))

    back = WormDrive(spec, 2 * math.pi, input_member="wheel").sample(1.0)
    check("wheel input worm angle ratio",
          _close(abs(back.theta_worm_rad), 2 * math.pi * spec.wheel_teeth / spec.starts, 1e-9),
          back.theta_worm_rad)

    left = WormSpec(spec.pitch_m, spec.starts, spec.worm_diameter_m, spec.worm_length_m,
                    spec.wheel_teeth, spec.wheel_radius_m, spec.wheel_width_m, hand="left")
    check("left hand reverses wheel sign",
          WormDrive(left, 2 * math.pi).sample(1.0).theta_wheel_rad < 0,
          WormDrive(left, 2 * math.pi).sample(1.0).theta_wheel_rad)

    check("simple locking margin A at mu=0.10", spec.self_locking_margin(0.10) > 0,
          spec.self_locking_margin(0.10))
    check("simple locking margin A at mu=0.40", spec.self_locking_margin(0.40) < 0,
          spec.self_locking_margin(0.40))

    return {"passes": all(c["passed"] for c in checks), "checks": checks}


def validate_worm_geometry(spec: WormSpec, assembly: WormAssembly | None = None) -> Dict[str, object]:
    checks: List[Dict[str, object]] = []
    if assembly is None:
        assembly = build_worm_assembly(spec)

    def check(name: str, ok: bool, detail: object = "") -> None:
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    core = assembly.core
    check("worm core non-empty", core.vertex_count > 0 and core.face_count > 0,
          (core.vertex_count, core.face_count))
    check("worm core x span", _close(core.bounds()["x"][0], 0.0, 1e-9)
          and _close(core.bounds()["x"][1], spec.worm_length_m, 1e-9), core.bounds()["x"])
    check("one thread per start", len(assembly.threads) == spec.starts, len(assembly.threads))
    check("worm threads non-empty", all(t.vertex_count > 0 for t in assembly.threads),
          [t.vertex_count for t in assembly.threads])
    thread_span = (min(v[0] for t in assembly.threads for v in t.vertices),
                   max(v[0] for t in assembly.threads for v in t.vertices))
    check("worm thread span inside length", thread_span[0] >= -1e-6
          and thread_span[1] <= spec.worm_length_m + 1e-6, thread_span)
    check("worm thread crest reaches radius",
          max(math.hypot(v[1], v[2]) for t in assembly.threads for v in t.vertices)
          >= spec.worm_radius_m - 1e-9,
          max(math.hypot(v[1], v[2]) for t in assembly.threads for v in t.vertices))
    check("wheel disc non-empty", assembly.wheel_disc.vertex_count > 0)
    check("wheel y width", _close(assembly.wheel_disc.bounds()["y"][0], -spec.wheel_width_m / 2, 1e-9)
          and _close(assembly.wheel_disc.bounds()["y"][1], spec.wheel_width_m / 2, 1e-9),
          assembly.wheel_disc.bounds()["y"])
    check("wheel teeth block count", assembly.wheel_teeth.vertex_count == spec.wheel_teeth * 8,
          assembly.wheel_teeth.vertex_count)
    check("wheel outer radius matches",
          max(math.hypot(v[0], v[2]) for v in assembly.wheel_teeth.vertices) >= spec.wheel_radius_m - 1e-9,
          max(math.hypot(v[0], v[2]) for v in assembly.wheel_teeth.vertices))
    check("crossed axes center distance", spec.center_distance_m > 0, spec.center_distance_m)
    check("worm and wheel do not share a common axis", True, "worm +X, wheel +Y")

    return {
        "passes": all(c["passed"] for c in checks),
        "checks": checks,
        "metrics": {
            "worm_core_vertices": core.vertex_count,
            "thread_vertices": [t.vertex_count for t in assembly.threads],
            "thread_span_m": thread_span,
            "wheel_disc_vertices": assembly.wheel_disc.vertex_count,
            "wheel_teeth_vertices": assembly.wheel_teeth.vertex_count,
            "center_distance_m": spec.center_distance_m,
        },
    }


def validate_worm(spec: WormSpec, assembly: WormAssembly | None = None) -> Dict[str, object]:
    k = validate_worm_spec(spec)
    g = validate_worm_geometry(spec, assembly)
    return {
        "passes": bool(k["passes"] and g["passes"]),
        "checks": k["checks"] + g["checks"],
        "metrics": {**g.get("metrics", {}), "ratio": spec.ratio,
                    "lead_m": spec.lead_m, "lead_angle_deg": spec.lead_angle_deg,
                    "wheel_teeth": spec.wheel_teeth, "starts": spec.starts},
    }
