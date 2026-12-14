"""Datum primitives: axis, mounting plane, point.

A datum is geometry-free reference information used to locate and constrain
parts.  It is deliberately independent of both mesh geometry and Blender.
All point coordinates in metres, directions/normals unit length.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Sequence

from transform import Vec3, vec3

EPS = 1e-9


def unit(v: Sequence[float]) -> Vec3:
    x = vec3(v)
    n = math.sqrt(sum(c * c for c in x))
    if n < EPS:
        raise ValueError("datum direction/normal must be non-zero")
    return tuple(c / n for c in x)


def dot(a: Sequence[float], b: Sequence[float]) -> float:
    return sum(float(x) * float(y) for x, y in zip(a, b))


def cross(a: Sequence[float], b: Sequence[float]) -> Vec3:
    ax, ay, az = vec3(a)
    bx, by, bz = vec3(b)
    return (ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx)


def parallel_cos(a: Sequence[float], b: Sequence[float]) -> float:
    """Absolute cosine between two directions; 1 means parallel (either sign)."""
    return abs(dot(unit(a), unit(b)))


@dataclass(frozen=True)
class Axis:
    point: Vec3
    direction: Vec3

    def __post_init__(self):
        object.__setattr__(self, "point", vec3(self.point))
        object.__setattr__(self, "direction", unit(self.direction))

    def to_dict(self) -> dict:
        return {"type": "axis", "point": list(self.point), "direction": list(self.direction)}

    @classmethod
    def from_dict(cls, data: dict) -> "Axis":
        return cls(data["point"], data["direction"])

    def distance_to_point(self, p: Sequence[float]) -> float:
        """Shortest distance from point p to this infinite line."""
        q = vec3(p)
        w = tuple(q[i] - self.point[i] for i in range(3))
        proj = dot(w, self.direction)
        perp = tuple(w[i] - proj * self.direction[i] for i in range(3))
        return math.sqrt(dot(perp, perp))

    def is_parallel_to(self, other: "Axis", tol: float = 1e-6) -> bool:
        return parallel_cos(self.direction, other.direction) >= 1.0 - tol

    def is_coaxial_with(self, other: "Axis", tol_m: float = 1e-6) -> bool:
        if not self.is_parallel_to(other):
            return False
        return self.distance_to_point(other.point) <= tol_m


@dataclass(frozen=True)
class Plane:
    point: Vec3
    normal: Vec3

    def __post_init__(self):
        object.__setattr__(self, "point", vec3(self.point))
        object.__setattr__(self, "normal", unit(self.normal))

    def to_dict(self) -> dict:
        return {"type": "plane", "point": list(self.point), "normal": list(self.normal)}

    @classmethod
    def from_dict(cls, data: dict) -> "Plane":
        return cls(data["point"], data["normal"])

    def signed_distance(self, p: Sequence[float]) -> float:
        q = vec3(p)
        return dot(tuple(q[i] - self.point[i] for i in range(3)), self.normal)

    def is_parallel_to(self, other: "Plane", tol: float = 1e-6) -> bool:
        return parallel_cos(self.normal, other.normal) >= 1.0 - tol

    def is_coincident_with(self, other: "Plane", tol_m: float = 1e-6) -> bool:
        return self.is_parallel_to(other) and abs(self.signed_distance(other.point)) <= tol_m


@dataclass(frozen=True)
class Point:
    point: Vec3

    def to_dict(self) -> dict:
        return {"type": "point", "point": list(self.point)}

    @classmethod
    def from_dict(cls, data: dict) -> "Point":
        return cls(data["point"])

    def distance_to(self, other: Sequence[float]) -> float:
        d = tuple(self.point[i] - float(other[i]) for i in range(3))
        return math.sqrt(dot(d, d))


Datum = Axis | Plane | Point


def datum_from_dict(data: dict | None) -> Datum | None:
    if data is None:
        return None
    dtype = data.get("type")
    if dtype == "axis":
        return Axis.from_dict(data)
    if dtype == "plane":
        return Plane.from_dict(data)
    if dtype == "point":
        return Point.from_dict(data)
    raise ValueError(f"unknown datum type {dtype!r}")


def datum_to_dict(datum: Datum | None) -> dict | None:
    return None if datum is None else datum.to_dict()


def transform_datum(datum: Datum, transform) -> Datum:
    """Map a datum through a rigid Transform (positions + rotated directions)."""
    from transform import quat_rotate
    p = transform.apply(datum.point if not isinstance(datum, Point) else datum.point)
    if isinstance(datum, Axis):
        return Axis(p, quat_rotate(transform.quaternion, datum.direction))
    if isinstance(datum, Plane):
        return Plane(p, quat_rotate(transform.quaternion, datum.normal))
    return Point(p)


__all__ = [
    "EPS", "unit", "dot", "cross", "parallel_cos", "Axis", "Plane", "Point",
    "Datum", "datum_from_dict", "datum_to_dict", "transform_datum",
]
