"""Standard external spur-gear geometry with an involute approximation.

The module is pure Python and works in metres in a 2-D X-Z plane.  It
generates a closed tooth outline for a standard full-depth involute gear:

- pitch diameter ``d = m * z``
- base radius ``rb = r * cos(alpha)``
- addendum radius ``ra = r + ha* * m``
- root radius ``rf = r - hf* * m``
- involute flanks from base/root to addendum
- circular root arcs and tip lands

The flank above the base circle is a true involute of the base circle.  The
small region below the base circle is approximated by a radial segment and
the circular root arc, not a generated trochoid.  This is explicitly noted
so the outline is not presented as a manufacturing-grade hobbed profile.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

Point2D = Tuple[float, float]


@dataclass(frozen=True)
class SpurGear:
    """A standard external spur gear in metres and degrees."""

    module_m: float
    teeth: int
    pressure_angle_deg: float = 20.0
    addendum_coeff: float = 1.0
    dedendum_coeff: float = 1.25
    phase_deg: float = 0.0

    def __post_init__(self) -> None:
        if self.module_m <= 0.0:
            raise ValueError("module_m must be positive")
        if self.teeth < 6:
            raise ValueError("teeth must be at least 6 for this illustrative model")
        if not (10.0 <= self.pressure_angle_deg <= 30.0):
            raise ValueError("pressure_angle_deg should be within 10-30 degrees")
        if self.addendum_coeff <= 0.0 or self.dedendum_coeff <= 0.0:
            raise ValueError("addendum/dedendum coefficients must be positive")

    # ------------------------------------------------------------------
    # basic dimensions
    # ------------------------------------------------------------------
    @property
    def pitch_diameter_m(self) -> float:
        return self.module_m * self.teeth

    @property
    def pitch_radius_m(self) -> float:
        return self.pitch_diameter_m / 2.0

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
    def circular_pitch_m(self) -> float:
        return math.pi * self.module_m

    @property
    def pitch_tooth_thickness_m(self) -> float:
        return self.circular_pitch_m / 2.0

    @property
    def tooth_height_m(self) -> float:
        return (self.addendum_coeff + self.dedendum_coeff) * self.module_m

    @property
    def angular_pitch_rad(self) -> float:
        return 2.0 * math.pi / self.teeth

    @property
    def half_tooth_angle_at_pitch_rad(self) -> float:
        return math.pi / (2.0 * self.teeth)

    @property
    def involute_alpha_rad(self) -> float:
        return math.radians(self.pressure_angle_deg)

    # ------------------------------------------------------------------
    # involute helpers
    # ------------------------------------------------------------------
    @staticmethod
    def involute_angle(t: float) -> float:
        """Involute function ``inv(t) = t - atan(t)``."""
        return t - math.atan(t)

    def _involute_t_at_radius(self, radius: float) -> float:
        if radius <= self.base_radius_m:
            return 0.0
        return math.sqrt((radius / self.base_radius_m) ** 2 - 1.0)

    def _angle_offset_rad(self) -> float:
        # Rotate the involute so that at the pitch radius its angle is exactly
        # half the angular tooth thickness.  The involute angle must decrease
        # from root to tip so that the tooth converges toward the addendum.
        inv_alpha = self.involute_angle(math.tan(self.involute_alpha_rad))
        return self.half_tooth_angle_at_pitch_rad + inv_alpha

    def flank_angle(self, t: float) -> float:
        """Angular distance from tooth centre to the right involute flank."""
        return self._angle_offset_rad() - self.involute_angle(t)

    def tip_land_angle_rad(self) -> float:
        """Angular width of the top land of one tooth at the addendum circle."""
        t_tip = self._involute_t_at_radius(self.addendum_radius_m)
        return 2.0 * self.flank_angle(t_tip)

    def tip_space_angle_rad(self) -> float:
        """Angular gap between adjacent tooth tips; negative means overlap."""
        return self.angular_pitch_rad - self.tip_land_angle_rad()

    def undercut_risk(self) -> bool:
        """Simple standard-gear warning; not a generated trochoid check."""
        # For 20 deg full-depth gears, z < 17 is the usual undercut warning.
        if abs(self.pressure_angle_deg - 20.0) < 1e-9:
            return self.teeth < 17
        return False

    # ------------------------------------------------------------------
    # outline
    # ------------------------------------------------------------------
    def profile_points(
        self,
        flank_samples: int = 10,
        tip_samples: int = 5,
        root_samples: int = 5,
    ) -> List[Point2D]:
        """Return a closed CCW-ish tooth outline in the local X-Z plane.

        The result includes a duplicate final point equal to the first point.
        """
        if flank_samples < 2 or tip_samples < 1 or root_samples < 1:
            raise ValueError("sampling counts are too small")

        rb = self.base_radius_m
        rf = self.root_radius_m
        ra = self.addendum_radius_m
        t_root = self._involute_t_at_radius(max(rb, rf))
        t_tip = self._involute_t_at_radius(ra)
        phase = math.radians(self.phase_deg % 360.0)

        # Flanks for one side.  Returned from root to tip.
        def polar(radius: float, angle: float) -> Point2D:
            return radius * math.cos(angle), radius * math.sin(angle)

        path: List[Point2D] = []
        for k in range(self.teeth):
            center = phase + k * self.angular_pitch_rad
            a_root = self.flank_angle(t_root)
            a_tip = self.flank_angle(t_tip)

            # Left flank, root -> tip.
            left = []
            if rf < rb:
                left.append(polar(rf, center - a_root))
            for i in range(flank_samples + 1):
                t = t_root + (t_tip - t_root) * i / flank_samples
                r = rb * math.sqrt(1.0 + t * t)
                a = self.flank_angle(t)
                left.append(polar(r, center - a))
            path.append(left[0])
            path.extend(left[1:])

            # Tip land, left -> right, excluding left tip (already appended).
            for i in range(1, tip_samples + 1):
                angle = (center - a_tip) + (2.0 * a_tip) * i / tip_samples
                path.append(polar(ra, angle))

            # Right flank, tip -> root, excluding right tip.
            right = []
            for i in range(flank_samples + 1):
                t = t_tip - (t_tip - t_root) * i / flank_samples
                r = rb * math.sqrt(1.0 + t * t)
                a = self.flank_angle(t)
                right.append(polar(r, center + a))
            if rf < rb:
                right.append(polar(rf, center + a_root))
            path.extend(right[1:])

            # Root arc toward the next tooth's left root.  Do not include the
            # next left root here; the next tooth starts with it.
            next_center = phase + (k + 1) * self.angular_pitch_rad
            next_left_angle = next_center - a_root
            right_root_angle = center + a_root
            for i in range(1, root_samples):
                angle = right_root_angle + (next_left_angle - right_root_angle) * i / root_samples
                path.append(polar(rf, angle))

        path.append(path[0])
        return path

    def profile_count(self) -> int:
        return len(self.profile_points())

    def summary(self) -> dict:
        return {
            "module_m": self.module_m,
            "teeth": self.teeth,
            "pressure_angle_deg": self.pressure_angle_deg,
            "pitch_diameter_m": self.pitch_diameter_m,
            "pitch_radius_m": self.pitch_radius_m,
            "base_radius_m": self.base_radius_m,
            "addendum_radius_m": self.addendum_radius_m,
            "root_radius_m": self.root_radius_m,
            "circular_pitch_m": self.circular_pitch_m,
            "pitch_tooth_thickness_m": self.pitch_tooth_thickness_m,
            "tip_land_angle_deg": math.degrees(self.tip_land_angle_rad()),
            "tip_space_angle_deg": math.degrees(self.tip_space_angle_rad()),
            "undercut_risk_standard_20deg": self.undercut_risk(),
        }


def external_center_distance_m(gear_a: SpurGear, gear_b: SpurGear) -> float:
    """Standard external-mesh centre distance ``m*(z1+z2)/2``."""
    if abs(gear_a.module_m - gear_b.module_m) > 1e-12:
        raise ValueError("external gears must share the same module")
    return gear_a.module_m * (gear_a.teeth + gear_b.teeth) / 2.0


def profile_bounds(points: Sequence[Point2D]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in points]
    zs = [p[1] for p in points]
    return min(xs), max(xs), min(zs), max(zs)


def point_segment_distance(
    p: Point2D,
    a: Point2D,
    b: Point2D,
) -> Tuple[float, Point2D, float]:
    vx, vz = b[0] - a[0], b[1] - a[1]
    wx, wz = p[0] - a[0], p[1] - a[1]
    vv = vx * vx + vz * vz
    if vv < 1e-15:
        return math.hypot(p[0] - a[0], p[1] - a[1]), a, 0.0
    t = max(0.0, min(1.0, (wx * vx + wz * vz) / vv))
    q = (a[0] + t * vx, a[1] + t * vz)
    return math.hypot(p[0] - q[0], p[1] - q[1]), q, t
