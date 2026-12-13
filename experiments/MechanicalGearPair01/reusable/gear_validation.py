"""Validation helpers for the external spur-gear pair.

The functions here check geometry and nominal kinematics.  They do not solve
tooth contact, backlash, friction, Hertzian stress or manufacturing quality.
"""

from __future__ import annotations

import math
from typing import Iterable, List, Sequence, Tuple

try:
    from .gear_geometry import SpurGear, point_segment_distance, profile_bounds
    from .gear_motion import ExternalGearPair
except ImportError:
    from gear_geometry import SpurGear, point_segment_distance, profile_bounds
    from gear_motion import ExternalGearPair

Point2D = Tuple[float, float]


def segment_intersection_count(points: Sequence[Point2D]) -> int:
    """Count proper self-intersections of a closed polyline."""
    if len(points) < 4:
        return 0
    closed = points[0] == points[-1]
    m = len(points) - 1 if closed else len(points)
    eps = 1e-12

    def cross(ax: float, az: float, bx: float, bz: float) -> float:
        return ax * bz - az * bx

    count = 0
    for i in range(m):
        a = points[i]
        b = points[(i + 1) % m]
        rx, rz = b[0] - a[0], b[1] - a[1]
        for j in range(i + 2, m):
            if i == 0 and j == m - 1:
                continue
            c = points[j]
            d = points[(j + 1) % m]
            sx, sz = d[0] - c[0], d[1] - c[1]
            den = cross(rx, rz, sx, sz)
            qx, qz = c[0] - a[0], c[1] - a[1]
            if abs(den) < eps:
                # Parallel/collinear: only count a genuine overlapping span,
                # not a collinear extension across the origin.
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
    """Even-odd ray test for a closed polygon."""
    x, z = point
    inside = False
    n = len(polygon) - 1 if polygon[0] == polygon[-1] else len(polygon)
    for i in range(n):
        x1, z1 = polygon[i]
        x2, z2 = polygon[(i + 1) % n]
        crosses = (z1 > z) != (z2 > z)
        if crosses:
            x_cross = (x2 - x1) * (z - z1) / (z2 - z1) + x1
            if x < x_cross:
                inside = not inside
    return inside


def point_boundary_distance(point: Point2D, polygon: Sequence[Point2D]) -> float:
    n = len(polygon) - 1 if polygon[0] == polygon[-1] else len(polygon)
    best = float("inf")
    for i in range(n):
        d, _, _ = point_segment_distance(point, polygon[i], polygon[(i + 1) % n])
        best = min(best, d)
    return best


def rotate_points(points: Iterable[Point2D], angle_rad: float) -> List[Point2D]:
    c = math.cos(angle_rad)
    s = math.sin(angle_rad)
    return [(x * c - z * s, x * s + z * c) for x, z in points]


def translate_points(points: Iterable[Point2D], dx: float, dz: float = 0.0) -> List[Point2D]:
    return [(x + dx, z + dz) for x, z in points]


def gear_profile(
    gear: SpurGear,
    flank_samples: int = 10,
    tip_samples: int = 5,
    root_samples: int = 5,
) -> List[Point2D]:
    return gear.profile_points(flank_samples, tip_samples, root_samples)


def phase_errors(pair: ExternalGearPair) -> dict:
    """Check the initial tooth/gap alignment used by this visual convention."""
    z1 = pair.driver.teeth
    z2 = pair.driven.teeth

    def nearest_angle(centres: list[float], target: float) -> float:
        return min((((a - target + math.pi) % (2.0 * math.pi)) - math.pi for a in centres), key=abs)

    tooth1 = [math.radians(pair.driver.phase_deg) + 2.0 * math.pi * k / z1 for k in range(z1)]
    gap2 = [
        math.radians(pair.driven.phase_deg) + (2.0 * k + 1.0) * math.pi / z2
        for k in range(z2)
    ]
    return {
        "driver_tooth_at_plus_x_error_deg": math.degrees(nearest_angle(tooth1, 0.0)),
        "driven_gap_at_minus_x_error_deg": math.degrees(nearest_angle(gap2, math.pi)),
    }


