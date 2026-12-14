"""Torque and the (deliberately simple) engagement dynamics of a clutch.

Two layers, and the report must keep them apart:

1. **Ideal capacity** -- ``T = z * mu * F * r_mean``.  This is algebra, no
   dynamics.  Everything about "how much torque can it hold" lives here.
2. **Teaching-grade engagement** -- a one-degree-of-freedom Coulomb slip model
   with a speed-controlled prime mover.  It answers "does the driven side catch
   up, and how long does it take", nothing more.  It is *not* a validated
   friction-dynamics simulation: no stick-slip, no thermal fade, no pressure
   build-up curve, no torsional elasticity.

The model is honest about its own assumption: the input side is held at the
commanded speed by the prime mover, so only the driven side is integrated.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

from .clutch_geometry import ClutchSpec


@dataclass(frozen=True)
class ClutchState:
    t: float
    omega_in: float
    omega_out: float
    slip: float
    engagement: float
    torque: float
    locked: bool
    slip_power: float


@dataclass
class ClutchResult:
    spec: ClutchSpec
    dt: float
    states: list = field(default_factory=list)

    @property
    def time_to_lock_s(self) -> float:
        for s in self.states:
            if s.locked and s.t > 0.0:
                return s.t
        return float("nan")

    @property
    def slip_energy_j(self) -> float:
        return sum(s.slip_power * self.dt for s in self.states)

    @property
    def peak_slip_rad_s(self) -> float:
        return max((abs(s.slip) for s in self.states), default=0.0)

    @property
    def final_slip(self) -> float:
        return self.states[-1].slip if self.states else float("nan")

    def sample_times(self, count: int) -> list:
        if not self.states:
            return []
        step = max(1, len(self.states) // count)
        return [(i, self.states[i]) for i in range(0, len(self.states), step)]


class ClutchDrive:
    """Speed-controlled prime mover + one lumped driven inertia."""

    def __init__(self, spec: ClutchSpec | None = None) -> None:
        self.spec = spec or ClutchSpec()

    # --- capacity helpers used by tests and by upper layers ---------------
    def capacity(self, engagement: float = 1.0, mu: float | None = None,
                 force_n: float | None = None, uniform_pressure: bool = False) -> float:
        if not 0.0 <= engagement <= 1.0:
            raise ValueError("engagement must be in [0, 1]")
        return engagement * self.spec.capacity(mu=mu, force_n=force_n,
                                               uniform_pressure=uniform_pressure)

    def capacity_slope(self, variable: str) -> float:
        """Sensitivity of the ideal capacity to one parameter.

        ``mu`` -> z*F*r_mean, ``force`` -> z*mu*r_mean, ``r_outer`` -> the
        analytic derivative of r_mean, so tests can check monotonicity without
        finite differences.
        """
        s = self.spec
        z = s.friction_faces
        if variable == "mu":
            return z * s.clamp_force_n * s.r_mean_uniform_wear
        if variable == "force":
            return z * s.mu * s.r_mean_uniform_wear
        if variable == "r_outer":
            return z * s.mu * s.clamp_force_n * 0.5
        raise ValueError("variable must be 'mu', 'force' or 'r_outer'")

    # --- the one-DOF teaching model ---------------------------------------
    def run(self, duration_s: float, dt: float, omega_in_profile, engagement_profile,
            omega_out0: float = 0.0, load_torque_nm: float = 0.0) -> ClutchResult:
        """Integrate the driven side.

        ``omega_in_profile(t)`` and ``engagement_profile(t)`` are callables
        returning rad/s and a value in [0, 1]; both are whatever the caller
        wants (ramp, step, schedule).  ``load_torque_nm`` is a constant drag on
        the driven side, always opposing its rotation.
        """
        if duration_s <= 0.0 or dt <= 0.0:
            raise ValueError("duration_s and dt must be positive")
        steps = int(round(duration_s / dt))
        omega_out = float(omega_out0)
        result = ClutchResult(self.spec, dt)

        for i in range(steps + 1):
            t = i * dt
            omega_in = float(omega_in_profile(t))
            engagement = min(1.0, max(0.0, float(engagement_profile(t))))
            cap = self.capacity(engagement)
            slip = omega_in - omega_out

            if abs(slip) <= 1e-9:
                omega_out = omega_in
                torque = -load_torque_nm if omega_in > 0.0 else 0.0
                locked = True
                slip_power = 0.0
            else:
                direction = 1.0 if slip > 0.0 else -1.0
                torque = cap * direction
                # driven side: friction torque minus the constant drag
                drag = load_torque_nm * (1.0 if omega_out > 0.0 else -1.0)
                alpha = (torque - drag) / self.spec.output_inertia_kgm2
                next_out = omega_out + alpha * dt
                # never overshoot through the lock point in one step
                if direction > 0.0:
                    next_out = min(next_out, omega_in)
                else:
                    next_out = max(next_out, omega_in)
                if abs(next_out - omega_in) <= 1e-9:
                    next_out = omega_in
                omega_out = next_out
                locked = abs(omega_in - omega_out) <= 1e-9
                slip_power = abs(torque) * abs(slip)

            result.states.append(ClutchState(
                t=t, omega_in=omega_in, omega_out=omega_out,
                slip=omega_in - omega_out, engagement=engagement,
                torque=torque, locked=locked, slip_power=slip_power))
        return result

    def lock_time_estimate(self, omega0_slip: float, engagement: float = 1.0) -> float:
        """Rough time to synchronise at constant capacity: I*dw / T."""
        cap = self.capacity(engagement)
        if cap <= 0.0:
            return math.inf
        return self.spec.output_inertia_kgm2 * abs(omega0_slip) / cap