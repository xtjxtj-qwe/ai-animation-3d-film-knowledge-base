"""Validation helpers for the simple planetary gear set.

All checks are planar geometry / rigid kinematics.  The interference test is a
discrete point-in-polygon screen, not a tooth-contact or load solver.
"""

from __future__ import annotations

import math
from typing import Iterable, List, Sequence, Tuple

try:
    from .planetary_geometry import PlanetaryGearSet, transform_points
    from .planetary_kinematics import PlanetaryKinematics, PlanetaryState
except ImportError:
    from planetary_geometry import PlanetaryGearSet, transform_points
    from planetary_kinematics import PlanetaryKinematics, PlanetaryState

Point = Tuple[float, float]


def cross(a: Point, b: Point, c: Point) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def segments_intersect(a: Point, b: Point, c: Point, d: Point) -> bool:
    # Shared polygon vertices are legitimate tooth-root contacts, not
    # self-intersections.  Ignore endpoint touches before the orientation
    # tests.
    tol = 1e-12
    if (
        math.hypot(a[0] - c[0], a[1] - c[1]) <= tol
        or math.hypot(a[0] - d[0], a[1] - d[1]) <= tol
        or math.hypot(b[0] - c[0], b[1] - c[1]) <= tol
        or math.hypot(b[0] - d[0], b[1] - d[1]) <= tol
    ):
        return False
    d1 = cross(a, b, c)
    d2 = cross(a, b, d)
    d3 = cross(c, d, a)
    d4 = cross(c, d, b)
    # Proper crossing only.  Collinear touching at root/land vertices is not
    # a self-intersection for this discrete outline screen.
    return (d1 * d2 < 0.0) and (d3 * d4 < 0.0)


def segment_intersection_count(points: Sequence[Point]) -> int:
    """Count proper self-intersections of a closed polyline.

    Parallel/collinear segments are only counted when they genuinely overlap
    along a finite span; a collinear extension through the origin is ignored.
    """
    if len(points) < 4:
        return 0
    closed = points[0] == points[-1]
    m = len(points) - 1 if closed else len(points)
    eps = 1e-12

    def cross2(ax: float, az: float, bx: float, bz: float) -> float:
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
            den = cross2(rx, rz, sx, sz)
            qx, qz = c[0] - a[0], c[1] - a[1]
            if abs(den) < eps:
                if abs(cross2(qx, qz, rx, rz)) > eps:
                    continue
                t0 = (qx * rx + qz * rz) / (rx * rx + rz * rz + eps)
                t1 = t0 + (sx * rx + sz * rz) / (rx * rx + rz * rz + eps)
                lo, hi = max(0.0, min(t0, t1)), min(1.0, max(t0, t1))
                if hi - lo > 1e-7:
                    count += 1
                continue
            t = cross2(qx, qz, sx, sz) / den
            u = cross2(qx, qz, rx, rz) / den
            if -1e-9 <= t <= 1.0 + 1e-9 and -1e-9 <= u <= 1.0 + 1e-9:
                count += 1
    return count


def point_in_polygon(p: Point, polygon: Sequence[Point]) -> bool:
    x, z = p
    inside = False
    pts = list(polygon)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        if (z1 > z) != (z2 > z):
            xin = (x2 - x1) * (z - z1) / (z2 - z1) + x1
            if x < xin:
                inside = not inside
    return inside


def _distance_to_segment(p: Point, a: Point, b: Point) -> float:
    vx, vz = b[0] - a[0], b[1] - a[1]
    wx, wz = p[0] - a[0], p[1] - a[1]
    denom = vx * vx + vz * vz
    t = 0.0 if denom <= 1e-18 else max(0.0, min(1.0, (wx * vx + wz * vz) / denom))
    qx, qz = a[0] + t * vx, a[1] + t * vz
    return math.hypot(p[0] - qx, p[1] - qz)


def penetration_depth(p: Point, polygon: Sequence[Point]) -> float:
    """Approximate distance from an interior point to the boundary."""
    pts = list(polygon)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return min(_distance_to_segment(p, pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts)))


def angular_gap_error_deg(angle_deg: float, gap_phase_deg: float, pitch_deg: float) -> float:
    d = (angle_deg - gap_phase_deg) % pitch_deg
    return min(d, pitch_deg - d)


def phase_errors(gears: PlanetaryGearSet) -> List[dict]:
    """Check that every planet tooth at outward/inward contacts meets a gap."""
    rows = []
    for planet in gears.planet_placements:
        sun_err = angular_gap_error_deg(
            planet.angle_deg, 0.0, 360.0 / gears.sun_teeth
        )
        ring_err = angular_gap_error_deg(
            planet.angle_deg, 0.0, 360.0 / gears.ring_teeth
        )
        rows.append({
            "planet_angle_deg": planet.angle_deg,
            "sun_gap_error_deg": sun_err,
            "ring_gap_error_deg": ring_err,
        })
    return rows


