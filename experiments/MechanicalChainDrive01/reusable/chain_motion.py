"""Rigid kinematic chain motion for a two-sprocket open chain drive."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Tuple

from .chain_geometry import (
    ChainPath,
    Point2D,
    average_chain_speed,
    polygon_effect_metrics,
    polygon_instantaneous_speed,
)


@dataclass(frozen=True)
class ChainState:
    time_s: float
    theta_a_rad: float
    theta_b_rad: float
    omega_a_rad_s: float
    omega_b_rad_s: float
    chain_speed_m_s: float
    chain_offset_m: float
    link_centres: Tuple[Point2D, ...]
    instantaneous_chain_speed_m_s: float
    note: str = "kinematic polygon model, not roller contact dynamics"


class ChainDrive:
    """Two-sprocket chain drive with an integer-link path.

    Positive ``omega_a`` moves the chain in the path direction: around A
    counter-clockwise, along the lower tangent toward B, around B
    counter-clockwise and back along the upper tangent.
    """

    def __init__(self, path: ChainPath, omega_a_rad_s: float):
        if omega_a_rad_s == 0.0:
            raise ValueError("omega_a_rad_s must be non-zero for a moving demo")
        self.path = path
        self.omega_a = float(omega_a_rad_s)
        self.omega_b = self.omega_a * path.sprocket_a.teeth / path.sprocket_b.teeth
        self.chain_speed_avg = average_chain_speed(
            abs(self.omega_a), path.pitch_m, path.sprocket_a.teeth
        )
        if self.omega_a < 0.0:
            self.chain_speed_avg = -self.chain_speed_avg
        self._polygon = polygon_effect_metrics(
            abs(self.omega_a), path.pitch_m, path.sprocket_a.teeth
        )

    @property
    def speed_ratio(self) -> float:
        return self.path.sprocket_a.teeth / self.path.sprocket_b.teeth

    @property
    def polygon_metrics(self) -> dict:
        return dict(self._polygon)

    def chain_offset(self, t: float) -> float:
        return self.chain_speed_avg * t

    def instantaneous_speed(self, t: float) -> float:
        """Speed of the chain at the driver pitch polygon, sign included."""
        phase = abs(self.omega_a) * t
        v = polygon_instantaneous_speed(
            abs(self.omega_a), self.path.pitch_m, self.path.sprocket_a.teeth, phase
        )
        return v if self.omega_a >= 0.0 else -v

    def sample(self, t: float) -> ChainState:
        theta_a = self.omega_a * t
        theta_b = self.omega_b * t
        offset = self.chain_offset(t)
        centres = tuple(self.path.link_centres(offset))
        return ChainState(
            time_s=t,
            theta_a_rad=theta_a,
            theta_b_rad=theta_b,
            omega_a_rad_s=self.omega_a,
            omega_b_rad_s=self.omega_b,
            chain_speed_m_s=self.chain_speed_avg,
            chain_offset_m=offset,
            link_centres=centres,
            instantaneous_chain_speed_m_s=self.instantaneous_speed(t),
        )

    def sample_links(self, t: float, count: int | None = None) -> List[Point2D]:
        centres = self.path.link_centres(self.chain_offset(t))
        if count is None:
            return centres
        return centres[:max(0, count)]


def direction_string(omega_a: float) -> str:
    return "positive_path" if omega_a > 0.0 else "negative_path"
