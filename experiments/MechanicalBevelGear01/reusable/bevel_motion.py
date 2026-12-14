"""Kinematics of a standard straight bevel pair with a 90 degree shaft angle."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .bevel_geometry import BevelSpec


@dataclass(frozen=True)
class BevelState:
    theta_pinion_rad: float
    theta_wheel_rad: float
    omega_pinion_rad_s: float
    omega_wheel_rad_s: float
    pitch_speed_m_s: float
    ratio_wheel_to_pinion: float
    pinion_revolutions: float
    wheel_revolutions: float
    direction_sign: int
    shaft_angle_deg: float


class BevelPair:
    """Pinion drives the wheel; positive pinion rotation gives negative wheel rotation."""

    def __init__(self, spec: BevelSpec, omega_pinion_rad_s: float,
                 direction_sign: int = 1) -> None:
        if direction_sign not in (-1, 1):
            raise ValueError("direction_sign must be -1 or +1")
        self.spec = spec
        self.omega = float(omega_pinion_rad_s) * direction_sign
        self.direction_sign = direction_sign

    @property
    def ratio(self) -> float:
        return self.spec.ratio

    def theta_pinion(self, t: float) -> float:
        return self.omega * t

    def theta_wheel(self, t: float) -> float:
        return -self.omega * t * self.spec.pinion_teeth / self.spec.wheel_teeth

    def omega_wheel(self) -> float:
        return -self.omega * self.spec.pinion_teeth / self.spec.wheel_teeth

    def pitch_speed(self) -> float:
        return abs(self.omega) * self.spec.pitch_radius_pinion_m

    def sample(self, t: float) -> BevelState:
        theta1 = self.theta_pinion(t)
        theta2 = self.theta_wheel(t)
        return BevelState(
            theta_pinion_rad=theta1,
            theta_wheel_rad=theta2,
            omega_pinion_rad_s=self.omega,
            omega_wheel_rad_s=self.omega_wheel(),
            pitch_speed_m_s=self.pitch_speed(),
            ratio_wheel_to_pinion=self.ratio,
            pinion_revolutions=theta1 / (2.0 * math.pi),
            wheel_revolutions=theta2 / (2.0 * math.pi),
            direction_sign=self.direction_sign,
            shaft_angle_deg=self.spec.shaft_angle_deg,
        )


def wheel_turn_per_pinion_turn_deg(spec: BevelSpec) -> float:
    return 360.0 * spec.pinion_teeth / spec.wheel_teeth


def pitch_line_speed(spec: BevelSpec, omega_pinion_rad_s: float) -> float:
    return abs(omega_pinion_rad_s) * spec.pitch_radius_pinion_m
