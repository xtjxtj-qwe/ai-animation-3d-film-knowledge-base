"""Validation helpers for screw geometry and screw-to-nut kinematics."""

from __future__ import annotations

import math
from typing import Dict, List, Tuple

from .screw_geometry import ScrewAssembly, ScrewSpec, build_screw_assembly, helix_point
from .screw_motion import ScrewDrive, linear_speed, rotation_to_linear


def _close(a: float, b: float, tol: float = 1e-9) -> bool:
    return abs(a - b) <= tol


def validate_screw_spec(spec: ScrewSpec) -> Dict[str, object]:
    checks: List[Dict[str, object]] = []

    def check(name: str, ok: bool, detail: object = "") -> None:
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    check("lead equals starts*pitch",
          _close(spec.lead_m, spec.starts * spec.pitch_m, 1e-12),
          {"lead": spec.lead_m, "starts": spec.starts, "pitch": spec.pitch_m})
    check("root diameter positive", spec.root_diameter_m > 0, spec.root_diameter_m)
    check("mean diameter positive", spec.mean_diameter_m > 0, spec.mean_diameter_m)
    check("lead angle in (0, 45 deg)", 0.0 < spec.lead_angle_deg < 45.0,
          spec.lead_angle_deg)
    check("hand sign", spec.hand_sign in (-1, 1), spec.hand_sign)
    check("nut bore above screw crest",
          spec.major_radius_m + spec.radial_clearance_m > spec.major_radius_m,
          spec.radial_clearance_m)

    # Kinematics at one full turn.
    one = ScrewDrive(spec, 2 * math.pi)
    s = one.sample(1.0)
    check("one turn advances one lead", _close(abs(s.relative_displacement_m), spec.lead_m, 1e-12),
          s.relative_displacement_m)
    check("one turn angle 2pi", _close(s.theta_rad, 2 * math.pi, 1e-12), s.theta_rad)
    check("linear speed formula",
          _close(abs(s.relative_speed_m_s), linear_speed(2 * math.pi, spec.lead_m), 1e-12),
          s.relative_speed_m_s)
    check("rotation_to_linear half turn",
          _close(rotation_to_linear(math.pi, spec.lead_m), spec.lead_m / 2, 1e-12))
    check("right-hand positive rotation positive",
          (s.relative_displacement_m > 0) == (spec.hand == "right"),
          (s.relative_displacement_m, spec.hand))

    # Both mounting modes share the same relative displacement.
    nut = ScrewDrive(spec, 2 * math.pi, mode="nut_moving").sample(1.0)
    screw = ScrewDrive(spec, 2 * math.pi, mode="screw_moving").sample(1.0)
    check("nut moving mode nut displacement",
          _close(nut.nut_displacement_m, nut.relative_displacement_m, 1e-12))
    check("nut moving mode screw fixed", _close(nut.screw_displacement_m, 0.0, 1e-12))
    check("screw moving mode screw displacement opposite",
          _close(screw.screw_displacement_m, -screw.relative_displacement_m, 1e-12))
    check("screw moving mode nut fixed", _close(screw.nut_displacement_m, 0.0, 1e-12))

    # Reverse rotation.
    rev = ScrewDrive(spec, -2 * math.pi).sample(1.0)
    check("reverse relative displacement opposite sign",
          rev.relative_displacement_m * s.relative_displacement_m < 0,
          (rev.relative_displacement_m, s.relative_displacement_m))

    # Backlash deadband.
    bl = ScrewDrive(spec, 2 * math.pi, backlash_m=0.001)
    b0 = bl.sample(0.0)
    b1 = bl.sample(0.1 * 0.001 / spec.lead_m)
    check("backlash zero at start", _close(b0.relative_displacement_m, 0.0, 1e-12))
    check("backlash deadband before take-up", _close(b1.relative_displacement_m, 0.0, 1e-12),
          b1.relative_displacement_m)
    b2 = bl.sample(2.0 * 0.001 / spec.lead_m)
    check("backlash take-up after deadband", b2.relative_displacement_m > 0.0,
          b2.relative_displacement_m)

    return {"passes": all(c["passed"] for c in checks), "checks": checks}


