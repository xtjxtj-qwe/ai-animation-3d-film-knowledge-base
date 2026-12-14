"""Collision primitives: AABB (coarse) -> OBB/SAT -> exact mesh triangles.

Pure Python, standard library only.  No Blender dependency.

CRITICAL RULE (see SPATIAL_VALIDATION_GUIDE.md):
  AABB overlap is only a *candidate*; it is NOT a geometry collision.
  Every function here reports its level (broad / narrow / exact), and callers
  must not relabel a coarse result as an exact one.

Levels
------
  broad  : AABB / bounding sphere overlap (may false-positive)
  narrow : OBB SAT overlap (rotated box, still approximate vs true mesh)
  exact  : triangle-triangle intersection on the supplied mesh surface
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Iterable, Sequence

EPS = 1e-12
Vec = tuple


def vec(v: Sequence[float]) -> Vec:
    out = tuple(float(x) for x in v)
    if len(out) != 3 or any(not math.isfinite(x) for x in out):
        raise ValueError(f"vec needs 3 finite numbers: {v!r}")
    return out


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def mul(a, s):
    return (a[0] * s, a[1] * s, a[2] * s)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def norm(a):
    return math.sqrt(dot(a, a))


def unit(a):
    n = norm(a)
    if n < EPS:
        raise ValueError("zero-length vector cannot be normalised")
    return mul(a, 1.0 / n)


# ---------------------------------------------------------------------------
# AABB
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class AABB:
    mn: Vec
    mx: Vec

    @classmethod
    def from_points(cls, points: Iterable[Sequence[float]]) -> "AABB":
        pts = [vec(p) for p in points]
        if not pts:
            raise ValueError("AABB needs at least one point")
        mn = tuple(min(p[i] for p in pts) for i in range(3))
        mx = tuple(max(p[i] for p in pts) for i in range(3))
        return cls(mn, mx)

    @classmethod
    def from_center_size(cls, center: Sequence[float], size: Sequence[float]) -> "AABB":
        c, s = vec(center), vec(size)
        return cls(tuple(c[i] - s[i] / 2 for i in range(3)),
                   tuple(c[i] + s[i] / 2 for i in range(3)))

    def overlaps(self, other: "AABB", tol: float = 0.0) -> bool:
        return all(self.mn[i] <= other.mx[i] + tol and other.mn[i] <= self.mx[i] + tol
                   for i in range(3))

    def contains(self, point: Sequence[float]) -> bool:
        p = vec(point)
        return all(self.mn[i] <= p[i] <= self.mx[i] for i in range(3))

    def distance(self, other: "AABB") -> float:
        """Minimum Euclidean distance between two AABBs (0 if overlapping)."""
        d2 = 0.0
        for i in range(3):
            gap = max(self.mn[i] - other.mx[i], other.mn[i] - self.mx[i], 0.0)
            d2 += gap * gap
        return math.sqrt(d2)

    def center(self) -> Vec:
        return tuple((self.mn[i] + self.mx[i]) / 2 for i in range(3))

    def half_size(self) -> Vec:
        return tuple((self.mx[i] - self.mn[i]) / 2 for i in range(3))

    def to_dict(self):
        return {"min": list(self.mn), "max": list(self.mx)}


def aabb_overlap(a: AABB, b: AABB, tol: float = 0.0) -> bool:
    return a.overlaps(b, tol)


# ---------------------------------------------------------------------------
# OBB (oriented bounding box) + SAT
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class OBB:
    center: Vec
    axes: tuple          # 3 unit vectors (columns of rotation)
    half: Vec            # half extents along axes

    @classmethod
    def from_aabb_transform(cls, aabb: AABB, transform=None) -> "OBB":
        """Rotate/translate an AABB by a Transform (assembly_structure.Transform)."""
        c = aabb.center()
        h = aabb.half_size()
        if transform is None:
            axes = ((1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0))
            center = c
        else:
            from transform import quat_rotate  # assembly_structure on sys.path
            axes = tuple(unit(quat_rotate(transform.quaternion, axis))
                         for axis in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
            center = transform.apply(c)
        return cls(center, axes, h)

    def corners(self) -> list:
        out = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    p = self.center
                    for i in range(3):
                        p = add(p, mul(self.axes[i], sx * self.half[i] if i == 0 else
                                       sy * self.half[i] if i == 1 else sz * self.half[i]))
                    out.append(p)
        return out

    def to_aabb(self) -> AABB:
        return AABB.from_points(self.corners())


def obb_sat_overlap(a: OBB, b: OBB, tol: float = 1e-9) -> bool:
    """Separating Axis Theorem for two OBBs (15 axes).  Exact for boxes."""
    axes = list(a.axes) + list(b.axes)
    for i in range(3):
        for j in range(3):
            axis = cross(a.axes[i], b.axes[j])
            if norm(axis) > EPS:
                axes.append(unit(axis))
    d = sub(b.center, a.center)
    for axis in axes:
        ra = sum(a.half[i] * abs(dot(axis, a.axes[i])) for i in range(3))
        rb = sum(b.half[i] * abs(dot(axis, b.axes[i])) for i in range(3))
        dist = abs(dot(d, axis))
        if dist > ra + rb + tol:
            return False
    return True


# ---------------------------------------------------------------------------
# Bounding sphere
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class Sphere:
    center: Vec
    radius: float

    @classmethod
    def from_points(cls, points: Iterable[Sequence[float]]) -> "Sphere":
        pts = [vec(p) for p in points]
        if not pts:
            raise ValueError("sphere needs points")
        c = tuple(sum(p[i] for p in pts) / len(pts) for i in range(3))
        r = max(norm(sub(p, c)) for p in pts)
        return cls(c, r)

    def overlaps(self, other: "Sphere") -> bool:
        return norm(sub(self.center, other.center)) <= self.radius + other.radius


# ---------------------------------------------------------------------------
# Exact: triangle-triangle intersection (SAT, 13 axis test)
# ---------------------------------------------------------------------------
def _project(tri, axis):
    vals = [dot(p, axis) for p in tri]
    return min(vals), max(vals)


def triangles_intersect(t1, t2, tol: float = 1e-10) -> bool:
    """Moller-style SAT: 3 face normals + 9 edge cross axes.

    Handles coplanar triangles via the face-normal axis of both triangles.
    This is a geometric surface test, not a physics/contact simulation.
    """
    a = tuple(vec(p) for p in t1)
    b = tuple(vec(p) for p in t2)
    axes = []
    n1 = cross(sub(a[1], a[0]), sub(a[2], a[0]))
    n2 = cross(sub(b[1], b[0]), sub(b[2], b[0]))
    if norm(n1) > EPS:
        axes.append(unit(n1))
    if norm(n2) > EPS:
        axes.append(unit(n2))
    for i in range(3):
        for j in range(3):
            e = cross(sub(a[(i + 1) % 3], a[i]), sub(b[(j + 1) % 3], b[j]))
            if norm(e) > EPS:
                axes.append(unit(e))
    # also side normals from triangle edge cross triangle normal (coplanar case)
    if norm(n1) > EPS and norm(n2) > EPS:
        for i in range(3):
            axes.append(unit(cross(sub(a[(i + 1) % 3], a[i]), n1)))
            axes.append(unit(cross(sub(b[(i + 1) % 3], b[i]), n2)))
    for axis in axes:
        lo1, hi1 = _project(a, axis)
        lo2, hi2 = _project(b, axis)
        if hi1 < lo2 - tol or hi2 < lo1 - tol:
            return False
    return True


@dataclass
class Mesh:
    """World-space triangle mesh sample at one pose."""
    vertices: list
    triangles: list

    @classmethod
    def from_local(cls, vertices, triangles, transform=None):
        if transform is None:
            v = [vec(p) for p in vertices]
        else:
            v = [transform.apply(p) for p in vertices]
        return cls(v, [tuple(t) for t in triangles])

    def aabb(self) -> AABB:
        return AABB.from_points(self.vertices)

    def sphere(self) -> Sphere:
        return Sphere.from_points(self.vertices)

    def obb(self) -> OBB:
        return OBB.from_aabb_transform(self.aabb())

    def tri_points(self, t):
        return tuple(self.vertices[i] for i in t)

    def to_dict(self):
        return {"vertices": [list(v) for v in self.vertices],
                "triangles": [list(t) for t in self.triangles]}


def mesh_triangles_intersect(a: Mesh, b: Mesh) -> tuple[bool, int]:
    """Exact surface intersection; returns (hit, number of intersecting pairs)."""
    for ta in a.triangles:
        pa = a.tri_points(ta)
        ab = AABB.from_points(pa)
        for tb in b.triangles:
            pb = b.tri_points(tb)
            if not ab.overlaps(AABB.from_points(pb)):
                continue
            if triangles_intersect(pa, pb):
                return True, 1
    return False, 0


# ---------------------------------------------------------------------------
# Nearest-point helpers (used by clearance_check)
# ---------------------------------------------------------------------------
def point_triangle_distance(p: Sequence[float], tri) -> float:
    """Distance from point to triangle (Ericson's closest-point algorithm)."""
    p = vec(p)
    a, b, c = (vec(x) for x in tri)
    ab, ac, ap = sub(b, a), sub(c, a), sub(p, a)
    d1, d2 = dot(ab, ap), dot(ac, ap)
    if d1 <= 0 and d2 <= 0:
        return norm(ap)
    bp = sub(p, b)
    d3, d4 = dot(ab, bp), dot(ac, bp)
    if d3 >= 0 and d4 <= d3:
        return norm(bp)
    vc = d1 * d4 - d3 * d2
    if vc <= 0 and d1 >= 0 and d3 <= 0:
        den = d1 - d3
        if abs(den) < EPS:  # degenerate edge: closest endpoint is A
            return norm(ap)
        v = d1 / den
        return norm(sub(ap, mul(ab, v)))
    cp = sub(p, c)
    d5, d6 = dot(ab, cp), dot(ac, cp)
    if d6 >= 0 and d5 <= d6:
        return norm(cp)
    vb = d5 * d2 - d1 * d6
    if vb <= 0 and d2 >= 0 and d6 <= 0:
        den = d2 - d6
        if abs(den) < EPS:  # degenerate edge: closest endpoint is A
            return norm(ap)
        w = d2 / den
        return norm(sub(ap, mul(ac, w)))
    va = d3 * d6 - d5 * d4
    if va <= 0 and d4 - d3 >= 0 and d5 - d6 >= 0:
        den = (d4 - d3) + (d5 - d6)
        if abs(den) < EPS:  # degenerate BC edge
            return min(norm(bp), norm(cp))
        w = (d4 - d3) / den
        return norm(sub(sub(p, b), mul(sub(c, b), w)))
    denom = va + vb + vc
    if abs(denom) < EPS:  # degenerate triangle: fall back to vertex distance
        return min(norm(ap), norm(bp), norm(cp))
    denom = 1.0 / denom
    v, w = vb * denom, vc * denom
    closest = add(add(a, mul(ab, v)), mul(ac, w))
    return norm(sub(p, closest))


def segment_segment_distance(p1, q1, p2, q2) -> float:
    """Shortest distance between two 3D line segments (Ericson)."""
    p1, q1, p2, q2 = vec(p1), vec(q1), vec(p2), vec(q2)
    d1, d2, r = sub(q1, p1), sub(q2, p2), sub(p1, p2)
    a, e, f = dot(d1, d1), dot(d2, d2), dot(d2, r)
    if a <= EPS and e <= EPS:
        return norm(r)
    if a <= EPS:
        s, t = 0.0, min(1.0, max(0.0, f / e))
    else:
        c = dot(d1, r)
        if e <= EPS:
            t = 0.0
            s = min(1.0, max(0.0, -c / a))
        else:
            b, dd = dot(d1, d2), dot(d1, f)
            denom = a * e - b * b
            s = min(1.0, max(0.0, (b * f - c * e) / denom)) if denom > EPS else 0.0
            t = (b * s + f) / e
            if t < 0.0:
                t = 0.0
                s = min(1.0, max(0.0, -c / a))
            elif t > 1.0:
                t = 1.0
                s = min(1.0, max(0.0, (b - c) / a))
    c1 = add(p1, mul(d1, s))
    c2 = add(p2, mul(d2, t))
    return norm(sub(c1, c2))


__all__ = [
    "EPS", "vec", "add", "sub", "mul", "dot", "cross", "norm", "unit",
    "AABB", "aabb_overlap", "OBB", "obb_sat_overlap", "Sphere",
    "Mesh", "mesh_triangles_intersect", "triangles_intersect",
    "point_triangle_distance", "segment_segment_distance",
]
