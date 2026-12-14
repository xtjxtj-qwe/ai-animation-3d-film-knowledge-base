"""Geometry of a multi-plate friction clutch.

A clutch pack is a stack of annular friction faces pressed together by an axial
force ``F``.  The torque it can carry is the friction force at each face times
the mean radius of that face:

    T = z * mu * F * r_mean

``z`` is the number of *effective friction faces*, not the number of plates: a
stack of ``n`` friction plates clamped between two pressure plates has
``z = 2n - 1`` faces if both end plates are active, or ``z = 2n`` for a fully
enclosed pack.  Getting z wrong by one is the classic clutch-capacity mistake,
so this module derives it from the plate count and lets the caller override.

All lengths in metres, angles in radians, forces in newtons, torques in N*m.
"""

from __future__ import annotations

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class ClutchSpec:
    friction_plates: int = 3          # driven plates inside the pack
    driving_faces: int = 0            # 0 -> derive 2 * friction_plates
    r_outer_m: float = 0.075
    r_inner_m: float = 0.040
    mu: float = 0.28
    clamp_force_n: float = 2600.0
    plate_thickness_m: float = 0.0035
    plate_gap_m: float = 0.0012
    hub_radius_m: float = 0.024
    drum_radius_m: float = 0.082
    input_inertia_kgm2: float = 0.020
    output_inertia_kgm2: float = 0.045

    def __post_init__(self) -> None:
        if self.friction_plates < 1:
            raise ValueError("friction_plates must be at least 1")
        if self.r_inner_m <= 0.0 or self.r_outer_m <= self.r_inner_m:
            raise ValueError("need 0 < r_inner_m < r_outer_m")
        if not 0.0 < self.mu <= 1.5:
            raise ValueError("mu must be in (0, 1.5]")
        if self.clamp_force_n <= 0.0:
            raise ValueError("clamp_force_n must be positive")
        if self.plate_thickness_m <= 0.0 or self.plate_gap_m < 0.0:
            raise ValueError("plate thickness must be positive, gap non-negative")
        if self.drum_radius_m <= self.r_outer_m:
            raise ValueError("drum must clear the friction discs")
        if self.hub_radius_m >= self.r_inner_m:
            raise ValueError("hub must be smaller than the inner radius")
        if self.input_inertia_kgm2 <= 0.0 or self.output_inertia_kgm2 <= 0.0:
            raise ValueError("inertias must be positive")

    # --- the friction faces ----------------------------------------------
    @property
    def friction_faces(self) -> int:
        return self.driving_faces if self.driving_faces > 0 else 2 * self.friction_plates

    # --- the two mean-radius hypotheses -----------------------------------
    @property
    def r_mean_uniform_wear(self) -> float:
        """r_mean = (r_o + r_i) / 2 -- the pair wears down uniformly."""
        return 0.5 * (self.r_outer_m + self.r_inner_m)

    @property
    def r_mean_uniform_pressure(self) -> float:
        """r_mean = (2/3)(r_o^3 - r_i^3)/(r_o^2 - r_i^2) -- p is constant."""
        ro2, ri2 = self.r_outer_m ** 2, self.r_inner_m ** 2
        return (2.0 / 3.0) * (self.r_outer_m ** 3 - self.r_inner_m ** 3) / (ro2 - ri2)

    @property
    def mean_radius_spread(self) -> float:
        """How far apart the two hypotheses are (fraction of the wear value)."""
        return self.r_mean_uniform_pressure / self.r_mean_uniform_wear - 1.0

    # --- capacity ---------------------------------------------------------
    def capacity(self, mu: float | None = None, force_n: float | None = None,
                 uniform_pressure: bool = False) -> float:
        """Ideal torque capacity T = z * mu * F * r_mean."""
        mu = self.mu if mu is None else mu
        force = self.clamp_force_n if force_n is None else force_n
        r = self.r_mean_uniform_pressure if uniform_pressure else self.r_mean_uniform_wear
        return self.friction_faces * mu * force * r

    @property
    def capacity_uniform_wear(self) -> float:
        return self.capacity(uniform_pressure=False)

    @property
    def capacity_uniform_pressure(self) -> float:
        return self.capacity(uniform_pressure=True)

    # --- contact pressure -------------------------------------------------
    @property
    def contact_area_m2(self) -> float:
        return math.pi * (self.r_outer_m ** 2 - self.r_inner_m ** 2)

    @property
    def nominal_pressure_pa(self) -> float:
        return self.clamp_force_n / self.contact_area_m2

    # --- axial stack ------------------------------------------------------
    @property
    def stack_members(self) -> int:
        """Plates needed to make ``friction_faces`` interfaces: z + 1."""
        return self.friction_faces + 1

    @property
    def pack_length_open_m(self) -> float:
        """Axial length of the plate stack with the clutch released."""
        m = self.stack_members
        return m * self.plate_thickness_m + (m - 1) * self.plate_gap_m

    @property
    def pack_length_closed_m(self) -> float:
        return self.stack_members * self.plate_thickness_m

    @property
    def piston_travel_m(self) -> float:
        """How far the pressure plate must move to close every interface."""
        return (self.stack_members - 1) * self.plate_gap_m

    @property
    def summary(self) -> dict:
        return {
            "friction_plates": self.friction_plates,
            "friction_faces": self.friction_faces,
            "stack_members": self.stack_members,
            "r_outer_mm": round(self.r_outer_m * 1000.0, 3),
            "r_inner_mm": round(self.r_inner_m * 1000.0, 3),
            "r_mean_uniform_wear_mm": round(self.r_mean_uniform_wear * 1000.0, 3),
            "r_mean_uniform_pressure_mm": round(self.r_mean_uniform_pressure * 1000.0, 3),
            "mean_radius_spread_pct": round(self.mean_radius_spread * 100.0, 3),
            "mu": self.mu,
            "clamp_force_n": self.clamp_force_n,
            "capacity_uniform_wear_nm": round(self.capacity_uniform_wear, 3),
            "capacity_uniform_pressure_nm": round(self.capacity_uniform_pressure, 3),
            "contact_pressure_kpa": round(self.nominal_pressure_pa / 1000.0, 2),
            "piston_travel_mm": round(self.piston_travel_m * 1000.0, 3),
        }


def clutch_disc_radii(spec: ClutchSpec, scale: float = 1.0) -> tuple:
    """Inner/outer radii of the friction annulus, for mesh construction."""
    return (spec.r_inner_m * scale, spec.r_outer_m * scale)


def clutch_stack_offsets(spec: ClutchSpec, closing: float) -> list:
    """Axial position of each stack member centre for an engagement in [0, 1].

    ``closing = 0`` leaves the pack open (members separated by ``plate_gap_m``),
    ``closing = 1`` clamps it.  ``spec.stack_members`` = z + 1 plates: a fixed
    backing flange, the driven plates and the pressure plate, ordered along the
    axis.

    Member 0 is the **backing flange and stays at x = 0**; the piston pushes the
    pressure plate towards it, so the closing travel accumulates at the far end
    (``piston_travel_m``).  A centred stack looks tidier but would drag the
    flange, which is bolted to the drum, along the axis.
    """
    if not 0.0 <= closing <= 1.0:
        raise ValueError("closing must be in [0, 1]")
    n = spec.stack_members
    spacing = spec.plate_thickness_m + spec.plate_gap_m * (1.0 - closing)
    return [i * spacing for i in range(n)]