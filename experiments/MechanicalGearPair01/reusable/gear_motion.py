"""Kinematics of a standard external spur-gear pair.

Conventions
-----------
- Angles are radians unless a name ends in ``_deg``.
- A positive 2-D angle is counter-clockwise in the X-Z plane.
- The driver is at negative X and the driven gear at positive X; the line
  from the driver to the driven gear is +X.
- External gears rotate in opposite directions:

  ``omega_driven = -omega_driver * z_driver / z_driven``

This is a rigid kinematics model.  It does not solve tooth contact, friction
or backlash dynamics.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Tuple

try:  # package import
    from .gear_geometry import SpurGear, external_center_distance_m
except ImportError:  # direct import from the reusable directory
    from gear_geometry import SpurGear, external_center_distance_m


@dataclass(frozen=True)
class ExternalGearPair:
    driver: SpurGear
    driven: SpurGear

    def __post_init__(self) -> None:
        if abs(self.driver.module_m - self.driven.module_m) > 1e-12:
            raise ValueError("driver and driven gears must share the same module")
        # A pair is only geometrically compatible when the basic rack
        # proportions match.  Without these checks a caller can silently
        # combine, for example, a 20 deg driver with a 25 deg driven gear.
        for field_name in (
            "pressure_angle_deg",
            "addendum_coeff",
            "dedendum_coeff",
        ):
            driver_value = getattr(self.driver, field_name)
            driven_value = getattr(self.driven, field_name)
            if abs(driver_value - driven_value) > 1e-9:
                raise ValueError(
                    f"driver and driven gears must share the same {field_name}: "
                    f"{driver_value!r} vs {driven_value!r}"
                )
        if abs((self.driven.phase_deg % 360.0) - (180.0 / self.driven.teeth)) > 1e-9:
            raise ValueError(
                "driven gear phase should be 180/z_driven degrees so a tooth "
                "of the driver faces a gap of the driven gear at theta=0"
            )

    @property
    def center_distance_m(self) -> float:
        return external_center_distance_m(self.driver, self.driven)

    @property
    def ratio_abs(self) -> float:
        return self.driven.teeth / self.driver.teeth

    def ratio_omega(self, omega_driver_rad_s: float) -> float:
        """Return driven angular velocity with the opposite sign."""
        return -omega_driver_rad_s * self.driver.teeth / self.driven.teeth

    def driven_angle(self, driver_angle_rad: float) -> float:
        """Return driven angle for a given driver angle, including sign."""
        return -driver_angle_rad * self.driver.teeth / self.driven.teeth

    def ratio_angle(self, driver_angle_rad: float) -> float:
        """Return the unsigned absolute transmission ratio (z2/z1)."""
        if abs(driver_angle_rad) < 1e-15:
            return float("nan")
        return abs(self.driven_angle(driver_angle_rad) / driver_angle_rad)

    def sample(self, driver_angle_rad: float, omega_driver_rad_s: float) -> dict:
        driven_angle = self.driven_angle(driver_angle_rad)
        driven_omega = self.ratio_omega(omega_driver_rad_s)
        return {
            "driver_angle_rad": driver_angle_rad,
            "driven_angle_rad": driven_angle,
            "driver_omega_rad_s": omega_driver_rad_s,
            "driven_omega_rad_s": driven_omega,
            "ratio_abs": self.ratio_abs,
            "center_distance_m": self.center_distance_m,
            "directions_opposite": (omega_driver_rad_s * driven_omega) < 0.0,
        }

    def sample_cycle(self, steps: int = 96, omega_driver_rad_s: float = math.pi / 2.0) -> list[dict]:
        if steps < 1:
            raise ValueError("steps must be at least 1")
        return [
            self.sample(2.0 * math.pi * i / steps, omega_driver_rad_s)
            for i in range(steps + 1)
        ]


def standard_external_pair(
    module_m: float,
    driver_teeth: int,
    driven_teeth: int,
    pressure_angle_deg: float = 20.0,
) -> ExternalGearPair:
    """Create a phase-aligned external pair.

    The driver has a tooth centre at +X (angle 0).  The driven gear is
    rotated by half one tooth pitch (``180/z`` degrees), so its tooth space
    centre faces the driver at -X.  This is the standard visual/kinematic
    initial condition; it is not a tooth-contact solver.
    """
    if driven_teeth % 2 != 0:
        raise ValueError("the simple phase convention requires an even driven tooth count")
    driver = SpurGear(
        module_m=module_m,
        teeth=driver_teeth,
        pressure_angle_deg=pressure_angle_deg,
        phase_deg=0.0,
    )
    driven = SpurGear(
        module_m=module_m,
        teeth=driven_teeth,
        pressure_angle_deg=pressure_angle_deg,
        phase_deg=180.0 / driven_teeth,
    )
    return ExternalGearPair(driver=driver, driven=driven)


def center_positions(
    pair: ExternalGearPair,
) -> Tuple[Tuple[float, float], Tuple[float, float]]:
    """Return (driver, driven) centres on the X axis for the 2-D model."""
    a = pair.center_distance_m
    return (-a / 2.0, 0.0), (a / 2.0, 0.0)
