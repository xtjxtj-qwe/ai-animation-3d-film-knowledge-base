"""One coordinate convention for every mechanism in a scene.

The whole knowledge base builds planar mechanisms in the **X-Z plane** and
rotates them about the **Y axis** (``0.024 m`` plate thickness along Y).  All
earlier experiments use that convention implicitly; this module writes it down
once so a scene can mix modules without guessing signs.

Conventions
-----------
- Length in metres, angle in radians unless a name ends in ``_deg``.
- A *planar angle* ``theta`` is measured from +X toward +Z (counter-clockwise
  when looking from +Y toward the origin).
- Blender rotates about +Y with ``rotation_euler.y = -theta``.  Therefore::

      R_blender_y(-theta) @ (x, 0, z) == R_planar(theta) @ (x, z)

  ``planar_quat(theta)`` returns that Blender-space rotation as a quaternion.
- Quaternions are returned and stored as ``(x, y, z, w)`` - the same order the
  runtime JSON and Blender's ``rotation_quaternion`` use.
- Depth (Y) is *not* a motion axis anywhere in a planar mechanism.  It is only
  used to stack layers (gear plane, cam plane, table plane) so parts do not
  interpenetrate.

Nothing here imports Blender; the module is pure Python and is covered by the
unit tests in ``validation/run_scene_tests.py`` (group C).
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Iterable, Sequence

Vec3 = tuple
Quat = tuple

PLANE = "XZ"
NORMAL_AXIS = "Y"
LENGTH_UNIT = "m"
ANGLE_UNIT = "rad"
QUAT_ORDER = "xyzw"

EPS = 1e-12


# ---------------------------------------------------------------------------
# scalar units
# ---------------------------------------------------------------------------
def deg2rad(value: float) -> float:
    return float(value) * math.pi / 180.0


def rad2deg(value: float) -> float:
    return float(value) * 180.0 / math.pi


def mm2m(value: float) -> float:
    return float(value) * 1e-3


def m2mm(value: float) -> float:
    return float(value) * 1e3


def wrap_two_pi(angle: float) -> float:
    """Wrap to [0, 2*pi)."""
    two_pi = 2.0 * math.pi
    return angle - math.floor(angle / two_pi) * two_pi


# ---------------------------------------------------------------------------
# quaternion helpers, order (x, y, z, w)
# ---------------------------------------------------------------------------
def quat_identity() -> Quat:
    return (0.0, 0.0, 0.0, 1.0)


def quat_normalize(q: Sequence[float]) -> Quat:
    x, y, z, w = q
    n = math.sqrt(x * x + y * y + z * z + w * w)
    if n < EPS:
        return quat_identity()
    return (x / n, y / n, z / n, w / n)


def quat_axis_angle(axis: Sequence[float], angle_rad: float) -> Quat:
    ax, ay, az = axis
    n = math.sqrt(ax * ax + ay * ay + az * az)
    if n < EPS:
        return quat_identity()
    half = 0.5 * angle_rad
    s = math.sin(half) / n
    return (ax * s, ay * s, az * s, math.cos(half))


def quat_about_y(angle_rad: float) -> Quat:
    """Blender-space rotation about +Y by ``angle_rad``."""
    return (0.0, math.sin(0.5 * angle_rad), 0.0, math.cos(0.5 * angle_rad))


def planar_quat(theta_rad: float) -> Quat:
    """Rotation for a planar angle ``theta`` (X toward Z, i.e. about -Y)."""
    return quat_about_y(-float(theta_rad))


def quat_mul(a: Sequence[float], b: Sequence[float]) -> Quat:
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def quat_conjugate(q: Sequence[float]) -> Quat:
    x, y, z, w = q
    return (-x, -y, -z, w)


def quat_rotate(q: Sequence[float], v: Sequence[float]) -> Vec3:
    # v' = q * (v,0) * q^-1, expanded to avoid building a second quaternion.
    qx, qy, qz, qw = quat_normalize(q)
    vx, vy, vz = v
    # t = 2 * cross(q.xyz, v)
    tx = 2.0 * (qy * vz - qz * vy)
    ty = 2.0 * (qz * vx - qx * vz)
    tz = 2.0 * (qx * vy - qy * vx)
    return (
        vx + qw * tx + (qy * tz - qz * ty),
        vy + qw * ty + (qz * tx - qx * tz),
        vz + qw * tz + (qx * ty - qy * tx),
    )


def quat_angle_between(a: Sequence[float], b: Sequence[float]) -> float:
    """Smallest rotation angle (rad) between two orientations."""
    qa = quat_normalize(a)
    qb = quat_normalize(b)
    dot = abs(sum(x * y for x, y in zip(qa, qb)))
    dot = min(1.0, max(-1.0, dot))
    return 2.0 * math.acos(dot)


def quat_slerp(a: Sequence[float], b: Sequence[float], t: float) -> Quat:
    qa = quat_normalize(a)
    qb = quat_normalize(b)
    dot = sum(x * y for x, y in zip(qa, qb))
    if dot < 0.0:
        qb = tuple(-x for x in qb)
        dot = -dot
    if dot > 0.9995:
        return quat_normalize(tuple(x + (y - x) * t for x, y in zip(qa, qb)))
    theta = math.acos(min(1.0, dot))
    sin_theta = math.sin(theta)
    wa = math.sin((1.0 - t) * theta) / sin_theta
    wb = math.sin(t * theta) / sin_theta
    return quat_normalize(tuple(wa * x + wb * y for x, y in zip(qa, qb)))


def quat_from_planar_euler(theta_rad: float) -> Quat:
    """Alias kept for readability at call sites that only have one angle."""
    return planar_quat(theta_rad)


# ---------------------------------------------------------------------------
# planar 2-D helpers
# ---------------------------------------------------------------------------
def rot_xz(theta_rad: float, x: float, z: float) -> tuple:
    c, s = math.cos(theta_rad), math.sin(theta_rad)
    return (c * x - s * z, s * x + c * z)


def planar_angle_between(p: Sequence[float], q: Sequence[float]) -> float:
    return math.atan2(q[1] - p[1], q[0] - p[0])


def point2d_to_world(p: Sequence[float], y: float = 0.0) -> Vec3:
    return (float(p[0]), float(y), float(p[1]))


# ---------------------------------------------------------------------------
# frames
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class Frame:
    """A named planar frame: origin in world, plane XZ, depth along +Y."""

    name: str
    origin: Vec3 = (0.0, 0.0, 0.0)
    plane: str = PLANE

    def __post_init__(self) -> None:
        if self.plane != PLANE:
            raise ValueError(f"only the {PLANE} plane is supported, got {self.plane!r}")
        if len(self.origin) != 3:
            raise ValueError("origin must be a 3-vector")

    def local_to_world(self, p: Sequence[float], y: float | None = None) -> Vec3:
        """Map a planar point (x, z) of this frame to world coordinates."""
        ox, oy, oz = self.origin
        dy = oy if y is None else float(y)
        return (ox + float(p[0]), dy, oz + float(p[1]))


@dataclass(frozen=True)
class Pose:
    """World pose of one rigid body, ready for JSON or Blender."""

    position: Vec3 = (0.0, 0.0, 0.0)
    rotation: Quat = quat_identity()
    scale: Vec3 = (1.0, 1.0, 1.0)

    def as_dict(self) -> dict:
        return {
            "position": [round(v, 9) for v in self.position],
            "rotation": [round(v, 9) for v in self.rotation],
            "scale": [round(v, 9) for v in self.scale],
        }

    def with_scale(self, sx: float, sy: float, sz: float) -> "Pose":
        return Pose(self.position, self.rotation, (sx, sy, sz))


def compose(parent: Pose, child_local_pos: Sequence[float], child_local_quat: Sequence[float]) -> Pose:
    """Attach a rigid child (local pose) to a parent world pose."""
    rotated = quat_rotate(parent.rotation, child_local_pos)
    pos = tuple(p + q for p, q in zip(parent.position, rotated))
    rot = quat_mul(parent.rotation, quat_normalize(child_local_quat))
    return Pose(pos, rot, parent.scale)


# ---------------------------------------------------------------------------
# convention checks used by the tests
# ---------------------------------------------------------------------------
def blender_matrix_y(angle_rad: float) -> tuple:
    """Row-major 3x3 Blender ``Matrix.Rotation(angle, 3, 'Y')``."""
    c, s = math.cos(angle_rad), math.sin(angle_rad)
    return ((c, 0.0, s), (0.0, 1.0, 0.0), (-s, 0.0, c))


def apply_matrix(m: Sequence[Sequence[float]], v: Sequence[float]) -> Vec3:
    return tuple(sum(m[i][j] * v[j] for j in range(3)) for i in range(3))


def planar_matches_blender(theta_rad: float, samples: Iterable[Sequence[float]] | None = None) -> bool:
    """True when ``planar_quat`` and ``rotation_euler.y = -theta`` agree."""
    pts = samples or ((1.0, 0.0, 0.0), (0.0, 0.0, 1.0), (0.3, 0.0, -0.7))
    for x, y, z in pts:
        blender = apply_matrix(blender_matrix_y(-theta_rad), (x, y, z))
        quat = quat_rotate(planar_quat(theta_rad), (x, y, z))
        if max(abs(blender[i] - quat[i]) for i in range(3)) > 1e-9:
            return False
    return True


def describe() -> dict:
    return {
        "plane": PLANE,
        "rotation_axis": NORMAL_AXIS,
        "length_unit": LENGTH_UNIT,
        "angle_unit": ANGLE_UNIT,
        "quaternion_order": QUAT_ORDER,
        "planar_angle": "from +X toward +Z, positive counter-clockwise seen from +Y",
        "blender_mapping": "rotation_euler.y = -theta; rotation_quaternion = planar_quat(theta)",
        "depth_axis": "+Y is scene depth only, never a motion axis for planar mechanisms",
    }