"""Self-contained planar geometry for a simple planetary gear set.

Coordinate system: 2-D X-Z plane, metres, angles in degrees unless a name
ends in ``_rad``.

Reference layout:
- sun centre at the origin;
- ring gear concentric with the sun;
- planet centres on a circle of radius ``a = m(Zs+Zp)/2``;
- default planet orientation: a tooth points radially outward, so an even
  planet tooth also points inward to the sun;
- sun phase ``180/Zs`` and ring phase ``180/Zr`` place gaps at +X.

The ring is an internal gear with an approximate trapezoidal/involute-like
tooth boundary, not a generated hob profile.  The model is intended for
kinematics, phase checks and animation, not tooth-contact or manufacturing
analysis.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

Point2D = Tuple[float, float]


def _dedupe_closed(points: List[Point2D], tol: float = 1e-12) -> List[Point2D]:
    """Remove consecutive duplicate vertices, preserving a closed ring."""
    if not points:
        return points
    result = [points[0]]
    for p in points[1:]:
        if math.hypot(p[0] - result[-1][0], p[1] - result[-1][1]) > tol:
            result.append(p)
    if len(result) > 1 and math.hypot(
        result[-1][0] - result[0][0], result[-1][1] - result[0][1]
    ) <= tol:
        result.pop()
    result.append(result[0])
    return result


@dataclass(frozen=True)
class ExternalGear:
    """Standard external spur gear in the X-Z plane."""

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
            raise ValueError("teeth must be at least 6")
        if not (10.0 <= self.pressure_angle_deg <= 30.0):
            raise ValueError("pressure_angle_deg must be 10-30")
        if self.addendum_coeff <= 0.0 or self.dedendum_coeff <= 0.0:
            raise ValueError("addendum/dedendum coefficients must be positive")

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
    def circular_pitch_m(self) -> float:
        return math.pi * self.module_m

    @property
    def angular_pitch_rad(self) -> float:
        return 2.0 * math.pi / self.teeth

    @property
    def half_tooth_angle_at_pitch_rad(self) -> float:
        return math.pi / (2.0 * self.teeth)

    @staticmethod
    def _inv(t: float) -> float:
        return t - math.atan(t)

    def _t_at_radius(self, radius: float) -> float:
        if radius <= self.base_radius_m:
            return 0.0
        return math.sqrt((radius / self.base_radius_m) ** 2 - 1.0)

    def _angle_offset(self) -> float:
        return self.half_tooth_angle_at_pitch_rad + self._inv(
            math.tan(math.radians(self.pressure_angle_deg))
        )

    def flank_angle(self, t: float) -> float:
        return self._angle_offset() - self._inv(t)

    def tip_land_angle_rad(self) -> float:
        return 2.0 * self.flank_angle(self._t_at_radius(self.addendum_radius_m))

    def tip_space_angle_rad(self) -> float:
        return self.angular_pitch_rad - self.tip_land_angle_rad()

    def profile_points(
        self,
        flank_samples: int = 8,
        tip_samples: int = 4,
        root_samples: int = 4,
    ) -> List[Point2D]:
        if flank_samples < 2 or tip_samples < 1 or root_samples < 1:
            raise ValueError("sampling counts are too small")
        rb = self.base_radius_m
        rf = self.root_radius_m
        ra = self.addendum_radius_m
        t_root = self._t_at_radius(max(rb, rf))
        t_tip = self._t_at_radius(ra)
        phase = math.radians(self.phase_deg % 360.0)

        def polar(radius: float, angle: float) -> Point2D:
            return radius * math.cos(angle), radius * math.sin(angle)

        path: List[Point2D] = []
        for k in range(self.teeth):
            center = phase + k * self.angular_pitch_rad
            a_root = self.flank_angle(t_root)
            a_tip = self.flank_angle(t_tip)

            left: List[Point2D] = []
            if rf < rb:
                left.append(polar(rf, center - a_root))
            for i in range(flank_samples + 1):
                t = t_root + (t_tip - t_root) * i / flank_samples
                r = rb * math.sqrt(1.0 + t * t)
                left.append(polar(r, center - self.flank_angle(t)))
            path.append(left[0])
            path.extend(left[1:])

            for i in range(1, tip_samples + 1):
                angle = (center - a_tip) + 2.0 * a_tip * i / tip_samples
                path.append(polar(ra, angle))

            right: List[Point2D] = []
            for i in range(flank_samples + 1):
                t = t_tip + (t_root - t_tip) * i / flank_samples
                r = rb * math.sqrt(1.0 + t * t)
                right.append(polar(r, center + self.flank_angle(t)))
            if rf < rb:
                right.append(polar(rf, center + a_root))
            path.extend(right[1:])

            next_center = phase + (k + 1) * self.angular_pitch_rad
            next_left = next_center - a_root
            for i in range(1, root_samples):
                angle = (center + a_root) + (next_left - (center + a_root)) * i / root_samples
                path.append(polar(rf, angle))

        path.append(path[0])
        return _dedupe_closed(path)

    def summary(self) -> dict:
        return {
            "module_m": self.module_m,
            "teeth": self.teeth,
            "pitch_radius_m": self.pitch_radius_m,
            "base_radius_m": self.base_radius_m,
            "addendum_radius_m": self.addendum_radius_m,
            "root_radius_m": self.root_radius_m,
            "circular_pitch_m": self.circular_pitch_m,
            "tip_land_deg": math.degrees(self.tip_land_angle_rad()),
            "tip_space_deg": math.degrees(self.tip_space_angle_rad()),
        }


@dataclass(frozen=True)
class PlanetPlacement:
    angle_deg: float
    phase_deg: float

    def center_xy(self, center_distance_m: float) -> Point2D:
        a = math.radians(self.angle_deg)
        return center_distance_m * math.cos(a), center_distance_m * math.sin(a)


@dataclass(frozen=True)
class PlanetaryGearSet:
    module_m: float
    sun_teeth: int
    planet_teeth: int
    ring_teeth: int
    planet_count: int = 3
    planet_angles_deg: Tuple[float, ...] | None = None
    pressure_angle_deg: float = 20.0
    addendum_coeff: float = 1.0
    dedendum_coeff: float = 1.25
    ring_band_m: float = 0.04

    def __post_init__(self) -> None:
        if self.module_m <= 0.0:
            raise ValueError("module_m must be positive")
        if self.sun_teeth < 6 or self.planet_teeth < 6 or self.ring_teeth < 6:
            raise ValueError("all gears need at least 6 teeth")
        if self.ring_teeth != self.sun_teeth + 2 * self.planet_teeth:
            raise ValueError(
                "simple planetary set requires Zr = Zs + 2Zp; "
                f"got {self.ring_teeth} != {self.sun_teeth} + 2*{self.planet_teeth}"
            )
        if self.planet_count < 1:
            raise ValueError("planet_count must be at least 1")
        if self.planet_teeth % 2 != 0:
            # The simple phase convention uses a tooth pointing outward and
            # (for an even tooth count) a tooth pointing inward as well.
            raise ValueError("this phase convention requires an even planet tooth count")
        if self.planet_angles_deg is not None:
            if len(self.planet_angles_deg) != self.planet_count:
                raise ValueError("planet_angles_deg length must equal planet_count")
            angles = tuple(float(a) % 360.0 for a in self.planet_angles_deg)
        else:
            angles = tuple((360.0 * i / self.planet_count) for i in range(self.planet_count))

        # Frozen dataclass: store normalized values through object.__setattr__.
        object.__setattr__(self, "planet_angles_deg", angles)

    # ------------------------------------------------------------------
    # basic dimensions
    # ------------------------------------------------------------------
    @property
    def sun(self) -> ExternalGear:
        return ExternalGear(
            self.module_m,
            self.sun_teeth,
            self.pressure_angle_deg,
            self.addendum_coeff,
            self.dedendum_coeff,
            phase_deg=180.0 / self.sun_teeth,
        )

    @property
    def planet_placements(self) -> Tuple[PlanetPlacement, ...]:
        return tuple(PlanetPlacement(a, a) for a in self.planet_angles_deg)

    @property
    def planets(self) -> Tuple[ExternalGear, ...]:
        return tuple(
            ExternalGear(
                self.module_m,
                self.planet_teeth,
                self.pressure_angle_deg,
                self.addendum_coeff,
                self.dedendum_coeff,
                phase_deg=p.phase_deg,
            )
            for p in self.planet_placements
        )

    @property
    def sun_pitch_radius_m(self) -> float:
        return self.module_m * self.sun_teeth / 2.0

    @property
    def planet_pitch_radius_m(self) -> float:
        return self.module_m * self.planet_teeth / 2.0

    @property
    def ring_pitch_radius_m(self) -> float:
        return self.module_m * self.ring_teeth / 2.0

    @property
    def center_distance_m(self) -> float:
        return self.module_m * (self.sun_teeth + self.planet_teeth) / 2.0

    @property
    def ring_root_radius_m(self) -> float:
        return self.ring_pitch_radius_m + self.dedendum_coeff * self.module_m

    @property
    def ring_tip_radius_m(self) -> float:
        # Illustrative internal ring: a shortened inward addendum keeps the
        # zero-backlash screen from showing the ring tooth tip inside the
        # planet addendum.  This is not a standard full-depth internal gear.
        return self.ring_pitch_radius_m - 0.45 * self.module_m

    @property
    def ring_outer_radius_m(self) -> float:
        return self.ring_root_radius_m + self.ring_band_m

    @property
    def is_equal_spacing(self) -> bool:
        angles = self.planet_angles_deg or ()
        if len(angles) < 2:
            return True
        step = angles[1] - angles[0]
        return all(abs((angles[(i + 1) % len(angles)] - angles[i]) % 360.0 - step) < 1e-9 for i in range(len(angles))) and abs(step * len(angles) - 360.0) < 1e-9

    @property
    def assembly_integer_condition(self) -> bool:
        return (self.sun_teeth + self.ring_teeth) % self.planet_count == 0

    def planet_centers_m(self) -> List[Point2D]:
        return [p.center_xy(self.center_distance_m) for p in self.planet_placements]

    # ------------------------------------------------------------------
    # internal ring outline
    # ------------------------------------------------------------------
    def ring_profile_points(self, root_samples: int = 3) -> List[Point2D]:
        """Approximate internal ring boundary (the hole boundary).

        Tooth tips point inward at ``ring_tip_radius``; roots are at
        ``ring_root_radius``.  The half-width at each radius follows the
        pressure-angle slope, so teeth get narrower toward the bore.
        """
        phase = math.radians(180.0 / self.ring_teeth)
        pitch = 2.0 * math.pi / self.ring_teeth
        half_pitch = pitch / 2.0
        r_root = self.ring_root_radius_m
        r_pitch = self.ring_pitch_radius_m
        r_tip = self.ring_tip_radius_m
        # A simple internal tooth approximation: the illustrative ring uses
        # a reduced tooth thickness (not a cutter-generated ring) so the
        # zero-backlash animation has visible clearance instead of tooth
        # polygons crossing.  Standard internal involute geometry remains a
        # future GAP.
        root_half = 0.45 * half_pitch
        pitch_half = 0.45 * half_pitch
        tip_half = 0.10 * half_pitch

        def polar(r: float, angle: float) -> Point2D:
            return r * math.cos(angle), r * math.sin(angle)

        path: List[Point2D] = []
        for k in range(self.ring_teeth):
            center = phase + k * pitch
            path.append(polar(r_root, center - root_half))
            path.append(polar(r_pitch, center - pitch_half))
            path.append(polar(r_tip, center - tip_half))
            path.append(polar(r_tip, center + tip_half))
            path.append(polar(r_pitch, center + pitch_half))
            path.append(polar(r_root, center + root_half))
            next_center = phase + (k + 1) * pitch
            next_left = next_center - root_half
            if abs(next_left - (center + root_half)) > 1e-12:
                for i in range(1, root_samples):
                    angle = (center + root_half) + (next_left - (center + root_half)) * i / root_samples
                    path.append(polar(r_root, angle))
        path.append(path[0])
        return _dedupe_closed(path)

    def ring_outer_points(self, count: int | None = None) -> List[Point2D]:
        pts = self.ring_profile_points()
        if count is None:
            count = len(pts) - 1
        # Use the same angular samples as the inner boundary so Blender can
        # bridge inner and outer loops one-to-one.
        out: List[Point2D] = []
        r_out = self.ring_outer_radius_m
        for x, z in pts[:-1]:
            angle = math.atan2(z, x)
            out.append((r_out * math.cos(angle), r_out * math.sin(angle)))
        return out

    def summary(self) -> dict:
        return {
            "module_m": self.module_m,
            "sun_teeth": self.sun_teeth,
            "planet_teeth": self.planet_teeth,
            "ring_teeth": self.ring_teeth,
            "planet_count": self.planet_count,
            "center_distance_m": self.center_distance_m,
            "sun_pitch_radius_m": self.sun_pitch_radius_m,
            "planet_pitch_radius_m": self.planet_pitch_radius_m,
            "ring_pitch_radius_m": self.ring_pitch_radius_m,
            "ring_tip_radius_m": self.ring_tip_radius_m,
            "ring_root_radius_m": self.ring_root_radius_m,
            "ring_outer_radius_m": self.ring_outer_radius_m,
            "planet_angles_deg": self.planet_angles_deg,
            "is_equal_spacing": self.is_equal_spacing,
            "assembly_integer_condition": self.assembly_integer_condition,
        }


def planetary_set(module_m: float, sun_teeth: int, planet_teeth: int, ring_teeth: int,
                  planet_count: int = 3, planet_angles_deg: Sequence[float] | None = None,
                  pressure_angle_deg: float = 20.0) -> PlanetaryGearSet:
    if planet_angles_deg is None:
        return PlanetaryGearSet(
            module_m, sun_teeth, planet_teeth, ring_teeth, planet_count,
            pressure_angle_deg=pressure_angle_deg,
        )
    return PlanetaryGearSet(
        module_m, sun_teeth, planet_teeth, ring_teeth, planet_count,
        tuple(planet_angles_deg),
        pressure_angle_deg=pressure_angle_deg,
    )


def rotate_point(p: Point2D, angle_rad: float) -> Point2D:
    c, s = math.cos(angle_rad), math.sin(angle_rad)
    return p[0] * c - p[1] * s, p[0] * s + p[1] * c


def transform_points(points: Sequence[Point2D], center: Point2D, rotation_rad: float) -> List[Point2D]:
    cx, cz = center
    return [(cx + x, cz + z) for x, z in (rotate_point(p, rotation_rad) for p in points)]
