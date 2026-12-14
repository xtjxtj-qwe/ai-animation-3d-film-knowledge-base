"""Planar chain-drive geometry for a two-sprocket, integer-link chain.

The chain centreline is a closed sequence of two pitch-circle arcs and two
common tangent lines.  The sprocket pitch polygon is represented separately
and used for the polygon-effect kinematics.  This is a rigid centreline model:
it is not a roller-chain contact, bush/pin clearance or tension simulation.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Tuple

Point2D = Tuple[float, float]
EPS = 1e-12


def _dist(a: Point2D, b: Point2D) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def pitch_radius(pitch_m: float, teeth: int) -> float:
    if pitch_m <= 0.0:
        raise ValueError("pitch_m must be positive")
    if teeth < 6:
        raise ValueError("teeth must be at least 6")
    return pitch_m / (2.0 * math.sin(math.pi / teeth))


def pitch_polygon(pitch_m: float, teeth: int, center_m: Point2D = (0.0, 0.0),
                  phase_deg: float = 0.0) -> List[Point2D]:
    r = pitch_radius(pitch_m, teeth)
    phase = math.radians(phase_deg)
    return [
        (center_m[0] + r * math.cos(phase + 2.0 * math.pi * k / teeth),
         center_m[1] + r * math.sin(phase + 2.0 * math.pi * k / teeth))
        for k in range(teeth)
    ]


@dataclass(frozen=True)
class Sprocket:
    pitch_m: float
    teeth: int
    center_m: Point2D = (0.0, 0.0)
    phase_deg: float = 0.0

    @property
    def pitch_radius_m(self) -> float:
        return pitch_radius(self.pitch_m, self.teeth)

    @property
    def polygon_side_m(self) -> float:
        return 2.0 * self.pitch_radius_m * math.sin(math.pi / self.teeth)

    def pitch_polygon(self) -> List[Point2D]:
        return pitch_polygon(self.pitch_m, self.teeth, self.center_m, self.phase_deg)

    def profile_points(self) -> List[Point2D]:
        """Illustrative sprocket outline: teeth outside the pitch circle.

        The chain pins ride near the pitch polygon; the drawn tooth tips are
        cosmetic.  A real sprocket tooth profile is a hob/roller-chain standard
        shape, not this polygon.
        """
        r = self.pitch_radius_m
        p = 2.0 * math.pi / self.teeth
        tip_r = r + 0.22 * self.pitch_m
        root_r = r - 0.45 * self.pitch_m
        phase = math.radians(self.phase_deg)
        tip_half = 0.16 * p
        root_half = 0.50 * p
        pts: List[Point2D] = []
        for k in range(self.teeth):
            c = phase + k * p
            pts.append(self._polar(root_r, c - root_half))
            pts.append(self._polar(tip_r, c - tip_half))
            pts.append(self._polar(tip_r, c + tip_half))
            pts.append(self._polar(root_r, c + root_half))
        pts.append(pts[0])
        return pts

    def _polar(self, r: float, a: float) -> Point2D:
        return self.center_m[0] + r * math.cos(a), self.center_m[1] + r * math.sin(a)


@dataclass(frozen=True)
class ArcSegment:
    center_m: Point2D
    radius_m: float
    start_angle_rad: float
    direction: int
    span_rad: float

    def __post_init__(self) -> None:
        if self.direction not in (-1, 1):
            raise ValueError("direction must be +1/-1")
        if self.span_rad <= 0.0:
            raise ValueError("span must be positive")

    @property
    def length_m(self) -> float:
        return self.radius_m * self.span_rad

    def point_at(self, s: float) -> Point2D:
        a = self.start_angle_rad + self.direction * s / self.radius_m
        return (self.center_m[0] + self.radius_m * math.cos(a),
                self.center_m[1] + self.radius_m * math.sin(a))

    def tangent_at(self, s: float) -> Point2D:
        a = self.start_angle_rad + self.direction * s / self.radius_m
        if self.direction > 0:
            return -math.sin(a), math.cos(a)
        return math.sin(a), -math.cos(a)


@dataclass(frozen=True)
class LineSegment:
    start_m: Point2D
    end_m: Point2D

    @property
    def length_m(self) -> float:
        return _dist(self.start_m, self.end_m)

    def point_at(self, s: float) -> Point2D:
        t = s / self.length_m
        return (self.start_m[0] + (self.end_m[0] - self.start_m[0]) * t,
                self.start_m[1] + (self.end_m[1] - self.start_m[1]) * t)

    def tangent_at(self, s: float) -> Point2D:
        n = self.length_m
        return (self.end_m[0] - self.start_m[0]) / n, (self.end_m[1] - self.start_m[1]) / n


Segment = ArcSegment | LineSegment


def _length_for_center(pitch_m: float, z1: int, z2: int, c: float) -> float:
    r1 = pitch_radius(pitch_m, z1)
    r2 = pitch_radius(pitch_m, z2)
    if c <= abs(r2 - r1) + EPS:
        raise ValueError("center distance too small")
    alpha = math.asin((r2 - r1) / c)
    wrap1 = math.pi - 2.0 * alpha
    wrap2 = math.pi + 2.0 * alpha
    return r1 * wrap1 + r2 * wrap2 + 2.0 * math.sqrt(c * c - (r2 - r1) ** 2)


def fit_center_distance_for_links(pitch_m: float, z1: int, z2: int, link_count: int) -> float:
    """Find C so that the exact pitch-circle path length equals N*p."""
    if link_count < 8 or link_count % 2 != 0:
        raise ValueError("link_count must be an even integer >= 8")
    target = link_count * pitch_m
    r1 = pitch_radius(pitch_m, z1)
    r2 = pitch_radius(pitch_m, z2)
    lo = max(abs(r2 - r1) * 1.0001, pitch_m * 0.25)
    hi = max(target * 2.0, (r1 + r2) * 8.0)
    while _length_for_center(pitch_m, z1, z2, hi) < target:
        hi *= 2.0
    for _ in range(120):
        mid = 0.5 * (lo + hi)
        if _length_for_center(pitch_m, z1, z2, mid) < target:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


@dataclass(frozen=True)
class ChainPath:
    pitch_m: float
    link_count: int
    center_distance_m: float
    nominal_center_distance_m: float
    alpha_rad: float
    sprocket_a: Sprocket
    sprocket_b: Sprocket
    segments: Tuple[Segment, ...]
    tangent_points: dict
    wrap_a_rad: float
    wrap_b_rad: float

    @property
    def length_m(self) -> float:
        return sum(s.length_m for s in self.segments)

    @property
    def target_length_m(self) -> float:
        return self.link_count * self.pitch_m

    @property
    def center_distance_error_m(self) -> float:
        return self.center_distance_m - self.nominal_center_distance_m

    def point_at(self, s: float) -> Point2D:
        total = self.length_m
        s = s % total
        for seg in self.segments:
            if s <= seg.length_m + EPS:
                return seg.point_at(min(s, seg.length_m))
            s -= seg.length_m
        return self.segments[-1].point_at(self.segments[-1].length_m)

    def tangent_at(self, s: float) -> Point2D:
        total = self.length_m
        s = s % total
        for seg in self.segments:
            if s <= seg.length_m + EPS:
                return seg.tangent_at(min(s, seg.length_m))
            s -= seg.length_m
        return self.segments[-1].tangent_at(self.segments[-1].length_m)

    def closure_error_m(self) -> float:
        return _dist(self.point_at(0.0), self.point_at(self.length_m))

    def link_centres(self, offset_m: float = 0.0) -> List[Point2D]:
        # A chain link occupies one pitch; sample one pin/centre per pitch.
        return [self.point_at(offset_m + i * self.pitch_m) for i in range(self.link_count)]

    def link_tangents(self, offset_m: float = 0.0) -> List[Point2D]:
        return [self.tangent_at(offset_m + i * self.pitch_m) for i in range(self.link_count)]


def make_chain_path(pitch_m: float, z1: int, z2: int,
                    nominal_center_distance_m: float = 0.30,
                    link_count: int | None = None) -> ChainPath:
    """Build an integer-link chain path.

    If ``link_count`` is omitted, the nearest even link count to the classical
    approximate length at the nominal centre distance is chosen.  The actual
    centre distance is then fitted so the exact pitch-circle path length is
    exactly ``N*p``; the difference from the nominal value is reported.
    """
    if z1 < 6 or z2 < 6:
        raise ValueError("sprockets need at least 6 teeth")
    if pitch_m <= 0.0:
        raise ValueError("pitch_m must be positive")
    r1 = pitch_radius(pitch_m, z1)
    r2 = pitch_radius(pitch_m, z2)
    if nominal_center_distance_m <= r1 + r2:
        raise ValueError("nominal center distance must exceed sum of pitch radii")

    if link_count is None:
        x = nominal_center_distance_m / pitch_m
        approx_links = 2.0 * x + 0.5 * (z1 + z2) + (z2 - z1) ** 2 / (4.0 * math.pi ** 2 * x)
        link_count = max(8, int(round(approx_links / 2.0)) * 2)

    c = fit_center_distance_for_links(pitch_m, z1, z2, link_count)
    if c <= abs(r2 - r1) + EPS:
        raise ValueError("fitted center distance invalid")
    alpha = math.asin((r2 - r1) / c)
    sa, ca = math.sin(alpha), math.cos(alpha)

    # Open chain: both sprockets turn the same direction.
    p1u = (-r1 * sa, r1 * ca)
    p1l = (-r1 * sa, -r1 * ca)
    p2u = (c - r2 * sa, r2 * ca)
    p2l = (c - r2 * sa, -r2 * ca)
    arc_a = ArcSegment((0.0, 0.0), r1, math.pi / 2.0 + alpha, +1, math.pi - 2.0 * alpha)
    arc_b = ArcSegment((c, 0.0), r2, 3.0 * math.pi / 2.0 - alpha, +1, math.pi + 2.0 * alpha)
    line_lower = LineSegment(p1l, p2l)
    line_upper = LineSegment(p2u, p1u)
    segments = (arc_a, line_lower, arc_b, line_upper)

    sprocket_a = Sprocket(pitch_m, z1, (0.0, 0.0), 90.0 + math.degrees(alpha))
    sprocket_b = Sprocket(pitch_m, z2, (c, 0.0), 90.0 + math.degrees(alpha))

    return ChainPath(
        pitch_m, link_count, c, nominal_center_distance_m, alpha,
        sprocket_a, sprocket_b, segments,
        {"A_upper": p1u, "A_lower": p1l, "B_upper": p2u, "B_lower": p2l},
        arc_a.span_rad, arc_b.span_rad,
    )


def polygon_instantaneous_speed(omega_rad_s: float, pitch_m: float, teeth: int,
                                phase_rad: float = 0.0) -> float:
    """Rigid polygon-effect speed at a phase inside one tooth pitch.

    ``phase`` is reduced to [-pi/z, pi/z]; v = omega*R*cos(phase).
    """
    r = pitch_radius(pitch_m, teeth)
    pitch_angle = 2.0 * math.pi / teeth
    phi = ((phase_rad + 0.5 * pitch_angle) % pitch_angle) - 0.5 * pitch_angle
    return omega_rad_s * r * math.cos(phi)


def average_chain_speed(omega_rad_s: float, pitch_m: float, teeth: int) -> float:
    """Theoretical average speed p*z*omega/(2*pi), exactly R*omega*sinc(pi/z)."""
    return pitch_m * teeth * omega_rad_s / (2.0 * math.pi)


def polygon_effect_metrics(omega_rad_s: float, pitch_m: float, teeth: int,
                           samples: int = 720) -> dict:
    r = pitch_radius(pitch_m, teeth)
    pitch_angle = 2.0 * math.pi / teeth
    speeds = [
        polygon_instantaneous_speed(omega_rad_s, pitch_m, teeth,
                                    -0.5 * pitch_angle + pitch_angle * (i + 0.5) / samples)
        for i in range(samples)
    ]
    avg_num = sum(speeds) / samples
    avg_theory = average_chain_speed(omega_rad_s, pitch_m, teeth)
    # Exact extrema of the rigid polygon model: v_max at phi=0, v_min at
    # phi=+/-pi/z.  The sampled average is compared separately.
    v_max = omega_rad_s * r
    v_min = omega_rad_s * r * math.cos(math.pi / teeth)
    return {
        "pitch_radius_m": r,
        "pitch_angle_deg": math.degrees(pitch_angle),
        "v_max_m_s": v_max,
        "v_min_m_s": v_min,
        "v_avg_numeric_m_s": avg_num,
        "v_avg_theory_m_s": avg_theory,
        "avg_error_m_s": abs(avg_num - avg_theory),
        "v_max_sampled_m_s": max(speeds),
        "v_min_sampled_m_s": min(speeds),
        "max_over_avg": v_max / avg_theory,
        "min_over_avg": v_min / avg_theory,
        "note": "rigid polygon model; no roller contact or clearance",
    }
