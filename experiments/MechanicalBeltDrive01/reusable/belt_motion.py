"""Rigid no-slip belt-drive kinematics built on ``belt_geometry``."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Tuple

try:
    from .belt_geometry import BeltPath, Point2D, make_belt_path
except ImportError:
    from belt_geometry import BeltPath, Point2D, make_belt_path


@dataclass(frozen=True)
class BeltState:
    mode: str
    omega_a_rad_s: float
    omega_b_rad_s: float
    belt_speed_m_s: float
    ratio_signed: float
    ratio_abs: float
    direction: str


class BeltDrive:
    """Ideal open/crossed belt drive.

    Positive ``omega_a`` is CCW.  The closed belt path is oriented so that
    positive path travel corresponds to CCW on pulley A for both modes.
    """

    def __init__(self, path: BeltPath, omega_a_rad_s: float = 1.0):
        self.path = path
        self.omega_a_rad_s = float(omega_a_rad_s)

    @property
    def radius_a_m(self) -> float:
        return self.path.pulley_a.radius_m

    @property
    def radius_b_m(self) -> float:
        return self.path.pulley_b.radius_m

    @property
    def ratio_signed(self) -> float:
        base = self.radius_a_m / self.radius_b_m
        return base if self.path.mode == "open" else -base

    @property
    def ratio_abs(self) -> float:
        return abs(self.ratio_signed)

    def omega_b(self, omega_a: float | None = None) -> float:
        w = self.omega_a_rad_s if omega_a is None else float(omega_a)
        return self.ratio_signed * w

    def state(self, omega_a: float | None = None) -> BeltState:
        w = self.omega_a_rad_s if omega_a is None else float(omega_a)
        wb = self.omega_b(w)
        speed = abs(w) * self.radius_a_m
        direction = "same" if self.path.mode == "open" else "opposite"
        return BeltState(self.path.mode, w, wb, speed, self.ratio_signed, abs(self.ratio_signed), direction)

    def belt_offset_m(self, time_s: float, omega_a: float | None = None) -> float:
        """Signed path offset for ideal no-slip travel."""
        w = self.omega_a_rad_s if omega_a is None else float(omega_a)
        return w * self.radius_a_m * time_s

    def marker_positions(self, offset_m: float, count: int = 24) -> List[Point2D]:
        if count < 1:
            raise ValueError("count must be positive")
        total = self.path.length_m
        return [self.path.point_at(offset_m + total * i / count) for i in range(count)]

    def marker_tangents(self, offset_m: float, count: int = 24) -> List[Point2D]:
        if count < 1:
            raise ValueError("count must be positive")
        total = self.path.length_m
        return [self.path.tangent_at(offset_m + total * i / count) for i in range(count)]

    def sample_markers(self, time_s: float, count: int = 24, phase0_m: float = 0.0):
        return self.marker_positions(self.belt_offset_m(time_s) + phase0_m, count)

    def summary(self) -> dict:
        s = self.state()
        return {
            "mode": self.path.mode,
            "radius_a_m": self.radius_a_m,
            "radius_b_m": self.radius_b_m,
            "center_distance_m": self.path.center_distance_m,
            "path_length_m": self.path.length_m,
            "wrap_a_deg": math.degrees(self.path.wrap_a_rad),
            "wrap_b_deg": math.degrees(self.path.wrap_b_rad),
            "ratio_signed": s.ratio_signed,
            "ratio_abs": s.ratio_abs,
            "direction": s.direction,
            "omega_a_rad_s": s.omega_a_rad_s,
            "omega_b_rad_s": s.omega_b_rad_s,
            "belt_speed_m_s": s.belt_speed_m_s,
        }


def standard_belt_drive(radius_a_m: float, radius_b_m: float, center_distance_m: float,
                        mode: str = "open", omega_a_rad_s: float = 1.0) -> BeltDrive:
    return BeltDrive(make_belt_path(radius_a_m, radius_b_m, center_distance_m, mode), omega_a_rad_s)


def ideal_ratio(radius_a_m: float, radius_b_m: float, mode: str = "open") -> float:
    r = radius_a_m / radius_b_m
    return r if mode == "open" else -r


def belt_speed(radius_a_m: float, omega_a_rad_s: float) -> float:
    return abs(radius_a_m * omega_a_rad_s)
