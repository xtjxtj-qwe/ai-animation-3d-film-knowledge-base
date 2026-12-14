"""Validation helpers for the ratchet and pawl experiment."""

from __future__ import annotations

import math

from .ratchet_geometry import RatchetSpec, build_assembly, pawl_base_rotation
from .ratchet_motion import RatchetDrive, total_angle


class CheckList:
    def __init__(self) -> None:
        self.checks: list[dict] = []

    def check(self, name: str, ok: bool, detail=None) -> None:
        self.checks.append({"name": name, "pass": bool(ok), "detail": detail})

    @property
    def summary(self) -> dict:
        passed = sum(1 for c in self.checks if c["pass"])
        return {"total": len(self.checks), "pass": passed, "fail": len(self.checks) - passed}


def validate_ratchet(spec: RatchetSpec, teeth_per_step: int = 1) -> dict:
    asm = build_assembly(spec)
    cl = CheckList()
    cl.check("tooth_angle_formula", abs(spec.tooth_angle_rad - 2.0 * math.pi / spec.teeth) < 1e-12)
    cl.check("tooth_angle_deg_formula", abs(spec.tooth_angle_deg - 360.0 / spec.teeth) < 1e-12)
    cl.check("step_angle_formula", abs(spec.step_angle(teeth_per_step) - teeth_per_step * spec.tooth_angle_rad) < 1e-12)
    cl.check("total_angle_5_steps", abs(total_angle(spec, 5, teeth_per_step) - 5 * spec.step_angle(teeth_per_step)) < 1e-12)
    cl.check("pitch_radius", abs(spec.pitch_radius_m - (spec.outer_radius_m + spec.root_radius_m) / 2.0) < 1e-12)

    b = asm["wheel"].bounds()
    max_r = max(math.hypot(v[0], v[2]) for v in asm["wheel"].vertices)
    cl.check("wheel_outer_radius", abs(max_r - spec.outer_radius_m) < 1e-9)
    cl.check("wheel_thickness", abs(b["max"][1] - b["min"][1] - spec.thickness_m) < 1e-12)
    cl.check("wheel_vertex_count", asm["wheel"].vertex_count == 8 * spec.teeth + 2)
    cl.check("wheel_faces_valid", _faces_valid(asm["wheel"]))
    cl.check("pawl_faces_valid", _faces_valid(asm["drive_pawl"]))

    for name, ang in (("drive", spec.drive_pawl_angle_deg), ("lock", spec.lock_pawl_angle_deg)):
        pivot = asm[f"{name}_pivot"]
        pr = math.hypot(pivot[0], pivot[2])
        cl.check(f"{name}_pivot_radius", abs(pr - spec.pawl_pivot_radius_m) < 1e-12)
        tip_r = spec.pawl_pivot_radius_m - spec.pawl_length_m
        cl.check(f"{name}_tip_inside_root", tip_r > spec.root_radius_m)
        base = pawl_base_rotation(spec, ang)
        cl.check(f"{name}_base_rotation", abs(base - (math.pi / 2.0 - math.radians(ang))) < 1e-12)

    drive = RatchetDrive(spec, teeth_per_step, 0.45, 0.15)
    states = [drive.sample(i * drive.period / 40.0) for i in range(41)]
    cl.check("period_sum", abs(drive.period - 0.60) < 1e-12)
    cl.check("wheel_monotonic", all(states[i + 1].wheel_angle_rad >= states[i].wheel_angle_rad for i in range(40)))
    cl.check("wheel_step_at_end", abs(drive.sample(drive.drive_time).wheel_angle_rad - spec.step_angle(teeth_per_step)) < 1e-12)
    cl.check("reset_holds", abs(drive.sample(drive.drive_time + 0.07).wheel_angle_rad
                               - spec.step_angle(teeth_per_step)) < 1e-12)
    cl.check("pawl_lift_positive", drive.sample(drive.drive_time + 0.075).lift_angle_rad > 0)
    cl.check("pawl_lift_max", abs(max(s.lift_angle_rad for s in states if s.phase == "reset") - math.radians(spec.lift_deg)) < 1e-9)
    cl.check("drive_pawl_progress", drive.sample(0.225).drive_pawl_angle_rad > drive.sample(0.05).drive_pawl_angle_rad)
    cl.check("lock_pawl_smaller_lift", max(abs(s.lock_pawl_angle_rad - pawl_base_rotation(spec, spec.lock_pawl_angle_deg)) for s in states)
             < 0.5 * math.radians(spec.lift_deg))
    cl.check("reverse_blocked", drive.reverse_request(1.0, 0.2) == drive.sample(1.0).wheel_angle_rad)
    cl.check("reverse_no_negative", drive.reverse_request(0.0, 1.0) >= 0.0)

    metrics = {
        "teeth": spec.teeth, "tooth_angle_deg": spec.tooth_angle_deg,
        "teeth_per_step": teeth_per_step, "step_angle_deg": math.degrees(spec.step_angle(teeth_per_step)),
        "five_step_deg": math.degrees(total_angle(spec, 5, teeth_per_step)),
        "wheel_vertices": asm["wheel"].vertex_count,
        "pawl_vertices": asm["drive_pawl"].vertex_count,
        "outer_radius_m": spec.outer_radius_m, "pitch_radius_m": spec.pitch_radius_m,
        "drive_pawl_angle_deg": spec.drive_pawl_angle_deg,
        "lock_pawl_angle_deg": spec.lock_pawl_angle_deg,
        "period_s": drive.period,
    }
    return {"summary": cl.summary, "checks": cl.checks, "metrics": metrics}


def _faces_valid(md) -> bool:
    n = len(md.vertices)
    return n > 0 and all(0 <= i < n for f in md.faces for i in f)
