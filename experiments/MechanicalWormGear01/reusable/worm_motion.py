"""Worm-to-wheel kinematics and ratio relations."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .worm_geometry import WormSpec


@dataclass(frozen=True)
class WormState:
    time_s: float
    theta_worm_rad: float
    theta_wheel_rad: float
    omega_worm_rad_s: float
    omega_wheel_rad_s: float
    ratio_wheel_to_worm: float
    worm_revolutions: float
    wheel_revolutions: float
    hand: str
    lead_angle_deg: float
    wheel_positive: bool
    input_member: str


class WormDrive:
    """Ideal worm gear: worm input by default.

    ``i = z_wheel / starts``; one worm turn advances the wheel by
    ``360 * starts / z_wheel`` degrees.  This is a geometric ratio only; it
    says nothing about efficiency, friction or self-locking.
    """

    def __init__(self, spec: WormSpec, omega_worm_rad_s: float,
                 input_member: str = "worm", direction_sign: int = 1):
        if not math.isfinite(omega_worm_rad_s):
            raise ValueError("omega_worm_rad_s must be finite")
        if input_member not in ("worm", "wheel"):
            raise ValueError("input_member must be 'worm' or 'wheel'")
        if direction_sign not in (-1, 1):
            raise ValueError("direction_sign must be -1 or 1")
        self.spec = spec
        self.omega_worm_rad_s = float(omega_worm_rad_s)
        self.input_member = input_member
        self.direction_sign = direction_sign
        self.ratio = spec.wheel_teeth / spec.starts

    @property
    def wheel_to_worm_sign(self) -> int:
        return self.spec.hand_sign * self.direction_sign

    def theta_worm(self, t: float) -> float:
        if self.input_member == "worm":
            return self.omega_worm_rad_s * t
        return self.omega_worm_rad_s * t * self.spec.wheel_teeth / self.spec.starts

    def theta_wheel(self, t: float) -> float:
        if self.input_member == "wheel":
            return self.omega_worm_rad_s * t
        return self.theta_worm(t) * self.spec.starts / self.spec.wheel_teeth * self.wheel_to_worm_sign

    def omega_worm(self, t: float = 0.0) -> float:
        if self.input_member == "worm":
            return self.omega_worm_rad_s
        return self.omega_worm_rad_s * self.spec.wheel_teeth / self.spec.starts

    def omega_wheel(self, t: float = 0.0) -> float:
        if self.input_member == "wheel":
            return self.omega_worm_rad_s
        return self.omega_worm_rad_s * self.spec.starts / self.spec.wheel_teeth * self.wheel_to_worm_sign

    def sample(self, t: float) -> WormState:
        tw = self.theta_worm(t)
        th = self.theta_wheel(t)
        ow = self.omega_worm(t)
        oh = self.omega_wheel(t)
        return WormState(
            time_s=t,
            theta_worm_rad=tw,
            theta_wheel_rad=th,
            omega_worm_rad_s=ow,
            omega_wheel_rad_s=oh,
            ratio_wheel_to_worm=self.ratio,
            worm_revolutions=tw / (2 * math.pi),
            wheel_revolutions=th / (2 * math.pi),
            hand=self.spec.hand,
            lead_angle_deg=self.spec.lead_angle_deg,
            wheel_positive=oh > 0,
            input_member=self.input_member,
        )


def wheel_turn_per_worm_turn_deg(spec: WormSpec) -> float:
    return 360.0 * spec.starts / spec.wheel_teeth


def worm_turn_per_wheel_turn_deg(spec: WormSpec) -> float:
    return 360.0 * spec.wheel_teeth / spec.starts


def worm_lead_angle(spec: WormSpec) -> float:
    return spec.lead_angle_rad
