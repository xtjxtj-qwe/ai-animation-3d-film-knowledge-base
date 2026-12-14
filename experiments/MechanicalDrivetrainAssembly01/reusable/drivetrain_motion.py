"""Kinematics and the (teaching-grade) dynamics of the whole drivetrain.

The chain is assembled from the earlier modules, not re-derived:

    motor --theta--> UJ (MechanicalUniversalJoint01) --phi--> mid shaft
          --Oldham 1:1--> clutch input --CombinedDrive--> load shaft + brake

So the clutch input speed *ripples*: the universal joint turns constant motor
speed into `omega_in * cos(a) / (1 - sin^2(a) sin^2(theta))`.  When the clutch is
locked the load inherits that ripple; when it slips the torque is the capacity
and the load integrates its own speed.  That composition is the point of this
experiment: every number below comes from the imported modules.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

from experiments.MechanicalClutchBrake01.reusable.clutch_brake_drive import (
    CombinedDrive,
    DriveState,
)
from experiments.MechanicalOldhamCoupling01.reusable.oldham_motion import OldhamCoupling
from experiments.MechanicalUniversalJoint01.reusable.universal_joint_kinematics import (
    UniversalJoint,
)

from .drivetrain_controller import CycleSchedule
from .drivetrain_geometry import DrivetrainSpec


@dataclass(frozen=True)
class DrivetrainState:
    t: float
    theta_motor: float          # motor / input shaft angle
    omega_motor: float
    phi_uj: float               # unwrapped output angle of the joint
    omega_clutch_in: float      # = omega of mid shaft / clutch input
    uj_ratio: float
    theta_load: float           # load shaft angle (clutch output)
    omega_load: float
    slip: float                 # clutch input minus load
    engagement: float
    braking: bool
    locked: bool
    phase: str
    cycle: int

    @property
    def ripple(self) -> float:
        """How far the clutch input deviates from the motor speed, relative."""
        return self.omega_clutch_in / self.omega_motor - 1.0 if self.omega_motor else 0.0


@dataclass
class DrivetrainResult:
    dt: float
    spec: DrivetrainSpec
    schedule: CycleSchedule
    states: list = field(default_factory=list)

    def at(self, t: float) -> DrivetrainState:
        idx = min(len(self.states) - 1, max(0, int(round(t / self.dt))))
        return self.states[idx]

    def window(self, t0: float, t1: float) -> list:
        return [s for s in self.states if t0 <= s.t <= t1]

    def cycle(self, k: int) -> list:
        lo, hi = k * self.schedule.cycle_s, (k + 1) * self.schedule.cycle_s
        return self.window(lo, hi - 1e-12)

    @property
    def cycles(self) -> int:
        return int(self.states[-1].t // self.schedule.cycle_s) if self.states else 0

    @property
    def final_load_angle(self) -> float:
        return self.states[-1].theta_load if self.states else float("nan")


class Drivetrain:
    """Motor + Cardan joint + Oldham + clutch + brake + load, one time base."""

    def __init__(self, spec: DrivetrainSpec | None = None,
                 schedule: CycleSchedule | None = None) -> None:
        self.spec = spec or DrivetrainSpec()
        self.schedule = schedule or CycleSchedule()
        self.uj = UniversalJoint(self.spec.uj)
        self.oldham = OldhamCoupling(self.spec.oldham)
        self.drive = CombinedDrive(self.spec.clutch, self.spec.brake,
                                   inertia_kgm2=self.spec.load_inertia_kgm2)

    # --- the static relations, available without a time base --------------
    def clutch_input_speed(self, omega_motor: float, theta_motor: float) -> float:
        return omega_motor * self.uj.ratio(theta_motor)

    def clutch_input_angle(self, theta_motor: float) -> float:
        return self.uj.phi_unwrapped(theta_motor)

    def oldham_output_angle(self, phi: float) -> float:
        return self.oldham.output_angle(phi)

    def torque_capacity(self, engagement: float = 1.0) -> float:
        return self.drive.clutch_drive.capacity(engagement)

    def brake_torque(self) -> float:
        return self.drive.brake.torque()

    def brake_wins_below(self) -> float:
        """Engagement fraction below which the brake can pull the load down."""
        cap = self.drive.clutch_drive.capacity(1.0)
        return self.brake_torque() / cap if cap > 0.0 else float("inf")

    # --- the time history --------------------------------------------------
    def run(self, duration_s: float, dt: float, motor_profile=None,
            schedule: CycleSchedule | None = None) -> DrivetrainResult:
        schedule = schedule or self.schedule
        motor_profile = motor_profile or (lambda t: 6.0)
        if duration_s <= 0.0 or dt <= 0.0:
            raise ValueError("duration_s and dt must be positive")

        steps = int(round(duration_s / dt))
        # motor angle by trapezoid so a ramped motor profile still works
        omegas = [float(motor_profile(i * dt)) for i in range(steps + 1)]
        thetas = [0.0] * (steps + 1)
        for i in range(1, steps + 1):
            thetas[i] = thetas[i - 1] + 0.5 * (omegas[i - 1] + omegas[i]) * dt

        def index_of(t: float) -> int:
            return min(len(omegas) - 1, max(0, int(round(t / dt))))

        def omega_clutch_in(t: float) -> float:
            i = index_of(t)
            return self.clutch_input_speed(omegas[i], thetas[i])

        combined = self.drive.run(duration_s, dt, omega_clutch_in,
                                  schedule.engagement, schedule.braking)

        result = DrivetrainResult(dt, self.spec, schedule)
        for i, st in enumerate(combined.states):
            theta = thetas[i]
            omega_motor = omegas[i]
            phi = self.uj.phi_unwrapped(theta)
            result.states.append(DrivetrainState(
                t=st.t,
                theta_motor=theta,
                omega_motor=omega_motor,
                phi_uj=phi,
                omega_clutch_in=self.clutch_input_speed(omega_motor, theta),
                uj_ratio=self.uj.ratio(theta),
                theta_load=st.theta,
                omega_load=st.omega,
                slip=st.slip,
                engagement=st.engagement,
                braking=st.braking,
                locked=st.locked,
                phase=schedule.phase_at(st.t),
                cycle=schedule.cycle_index(st.t),
            ))
        return result

    # --- convenience -------------------------------------------------------
    def combined_state(self, t: float, dt: float = 1e-4, motor_profile=None) -> DriveState:
        res = self.run(t, dt, motor_profile)
        return res.states[-1]

    @property
    def summary(self) -> dict:
        return {
            "spec": self.spec.summary,
            "schedule": self.schedule.summary,
            "uj_ratio_min": round(self.uj.min_ratio(), 6),
            "uj_ratio_max": round(self.uj.max_ratio(), 6),
            "oldham_ratio": 1.0,
            "clutch_capacity_nm": round(self.torque_capacity(1.0), 3),
            "brake_torque_nm": round(self.brake_torque(), 3),
            "brake_wins_below_engagement": round(self.brake_wins_below(), 5),
        }