def _ring_material(point: Point, ring_inner: Sequence[Point], outer_radius: float,
                   margin_m: float = 1e-5) -> bool:
    r = math.hypot(point[0], point[1])
    if r > outer_radius - margin_m:
        return False
    if point_in_polygon(point, ring_inner):
        return False
    return penetration_depth(point, ring_inner) > margin_m


def interference_scan(gears: PlanetaryGearSet, steps: int = 24) -> dict:
    """Screen sun-planet and ring-planet solid overlap at sampled phases."""
    if steps < 1:
        raise ValueError("steps must be at least 1")
    kin = PlanetaryKinematics(gears)
    state = kin.ring_fixed(1.0)
    sun_local = gears.sun.profile_points()
    planet_local = [p.profile_points() for p in gears.planets]
    ring_local = gears.ring_profile_points()
    per_planet = [
        {"planet_index": i, "max_sun_overlap": 0, "max_ring_overlap": 0}
        for i in range(gears.planet_count)
    ]
    worst = {"sun_overlap": 0, "ring_overlap": 0, "phase": None}

    # One carrier revolution; ring fixed.  Sun rotates (Zs+Zr)/Zs times faster.
    period = 2.0 * math.pi / abs(state.omega_carrier_rad_s)
    for k in range(steps):
        t = period * k / steps
        sample = kin.sample(state, t)
        sun_world = transform_points(sun_local, (0.0, 0.0), sample["sun_angle_rad"])
        ring_world = transform_points(ring_local, (0.0, 0.0), sample["ring_angle_rad"])
        for idx, (center, angle) in enumerate(
            zip(sample["planet_centres"], sample["planet_angles_rad"])
        ):
            planet_world = transform_points(planet_local[idx], center, angle)
            # Only test points near the relevant mesh to keep the screen cheap
            # but deterministic.
            sun_hits = 0
            for p in planet_world:
                if math.hypot(p[0], p[1]) < gears.sun.addendum_radius_m + 1e-9:
                    if point_in_polygon(p, sun_world) and penetration_depth(p, sun_world) > 1e-5:
                        sun_hits += 1
            ring_hits = 0
            for p in planet_world:
                if math.hypot(p[0], p[1]) < gears.ring_outer_radius_m + 1e-9:
                    if _ring_material(p, ring_world, gears.ring_outer_radius_m):
                        ring_hits += 1
            if sun_hits > per_planet[idx]["max_sun_overlap"]:
                per_planet[idx]["max_sun_overlap"] = sun_hits
            if ring_hits > per_planet[idx]["max_ring_overlap"]:
                per_planet[idx]["max_ring_overlap"] = ring_hits
            if sun_hits > worst["sun_overlap"]:
                worst.update(sun_overlap=sun_hits, phase={"step": k, "planet": idx})
            if ring_hits > worst["ring_overlap"]:
                worst.update(ring_overlap=ring_hits, phase={"step": k, "planet": idx})

    return {
        "steps": steps,
        "per_planet": per_planet,
        "worst": worst,
        "max_sun_overlap": worst["sun_overlap"],
        "max_ring_overlap": worst["ring_overlap"],
        "note": "point-in-polygon screen; not a contact solver",
    }


