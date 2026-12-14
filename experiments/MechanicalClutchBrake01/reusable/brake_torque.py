"""Brake torque and the stopping history (again: ideal algebra + teaching run).

Layer 1 -- ``T = z * mu * F * r_eff``: static capacity, no dynamics.
Layer 2 -- a one-degree-of-freedom deceleration run with a clamp-force schedule.
It answers "how long does it take to stop, how far does it turn, how much energy
goes into heat", assuming a constant Coulomb torque while the pads are applied
and **no torque at all once they are released**.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

from .brake_geometry import BrakeSpec


@dataclass(frozen=True)
class BrakeState:
    t: float
    omega: float
    applied: bool
    torque: float
    power: float


@dataclass
class BrakeResult:
    spec: BrakeSpec
    dt: float
    states: list = field(default_factory=list)

    @property
    def stop_time_s(self) -> float:
        for s in self.states:
            if s.applied and abs(s.omega) <= 1e-9:
                return s.t
        return float("nan")

    @property
    def stopping_angle_rad(self) -> float:
        """Trapezoidal integral of the speed -- O(dt^2) accurate."""
        total = 0.0
        for a, b in zip(self.states, self.states[1:]):
            total += 0.5 * (a.omega + b.omega) * self.dt
        return total

    @property
    def heat_j(self) -> float:
        """Trapezoidal integral of friction power."""
        total = 0.0
        for a, b in zip(self.states, self.states[1:]):
            total += 0.5 * (a.power + b.power) * self.dt
        return total

    @property
    def final_omega(self) -> float:
        return self.states[-1].omega if self.states else float("nan")

    @property
    def speed_never_increases(self) -> bool:
        return all(b.omega <= a.omega + 1e-9 for a, b in zip(self.states, self.states[1:]))


class BrakeDrive:
    def __init__(self, spec: BrakeSpec | None = None) -> None:
        self.spec = spec or BrakeSpec()

    def torque(self, clamp_fraction: float = 1.0, mu: float | None = None,
               force_n: float | None = None, uniform_pressure: bool = False) -> float:
        if not 0.0 <= clamp_fraction <= 1.0:
            raise ValueError("clamp_fraction must be in [0, 1]")
        return clamp_fraction * self.spec.torque(mu=mu, force_n=force_n,
                                                 uniform_pressure=uniform_pressure)

    def stop_time_ideal(self, omega0: float, clamp_fraction: float = 1.0) -> float:
        """t = I * omega0 / T for a constant torque."""
        t = self.torque(clamp_fraction)
        if t <= 0.0:
            return math.inf
        return self.spec.disc_inertia_kgm2 * abs(omega0) / t

    def stop_angle_ideal(self, omega0: float, clamp_fraction: float = 1.0) -> float:
        t = self.stop_time_ideal(omega0, clamp_fraction)
        return 0.5 * abs(omega0) * t if math.isfinite(t) else math.inf

    def run(self, duration_s: float, dt: float, omega0: float, applied_profile,
            driven_torque_nm: float = 0.0) -> BrakeResult:
        """Integrate one spinning disc; ``applied_profile(t) -> bool``.

        ``driven_torque_nm`` is an optional constant drive torque (as if the
        clutch were still engaged); it is applied only while the disc spins.
        """
        if duration_s <= 0.0 or dt <= 0.0:
            raise ValueError("duration_s and dt must be positive")
        steps = int(round(duration_s / dt))
        omega = float(omega0)
        result = BrakeResult(self.spec, dt)

        for i in range(steps + 1):
            t = i * dt
            applied = bool(applied_profile(t))
            if applied and abs(omega) > 1e-9:
                direction = 1.0 if omega > 0.0 else -1.0
                torque = -self.spec.torque() * direction
                alpha = (torque + driven_torque_nm) / self.spec.disc_inertia_kgm2
                nxt = omega + alpha * dt
                # do not let the pad torque reverse the disc
                if direction > 0.0:
                    nxt = max(nxt, 0.0)
                else:
                    nxt = min(nxt, 0.0)
                omega = nxt
                power = abs(torque) * abs(omega)
            else:
                torque = 0.0
                if abs(omega) > 0.0:
                    alpha = driven_torque_nm / self.spec.disc_inertia_kgm2
                    omega += alpha * dt
                power = 0.0
            result.states.append(BrakeState(t=t, omega=omega, applied=applied,
                                            torque=torque, power=power))
        return result