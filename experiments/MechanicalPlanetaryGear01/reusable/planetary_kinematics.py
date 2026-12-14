"""Willis-equation kinematics for a simple planetary gear set.

Sign convention: positive angular velocity is CCW in the X-Z plane.  The
carrier angle is the angle of the first planet's centre measured from +X.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Tuple

try:
    from .planetary_geometry import PlanetaryGearSet
except ImportError:
    from planetary_geometry import PlanetaryGearSet


@dataclass(frozen=True)
class PlanetaryState:
    name: str
    omega_sun_rad_s: float
    omega_ring_rad_s: float
    omega_carrier_rad_s: float
    omega_planet_rad_s: float


class PlanetaryKinematics:
    def __init__(self, gears: PlanetaryGearSet):
        self.gears = gears

    # ------------------------------------------------------------------
    # core relations
    # ------------------------------------------------------------------
    def carrier_omega(self, omega_sun: float, omega_ring: float) -> float:
        zs, zr = self.gears.sun_teeth, self.gears.ring_teeth
        return (zs * omega_sun + zr * omega_ring) / (zs + zr)

    def planet_omega(self, omega_sun: float, omega_ring: float) -> float:
        zs, zp = self.gears.sun_teeth, self.gears.planet_teeth
        wc = self.carrier_omega(omega_sun, omega_ring)
        return wc + (zs / zp) * (wc - omega_sun)

    def state(self, name: str, omega_sun: float, omega_ring: float) -> PlanetaryState:
        wc = self.carrier_omega(omega_sun, omega_ring)
        wp = self.planet_omega(omega_sun, omega_ring)
        return PlanetaryState(name, omega_sun, omega_ring, wc, wp)

    # ------------------------------------------------------------------
    # the three audited cases
    # ------------------------------------------------------------------
    def ring_fixed(self, omega_sun: float) -> PlanetaryState:
        return self.state("ring_fixed", omega_sun, 0.0)

    def sun_fixed(self, omega_ring: float) -> PlanetaryState:
        return self.state("sun_fixed", 0.0, omega_ring)

    def carrier_fixed(self, omega_sun: float) -> PlanetaryState:
        return self.state("carrier_fixed", omega_sun, -self.gears.sun_teeth / self.gears.ring_teeth * omega_sun)

    # ------------------------------------------------------------------
    # ratios and directions
    # ------------------------------------------------------------------
    def ratio_carrier_to_sun_ring_fixed(self) -> float:
        return self.gears.sun_teeth / (self.gears.sun_teeth + self.gears.ring_teeth)

    def ratio_carrier_to_ring_sun_fixed(self) -> float:
        return self.gears.ring_teeth / (self.gears.sun_teeth + self.gears.ring_teeth)

    def ratio_ring_to_sun_carrier_fixed(self) -> float:
        return -self.gears.sun_teeth / self.gears.ring_teeth

    def willis_residual(self, state: PlanetaryState) -> float:
        g = self.gears
        return (
            g.sun_teeth * (state.omega_sun_rad_s - state.omega_carrier_rad_s)
            + g.ring_teeth * (state.omega_ring_rad_s - state.omega_carrier_rad_s)
        )

    # ------------------------------------------------------------------
    # time sampling for Blender / diagnostics
    # ------------------------------------------------------------------
    def sample(self, state: PlanetaryState, time_s: float, carrier_angle0_deg: float = 0.0) -> dict:
        g = self.gears
        carrier = math.radians(carrier_angle0_deg) + state.omega_carrier_rad_s * time_s
        # The gear geometry already carries its own tooth phase (sun/ring
        # have a gap at +X at t=0), so the sampled angle is only the rigid
        # rotation from the initial pose.
        sun_angle = state.omega_sun_rad_s * time_s
        ring_angle = state.omega_ring_rad_s * time_s
        planet_centres = [
            (
                g.center_distance_m * math.cos(carrier + math.radians(p.angle_deg)),
                g.center_distance_m * math.sin(carrier + math.radians(p.angle_deg)),
            )
            for p in g.planet_placements
        ]
        planet_angles = [
            math.radians(p.phase_deg) + state.omega_planet_rad_s * time_s
            for p in g.planet_placements
        ]
        return {
            "time_s": time_s,
            "state": state.name,
            "carrier_angle_rad": carrier,
            "sun_angle_rad": sun_angle,
            "ring_angle_rad": ring_angle,
            "planet_centres": planet_centres,
            "planet_angles_rad": planet_angles,
            "omega_sun_rad_s": state.omega_sun_rad_s,
            "omega_ring_rad_s": state.omega_ring_rad_s,
            "omega_carrier_rad_s": state.omega_carrier_rad_s,
            "omega_planet_rad_s": state.omega_planet_rad_s,
            "willis_residual": self.willis_residual(state),
        }

    def sample_series(self, state: PlanetaryState, duration_s: float = 4.0,
                      frames: int = 96) -> list[dict]:
        if frames < 1:
            raise ValueError("frames must be at least 1")
        return [
            self.sample(state, duration_s * i / (frames - 1))
            for i in range(frames)
        ]


def standard_planetary(module_m: float, sun_teeth: int, planet_teeth: int,
                       ring_teeth: int, planet_count: int = 3,
                       planet_angles_deg: Tuple[float, ...] | None = None) -> PlanetaryKinematics:
    try:
        from .planetary_geometry import PlanetaryGearSet
    except ImportError:
        from planetary_geometry import PlanetaryGearSet
    return PlanetaryKinematics(
        PlanetaryGearSet(
            module_m, sun_teeth, planet_teeth, ring_teeth,
            planet_count=planet_count,
            planet_angles_deg=planet_angles_deg,
        )
    )
