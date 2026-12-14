"""One shaft, two friction devices: a clutch on the input side and a brake on it.

This is the piece the Blender scene and (later) the stage-5 drivetrain assembly
actually need: a single rotating lump whose speed is set by a clutch that can
slip and a brake that can clamp.  Same teaching-grade 1-DOF assumptions as
``clutch_torque`` / ``brake_torque``: the prime mover holds ``omega_in`` exactly,
the load is one inertia, friction is Coulomb with a constant coefficient.

It is honest about one thing that the separate modules hide: when the brake
torque exceeds the clutch capacity, the clutch cannot hold the load and the
shaft keeps slipping down -- the code decides that from the two torques, it is
not scripted.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

from .brake_geometry import BrakeSpec
from .brake_torque import BrakeDrive
from .clutch_geometry import ClutchSpec
from .clutch_torque import ClutchDrive


@dataclass(frozen=True)
class DriveState:
    t: float
    omega_in: float
    omega: float
    theta: float
    slip: float
    engagement: float
    braking: bool
    clutch_torque: float
    brake_torque: float
    locked: bool


@dataclass
class DriveResult:
    dt: float
    inertia: float
    states: list = field(default_factory=list)

    @property
    def final_omega(self) -> float:
        return self.states[-1].omega if self.states else float("nan")

    @property
    def final_angle(self) -> float:
        return self.states[-1].theta if self.states else float("nan")

    def at(self, t: float) -> DriveState:
        idx = min(len(self.states) - 1, max(0, int(round(t / self.dt))))
        return self.states[idx]

    def window(self, t0: float, t1: float) -> list:
        return [s for s in self.states if t0 <= s.t <= t1]


class CombinedDrive:
    """Clutch + brake on one shaft, with a speed-controlled input."""

    def __init__(self, clutch: ClutchSpec | None = None, brake: BrakeSpec | None = None,
                 inertia_kgm2: float | None = None) -> None:
        self.clutch = clutch or ClutchSpec()
        self.brake = brake or BrakeSpec()
        self.clutch_drive = ClutchDrive(self.clutch)
        self.brake_drive = BrakeDrive(self.brake)
        self.inertia = (self.clutch.output_inertia_kgm2 if inertia_kgm2 is None
                        else inertia_kgm2)
        if self.inertia <= 0.0:
            raise ValueError("inertia must be positive")

    def run(self, duration_s: float, dt: float, omega_in_profile, engagement_profile,
            brake_profile, omega0: float = 0.0, theta0: float = 0.0) -> DriveResult:
        if duration_s <= 0.0 or dt <= 0.0:
            raise ValueError("duration_s and dt must be positive")
        steps = int(round(duration_s / dt))
        omega = float(omega0)
        theta = float(theta0)
        result = DriveResult(dt=dt, inertia=self.inertia)

        for i in range(steps + 1):
            t = i * dt
            omega_in = float(omega_in_profile(t))
            engagement = min(1.0, max(0.0, float(engagement_profile(t))))
            braking = bool(brake_profile(t))
            t_cap = self.clutch_drive.capacity(engagement)
            t_brake = self.brake.torque() if braking else 0.0
            slip = omega_in - omega

            if abs(slip) <= 1e-9 and t_brake <= t_cap:
                # clutch holds the shaft at input speed; the brake only loads it
                omega = omega_in
                theta += omega * dt
                result.states.append(DriveState(t, omega_in, omega, theta, 0.0,
                                                engagement, braking, t_brake, t_brake, True))
                continue

            direction = 1.0 if (slip if abs(slip) > 1e-9 else omega_in) >= 0.0 else -1.0
            clutch_torque = t_cap * direction
            brake_sign = 1.0 if omega > 0.0 else (-1.0 if omega < 0.0 else 0.0)
            net = clutch_torque - t_brake * brake_sign
            nxt = omega + net / self.inertia * dt
            if direction > 0.0:
                nxt = min(nxt, omega_in)
            else:
                nxt = max(nxt, omega_in)
            if abs(omega) <= 1e-9 and t_brake > 0.0 and abs(net) < 1e-9:
                nxt = 0.0
            if omega * nxt < 0.0 and abs(t_brake) > 0.0 and abs(clutch_torque) <= t_brake:
                nxt = 0.0      # pads stop the shaft, they do not reverse it
            # Static hold: at rest the pads keep the shaft still as long as they
            # can out-torque the clutch -- kinetic friction alone would let the
            # clutch nudge the shaft forward again one step at a time.
            if braking and abs(omega) <= 1e-9 and t_brake >= abs(clutch_torque):
                nxt = 0.0
            omega = nxt
            theta += omega * dt
            result.states.append(DriveState(
                t=t, omega_in=omega_in, omega=omega, theta=theta, slip=omega_in - omega,
                engagement=engagement, braking=braking, clutch_torque=clutch_torque,
                brake_torque=-t_brake * brake_sign, locked=abs(omega_in - omega) <= 1e-9))
        return result