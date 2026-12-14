"""Kinematics of an open, symmetric bevel-gear differential."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .differential_geometry import DifferentialSpec


@dataclass(frozen=True)
class DifferentialState:
    theta_carrier_rad: float
    theta_left_rad: float
    theta_right_rad: float
    theta_planet_rad: float
    omega_carrier_rad_s: float
    omega_left_rad_s: float
    omega_right_rad_s: float
    omega_relative_rad_s: float
    omega_planet_rad_s: float
    relative_fraction: float
    left_fixed: bool
    right_fixed: bool


class OpenDifferential:
    """omega_left + omega_right = 2 * omega_carrier.

    ``relative_fraction`` k is (omega_left - omega_right) / (2 * omega_carrier):
    k=0 straight, k<0 left turn (left slower), k>0 right turn,
    k=-1 left output fixed.  Planet spin relative to the carrier is
    ``omega_planet = -omega_relative`` for equal side/planet pitch radii.
    """

    def __init__(self, spec: DifferentialSpec, omega_carrier_rad_s: float,
                 relative_fraction: float = 0.0) -> None:
        if not -1.0 <= relative_fraction <= 1.0:
            raise ValueError("relative_fraction must be in [-1, 1]")
        self.spec = spec
        self.omega_c = float(omega_carrier_rad_s)
        self.k = float(relative_fraction)

    @property
    def omega_left(self) -> float:
        return self.omega_c * (1.0 + self.k)

    @property
    def omega_right(self) -> float:
        return self.omega_c * (1.0 - self.k)

    @property
    def omega_relative(self) -> float:
        return self.omega_c * self.k

    @property
    def omega_planet(self) -> float:
        # omega_planet - omega_c * (z_side/z_planet) = -(omega_left - omega_c)
        return -self.omega_relative * self.spec.side_teeth / self.spec.planet_teeth

    def theta_carrier(self, t: float) -> float:
        return self.omega_c * t

    def theta_left(self, t: float) -> float:
        return self.omega_left * t

    def theta_right(self, t: float) -> float:
        return self.omega_right * t

    def theta_planet(self, t: float) -> float:
        return self.omega_planet * t

    def sample(self, t: float) -> DifferentialState:
        return DifferentialState(
            theta_carrier_rad=self.theta_carrier(t),
            theta_left_rad=self.theta_left(t),
            theta_right_rad=self.theta_right(t),
            theta_planet_rad=self.theta_planet(t),
            omega_carrier_rad_s=self.omega_c,
            omega_left_rad_s=self.omega_left,
            omega_right_rad_s=self.omega_right,
            omega_relative_rad_s=self.omega_relative,
            omega_planet_rad_s=self.omega_planet,
            relative_fraction=self.k,
            left_fixed=abs(self.omega_left) < 1e-15,
            right_fixed=abs(self.omega_right) < 1e-15,
        )


def output_speeds(omega_carrier: float, k: float) -> tuple[float, float]:
    return omega_carrier * (1.0 + k), omega_carrier * (1.0 - k)