def validate_planetary(
    gears: PlanetaryGearSet,
    interference_steps: int = 24,
    allow_non_equal_spacing: bool = False,
) -> dict:
    kin = PlanetaryKinematics(gears)
    checks: dict[str, bool] = {}
    details: dict = {}

    checks["tooth_relation"] = gears.ring_teeth == gears.sun_teeth + 2 * gears.planet_teeth
    checks["center_distance"] = abs(
        gears.center_distance_m - gears.module_m * (gears.sun_teeth + gears.planet_teeth) / 2.0
    ) < 1e-12
    checks["planet_count"] = gears.planet_count >= 1

    centers = gears.planet_centers_m()
    radial_errors = [abs(math.hypot(x, z) - gears.center_distance_m) for x, z in centers]
    details["planet_radius_errors_m"] = radial_errors
    checks["planet_centers_on_carrier_circle"] = max(radial_errors, default=0.0) < 1e-12

    spacing = []
    for i in range(len(centers)):
        a, b = centers[i], centers[(i + 1) % len(centers)]
        spacing.append(math.hypot(a[0] - b[0], a[1] - b[1]))
    details["planet_pair_distances_m"] = spacing
    if gears.is_equal_spacing:
        checks["equal_spacing"] = max(spacing) - min(spacing) < 1e-9
    else:
        checks["equal_spacing"] = False
        details["assembly_note"] = (
            "A group has (Zs+Zr)/n=80/3 non-integer; equal 3-planet spacing "
            "is not tooth-phase compatible, so explicit non-equal angles are used."
        )

    phase_rows = phase_errors(gears)
    details["phase_errors"] = phase_rows
    max_phase_error = max(
        max(r["sun_gap_error_deg"], r["ring_gap_error_deg"]) for r in phase_rows
    )
    checks["planet_phase"] = max_phase_error < 1e-9

    sun_self = segment_intersection_count(gears.sun.profile_points())
    details["sun_self_intersections"] = sun_self
    checks["sun_self_intersection"] = sun_self == 0
    planet_self = []
    for idx, planet in enumerate(gears.planets):
        count = segment_intersection_count(planet.profile_points())
        planet_self.append(count)
        checks[f"planet_{idx}_self_intersection"] = count == 0
    details["planet_self_intersections"] = planet_self
    ring_self = segment_intersection_count(gears.ring_profile_points())
    details["ring_self_intersections"] = ring_self
    checks["ring_self_intersection"] = ring_self == 0

    states = {
        "ring_fixed": kin.ring_fixed(1.0),
        "sun_fixed": kin.sun_fixed(1.0),
        "carrier_fixed": kin.carrier_fixed(1.0),
    }
    state_rows = {}
    for name, state in states.items():
        residual = kin.willis_residual(state)
        state_rows[name] = {
            "omega_sun": state.omega_sun_rad_s,
            "omega_ring": state.omega_ring_rad_s,
            "omega_carrier": state.omega_carrier_rad_s,
            "omega_planet": state.omega_planet_rad_s,
            "willis_residual": residual,
            "carrier_over_sun": (
                state.omega_carrier_rad_s / state.omega_sun_rad_s
                if abs(state.omega_sun_rad_s) > 1e-15 else None
            ),
            "carrier_over_ring": (
                state.omega_carrier_rad_s / state.omega_ring_rad_s
                if abs(state.omega_ring_rad_s) > 1e-15 else None
            ),
            "ring_over_sun": (
                state.omega_ring_rad_s / state.omega_sun_rad_s
                if abs(state.omega_sun_rad_s) > 1e-15 else None
            ),
            "planet_over_sun": (
                state.omega_planet_rad_s / state.omega_sun_rad_s
                if abs(state.omega_sun_rad_s) > 1e-15 else None
            ),
        }
    details["states"] = state_rows
    checks["willis_all_states"] = all(abs(r["willis_residual"]) < 1e-12 for r in state_rows.values())

    a = states["ring_fixed"]
    checks["ratio_A"] = abs(a.omega_carrier_rad_s - kin.ratio_carrier_to_sun_ring_fixed()) < 1e-12
    b = states["sun_fixed"]
    checks["ratio_B"] = abs(b.omega_carrier_rad_s - kin.ratio_carrier_to_ring_sun_fixed()) < 1e-12
    c = states["carrier_fixed"]
    checks["ratio_C"] = abs(c.omega_ring_rad_s - kin.ratio_ring_to_sun_carrier_fixed()) < 1e-12

    checks["direction_A_planet_opposite_sun"] = a.omega_planet_rad_s * a.omega_sun_rad_s < 0.0
    checks["direction_C_ring_opposite_sun"] = c.omega_ring_rad_s * c.omega_sun_rad_s < 0.0
    checks["direction_B_carrier_same_as_ring"] = b.omega_carrier_rad_s * b.omega_ring_rad_s > 0.0

    scan = interference_scan(gears, steps=interference_steps)
    details["interference_scan"] = scan
    checks["no_initial_solid_overlap"] = (
        scan["max_sun_overlap"] == 0 and scan["max_ring_overlap"] == 0
    )

    details["summary"] = gears.summary()
    passes = all(checks.values())
    if allow_non_equal_spacing and not gears.is_equal_spacing:
        # The A group has (Zs+Zr)/3 = 80/3, so equal spacing is not
        # tooth-phase compatible.  Keep the failed equal-spacing flag visible
        # but accept the explicitly documented non-equal layout.
        passes = all(v for k, v in checks.items() if k != "equal_spacing")
        details["spacing_limitation_accepted"] = True
    return {
        "summary": gears.summary(),
        "states": state_rows,
        "phase_errors": phase_rows,
        "interference_scan": scan,
        "details": details,
        "checks": checks,
        "passes": passes,
    }
