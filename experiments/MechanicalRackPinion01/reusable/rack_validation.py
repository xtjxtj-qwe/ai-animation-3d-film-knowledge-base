"""Validation helpers for a standard rack-and-pinion geometry.

The interference function is a 2-D discrete solid-overlap screen, not a real
contact solver.
"""

from __future__ import annotations

import math
from typing import Iterable, List, Sequence, Tuple

try:
    from .rack_geometry import PinionGear, Rack, Point2D
    from .rack_motion import RackPinionPair
except ImportError:
    from rack_geometry import PinionGear, Rack, Point2D
    from rack_motion import RackPinionPair


def segment_intersection_count(points: Sequence[Point2D]) -> int:
    """Count proper self-intersections of a closed polyline."""
    if len(points) < 4:
        return 0
    m = len(points) - 1 if points[0] == points[-1] else len(points)
    eps = 1e-12

    def cross(ax, az, bx, bz):
        return ax * bz - az * bx

    count = 0
    for i in range(m):
        a, b = points[i], points[(i + 1) % m]
        rx, rz = b[0] - a[0], b[1] - a[1]
        for j in range(i + 2, m):
            if i == 0 and j == m - 1:
                continue
            c, d = points[j], points[(j + 1) % m]
            sx, sz = d[0] - c[0], d[1] - c[1]
            den = cross(rx, rz, sx, sz)
            qx, qz = c[0] - a[0], c[1] - a[1]
            if abs(den) < eps:
                if abs(cross(qx, qz, rx, rz)) > eps:
                    continue
                t0 = (qx * rx + qz * rz) / (rx * rx + rz * rz + eps)
                t1 = t0 + (sx * rx + sz * rz) / (rx * rx + rz * rz + eps)
                lo, hi = max(0.0, min(t0, t1)), min(1.0, max(t0, t1))
                if hi - lo > 1e-7:
                    count += 1
                continue
            t = cross(qx, qz, sx, sz) / den
            u = cross(qx, qz, rx, rz) / den
            if -1e-9 <= t <= 1.0 + 1e-9 and -1e-9 <= u <= 1.0 + 1e-9:
                count += 1
    return count


def point_in_polygon(point: Point2D, polygon: Sequence[Point2D]) -> bool:
    x, z = point
    inside = False
    n = len(polygon) - 1 if polygon[0] == polygon[-1] else len(polygon)
    for i in range(n):
        x1, z1 = polygon[i]
        x2, z2 = polygon[(i + 1) % n]
        if (z1 > z) != (z2 > z):
            x_cross = (x2 - x1) * (z - z1) / (z2 - z1) + x1
            if x < x_cross:
                inside = not inside
    return inside


def point_segment_distance(p: Point2D, a: Point2D, b: Point2D) -> float:
    vx, vz = b[0] - a[0], b[1] - a[1]
    wx, wz = p[0] - a[0], p[1] - a[1]
    vv = vx * vx + vz * vz
    if vv < 1e-15:
        return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0.0, min(1.0, (wx * vx + wz * vz) / vv))
    q = (a[0] + t * vx, a[1] + t * vz)
    return math.hypot(p[0] - q[0], p[1] - q[1])


def point_boundary_distance(point: Point2D, polygon: Sequence[Point2D]) -> float:
    n = len(polygon) - 1 if polygon[0] == polygon[-1] else len(polygon)
    return min(point_segment_distance(point, polygon[i], polygon[(i + 1) % n]) for i in range(n))


def rotate_points(points: Iterable[Point2D], angle_rad: float) -> List[Point2D]:
    c, s = math.cos(angle_rad), math.sin(angle_rad)
    return [(x * c - z * s, x * s + z * c) for x, z in points]


def translate_points(points: Iterable[Point2D], dx: float, dz: float = 0.0) -> List[Point2D]:
    return [(x + dx, z + dz) for x, z in points]


def pinion_profile(pinion: PinionGear, flank_samples: int = 10) -> List[Point2D]:
    return pinion.profile_points(flank_samples=flank_samples)


def rack_profile(rack: Rack) -> List[Point2D]:
    return rack.profile_points()


def phase_errors(pair: RackPinionPair) -> dict:
    """Check the initial pinion tooth / rack gap alignment."""
    pinion_centres = [
        math.radians(pair.pinion.phase_deg) + 2.0 * math.pi * k / pair.pinion.teeth
        for k in range(pair.pinion.teeth)
    ]

    def nearest(centres: list[float], target: float) -> float:
        return min((((a - target + math.pi) % (2.0 * math.pi)) - math.pi for a in centres), key=abs)

    # Rack gaps are midway between tooth centres.
    rack_gaps = [c + pair.rack.pitch_m / 2.0 for c in pair.rack.tooth_centers]
    return {
        "pinion_tooth_at_minus_z_error_deg": math.degrees(nearest(pinion_centres, -math.pi / 2.0)),
        "rack_gap_at_x_zero_error_m": min(abs(g) for g in rack_gaps),
    }


