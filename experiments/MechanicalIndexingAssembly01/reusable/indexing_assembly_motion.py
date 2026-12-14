"""Motion of the indexing table, cam-driven pusher and workpieces."""

from __future__ import annotations

import math
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

from experiments.MechanicalCamFollower01.reusable.cam_motion import CamMotion, PhaseConfig  # noqa: E402
from experiments.MechanicalGenevaDrive01.reusable.geneva_motion import GenevaDrive  # noqa: E402

from .indexing_assembly_geometry import IndexingSpec  # noqa: E402
from .phase_controller import phase_at  # noqa: E402

TWO_PI = 2.0 * math.pi
CAM_PHASES = PhaseConfig(
    rise_start_deg=90.0,
    rise_end_deg=150.0,
    high_dwell_end_deg=210.0,
    return_end_deg=270.0,
)


@dataclass(frozen=True)
class WorkpieceState:
    cycle_index: int
    x_m: float
    z_m: float
    on_table: bool
    released: bool
    drop_m: float


@dataclass(frozen=True)
class AssemblyState:
    time_s: float
    cycle_index: int
    cycle_fraction: float
    phase: str
    table_angle_rad: float
    index_fraction: float
    cam_lift_m: float
    pusher_x_m: float
    pusher_front_x_m: float
    workpieces: tuple[WorkpieceState, ...]


class IndexingAssemblyDrive:
    def __init__(self, spec: IndexingSpec | None = None) -> None:
        self.spec = spec or IndexingSpec()
        self.geneva = GenevaDrive(self.spec.geneva)
        self.cam = CamMotion(law="345", lift_m=self.spec.cam_lift_m,
                             omega_rad_s=TWO_PI / self.spec.cycle_seconds,
                             phases=CAM_PHASES)

    @property
    def cycle_seconds(self) -> float:
        return self.spec.cycle_seconds

    def table_angle(self, time_s: float) -> float:
        cycle = math.floor(time_s / self.cycle_seconds)
        u = (time_s - cycle * self.cycle_seconds) / self.cycle_seconds
        theta = TWO_PI * cycle + TWO_PI * u - self.spec.geneva.crank_half_angle_rad
        return self.geneva.wheel_at(theta)

    def table_angle_at_cycle_start(self, cycle: int) -> float:
        theta = TWO_PI * cycle - self.spec.geneva.crank_half_angle_rad
        return self.geneva.wheel_at(theta)

    def _workpiece(self, cycle: int, time_s: float, u: float) -> WorkpieceState:
        spec = self.spec
        start_angle = self.table_angle_at_cycle_start(cycle)
        angle = spec.load_angle_rad + (self.table_angle(time_s) - start_angle)
        base_x = spec.table_center[0] + spec.station_radius_m * math.cos(angle)
        base_z = spec.table_center[1] + spec.station_radius_m * math.sin(angle)
        s = self.cam.sample(360.0 * u).s_m
        contact = (base_x - spec.block_size_m / 2.0
                   - (spec.pusher_retract_x_m + spec.pusher_head_width_m / 2.0))
        effective_s = spec.cam_lift_m if u >= 5.0 / 12.0 else s
        push = max(0.0, effective_s - contact) if contact > 0.0 else 0.0
        x = base_x + push
        z = base_z
        entry_time = 0.04 * self.cycle_seconds
        elapsed = u * self.cycle_seconds
        if elapsed < entry_time:
            z += 0.080 * (1.0 - elapsed / entry_time)
        released = x > spec.table_center[0] + spec.table_radius_m
        drop = 0.0
        if u > 7.0 / 12.0:
            drop = min(0.24, 0.24 * ((u - 7.0 / 12.0) * self.cycle_seconds / 0.60))
        return WorkpieceState(cycle, x, z - drop, not released, released, drop)

    def sample(self, time_s: float) -> AssemblyState:
        if time_s < 0:
            raise ValueError("time must be non-negative")
        cycle = math.floor(time_s / self.cycle_seconds)
        u = (time_s - cycle * self.cycle_seconds) / self.cycle_seconds
        theta = TWO_PI * cycle + TWO_PI * u - self.spec.geneva.crank_half_angle_rad
        gs = self.geneva.sample(theta)
        cam = self.cam.sample(360.0 * u)
        pusher_x = self.spec.pusher_retract_x_m + cam.s_m
        blocks = [self._workpiece(cycle, time_s, u)]
        return AssemblyState(
            time_s, cycle, u, phase_at(u), self.geneva.wheel_at(theta),
            gs.index_fraction, cam.s_m, pusher_x,
            pusher_x + self.spec.pusher_head_width_m / 2.0,
            tuple(blocks),
        )

    def cycle_end_snapshot(self, cycle: int) -> WorkpieceState:
        return self._workpiece(cycle, (cycle + 1) * self.cycle_seconds - 1e-9, 1.0 - 1e-9)
