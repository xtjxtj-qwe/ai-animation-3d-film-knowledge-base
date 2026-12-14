"""Ideal stepwise ratchet motion with pawl lift and re-engagement."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .ratchet_geometry import RatchetSpec, pawl_base_rotation


@dataclass(frozen=True)
class RatchetState:
    time_s: float
    cycle_index: int
    phase: str
    wheel_angle_rad: float
    step_count: int
    step_angle_rad: float
    drive_pawl_angle_rad: float
    lock_pawl_angle_rad: float
    lift_angle_rad: float
    holding: bool
    lifting: bool


class RatchetDrive:
    """Positive-only stepping drive.

    One cycle: ``drive_time`` engaged forward motion, then ``reset_time`` with
    the drive pawl lifted and the wheel held.  The lock pawl stays near its seat
    and represents the one-way constraint; it is not a force model.
    """

    def __init__(self, spec: RatchetSpec, teeth_per_step: int = 1,
                 drive_time_s: float = 0.45, reset_time_s: float = 0.15) -> None:
        if drive_time_s <= 0 or reset_time_s <= 0:
            raise ValueError("drive and reset times must be positive")
        self.spec = spec
        self.teeth_per_step = teeth_per_step
        self.step_angle = spec.step_angle(teeth_per_step)
        self.drive_time = drive_time_s
        self.reset_time = reset_time_s
        self.period = drive_time_s + reset_time_s

    def sample(self, t: float) -> RatchetState:
        t = max(0.0, float(t))
        cycle = int(t // self.period)
        rem = t - cycle * self.period
        base_wheel = cycle * self.step_angle
        drive_base = pawl_base_rotation(self.spec, self.spec.drive_pawl_angle_deg)
        lock_base = pawl_base_rotation(self.spec, self.spec.lock_pawl_angle_deg)
        lift_max = math.radians(self.spec.lift_deg)
        if rem < self.drive_time:
            f = rem / self.drive_time
            wheel = base_wheel + self.step_angle * f
            pawl = drive_base + self.step_angle * f
            lock = lock_base + 0.22 * lift_max * math.sin(math.pi * f)
            return RatchetState(t, cycle, "drive", wheel, cycle, self.step_angle,
                                pawl, lock, 0.0, False, False)
        f = (rem - self.drive_time) / self.reset_time
        wheel = base_wheel + self.step_angle
        lift = lift_max * math.sin(math.pi * f)
        pawl = drive_base + self.step_angle * (1.0 - f) + lift
        lock = lock_base + 0.35 * lift_max * math.sin(math.pi * f)
        return RatchetState(t, cycle, "reset", wheel, cycle + 1, self.step_angle,
                            pawl, lock, lift, True, f < 1.0)

    def reverse_request(self, t: float, amount_rad: float) -> float:
        """A reverse request never produces negative wheel motion."""
        if amount_rad <= 0:
            return self.sample(t).wheel_angle_rad
        return self.sample(t).wheel_angle_rad


def total_angle(spec: RatchetSpec, steps: int, teeth_per_step: int = 1) -> float:
    return steps * spec.step_angle(teeth_per_step)
