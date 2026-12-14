"""Screw-to-nut kinematic model (rotation -> translation)."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .screw_geometry import ScrewSpec


@dataclass(frozen=True)
class ScrewState:
    time_s: float
    theta_rad: float
    theta_effective_rad: float
    relative_displacement_m: float
    nut_displacement_m: float
    screw_displacement_m: float
    relative_speed_m_s: float
    nut_speed_m_s: float
    screw_speed_m_s: float
    relative_positive_x: bool
    nut_positive_x: bool
    screw_positive_x: bool
    mode: str
    hand: str
    lead_m: float
    lead_angle_deg: float


class ScrewDrive:
    """Ideal rotation-to-translation drive.

    ``theta`` is the screw angle relative to the nut.  Positive ``omega`` means
    positive relative rotation.  For a right-hand screw, positive relative
    rotation advances the nut in +X relative to the screw; for a left-hand
    screw the sign flips.  The two mounting modes only differ in which body is
    fixed in the world frame.
    """

    def __init__(self, spec: ScrewSpec, omega_rad_s: float,
                 mode: str = "nut_moving", backlash_m: float = 0.0,
                 initial_theta_rad: float = 0.0):
        if not math.isfinite(omega_rad_s):
            raise ValueError("omega_rad_s must be finite")
        if mode not in ("nut_moving", "screw_moving"):
            raise ValueError("mode must be 'nut_moving' or 'screw_moving'")
        if backlash_m < 0 or not math.isfinite(backlash_m):
            raise ValueError("backlash_m must be finite and >= 0")
        self.spec = spec
        self.omega_rad_s = float(omega_rad_s)
        self.mode = mode
        self.backlash_m = float(backlash_m)
        self.initial_theta_rad = float(initial_theta_rad)
        self.lead_m = spec.lead_m
        self.hand_sign = spec.hand_sign
        self.backlash_angle_rad = 2.0 * math.pi * self.backlash_m / self.lead_m

    @property
    def lead_per_revolution_m(self) -> float:
        return self.hand_sign * self.lead_m

    def theta(self, t: float) -> float:
        return self.initial_theta_rad + self.omega_rad_s * t

    def relative_displacement(self, theta: float) -> float:
        if self.backlash_m == 0.0:
            return self.hand_sign * self.lead_m * theta / (2.0 * math.pi)
        if theta > 0:
            effective = max(0.0, theta - self.backlash_angle_rad)
        elif theta < 0:
            effective = min(0.0, theta + self.backlash_angle_rad)
        else:
            effective = 0.0
        return self.hand_sign * self.lead_m * effective / (2.0 * math.pi)

    def relative_speed(self, theta: float) -> float:
        if self.backlash_m > 0 and abs(theta) <= self.backlash_angle_rad:
            return 0.0
        return self.hand_sign * self.lead_m * self.omega_rad_s / (2.0 * math.pi)

    def nut_displacement(self, t: float) -> float:
        rel = self.relative_displacement(self.theta(t))
        return rel if self.mode == "nut_moving" else 0.0

    def screw_displacement(self, t: float) -> float:
        rel = self.relative_displacement(self.theta(t))
        return -rel if self.mode == "screw_moving" else 0.0

    def sample(self, t: float) -> ScrewState:
        theta = self.theta(t)
        effective = theta
        if self.backlash_m > 0:
            if theta > 0:
                effective = max(0.0, theta - self.backlash_angle_rad)
            elif theta < 0:
                effective = min(0.0, theta + self.backlash_angle_rad)
        rel = self.relative_displacement(theta)
        rel_speed = self.relative_speed(theta)
        nut = rel if self.mode == "nut_moving" else 0.0
        screw = -rel if self.mode == "screw_moving" else 0.0
        nut_speed = rel_speed if self.mode == "nut_moving" else 0.0
        screw_speed = -rel_speed if self.mode == "screw_moving" else 0.0
        return ScrewState(
            time_s=t,
            theta_rad=theta,
            theta_effective_rad=effective,
            relative_displacement_m=rel,
            nut_displacement_m=nut,
            screw_displacement_m=screw,
            relative_speed_m_s=rel_speed,
            nut_speed_m_s=nut_speed,
            screw_speed_m_s=screw_speed,
            relative_positive_x=rel > 0.0,
            nut_positive_x=nut > 0.0,
            screw_positive_x=screw > 0.0,
            mode=self.mode,
            hand=self.spec.hand,
            lead_m=self.spec.lead_m,
            lead_angle_deg=self.spec.lead_angle_deg,
        )


def rotation_to_linear(theta: float, lead_m: float) -> float:
    return lead_m * theta / (2.0 * math.pi)


def linear_to_rotation(x: float, lead_m: float) -> float:
    return 2.0 * math.pi * x / lead_m


def linear_speed(omega: float, lead_m: float) -> float:
    return lead_m * omega / (2.0 * math.pi)