def validate_screw_geometry(spec: ScrewSpec, assembly: ScrewAssembly | None = None) -> Dict[str, object]:
    checks: List[Dict[str, object]] = []
    if assembly is None:
        assembly = build_screw_assembly(spec)

    def check(name: str, ok: bool, detail: object = "") -> None:
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    core = assembly.core
    check("core mesh non-empty", core.vertex_count > 0 and core.face_count > 0,
          (core.vertex_count, core.face_count))
    check("core x span", _close(core.bounds()["x"][0], 0.0, 1e-9)
          and _close(core.bounds()["x"][1], spec.length_m, 1e-9), core.bounds()["x"])
    check("core radial span", _close(core.bounds()["y"][0], -spec.root_radius_m, 1e-9)
          and _close(core.bounds()["y"][1], spec.root_radius_m, 1e-9), core.bounds()["y"])
    check("one thread ribbon per start", len(assembly.threads) == spec.starts,
          len(assembly.threads))
    check("threads non-empty", all(t.vertex_count > 0 for t in assembly.threads),
          [t.vertex_count for t in assembly.threads])
    span = assembly.thread_axial_span_m()
    check("thread axial span within body", span[0] >= -1e-6 and span[1] <= spec.length_m + spec.pitch_m,
          span)
    check("thread crest reaches major radius",
          max(v[1] ** 2 + v[2] ** 2 for t in assembly.threads for v in t.vertices) > (spec.major_radius_m - 1e-9) ** 2,
          max(v[1] ** 2 + v[2] ** 2 for t in assembly.threads for v in t.vertices) ** 0.5)
    check("nut body non-empty", assembly.nut.vertex_count > 0 and assembly.nut.face_count > 0,
          (assembly.nut.vertex_count, assembly.nut.face_count))
    check("nut body hollow", spec.major_radius_m + spec.radial_clearance_m > spec.root_radius_m,
          (spec.major_radius_m + spec.radial_clearance_m, spec.root_radius_m))
    check("nut thread non-empty", assembly.nut_thread.vertex_count > 0,
          assembly.nut_thread.vertex_count)
    check("nut thread outside screw crest",
          min(math.hypot(v[1], v[2]) for v in assembly.nut_thread.vertices) >= spec.major_radius_m,
          min(math.hypot(v[1], v[2]) for v in assembly.nut_thread.vertices))
    check("nut body x span", _close(assembly.nut.bounds()["x"][0], -spec.nut_length_m / 2, 1e-9)
          and _close(assembly.nut.bounds()["x"][1], spec.nut_length_m / 2, 1e-9),
          assembly.nut.bounds()["x"])

    # Helix geometric continuity: adjacent points are finite and spacing small.
    max_step = 0.0
    for t in assembly.threads:
        for a, b in zip(t.vertices, t.vertices[1:]):
            max_step = max(max_step, math.dist(a, b))
    check("thread station spacing finite", max_step < spec.pitch_m * 2.0, max_step)
    check("helix points continuous",
          all(math.isfinite(c) for theta in (0.0, 1.0, 2.0)
              for c in helix_point(theta, spec.root_radius_m, spec)),
          "finite")

    return {
        "passes": all(c["passed"] for c in checks),
        "checks": checks,
        "metrics": {
            "core_vertices": core.vertex_count,
            "thread_vertices": [t.vertex_count for t in assembly.threads],
            "nut_vertices": assembly.nut.vertex_count,
            "nut_thread_vertices": assembly.nut_thread.vertex_count,
            "thread_axial_span_m": span,
            "max_thread_station_step_m": max_step,
        },
    }


def validate_screw(spec: ScrewSpec, assembly: ScrewAssembly | None = None) -> Dict[str, object]:
    k = validate_screw_spec(spec)
    g = validate_screw_geometry(spec, assembly)
    return {
        "passes": bool(k["passes"] and g["passes"]),
        "checks": k["checks"] + g["checks"],
        "metrics": {**k.get("metrics", {}), **g.get("metrics", {}),
                    "lead_m": spec.lead_m, "pitch_m": spec.pitch_m,
                    "starts": spec.starts, "lead_angle_deg": spec.lead_angle_deg},
    }
