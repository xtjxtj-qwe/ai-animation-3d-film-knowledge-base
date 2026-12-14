"""Rigid 3D transforms: local -> world, pure Python, unit-tested.

Conventions (see knowledge/COORDINATE_SYSTEM_GUIDE.md)
- length in metres, angle in radians
- quaternion order (x, y, z, w), same as the knowledge base runtime JSON
- column-vector homogeneous matrix: p_world = T @ p_local
- right-handed frame; planar mechanism plane X-Z, rotation axis +Y

No Blender dependency.  Unit tests: validation/test_assembly_structure.py group T.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Sequence

Vec3 = tuple
Quat = tuple
EPS = 1e-12


def vec3(value: Sequence[float]) -> Vec3:
    v = tuple(float(x) for x in value)
    if len(v) != 3 or any(not math.isfinite(x) for x in v):
        raise ValueError(f"vec3 needs 3 finite numbers, got {value!r}")
    return v


def quat(value: Sequence[float]) -> Quat:
    q = tuple(float(x) for x in value)
    if len(q) != 4 or any(not math.isfinite(x) for x in q):
        raise ValueError(f"quaternion needs 4 finite numbers, got {value!r}")
    return normalize(q)


def normalize(q: Quat) -> Quat:
    x, y, z, w = q
    n = math.sqrt(x * x + y * y + z * z + w * w)
    if n < EPS:
        return (0.0, 0.0, 0.0, 1.0)
    return (x / n, y / n, z / n, w / n)


def identity_quat() -> Quat:
    return (0.0, 0.0, 0.0, 1.0)


def axis_angle(axis: Sequence[float], angle_rad: float) -> Quat:
    ax = vec3(axis)
    n = math.sqrt(sum(c * c for c in ax))
    if n < EPS:
        raise ValueError("rotation axis must be non-zero")
    half = float(angle_rad) * 0.5
    s = math.sin(half) / n
    return normalize((ax[0] * s, ax[1] * s, ax[2] * s, math.cos(half)))


def quat_mul(a: Quat, b: Quat) -> Quat:
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return normalize((
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ))


def quat_conjugate(q: Quat) -> Quat:
    x, y, z, w = q
    return (-x, -y, -z, w)


def quat_rotate(q: Quat, v: Sequence[float]) -> Vec3:
    """Rotate vector v by quaternion q (q in xyzw)."""
    vx, vy, vz = vec3(v)
    # t = 2 * cross(q.xyz, v); v' = v + q.w*t + cross(q.xyz, t)
    qx, qy, qz, qw = q
    tx = 2.0 * (qy * vz - qz * vy)
    ty = 2.0 * (qz * vx - qx * vz)
    tz = 2.0 * (qx * vy - qy * vx)
    return (
        vx + qw * tx + qy * tz - qz * ty,
        vy + qw * ty + qz * tx - qx * tz,
        vz + qw * tz + qx * ty - qy * tx,
    )


def planar_quat(theta_rad: float) -> Quat:
    """Blender-space rotation for planar angle theta measured +X -> +Z."""
    return axis_angle((0.0, 1.0, 0.0), -float(theta_rad))


def quat_to_matrix3(q: Quat) -> tuple:
    x, y, z, w = normalize(q)
    return (
        (1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y - z * w), 2.0 * (x * z + y * w)),
        (2.0 * (x * y + z * w), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z - x * w)),
        (2.0 * (x * z - y * w), 2.0 * (y * z + x * w), 1.0 - 2.0 * (x * x + y * y)),
    )


def mat3_from_columns(c0: Sequence[float], c1: Sequence[float], c2: Sequence[float]) -> tuple:
    return (
        (float(c0[0]), float(c1[0]), float(c2[0])),
        (float(c0[1]), float(c1[1]), float(c2[1])),
        (float(c0[2]), float(c1[2]), float(c2[2])),
    )


def mat3_mul(a: tuple, b: tuple) -> tuple:
    return tuple(
        tuple(sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3))
        for i in range(3)
    )


def mat3_transpose(a: tuple) -> tuple:
    return tuple(tuple(a[j][i] for j in range(3)) for i in range(3))


def mat3_apply(a: tuple, v: Sequence[float]) -> Vec3:
    return tuple(sum(a[i][j] * float(v[j]) for j in range(3)) for i in range(3))


def matrix4_to_quat(m: tuple) -> Quat:
    """Convert rotation part of a 4x4 (row-major) matrix to quaternion xyzw.

    Branch selection follows the largest diagonal term to avoid division by a
    small number; tested on random rotations in the unit tests.
    """
    r = (m[0][0], m[1][1], m[2][2])
    trace = r[0] + r[1] + r[2]
    if trace > 0.0:
        s = math.sqrt(trace + 1.0) * 2.0
        w = 0.25 * s
        x = (m[2][1] - m[1][2]) / s
        y = (m[0][2] - m[2][0]) / s
        z = (m[1][0] - m[0][1]) / s
    elif r[0] > r[1] and r[0] > r[2]:
        s = math.sqrt(1.0 + r[0] - r[1] - r[2]) * 2.0
        w = (m[2][1] - m[1][2]) / s
        x = 0.25 * s
        y = (m[0][1] + m[1][0]) / s
        z = (m[0][2] + m[2][0]) / s
    elif r[1] > r[2]:
        s = math.sqrt(1.0 + r[1] - r[0] - r[2]) * 2.0
        w = (m[0][2] - m[2][0]) / s
        x = (m[0][1] + m[1][0]) / s
        y = 0.25 * s
        z = (m[1][2] + m[2][1]) / s
    else:
        s = math.sqrt(1.0 + r[2] - r[0] - r[1]) * 2.0
        w = (m[1][0] - m[0][1]) / s
        x = (m[0][2] + m[2][0]) / s
        y = (m[1][2] + m[2][1]) / s
        z = 0.25 * s
    return normalize((x, y, z, w))


@dataclass(frozen=True)
class Transform:
    position: Vec3 = (0.0, 0.0, 0.0)
    quaternion: Quat = identity_quat()

    def __post_init__(self):
        object.__setattr__(self, "position", vec3(self.position))
        object.__setattr__(self, "quaternion", quat(self.quaternion))

    @classmethod
    def identity(cls) -> "Transform":
        return cls()

    @classmethod
    def from_translation(cls, x: float, y: float, z: float) -> "Transform":
        return cls((x, y, z), identity_quat())

    @classmethod
    def from_axis_angle(cls, axis: Sequence[float], angle_rad: float,
                        pivot: Sequence[float] | None = None) -> "Transform":
        """Rotation about an arbitrary axis through ``pivot``.

        The returned transform maps a point from the rotating frame back to the
        parent frame; with pivot p: T = translate(p) @ R @ translate(-p).
        """
        q = axis_angle(axis, angle_rad)
        if pivot is None:
            return cls((0.0, 0.0, 0.0), q)
        p = vec3(pivot)
        rp = quat_rotate(q, p)
        t = tuple(p[i] - rp[i] for i in range(3))
        return cls(t, q)

    def compose(self, other: "Transform") -> "Transform":
        """self @ other: apply other first, then self."""
        R1 = quat_to_matrix3(self.quaternion)
        R2 = quat_to_matrix3(other.quaternion)
        t1 = self.position
        t2 = other.position
        t = tuple(t1[i] + sum(R1[i][j] * t2[j] for j in range(3)) for i in range(3))
        return Transform(t, quat_mul(self.quaternion, other.quaternion))

    def inverse(self) -> "Transform":
        qc = quat_conjugate(self.quaternion)
        Rt = quat_to_matrix3(qc)
        p = self.position
        t = tuple(-sum(Rt[i][j] * p[j] for j in range(3)) for i in range(3))
        return Transform(t, qc)

    def apply(self, point: Sequence[float]) -> Vec3:
        rp = quat_rotate(self.quaternion, point)
        return tuple(self.position[i] + rp[i] for i in range(3))

    def to_matrix4(self) -> tuple:
        R = quat_to_matrix3(self.quaternion)
        t = self.position
        return (
            (R[0][0], R[0][1], R[0][2], t[0]),
            (R[1][0], R[1][1], R[1][2], t[1]),
            (R[2][0], R[2][1], R[2][2], t[2]),
            (0.0, 0.0, 0.0, 1.0),
        )

    @classmethod
    def from_matrix4(cls, m: tuple) -> "Transform":
        t = (float(m[0][3]), float(m[1][3]), float(m[2][3]))
        return cls(t, matrix4_to_quat(m))

    def to_dict(self) -> dict:
        return {"position": list(self.position), "quaternion": list(self.quaternion)}

    @classmethod
    def from_dict(cls, data: dict | None) -> "Transform":
        if data is None:
            return cls.identity()
        return cls(data["position"], data["quaternion"])

    def to_blender_quat(self) -> tuple:
        """Return (w, x, y, z) for Blender mathutils.Quaternion."""
        x, y, z, w = self.quaternion
        return (w, x, y, z)

    def approx_equal(self, other: "Transform", tol: float = 1e-9) -> bool:
        if max(abs(a - b) for a, b in zip(self.position, other.position)) > tol:
            return False
        a, b = self.quaternion, other.quaternion
        dot = abs(sum(x * y for x, y in zip(a, b)))
        return dot > 1.0 - tol


def compose_chain(*transforms: Transform) -> Transform:
    result = Transform.identity()
    for item in transforms:
        result = result.compose(item)
    return result


__all__ = [
    "EPS", "Vec3", "Quat", "vec3", "quat", "normalize", "identity_quat",
    "axis_angle", "quat_mul", "quat_conjugate", "quat_rotate", "planar_quat",
    "quat_to_matrix3", "mat3_mul", "mat3_apply", "mat3_from_columns",
    "matrix4_to_quat", "Transform", "compose_chain",
]
