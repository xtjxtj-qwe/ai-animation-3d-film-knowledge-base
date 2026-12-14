"""Validation helpers for the planar integer-link chain-drive model."""

from __future__ import annotations

import math
from typing import Dict, List

from .chain_geometry import ChainPath, average_chain_speed, pitch_radius
from .chain_motion import ChainDrive


def _dist(a, b) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def validate_chain(path: ChainPath, drive: ChainDrive) -> Dict[str, object]:
    checks: List[Dict[str, object]] = []

    def check(name: str, ok: bool, detail: object) -> None:
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    r1 = pitch_radius(path.pitch_m, path.sprocket_a.teeth)
    r2 = pitch_radius(path.pitch_m, path.sprocket_b.teeth)
    target = path.link_count * path.pitch_m

    check("chain link count is an even integer", path.link_count >= 8 and path.link_count % 2 == 0,
          path.link_count)
    check("chain pitch stays positive", path.pitch_m > 0.0, path.pitch_m)
    check("sprocket pitch radius A formula", abs(path.sprocket_a.pitch_radius_m - r1) < 1e-12, r1)
    check("sprocket pitch radius B formula", abs(path.sprocket_b.pitch_radius_m - r2) < 1e-12, r2)
    check("pitch polygon side equals chain pitch",
          abs(path.sprocket_a.polygon_side_m - path.pitch_m) < 1e-12
          and abs(path.sprocket_b.polygon_side_m - path.pitch_m) < 1e-12,
          {"A": path.sprocket_a.polygon_side_m, "B": path.sprocket_b.polygon_side_m})
    check("path length equals N*p", abs(path.length_m - target) < 1e-9,
          {"length_m": path.length_m, "target_m": target, "error_m": path.length_m - target})
    check("path closure", path.closure_error_m() < 1e-9, path.closure_error_m())
    check("center distance exceeds sum of radii", path.center_distance_m > r1 + r2,
          path.center_distance_m - (r1 + r2))

    # Tangent points must lie on the respective pitch circles.
    tangency = max(
        abs(math.hypot(path.tangent_points["A_upper"][0], path.tangent_points["A_upper"][1]) - r1),
        abs(math.hypot(path.tangent_points["A_lower"][0], path.tangent_points["A_lower"][1]) - r1),
        abs(math.hypot(path.tangent_points["B_upper"][0] - path.center_distance_m,
                       path.tangent_points["B_upper"][1]) - r2),
        abs(math.hypot(path.tangent_points["B_lower"][0] - path.center_distance_m,
                       path.tangent_points["B_lower"][1]) - r2),
    )
    check("tangent spans touch pitch circles", tangency < 1e-9, tangency)

    centres = path.link_centres(0.0)
    gaps = [_dist(centres[i], centres[(i + 1) % len(centres)]) for i in range(len(centres))]
    check("link spacing is pitch along the path, chord may shorten at corners",
          max(gaps) <= path.pitch_m + 1e-9 and min(gaps) >= 0.97 * path.pitch_m,
          {"min_gap_m": min(gaps), "max_gap_m": max(gaps), "pitch_m": path.pitch_m})
    check("link count positions", len(centres) == path.link_count, len(centres))

    check("speed ratio equals z1/z2", abs(abs(drive.omega_b / drive.omega_a) - path.sprocket_a.teeth / path.sprocket_b.teeth) < 1e-12,
          {"omega_ratio": drive.omega_b / drive.omega_a, "z_ratio": path.sprocket_a.teeth / path.sprocket_b.teeth})
    check("open chain sprockets rotate same direction", drive.omega_a * drive.omega_b > 0.0,
          {"omega_a": drive.omega_a, "omega_b": drive.omega_b})
    check("average chain speed formula", abs(abs(drive.chain_speed_avg) - average_chain_speed(abs(drive.omega_a), path.pitch_m, path.sprocket_a.teeth)) < 1e-12,
          {"v_avg": abs(drive.chain_speed_avg), "formula": average_chain_speed(abs(drive.omega_a), path.pitch_m, path.sprocket_a.teeth)})

    pm = drive.polygon_metrics
    check("polygon average speed matches theory", pm["avg_error_m_s"] < 1e-6,
          {"error": pm["avg_error_m_s"], "theory": pm["v_avg_theory_m_s"], "numeric": pm["v_avg_numeric_m_s"]})
    check("polygon speed varies within one tooth pitch", pm["v_max_m_s"] > pm["v_min_m_s"],
          {"min": pm["v_min_m_s"], "max": pm["v_max_m_s"]})
    check("polygon max speed equals omega*R", abs(pm["v_max_m_s"] - abs(drive.omega_a) * r1) < 1e-9,
          {"v_max": pm["v_max_m_s"], "omega_r": abs(drive.omega_a) * r1})
    check("polygon min speed equals omega*R*cos(pi/z)",
          abs(pm["v_min_m_s"] - abs(drive.omega_a) * r1 * math.cos(math.pi / path.sprocket_a.teeth)) < 1e-9,
          {"v_min": pm["v_min_m_s"], "expected": abs(drive.omega_a) * r1 * math.cos(math.pi / path.sprocket_a.teeth)})

    # Link centres must lie on the path, not on a sprocket body centre.
    min_centre_radius = min(
        min(math.hypot(p[0] - path.sprocket_a.center_m[0], p[1] - path.sprocket_a.center_m[1]) for p in centres),
        min(math.hypot(p[0] - path.sprocket_b.center_m[0], p[1] - path.sprocket_b.center_m[1]) for p in centres),
    )
    check("link centres stay outside sprocket centres", min_centre_radius >= min(r1, r2) * 0.5,
          min_centre_radius)

    return {
        "passes": all(c["passed"] for c in checks),
        "checks": checks,
        "metrics": {
            "pitch_m": path.pitch_m,
            "link_count": path.link_count,
            "length_m": path.length_m,
            "target_length_m": target,
            "center_distance_m": path.center_distance_m,
            "nominal_center_distance_m": path.nominal_center_distance_m,
            "center_distance_error_m": path.center_distance_error_m,
            "r1_m": r1,
            "r2_m": r2,
            "wrap_a_deg": math.degrees(path.wrap_a_rad),
            "wrap_b_deg": math.degrees(path.wrap_b_rad),
            "omega_a_rad_s": drive.omega_a,
            "omega_b_rad_s": drive.omega_b,
            "speed_ratio": drive.speed_ratio,
            "chain_speed_avg_m_s": drive.chain_speed_avg,
            "polygon": pm,
        },
    }


def validate_chain_pair(path: ChainPath, drive: ChainDrive, samples: int = 24) -> Dict[str, object]:
    base = validate_chain(path, drive)
    extra = []
    for i in range(samples):
        t = i / samples * 2.0 * math.pi / abs(drive.omega_a)
        state = drive.sample(t)
        extra.append({
            "time_s": t,
            "theta_a_deg": math.degrees(state.theta_a_rad),
            "theta_b_deg": math.degrees(state.theta_b_rad),
            "offset_m": state.chain_offset_m,
            "first_link": state.link_centres[0],
            "inst_speed_m_s": state.instantaneous_chain_speed_m_s,
        })
    base["samples"] = extra
    base["sample_count"] = samples
    base["passes"] = bool(base["passes"]) and all(
        len(s["first_link"]) == 2 for s in extra
    )
    return base
