"""Geometry of a double Cardan joint (two joints, one intermediate shaft).

Layout, all in metres and radians:

* joint A at the origin, input shaft along ``+X``;
* intermediate shaft along ``n2 = Rz(angle_a) * X``, length ``middle_length_m``;
* joint B at ``middle_length_m * n2``, output shaft along ``Rz(angle_a - angle_b) * X``;
* ``phase_rad`` is the angle, about the intermediate shaft axis, between the
  two yokes carried by that shaft.  ``0`` or ``pi`` are the in-phase settings.

The 3x3 helpers here are deliberately plain lists: the module must run without
numpy or Blender.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

AXIS_X = (1.0, 0.0, 0.0)
AXIS_Y = (0.0, 1.0, 0.0)
AXIS_Z = (0.0, 0.0, 1.0)


def rot_x(angle: float) -> list:
    c, s = math.cos(angle), math.sin(angle)
    return [[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]]


def rot_z(angle: float) -> list:
    c, s = math.cos(angle), math.sin(angle)
    return [[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]]


def matmul(a: list, b: list) -> list:
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def apply(m: list, v: tuple) -> tuple:
    return tuple(sum(m[i][k] * v[k] for k in range(3)) for i in range(3))


def dot(a: tuple, b: tuple) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a: tuple, b: tuple) -> tuple:
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a: tuple) -> float:
    return math.sqrt(dot(a, a))


def unit(a: tuple) -> tuple:
    n = norm(a)
    if n < 1e-15:
        raise ValueError("cannot normalise a zero vector")
    return (a[0] / n, a[1] / n, a[2] / n)


def wrap(x: float) -> float:
    return math.atan2(math.sin(x), math.cos(x))


@dataclass(frozen=True)
class DoubleUJSpec:
    angle_a_rad: float = math.radians(15.0)
    angle_b_rad: float = math.radians(15.0)
    phase_rad: float = 0.0
    middle_length_m: float = 0.190
    fork_radius_m: float = 0.044
    fork_arm_width_m: float = 0.014
    cross_pin_radius_m: float = 0.008
    cross_half_span_m: float = 0.058
    tube_radius_m: float = 0.016
    end_length_m: float = 0.120

    def __post_init__(self) -> None:
        for name in ("angle_a_rad", "angle_b_rad"):
            value = getattr(self, name)
            if not 0.0 <= value <= math.radians(45.0):
                raise ValueError(f"{name} must be within [0, 45] deg")
        if not 0.0 <= self.phase_rad <= 2.0 * math.pi:
            raise ValueError("phase_rad must be within [0, 2*pi]")
        for name in ("middle_length_m", "fork_radius_m", "fork_arm_width_m",
                     "cross_pin_radius_m", "cross_half_span_m", "tube_radius_m",
                     "end_length_m"):
            if getattr(self, name) <= 0:
                raise ValueError(f"{name} must be positive")
        if self.cross_half_span_m <= self.fork_radius_m:
            raise ValueError("cross span must exceed fork radius")
        if self.tube_radius_m >= self.fork_radius_m:
            raise ValueError("tube radius must be smaller than fork radius")
        if self.middle_length_m < 4.0 * self.fork_radius_m:
            raise ValueError("intermediate shaft too short for two yokes")

    # --- axes and centres -------------------------------------------------
    @property
    def input_axis(self) -> tuple:
        return AXIS_X

    @property
    def middle_axis(self) -> tuple:
        return apply(rot_z(self.angle_a_rad), AXIS_X)

    @property
    def output_axis(self) -> tuple:
        return apply(rot_z(self.angle_a_rad - self.angle_b_rad), AXIS_X)

    @property
    def joint_a_centre(self) -> tuple:
        return (0.0, 0.0, 0.0)

    @property
    def joint_b_centre(self) -> tuple:
        c = self.middle_axis
        return (c[0] * self.middle_length_m, c[1] * self.middle_length_m, c[2] * self.middle_length_m)

    @property
    def angle_a_deg(self) -> float:
        return math.degrees(self.angle_a_rad)

    @property
    def angle_b_deg(self) -> float:
        return math.degrees(self.angle_b_rad)

    @property
    def phase_deg(self) -> float:
        return math.degrees(self.phase_rad)

    @property
    def is_in_phase(self) -> bool:
        """True when the two intermediate yokes lie in the same plane."""
        d = abs(wrap(self.phase_rad))
        return min(d, math.pi - d) < 1e-9 if d <= math.pi else False

    @property
    def is_equal_angle(self) -> bool:
        return abs(self.angle_a_rad - self.angle_b_rad) < 1e-12

    @property
    def is_constant_velocity(self) -> bool:
        return self.is_in_phase and self.is_equal_angle

    @property
    def kinematic_summary(self) -> dict:
        return {
            "angle_a_deg": self.angle_a_deg,
            "angle_b_deg": self.angle_b_deg,
            "phase_deg": self.phase_deg,
            "middle_length_m": self.middle_length_m,
            "constant_velocity_candidate": self.is_constant_velocity,
            "mid_ratio_min": math.cos(self.angle_a_rad),
            "mid_ratio_max": 1.0 / math.cos(self.angle_a_rad) if math.cos(self.angle_a_rad) > 0 else float("inf"),
        }


# --- trunnion axes -------------------------------------------------------

def mid_shaft_rotation(spec: DoubleUJSpec, phi_mid: float) -> list:
    """World rotation of the intermediate shaft: Rz(angle_a) * Rx(phi_mid)."""
    return matmul(rot_z(spec.angle_a_rad), rot_x(phi_mid))


def out_shaft_rotation(spec: DoubleUJSpec, phi_out: float) -> list:
    """World rotation of the output shaft: Rz(angle_a - angle_b) * Rx(phi_out)."""
    return matmul(rot_z(spec.angle_a_rad - spec.angle_b_rad), rot_x(phi_out))


def trunnion_axes(spec: DoubleUJSpec, theta: float, phi_mid: float, phi_out: float) -> dict:
    """Four trunnion axes in world coordinates.

    ``a1`` input side of joint A, ``b1`` intermediate side of joint A,
    ``a2`` intermediate side of joint B, ``b2`` output side of joint B.
    Joint A and joint B each require their own pair to stay perpendicular.
    """
    r_mid = mid_shaft_rotation(spec, phi_mid)
    r_out = out_shaft_rotation(spec, phi_out)
    psi = spec.phase_rad
    a1 = unit(apply(rot_x(theta), AXIS_Z))
    b1 = unit(apply(r_mid, (0.0, -1.0, 0.0)))
    a2 = unit(apply(r_mid, (0.0, -math.cos(psi), -math.sin(psi))))
    b2 = unit(apply(r_out, (0.0, -1.0, 0.0)))
    return {"a1": a1, "b1": b1, "a2": a2, "b2": b2}


def yoke_local_roll(spec: DoubleUJSpec) -> dict:
    """Roll about each shaft's own X axis that puts a fork's arms on its trunnion.

    ``build_fork`` (imported from MechanicalUniversalJoint01) puts the arms on
    local +/-Z.  A shaft frame rotated by ``Rx(roll)`` maps local +Z onto the
    arm axis, so these numbers are what the Blender builder applies.
    """
    psi = spec.phase_rad
    return {
        "input": 0.0,
        "middle_at_a": 0.5 * math.pi,
        "middle_at_b": 0.5 * math.pi + psi,
        "output": 0.5 * math.pi,
    }