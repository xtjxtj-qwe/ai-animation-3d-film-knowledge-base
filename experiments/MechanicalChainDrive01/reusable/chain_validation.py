"""Validation helpers for the planar integer-link chain-drive model."""

from __future__ import annotations

import math
from typing import Dict, List

from .chain_geometry import (
    ChainPath,
    PolygonChainPath,
    average_chain_speed,
    inverse_polygon_displacement,
    pitch_radius,
    polygon_displacement,
    polygon_phase,
)
from .chain_motion import ChainDrive, PolygonChainDrive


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


def validate_polygon_chain(path: PolygonChainPath, drive: PolygonChainDrive,
                           samples: int = 24, integrate_samples: int = 4096,
                           speed_tol: float = 1e-5) -> Dict[str, object]:
    """Validate the phase-consistent polygon displacement model."""
    checks: List[Dict[str, object]] = []

    def check(name: str, ok: bool, detail: object = "") -> None:
        checks.append({"name": name, "passed": bool(ok), "detail": detail})

    p = path.pitch_m
    z1 = path.sprocket_a.teeth
    z2 = path.sprocket_b.teeth
    target = path.link_count * p
    check("polygon path length equals N*p", abs(path.length_m - target) < 1e-8,
          {"length": path.length_m, "target": target, "error": path.length_m - target})
    check("polygon path closure", path.closure_error_m() < 1e-9, path.closure_error_m())
    check("integer even link count", path.link_count >= 8 and path.link_count % 2 == 0,
          path.link_count)
    check("engaged tooth counts positive", path.teeth_on_a > 0 and path.teeth_on_b > 0,
          {"A": path.teeth_on_a, "B": path.teeth_on_b})

    # The analytic displacement is the integral of v=omega*R*cos(phi).
    check("displacement zero at zero angle", abs(polygon_displacement(0.0, p, z1)) < 1e-12)
    check("one tooth displacement equals pitch",
          abs(polygon_displacement(2 * math.pi / z1, p, z1) - p) < 1e-12,
          polygon_displacement(2 * math.pi / z1, p, z1))
    check("one revolution displacement equals z*p",
          abs(polygon_displacement(2 * math.pi, p, z1) - z1 * p) < 1e-12,
          polygon_displacement(2 * math.pi, p, z1))
    check("inverse displacement round trip",
          max(abs(polygon_displacement(inverse_polygon_displacement(i * p / 4, p, z1), p, z1)
                  - i * p / 4) for i in range(8)) < 1e-10)
    check("negative displacement odd extension",
          abs(polygon_displacement(-2 * math.pi / z1, p, z1) + p) < 1e-12)

    # Numerically integrate the instantaneous speed for one revolution.
    t_end = 2.0 * math.pi / abs(drive.omega_a)
    n = integrate_samples
    dt = t_end / n
    integral = 0.5 * (abs(drive.speed(0.0)) + abs(drive.speed(t_end)))
    for i in range(1, n):
        integral += abs(drive.speed(i * dt))
    integral *= dt
    check("numerical speed integral equals z*p", abs(integral - z1 * p) < 1e-6,
          {"integral": integral, "target": z1 * p, "error": integral - z1 * p})
    check("displacement at one revolution equals integral",
          abs(abs(drive.displacement(t_end)) - integral) < 1e-6,
          {"displacement": abs(drive.displacement(t_end)), "integral": integral})

    # Finite-difference ds/dt and the analytic polygon speed.
    dt_fd = 1e-7
    fd_error = 0.0
    for i in range(8):
        theta = (i + 0.25) * (2 * math.pi / z1) / 8
        t = theta / abs(drive.omega_a)
        s0 = drive.displacement(t)
        s1 = drive.displacement(t + dt_fd)
        fd = (s1 - s0) / dt_fd
        fd_error = max(fd_error, abs(fd - drive.speed(t)))
    check("finite difference matches v=omega*R*cos(phi)", fd_error < speed_tol,
          {"max_error_m_s": fd_error, "tol": speed_tol})

    check("all instant speeds within polygon band",
          all(path.sprocket_a.pitch_radius_m * abs(drive.omega_a) * math.cos(math.pi / z1) - 1e-9
              <= abs(drive.speed(t)) <= path.sprocket_a.pitch_radius_m * abs(drive.omega_a) + 1e-9
              for t in [i * t_end / 64 for i in range(64)]),
          {"v_min": path.sprocket_a.pitch_radius_m * abs(drive.omega_a) * math.cos(math.pi / z1),
           "v_max": path.sprocket_a.pitch_radius_m * abs(drive.omega_a)})

    # Two-sprocket phase consistency.
    max_b_residual = 0.0
    max_phase_angle_error = 0.0
    for i in range(samples):
        t = i / samples * t_end
        st = drive.sample(t)
        max_b_residual = max(max_b_residual, abs(st.b_polygon_speed_residual_m_s))
        expected = inverse_polygon_displacement(st.chain_displacement_m, p, z2)
        max_phase_angle_error = max(max_phase_angle_error,
                                    abs((st.theta_b_rad - expected + math.pi) % (2 * math.pi) - math.pi))
    check("driven sprocket phase from inverse displacement", max_phase_angle_error < 1e-9,
          max_phase_angle_error)
    check("both sprockets share chain speed", max_b_residual < 1e-9, max_b_residual)

    # Position and velocity continuity at a tooth boundary.
    theta_b = 2 * math.pi / z1
    eps = 1e-8
    s_before = polygon_displacement(theta_b - eps, p, z1)
    s_after = polygon_displacement(theta_b + eps, p, z1)
    check("displacement continuous at tooth boundary",
          abs(s_before - p) < 1e-7 and abs(s_after - p) < 1e-7,
          {"before": s_before, "after": s_after, "p": p})
    tb = theta_b / abs(drive.omega_a)
    speed_before = drive.speed(max(0.0, tb - eps / abs(drive.omega_a)))
    speed_after = drive.speed(tb + eps / abs(drive.omega_a))
    check("speed continuous at tooth boundary", abs(speed_after - speed_before) < 1e-6,
          {"before": speed_before, "after": speed_after})
    check("velocity sign follows omega", drive.speed(0.0) * drive.omega_a > 0)

    # Motion actually advances links.
    st1 = drive.sample(t_end / 4)
    st0 = drive.sample(0.0)
    moved = math.hypot(st1.link_centres[0][0] - st0.link_centres[0][0],
                       st1.link_centres[0][1] - st0.link_centres[0][1])
    check("chain links advance with displacement", moved > 0.001, moved)

    # Reverse direction.
    rev = PolygonChainDrive(path, -abs(drive.omega_a))
    srev = rev.displacement(t_end)
    check("reverse displacement negative", srev < 0.0, srev)
    check("reverse theta_b negative", rev.theta_b(t_end) < 0.0, rev.theta_b(t_end))
    check("reverse speed negative", rev.speed(0.0) < 0.0, rev.speed(0.0))

    return {
        "passes": all(c["passed"] for c in checks),
        "checks": checks,
        "metrics": {
            "pitch_m": p,
            "z1": z1,
            "z2": z2,
            "link_count": path.link_count,
            "path_length_m": path.length_m,
            "center_distance_m": path.center_distance_m,
            "center_distance_error_m": path.center_distance_error_m,
            "teeth_on_a": path.teeth_on_a,
            "teeth_on_b": path.teeth_on_b,
            "numeric_integral_m": integral,
            "target_zp_m": z1 * p,
            "fd_speed_error_m_s": fd_error,
            "b_speed_residual_m_s": max_b_residual,
            "mean_ratio": drive.mean_ratio,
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
