"""Planar belt-drive geometry for open and crossed belts.

Coordinate system: X-Z plane, metres, angles in radians unless a name ends in
``_deg``.  A belt is a closed sequence of two circular arcs and two common
tangent lines.  The geometry is exact for the ideal two-pulley, no-slip,
constant-radius model; it is not a flexible-body or contact simulation.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Iterable, List, Sequence, Tuple

Point2D = Tuple[float, float]
EPS = 1e-12


def _dist(a: Point2D, b: Point2D) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _unit(v: Point2D) -> Point2D:
    n = math.hypot(v[0], v[1])
    if n <= EPS:
        raise ValueError("zero-length direction")
    return v[0] / n, v[1] / n


def _dot(a: Point2D, b: Point2D) -> float:
    return a[0] * b[0] + a[1] * b[1]


@dataclass(frozen=True)
class Pulley:
    center_m: Point2D
    radius_m: float
    name: str = "P"

    def __post_init__(self) -> None:
        if self.radius_m <= 0.0:
            raise ValueError("pulley radius must be positive")

    def point_at_angle(self, angle_rad: float) -> Point2D:
        return (
            self.center_m[0] + self.radius_m * math.cos(angle_rad),
            self.center_m[1] + self.radius_m * math.sin(angle_rad),
        )


@dataclass(frozen=True)
class ArcSegment:
    center_m: Point2D
    radius_m: float
    start_angle_rad: float
    direction: int  # +1 = CCW, -1 = CW
    span_rad: float

    def __post_init__(self) -> None:
        if self.direction not in (-1, 1):
            raise ValueError("arc direction must be +1 or -1")
        if self.span_rad <= 0.0:
            raise ValueError("arc span must be positive")

    @property
    def length_m(self) -> float:
        return self.radius_m * self.span_rad

    @property
    def end_angle_rad(self) -> float:
        return self.start_angle_rad + self.direction * self.span_rad

    def point_at(self, s: float) -> Point2D:
        a = self.start_angle_rad + self.direction * (s / self.radius_m)
        return (
            self.center_m[0] + self.radius_m * math.cos(a),
            self.center_m[1] + self.radius_m * math.sin(a),
        )

    def tangent_at(self, s: float) -> Point2D:
        a = self.start_angle_rad + self.direction * (s / self.radius_m)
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
        return (
            self.start_m[0] + (self.end_m[0] - self.start_m[0]) * t,
            self.start_m[1] + (self.end_m[1] - self.start_m[1]) * t,
        )

    def tangent_at(self, s: float) -> Point2D:
        return _unit((self.end_m[0] - self.start_m[0], self.end_m[1] - self.start_m[1]))


Segment = ArcSegment | LineSegment


@dataclass(frozen=True)
class BeltPath:
    mode: str
    pulley_a: Pulley
    pulley_b: Pulley
    center_distance_m: float
    alpha_rad: float
    tangent_points: dict
    segments: Tuple[Segment, ...]
    wrap_a_rad: float
    wrap_b_rad: float
    line_length_m: float

    def __post_init__(self) -> None:
        if self.mode not in ("open", "crossed"):
            raise ValueError("mode must be 'open' or 'crossed'")

    @property
    def length_m(self) -> float:
        return sum(s.length_m for s in self.segments)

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

    def sample(self, count: int) -> List[Point2D]:
        if count < 2:
            raise ValueError("count must be at least 2")
        total = self.length_m
        return [self.point_at(total * i / count) for i in range(count)]

    def closure_error_m(self) -> float:
        return _dist(self.point_at(0.0), self.point_at(self.length_m))

    def arc_lengths_m(self) -> Tuple[float, float]:
        arcs = [s for s in self.segments if isinstance(s, ArcSegment)]
        if len(arcs) != 2:
            raise AssertionError("belt path must contain exactly two arcs")
        return arcs[0].length_m, arcs[1].length_m

    def segment_lengths_m(self) -> List[float]:
        return [s.length_m for s in self.segments]


def _tangent_points_open(r1: float, r2: float, c: float, alpha: float):
    """Open belt: both tangent points at the same normal angle.

    The upper tangent line is below the outward normals, so the points are on
    the upper-left side for r2 > r1.  This is the standard external tangent
    construction; the tangent line is verified independently in validation.
    """
    sa, ca = math.sin(alpha), math.cos(alpha)
    # Upper: angle pi/2 + alpha; lower: pi/2 - alpha mirrored across X.
    # P1 upper = (-r1*sin(a), r1*cos(a)); P2 upper = (C-r2*sin(a), r2*cos(a)).
    p1u = (-r1 * sa, r1 * ca)
    p1l = (-r1 * sa, -r1 * ca)
    p2u = (c - r2 * sa, r2 * ca)
    p2l = (c - r2 * sa, -r2 * ca)
    return p1u, p1l, p2u, p2l


def _tangent_points_crossed(r1: float, r2: float, c: float, alpha: float):
    sa, ca = math.sin(alpha), math.cos(alpha)
    # Internal tangent pair.  P1 upper is near +X of pulley A; P2 lower is
    # near -X of pulley B; the two tangent lines cross between the centres.
    p1u = (r1 * sa, r1 * ca)
    p1l = (r1 * sa, -r1 * ca)
    p2u = (c - r2 * sa, r2 * ca)
    p2l = (c - r2 * sa, -r2 * ca)
    return p1u, p1l, p2u, p2l


def make_belt_path(radius_a_m: float, radius_b_m: float, center_distance_m: float,
                   mode: str = "open") -> BeltPath:
    """Create an exact planar two-pulley belt path.

    Parameters are metres.  Pulley A is at (0, 0), pulley B at (C, 0).
    ``mode='open'`` gives an open belt; ``mode='crossed'`` gives a crossed
    (figure-eight) belt.  The path is a closed loop with two tangent lines and
    two circular arcs.  It is a kinematic centreline, not a belt with width,
    sag, tensioner or contact compliance.
    """
    if mode not in ("open", "crossed"):
        raise ValueError("mode must be 'open' or 'crossed'")
    r1, r2, c = float(radius_a_m), float(radius_b_m), float(center_distance_m)
    if r1 <= 0.0 or r2 <= 0.0:
        raise ValueError("radii must be positive")
    if mode == "open" and c <= abs(r2 - r1) + EPS:
        raise ValueError("open belt needs C > |R2-R1|")
    if mode == "crossed" and c <= r1 + r2 + EPS:
        raise ValueError("crossed belt needs C > R1+R2")

    a = Pulley((0.0, 0.0), r1, "A")
    b = Pulley((c, 0.0), r2, "B")

    if mode == "open":
        alpha = math.asin((r2 - r1) / c)
        p1u, p1l, p2u, p2l = _tangent_points_open(r1, r2, c, alpha)
        # Both arcs run CCW: A short arc through the left side, B long arc
        # through the right side.  The two tangent lines close the loop.
        arc_a = ArcSegment(a.center_m, r1, math.pi / 2.0 + alpha, +1, math.pi - 2.0 * alpha)
        arc_b = ArcSegment(b.center_m, r2, 3.0 * math.pi / 2.0 - alpha, +1, math.pi + 2.0 * alpha)
        line_lower = LineSegment(p1l, p2l)
        line_upper = LineSegment(p2u, p1u)
        segments = (arc_a, line_lower, arc_b, line_upper)
        line_len = _dist(p1l, p2l)
        wrap_a, wrap_b = arc_a.span_rad, arc_b.span_rad
    else:
        alpha = math.asin((r1 + r2) / c)
        p1u, p1l, p2u, p2l = _tangent_points_crossed(r1, r2, c, alpha)
        # A runs CCW; B runs CW.  The tangent lines cross between the centres,
        # forming a figure-eight centreline.
        arc_a = ArcSegment(a.center_m, r1, math.pi / 2.0 - alpha, +1, math.pi + 2.0 * alpha)
        arc_b = ArcSegment(b.center_m, r2, math.pi / 2.0 + alpha, -1, math.pi + 2.0 * alpha)
        line_up_to_b = LineSegment(p1l, p2u)
        line_back = LineSegment(p2l, p1u)
        segments = (arc_a, line_up_to_b, arc_b, line_back)
        line_len = _dist(p1l, p2u)
        wrap_a, wrap_b = arc_a.span_rad, arc_b.span_rad

    tangent_points = {"A_upper": p1u, "A_lower": p1l, "B_upper": p2u, "B_lower": p2l}
    return BeltPath(mode, a, b, c, alpha, tangent_points, segments, wrap_a, wrap_b, line_len)


def approximate_open_length(radius_a_m: float, radius_b_m: float, center_distance_m: float) -> float:
    """Classical approximate open-belt length, valid for small |R1-R2|/C."""
    r1, r2, c = float(radius_a_m), float(radius_b_m), float(center_distance_m)
    return 2.0 * c + math.pi * (r1 + r2) + (r1 - r2) ** 2 / c


def standard_open_belt(radius_a_m: float, radius_b_m: float, center_distance_m: float) -> BeltPath:
    return make_belt_path(radius_a_m, radius_b_m, center_distance_m, "open")


def standard_crossed_belt(radius_a_m: float, radius_b_m: float, center_distance_m: float) -> BeltPath:
    return make_belt_path(radius_a_m, radius_b_m, center_distance_m, "crossed")


def path_to_flat_points(path: BeltPath, count: int = 480) -> List[Point2D]:
    return path.sample(count)
