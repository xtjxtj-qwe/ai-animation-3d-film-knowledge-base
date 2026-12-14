"""Rigid kinematics for a standard rack-and-pinion drive.

The pinion rotates about its own axis; the rack translates along X.  In the
default assembly the pinion centre is at ``(0, r)`` and the rack pitch line is
``z = 0``.  Positive pinion rotation is counter-clockwise in the X-Z plane and
produces positive rack translation:

``x_rack = r * theta``
``v_rack = r * omega``

This model is kinematic.  It does not solve actual tooth contact, backlash,
friction, load or bearing dynamics.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Tuple

try:
    from .rack_geometry import PinionGear, Rack
except ImportError:
    from rack_geometry import PinionGear, Rack


@dataclass(frozen=True)
class RackPinionPair:
    pinion: PinionGear
    rack: Rack

    def __post_init__(self) -> None:
        if abs(self.pinion.module_m - self.rack.module_m) > 1e-12:
            raise ValueError("pinion and rack must share the same module")
        for field_name in (
            "pressure_angle_deg",
            "addendum_coeff",
            "dedendum_coeff",
        ):
            pinion_value = getattr(self.pinion, field_name)
            rack_value = getattr(self.rack, field_name)
            if abs(pinion_value - rack_value) > 1e-9:
                raise ValueError(
                    f"pinion and rack must share the same {field_name}: "
                    f"{pinion_value!r} vs {rack_value!r}"
                )
        if abs((self.pinion.phase_deg % 360.0) - 270.0) > 1e-9:
            raise ValueError("pinion phase should be -90 deg so a tooth faces the rack gap at x=0")

    @property
    def center_height_m(self) -> float:
        return self.pinion.pitch_radius_m

    @property
    def pitch_m(self) -> float:
        return math.pi * self.pinion.module_m

    @property
    def pitch_match_error_m(self) -> float:
        return abs(self.pinion.module_m * math.pi - self.rack.pitch_m)

    def rack_displacement(self, theta_rad: float) -> float:
        return self.pinion.pitch_radius_m * theta_rad

    def rack_velocity(self, omega_rad_s: float) -> float:
        return self.pinion.pitch_radius_m * omega_rad_s

    def sample(self, theta_rad: float, omega_rad_s: float) -> dict:
        x = self.rack_displacement(theta_rad)
        v = self.rack_velocity(omega_rad_s)
        return {
            "theta_rad": theta_rad,
            "theta_deg": math.degrees(theta_rad),
            "rack_x_m": x,
            "rack_v_m_s": v,
            "center_height_m": self.center_height_m,
            "pitch_m": self.pitch_m,
            # These are deliberately separate booleans.  A positive
            # displacement does not imply a positive velocity: the rack can
            # be on its way back while still located at +X.
            "displacement_positive_x": x > 0.0,
            "velocity_positive_x": v > 0.0,
        }

    def sample_cycle(self, steps: int = 96, omega_rad_s: float = math.pi / 2.0) -> list[dict]:
        if steps < 1:
            raise ValueError("steps must be at least 1")
        return [
            self.sample(2.0 * math.pi * i / steps, omega_rad_s)
            for i in range(steps + 1)
        ]


def standard_rack_pinion(
    module_m: float,
    pinion_teeth: int,
    rack_length_m: float = 1.25,
    pressure_angle_deg: float = 20.0,
) -> RackPinionPair:
    """Create the standard visual assembly with a tooth at -Z and a gap at x=0."""
    pinion = PinionGear(
        module_m=module_m,
        teeth=pinion_teeth,
        pressure_angle_deg=pressure_angle_deg,
        phase_deg=-90.0,
    )
    rack = Rack(
        module_m=module_m,
        length_m=rack_length_m,
        pressure_angle_deg=pressure_angle_deg,
    )
    return RackPinionPair(pinion=pinion, rack=rack)


def center_positions(pair: RackPinionPair) -> Tuple[Tuple[float, float], Tuple[float, float]]:
    """Return (pinion centre, rack origin) in the default 2-D assembly."""
    return (0.0, pair.center_height_m), (0.0, 0.0)