def interference_scan(
    pair: ExternalGearPair,
    steps: int = 24,
    flank_samples: int = 10,
) -> dict:
    """Approximate 2-D solid overlap scan around the pitch point.

    This is a screen, not a contact solver: it samples both tooth outlines and
    tests whether one gear's outline point falls inside the other gear's
    closed polygon.  It uses a local X window around the pitch point to keep
    the test tractable.
    """
    if steps < 2:
        raise ValueError("steps must be at least 2")

    a = pair.center_distance_m
    m = pair.driver.module_m
    window = 4.5 * m
    p1 = gear_profile(pair.driver, flank_samples=flank_samples)
    p2 = gear_profile(pair.driven, flank_samples=flank_samples)

    worst = 0
    worst_angle = 0.0
    records = []
    for i in range(steps):
        theta1 = 2.0 * math.pi * i / steps
        theta2 = pair.driven_angle(theta1)
        g1 = translate_points(rotate_points(p1, theta1), -a / 2.0)
        g2 = translate_points(rotate_points(p2, theta2), a / 2.0)
        # Only local points near the line of centres / pitch point.
        local1 = [p for p in g1 if abs(p[0]) <= window and abs(p[1]) <= window]
        local2 = [p for p in g2 if abs(p[0]) <= window and abs(p[1]) <= window]
        overlap = 0
        for point in local1:
            if point_in_polygon(point, g2) and point_boundary_distance(point, g2) > 1e-9:
                overlap += 1
        for point in local2:
            if point_in_polygon(point, g1) and point_boundary_distance(point, g1) > 1e-9:
                overlap += 1
        if overlap > worst:
            worst = overlap
            worst_angle = theta1
        records.append({
            "theta_driver_deg": math.degrees(theta1),
            "theta_driven_deg": math.degrees(theta2),
            "overlap_points": overlap,
            "local_points": len(local1) + len(local2),
        })
    return {
        "steps": steps,
        "window_m": window,
        "max_overlap_points": worst,
        "max_overlap_at_driver_angle_deg": math.degrees(worst_angle),
        "records": records,
    }


def validate_pair(
    pair: ExternalGearPair,
    omega_driver_rad_s: float = math.pi / 2.0,
    interference_steps: int = 24,
) -> dict:
    z1, z2, m = pair.driver.teeth, pair.driven.teeth, pair.driver.module_m
    expected_center = m * (z1 + z2) / 2.0
    center_error = abs(pair.center_distance_m - expected_center)
    expected_ratio = z2 / z1
    ratio_error = abs(pair.ratio_abs - expected_ratio)
    omega2 = pair.ratio_omega(omega_driver_rad_s)
    direction_ok = omega_driver_rad_s * omega2 < 0.0

    profiles = {
        "driver": gear_profile(pair.driver),
        "driven": gear_profile(pair.driven),
    }
    self_intersections = {
        name: segment_intersection_count(points)
        for name, points in profiles.items()
    }
    tip_lands = {
        "driver_deg": math.degrees(pair.driver.tip_land_angle_rad()),
        "driven_deg": math.degrees(pair.driven.tip_land_angle_rad()),
    }
    tip_spaces = {
        "driver_deg": math.degrees(pair.driver.tip_space_angle_rad()),
        "driven_deg": math.degrees(pair.driven.tip_space_angle_rad()),
    }
    scan = interference_scan(pair, steps=interference_steps) if interference_steps > 0 else None
    phases = phase_errors(pair)

    checks = {
        "center_distance_exact": center_error < 1e-12,
        "ratio_exact": ratio_error < 1e-12,
        "directions_opposite": direction_ok,
        "tip_lands_positive": tip_lands["driver_deg"] > 0.0 and tip_lands["driven_deg"] > 0.0,
        "tip_spaces_positive": tip_spaces["driver_deg"] > 0.0 and tip_spaces["driven_deg"] > 0.0,
        "profile_self_intersections_zero": all(v == 0 for v in self_intersections.values()),
        "phase_alignment_within_1e-9_deg": (
            abs(phases["driver_tooth_at_plus_x_error_deg"]) < 1e-9
            and abs(phases["driven_gap_at_minus_x_error_deg"]) < 1e-9
        ),
        "no_local_solid_overlap": (scan["max_overlap_points"] == 0) if scan else True,
    }
    return {
        "module_m": m,
        "driver_teeth": z1,
        "driven_teeth": z2,
        "expected_center_distance_m": expected_center,
        "actual_center_distance_m": pair.center_distance_m,
        "center_distance_error_m": center_error,
        "ratio_abs": pair.ratio_abs,
        "expected_ratio": expected_ratio,
        "ratio_error": ratio_error,
        "driver_omega_rad_s": omega_driver_rad_s,
        "driven_omega_rad_s": omega2,
        "direction_ok": direction_ok,
        "self_intersections": self_intersections,
        "tip_land_deg": tip_lands,
        "tip_space_deg": tip_spaces,
        "phase_errors_deg": phases,
        "interference_scan": scan,
        "checks": checks,
        "passes": all(checks.values()),
    }
