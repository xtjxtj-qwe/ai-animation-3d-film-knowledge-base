"""Geometry and parameter checks for the indexing/pusher assembly."""

from __future__ import annotations

import math
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from experiments.MechanicalGenevaDrive01.reusable.geneva_geometry import GenevaSpec  # noqa: E402


@dataclass(frozen=True)
class IndexingSpec:
    geneva: GenevaSpec = GenevaSpec()
    cycle_seconds: float = 3.0
    table_radius_m: float = 0.235
    station_radius_m: float = 0.160
    block_size_m: float = 0.050
    load_angle_rad: float = math.pi / 2.0
    pusher_retract_x_m: float = 0.318
    cam_lift_m: float = 0.140
    pusher_y_m: float = -0.100
    pusher_head_width_m: float = 0.014
    table_y_m: float = -0.020

    def __post_init__(self) -> None:
        if self.cycle_seconds <= 0:
            raise ValueError("cycle_seconds must be positive")
        if self.table_radius_m <= self.station_radius_m + self.block_size_m / 2.0:
            raise ValueError("station must sit inside the table")
        if self.block_size_m <= 0:
            raise ValueError("block_size must be positive")
        if self.cam_lift_m <= 0 or self.pusher_head_width_m <= 0:
            raise ValueError("pusher dimensions must be positive")

    @property
    def table_center(self) -> tuple[float, float]:
        wx, wy, _ = self.geneva.wheel_center
        return (wx, 0.0)

    @property
    def work_x_m(self) -> float:
        return self.table_center[0] + self.station_radius_m

    @property
    def pusher_reach_m(self) -> float:
        return self.pusher_retract_x_m + self.cam_lift_m

    def station_world(self, angle_rad: float) -> tuple[float, float]:
        cx, cz = self.table_center
        return (
            cx + self.station_radius_m * math.cos(angle_rad),
            cz + self.station_radius_m * math.sin(angle_rad),
        )


def geometry_checks(spec: IndexingSpec) -> list[str]:
    issues: list[str] = []
    if not spec.work_x_m - spec.block_size_m / 2.0 > spec.pusher_retract_x_m:
        issues.append("retracted pusher overlaps the work station block")
    if spec.pusher_reach_m < spec.table_center[0] + spec.table_radius_m:
        issues.append("pusher cannot reach the table edge")
    if spec.geneva.slots != 4:
        issues.append("phase table assumes 4 slots")
    return issues