def interference_scan(pair: RackPinionPair, steps: int = 36, flank_samples: int = 10) -> dict:
    """Approximate 2-D solid overlap around the pitch point."""
    if steps < 2:
        raise ValueError("steps must be at least 2")
    m = pair.pinion.module_m
    r = pair.center_height_m
    p_pin = pinion_profile(pair.pinion, flank_samples)
    p_rack = rack_profile(pair.rack)
    window = 4.5 * m
    records = []
    worst = 0
    worst_deg = 0.0
    for i in range(steps):
        theta = 2.0 * math.pi * i / steps
        xr = pair.rack_displacement(theta)
        g_pin = translate_points(rotate_points(p_pin, theta), 0.0, r)
        g_rack = translate_points(p_rack, xr, 0.0)
        local_pin = [q for q in g_pin if abs(q[0]) <= window and -2.0 * m <= q[1] <= 3.0 * m]
        local_rack = [q for q in g_rack if abs(q[0]) <= window and -2.0 * m <= q[1] <= 3.0 * m]
        overlap = 0
        for q in local_pin:
            if point_in_polygon(q, g_rack) and point_boundary_distance(q, g_rack) > 1e-9:
                overlap += 1
        for q in local_rack:
            if point_in_polygon(q, g_pin) and point_boundary_distance(q, g_pin) > 1e-9:
                overlap += 1
        if overlap > worst:
            worst = overlap
            worst_deg = math.degrees(theta)
        records.append({
            "theta_deg": math.degrees(theta),
            "rack_x_m": xr,
            "overlap_points": overlap,
        })
    return {
        "steps": steps,
        "window_m": window,
        "max_overlap_points": worst,
        "max_overlap_at_theta_deg": worst_deg,
        "records": records,
    }


def validate_pair(pair: RackPinionPair, omega_rad_s: float = math.pi / 2.0,
                  interference_steps: int = 36) -> dict:
    m = pair.pinion.module_m
    p = math.pi * m
    r = pair.center_height_m
    profiles = {
        "pinion": pinion_profile(pair.pinion),
        "rack": rack_profile(pair.rack),
    }
    self_intersections = {k: segment_intersection_count(v) for k, v in profiles.items()}
    phases = phase_errors(pair)
    x_errors = []
    v_errors = []
    for theta in (math.radians(30.0), math.radians(90.0), math.radians(180.0)):
        x = pair.rack_displacement(theta)
        x_errors.append(abs(x - r * theta))
        v = pair.rack_velocity(omega_rad_s)
        v_errors.append(abs(v - r * omega_rad_s))
    scan = interference_scan(pair, steps=interference_steps)
    checks = {
        "center_height_exact": abs(pair.center_height_m - m * pair.pinion.teeth / 2.0) < 1e-12,
        "pitch_consistency": pair.pitch_match_error_m < 1e-12,
        "x_equals_r_theta": max(x_errors) < 1e-12,
        "v_equals_r_omega": max(v_errors) < 1e-12,
        "pinion_profile_no_self_intersection": self_intersections["pinion"] == 0,
        "rack_profile_no_self_intersection": self_intersections["rack"] == 0,
        "phase_alignment": abs(phases["pinion_tooth_at_minus_z_error_deg"]) < 1e-9
                          and phases["rack_gap_at_x_zero_error_m"] < 1e-9,
        "tip_width_positive": pair.rack.tip_half_width_m > 0.0,
        "no_local_solid_overlap": scan["max_overlap_points"] == 0,
    }
    return {
        "module_m": m,
        "pinion_teeth": pair.pinion.teeth,
        "pitch_m": p,
        "center_height_m": r,
        "center_height_error_m": abs(pair.center_height_m - m * pair.pinion.teeth / 2.0),
        "pinion_pitch_radius_m": pair.pinion.pitch_radius_m,
        "rack_length_m": pair.rack.length_m,
        "rack_tooth_count": len(pair.rack.tooth_centers),
        "rack_tip_width_m": 2.0 * pair.rack.tip_half_width_m,
        "rack_root_width_m": 2.0 * pair.rack.root_half_width_m,
        "self_intersections": self_intersections,
        "phase_errors": phases,
        "x_errors_m": x_errors,
        "v_errors_m_s": v_errors,
        "interference_scan": scan,
        "checks": checks,
        "passes": all(checks.values()),
    }
