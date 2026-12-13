"""Geometry for a standard rack and pinion in a 2-D X-Z plane.

Conventions:
- The rack pitch line is ``z = 0``; teeth point toward +Z and the body is below
  the root line.
- The pinion pitch circle is tangent to the rack pitch line; its centre is at
  ``(0, r)`` in the default assembly.
- Rack tooth centres are at ``p/2 + k*p``; a gap is centred at ``x=0``.
- Pitch: ``p = pi * m``; pitch radius: ``r = m*z/2``.

The pinion flank above its base circle is a true involute.  The pinion root
below the base circle uses a radial/arc approximation.  The rack tooth is a
straight-flank trapezoid; its root corner is a simplified straight/arc
transition, not a generated fillet.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

Point2D = Tuple[float, float]


@dataclass(frozen=True)
class PinionGear:
    module_m: float
    teeth: int
    pressure_angle_deg: float = 20.0
    phase_deg: float = -90.0
    addendum_coeff: float = 1.0
    dedendum_coeff: float = 1.25

    def __post_init__(self) -> None:
        if self.module_m <= 0.0:
            raise ValueError("module_m must be positive")
        if self.teeth < 6:
            raise ValueError("teeth must be at least 6")
        if not (10.0 <= self.pressure_angle_deg <= 30.0):
            raise ValueError("pressure_angle_deg must be 10-30")

    @property
    def pitch_radius_m(self) -> float:
        return self.module_m * self.teeth / 2.0

    @property
    def base_radius_m(self) -> float:
        return self.pitch_radius_m * math.cos(math.radians(self.pressure_angle_deg))

    @property
    def addendum_radius_m(self) -> float:
        return self.pitch_radius_m + self.addendum_coeff * self.module_m

    @property
    def root_radius_m(self) -> float:
        return self.pitch_radius_m - self.dedendum_coeff * self.module_m

    @property
    def angular_pitch_rad(self) -> float:
        return 2.0 * math.pi / self.teeth

    @property
    def half_tooth_angle_at_pitch_rad(self) -> float:
        return math.pi / (2.0 * self.teeth)

    @staticmethod
    def involute_angle(t: float) -> float:
        return t - math.atan(t)

    def _t_at_radius(self, radius: float) -> float:
        if radius <= self.base_radius_m:
            return 0.0
        return math.sqrt((radius / self.base_radius_m) ** 2 - 1.0)

    def _angle_offset_rad(self) -> float:
        inv_alpha = self.involute_angle(math.tan(math.radians(self.pressure_angle_deg)))
        return self.half_tooth_angle_at_pitch_rad + inv_alpha

    def flank_angle(self, t: float) -> float:
        return self._angle_offset_rad() - self.involute_angle(t)

    def tip_land_angle_rad(self) -> float:
        t = self._t_at_radius(self.addendum_radius_m)
        return 2.0 * self.flank_angle(t)

    def tip_space_angle_rad(self) -> float:
        return self.angular_pitch_rad - self.tip_land_angle_rad()

    def undercut_risk(self) -> bool:
        if abs(self.pressure_angle_deg - 20.0) < 1e-9:
            return self.teeth < 17
        return False

    def profile_points(self, flank_samples: int = 10, tip_samples: int = 5,
                       root_samples: int = 5) -> List[Point2D]:
        if flank_samples < 2 or tip_samples < 1 or root_samples < 1:
            raise ValueError("sampling counts too small")
        rb, rf, ra = self.base_radius_m, self.root_radius_m, self.addendum_radius_m
        t_root = self._t_at_radius(max(rb, rf))
        t_tip = self._t_at_radius(ra)
        phase = math.radians(self.phase_deg % 360.0)

        def polar(r: float, a: float) -> Point2D:
            return r * math.cos(a), r * math.sin(a)

        path: List[Point2D] = []
        for k in range(self.teeth):
            c = phase + k * self.angular_pitch_rad
            a_root = self.flank_angle(t_root)
            a_tip = self.flank_angle(t_tip)

            left: List[Point2D] = []
            if rf < rb:
                left.append(polar(rf, c - a_root))
            for i in range(flank_samples + 1):
                t = t_root + (t_tip - t_root) * i / flank_samples
                left.append(polar(rb * math.sqrt(1.0 + t * t), c - self.flank_angle(t)))
            path.append(left[0])
            path.extend(left[1:])

            for i in range(1, tip_samples + 1):
                ang = (c - a_tip) + (2.0 * a_tip) * i / tip_samples
                path.append(polar(ra, ang))

            right: List[Point2D] = []
            for i in range(flank_samples + 1):
                t = t_tip - (t_tip - t_root) * i / flank_samples
                right.append(polar(rb * math.sqrt(1.0 + t * t), c + self.flank_angle(t)))
            if rf < rb:
                right.append(polar(rf, c + a_root))
            path.extend(right[1:])

            next_c = phase + (k + 1) * self.angular_pitch_rad
            next_left = next_c - a_root
            right_root = c + a_root
            for i in range(1, root_samples):
                path.append(polar(rf, right_root + (next_left - right_root) * i / root_samples))

        path.append(path[0])
        return path

    def summary(self) -> dict:
        return {
            "module_m": self.module_m,
            "teeth": self.teeth,
            "pressure_angle_deg": self.pressure_angle_deg,
            "pitch_radius_m": self.pitch_radius_m,
            "base_radius_m": self.base_radius_m,
            "addendum_radius_m": self.addendum_radius_m,
            "root_radius_m": self.root_radius_m,
            "tip_land_deg": math.degrees(self.tip_land_angle_rad()),
            "tip_space_deg": math.degrees(self.tip_space_angle_rad()),
        }


@dataclass(frozen=True)
class Rack:
    module_m: float
    length_m: float = 1.25
    pressure_angle_deg: float = 20.0
    addendum_coeff: float = 1.0
    dedendum_coeff: float = 1.25
    phase_offset_m: float | None = None
    body_depth_m: float = 0.045

    def __post_init__(self) -> None:
        if self.module_m <= 0.0:
            raise ValueError("module_m must be positive")
        if self.length_m <= 0.0:
            raise ValueError("length_m must be positive")
        if not (10.0 <= self.pressure_angle_deg <= 30.0):
            raise ValueError("pressure_angle_deg must be 10-30")
        p = self.pitch_m
        # Snap to an even number of pitches so both ends are gap centres.
        n = max(2, round(self.length_m / p / 2.0))
        if n % 2:
            n += 1
        object.__setattr__(self, "length_m", 2.0 * n * p)

    @property
    def pitch_m(self) -> float:
        return math.pi * self.module_m

    @property
    def phase_m(self) -> float:
        p = self.pitch_m
        if self.phase_offset_m is None:
            return p / 2.0
        return self.phase_offset_m

    def matching_pinion_pitch_radius_m(self, teeth: int) -> float:
        if teeth < 1:
            raise ValueError("teeth must be positive")
        return self.module_m * teeth / 2.0

    @property
    def tooth_centers(self) -> List[float]:
        p = self.pitch_m
        half = self.length_m / 2.0
        k0 = math.ceil((-half - self.phase_m) / p)
        k1 = math.floor((half - self.phase_m) / p)
        return [self.phase_m + k * p for k in range(k0, k1 + 1)]

    @property
    def tip_half_width_m(self) -> float:
        return self.pitch_m / 4.0 - self.addendum_coeff * self.module_m * math.tan(
            math.radians(self.pressure_angle_deg)
        )

    @property
    def root_half_width_m(self) -> float:
        return self.pitch_m / 4.0 + self.dedendum_coeff * self.module_m * math.tan(
            math.radians(self.pressure_angle_deg)
        )

    @property
    def addendum_m(self) -> float:
        return self.addendum_coeff * self.module_m

    @property
    def dedendum_m(self) -> float:
        return self.dedendum_coeff * self.module_m

    @property
    def body_bottom_m(self) -> float:
        return -self.dedendum_m - self.body_depth_m

    def profile_points(self, side_samples: int = 3) -> List[Point2D]:
        """Return the closed rack outline in the local X-Z plane."""
        if self.tip_half_width_m <= 0:
            raise ValueError("rack tooth tip width is non-positive")
        if self.root_half_width_m <= 0:
            raise ValueError("rack root half width is non-positive")
        left, right = -self.length_m / 2.0, self.length_m / 2.0
        bottom = self.body_bottom_m
        z_root = -self.dedendum_m
        z_tip = self.addendum_m
        p = self.pitch_m
        path: List[Point2D] = [(left, bottom), (left, z_root)]
        for center in self.tooth_centers:
            path.extend([
                (center - self.root_half_width_m, z_root),
                (center - p / 4.0, 0.0),
                (center - self.tip_half_width_m, z_tip),
                (center + self.tip_half_width_m, z_tip),
                (center + p / 4.0, 0.0),
                (center + self.root_half_width_m, z_root),
            ])
        path.extend([(right, z_root), (right, bottom)])
        path.append(path[0])
        return path

    def summary(self) -> dict:
        return {
            "module_m": self.module_m,
            "length_m": self.length_m,
            "pitch_m": self.pitch_m,
            "addendum_m": self.addendum_m,
            "dedendum_m": self.dedendum_m,
            "tip_width_m": 2.0 * self.tip_half_width_m,
            "root_width_m": 2.0 * self.root_half_width_m,
            "tooth_count": len(self.tooth_centers),
            "gap_at_origin": True,
        }
