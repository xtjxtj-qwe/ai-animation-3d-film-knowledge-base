"""Validation helpers for planar open/crossed belt drives."""

from __future__ import annotations

import math
from typing import Dict, List

try:
    from .belt_geometry import ArcSegment, BeltPath, LineSegment, Point2D, approximate_open_length, make_belt_path
    from .belt_motion import BeltDrive
except ImportError:
    from belt_geometry import ArcSegment, BeltPath, LineSegment, Point2D, approximate_open_length, make_belt_path
    from belt_motion import BeltDrive


def _sub(a: Point2D, b: Point2D) -> Point2D:
    return a[0] - b[0], a[1] - b[1]


def _dot(a: Point2D, b: Point2D) -> float:
    return a[0] * b[0] + a[1] * b[1]


def _norm(a: Point2D) -> float:
    return math.hypot(a[0], a[1])


def _unit(a: Point2D) -> Point2D:
    n = _norm(a)
    return a[0] / n, a[1] / n


def _dist(a: Point2D, b: Point2D) -> float:
    return _norm(_sub(a, b))


def tangent_join_errors(path: BeltPath) -> List[float]:
    """Compare outgoing tangent of each segment with incoming tangent of next."""
    errors = []
    segs = path.segments
    for i, seg in enumerate(segs):
        nxt = segs[(i + 1) % len(segs)]
        t_end = _unit(seg.tangent_at(seg.length_m))
        t_start = _unit(nxt.tangent_at(0.0))
        errors.append(_norm(_sub(t_end, t_start)))
    return errors


def tangent_point_errors(path: BeltPath) -> Dict[str, float]:
    pts = path.tangent_points
    out = {}
    for key, p in pts.items():
        center = path.pulley_a.center_m if key.startswith("A_") else path.pulley_b.center_m
        radius = path.pulley_a.radius_m if key.startswith("A_") else path.pulley_b.radius_m
        out[key] = abs(_dist(p, center) - radius)
    return out


def line_tangency_errors(path: BeltPath) -> List[float]:
    """A tangent line must be perpendicular to the radius at both ends."""
    out = []
    for seg in path.segments:
        if not isinstance(seg, LineSegment):
            continue
        for p in (seg.start_m, seg.end_m):
            da = _dist(p, path.pulley_a.center_m)
            db = _dist(p, path.pulley_b.center_m)
            if abs(da - path.pulley_a.radius_m) <= abs(db - path.pulley_b.radius_m):
                center = path.pulley_a.center_m
            else:
                center = path.pulley_b.center_m
            line = _sub(seg.end_m, seg.start_m)
            radial = _sub(p, center)
            out.append(abs(_dot(_unit(line), _unit(radial))))
    return out
    return out


def line_length_errors(path: BeltPath) -> List[float]:
    if path.mode == "open":
        expected = math.sqrt(path.center_distance_m ** 2 - (path.pulley_b.radius_m - path.pulley_a.radius_m) ** 2)
    else:
        expected = math.sqrt(path.center_distance_m ** 2 - (path.pulley_a.radius_m + path.pulley_b.radius_m) ** 2)
    return [abs(s.length_m - expected) for s in path.segments if isinstance(s, LineSegment)]


def path_clearance_min(path: BeltPath, samples: int = 720) -> float:
    """Minimum signed clearance from path points to pulley boundaries."""
    min_clearance = float("inf")
    for p in path.sample(samples):
        da = _dist(p, path.pulley_a.center_m) - path.pulley_a.radius_m
        db = _dist(p, path.pulley_b.center_m) - path.pulley_b.radius_m
        min_clearance = min(min_clearance, da, db)
    return min_clearance


def validate_belt(radius_a_m: float, radius_b_m: float, center_distance_m: float,
                  mode: str = "open", samples: int = 720) -> dict:
    """Run independent geometry/kinematics checks for one parameter set."""
    path = make_belt_path(radius_a_m, radius_b_m, center_distance_m, mode)
    drive = BeltDrive(path, 2.0 * math.pi)
    joins = tangent_join_errors(path)
    tpe = tangent_point_errors(path)
    lte = line_tangency_errors(path)
    lle = line_length_errors(path)
    clearance = path_clearance_min(path, samples)

    arc_lengths = [s.length_m for s in path.segments if isinstance(s, ArcSegment)]
    total = sum(s.length_m for s in path.segments)
    approx = approximate_open_length(radius_a_m, radius_b_m, center_distance_m) if mode == "open" else None
    approx_rel = None if approx is None else abs(total - approx) / approx

    state = drive.state()
    v_a = state.omega_a_rad_s * radius_a_m
    v_b = state.omega_b_rad_s * radius_b_m
    checks = {
        "closure": path.closure_error_m() < 1e-9,
        "tangent_continuity": max(joins) < 1e-9,
        "tangent_points_on_pulleys": max(tpe.values()) < 1e-9,
        "tangent_lines_perpendicular": max(lte) < 1e-9,
        "line_lengths": max(lle) < 1e-9,
        "path_clearance_nonnegative": clearance >= -1e-8,
        "arc_count": len(arc_lengths) == 2,
        "length_is_sum_of_segments": abs(total - sum(path.segment_lengths_m())) < 1e-12,
        "open_approx_length_close": (mode != "open") or (approx_rel is not None and approx_rel < 0.01),
        "speed_no_slip": abs(abs(v_a) - abs(v_b)) < 1e-12,
        "ratio_sign": (state.ratio_signed > 0.0) if mode == "open" else (state.ratio_signed < 0.0),
        "direction_label": state.direction == ("same" if mode == "open" else "opposite"),
        "marker_count": len(drive.marker_positions(0.0, 24)) == 24,
        "marker_radius_consistency": all(
            _norm(_sub(p, path.pulley_a.center_m)) >= radius_a_m - 1e-8
            and _norm(_sub(p, path.pulley_b.center_m)) >= radius_b_m - 1e-8
            for p in drive.marker_positions(0.0, 24)
        ),
    }
    return {
        "mode": mode,
        "radius_a_m": radius_a_m,
        "radius_b_m": radius_b_m,
        "center_distance_m": center_distance_m,
        "alpha_deg": math.degrees(path.alpha_rad),
        "path_length_m": total,
        "approx_open_length_m": approx,
        "approx_relative_error": approx_rel,
        "line_length_m": path.line_length_m,
        "arc_lengths_m": arc_lengths,
        "wrap_a_deg": math.degrees(path.wrap_a_rad),
        "wrap_b_deg": math.degrees(path.wrap_b_rad),
        "tangent_points": path.tangent_points,
        "closure_error_m": path.closure_error_m(),
        "max_tangent_join_error": max(joins),
        "max_tangent_point_error_m": max(tpe.values()),
        "max_line_tangency_error": max(lte),
        "max_line_length_error_m": max(lle),
        "min_clearance_m": clearance,
        "state": state.__dict__,
        "checks": checks,
        "passes": all(checks.values()),
        "note": "rigid centreline geometry; no belt width, sag, slip, tension or contact",
    }


def validate_belt_pair(radius_a_m: float, radius_b_m: float, center_distance_m: float,
                       samples: int = 720) -> dict:
    return {
        "open": validate_belt(radius_a_m, radius_b_m, center_distance_m, "open", samples),
        "crossed": validate_belt(radius_a_m, radius_b_m, center_distance_m, "crossed", samples),
    }
