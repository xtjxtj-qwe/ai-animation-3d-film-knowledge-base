"""Geometry of a disc brake: disc, friction pads, caliper, clamp force.

The brake is the same physics as the clutch (annular friction faces pressed by
an axial force) with two differences that matter for the model:

* the pads cover only an arc, not the full annulus, so the *contact area* is
  smaller while the *effective radius* is unchanged (friction torque depends on
  the radius distribution, not on the arc length);
* one disc has two working faces (one pad each side), so ``z = 2`` and the
  clamping force is reacted through the disc, not doubled.

Units: metres, radians, newtons, N*m.
"""

from __future__ import annotations

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class BrakeSpec:
    disc_radius_m: float = 0.095
    disc_thickness_m: float = 0.012
    pad_r_outer_m: float = 0.085
    pad_r_inner_m: float = 0.052
    pad_arc_deg: float = 55.0          # angular coverage of one pad
    mu: float = 0.38
    clamp_force_n: float = 1800.0
    faces: int = 2
    disc_inertia_kgm2: float = 0.045
    hub_radius_m: float = 0.030

    def __post_init__(self) -> None:
        if self.disc_radius_m <= 0.0 or self.disc_thickness_m <= 0.0:
            raise ValueError("disc dimensions must be positive")
        if self.pad_r_inner_m <= 0.0 or self.pad_r_outer_m <= self.pad_r_inner_m:
            raise ValueError("need 0 < pad_r_inner_m < pad_r_outer_m")
        if self.pad_r_outer_m > self.disc_radius_m:
            raise ValueError("pads must sit inside the disc radius")
        if not 0.0 < self.pad_arc_deg <= 180.0:
            raise ValueError("pad_arc_deg must be in (0, 180]")
        if not 0.0 < self.mu <= 1.5:
            raise ValueError("mu must be in (0, 1.5]")
        if self.clamp_force_n <= 0.0:
            raise ValueError("clamp_force_n must be positive")
        if self.faces < 1:
            raise ValueError("faces must be at least 1")
        if self.disc_inertia_kgm2 <= 0.0:
            raise ValueError("disc_inertia_kgm2 must be positive")
        if self.hub_radius_m >= self.pad_r_inner_m:
            raise ValueError("hub would collide with the pad inner radius")

    # --- effective radius, same two hypotheses as the clutch ---------------
    @property
    def r_effective_uniform_wear(self) -> float:
        return 0.5 * (self.pad_r_outer_m + self.pad_r_inner_m)

    @property
    def r_effective_uniform_pressure(self) -> float:
        ro, ri = self.pad_r_outer_m, self.pad_r_inner_m
        return (2.0 / 3.0) * (ro ** 3 - ri ** 3) / (ro ** 2 - ri ** 2)

    @property
    def mean_radius_spread(self) -> float:
        return self.r_effective_uniform_pressure / self.r_effective_uniform_wear - 1.0

    # --- torque -------------------------------------------------------------
    def torque(self, mu: float | None = None, force_n: float | None = None,
               uniform_pressure: bool = False) -> float:
        """Ideal brake torque T = z * mu * F * r_eff."""
        mu = self.mu if mu is None else mu
        force = self.clamp_force_n if force_n is None else force_n
        r = self.r_effective_uniform_pressure if uniform_pressure else self.r_effective_uniform_wear
        return self.faces * mu * force * r

    @property
    def torque_wear(self) -> float:
        return self.torque()

    @property
    def torque_pressure(self) -> float:
        return self.torque(uniform_pressure=True)

    # --- pad contact --------------------------------------------------------
    @property
    def pad_area_m2(self) -> float:
        arc = math.radians(self.pad_arc_deg)
        return 0.5 * arc * (self.pad_r_outer_m ** 2 - self.pad_r_inner_m ** 2)

    @property
    def pad_pressure_pa(self) -> float:
        return self.clamp_force_n / self.pad_area_m2

    @property
    def pad_centre_angle_deg(self) -> float:
        return 0.0

    # --- energy -------------------------------------------------------------
    def stop_energy_j(self, omega0: float) -> float:
        return 0.5 * self.disc_inertia_kgm2 * omega0 ** 2

    @property
    def summary(self) -> dict:
        return {
            "disc_radius_mm": round(self.disc_radius_m * 1000.0, 2),
            "pad_r_outer_mm": round(self.pad_r_outer_m * 1000.0, 2),
            "pad_r_inner_mm": round(self.pad_r_inner_m * 1000.0, 2),
            "pad_arc_deg": self.pad_arc_deg,
            "faces": self.faces,
            "mu": self.mu,
            "clamp_force_n": self.clamp_force_n,
            "r_effective_wear_mm": round(self.r_effective_uniform_wear * 1000.0, 3),
            "r_effective_pressure_mm": round(self.r_effective_uniform_pressure * 1000.0, 3),
            "mean_radius_spread_pct": round(self.mean_radius_spread * 100.0, 3),
            "torque_wear_nm": round(self.torque_wear, 3),
            "torque_pressure_nm": round(self.torque_pressure, 3),
            "pad_area_cm2": round(self.pad_area_m2 * 1e4, 3),
            "pad_pressure_kpa": round(self.pad_pressure_pa / 1000.0, 2),
        }


def caliper_span_m(spec: BrakeSpec) -> float:
    """Axial distance the caliper must straddle: disc thickness + pad clearance."""
    return spec.disc_thickness_m + 2.0 * 0.004