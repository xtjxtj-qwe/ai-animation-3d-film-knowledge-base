"""Cam motion laws for a radial cam with a translating follower.

Pure Python, no Blender dependency.  Angles in the public API are degrees;
derivatives are per radian, so velocity and acceleration can be formed with
the angular velocity in rad/s:

    v = omega * ds/dtheta
    a = omega^2 * d2s/dtheta^2

The default cycle is the one used by MechanicalCamFollower01:
0-90 deg rise, 90-150 deg high dwell, 150-270 deg return,
270-360 deg low dwell.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List

CYCLE_DEG = 360.0


@dataclass(frozen=True)
class PhaseConfig:
    """Angular boundaries of a full cam cycle, in degrees.

    The phase order is fixed: low dwell -> rise -> high dwell -> return ->
    low dwell.  ``cycle_deg`` is normally 360.
    """

    cycle_deg: float = 360.0
    rise_start_deg: float = 0.0
    rise_end_deg: float = 90.0
    high_dwell_end_deg: float = 150.0
    return_end_deg: float = 270.0

    def __post_init__(self) -> None:
        if not (0.0 <= self.rise_start_deg < self.rise_end_deg
                < self.high_dwell_end_deg < self.return_end_deg
                <= self.cycle_deg):
            raise ValueError("phase boundaries must be strictly increasing within the cycle")


DEFAULT_PHASES = PhaseConfig()


@dataclass(frozen=True)
class MotionSample:
    """One motion sample at a given cam angle."""

    theta_deg: float
    theta_mod_deg: float
    phase: str
    s_m: float
    ds_dtheta_m_per_rad: float
    d2s_dtheta2_m_per_rad2: float
    v_m_s: float
    a_m_s2: float
    omega_rad_s: float

    def as_dict(self) -> dict:
        return {
            "theta_deg": self.theta_deg,
            "theta_mod_deg": self.theta_mod_deg,
            "phase": self.phase,
            "s_m": self.s_m,
            "ds_dtheta_m_per_rad": self.ds_dtheta_m_per_rad,
            "d2s_dtheta2_m_per_rad2": self.d2s_dtheta2_m_per_rad2,
            "v_m_s": self.v_m_s,
            "a_m_s2": self.a_m_s2,
            "omega_rad_s": self.omega_rad_s,
        }


class CamMotion:
    """Evaluate a rise/dwell/return/dwell cam motion law.

    Parameters
    ----------
    law:
        ``"345"`` (3-4-5 polynomial, default) or ``"harmonic"``.
    lift_m:
        Maximum follower lift ``h`` in metres.
    omega_rad_s:
        Cam angular velocity in rad/s.  Use ``pi`` for 0.5 rev/s.
    phases:
        Optional non-default phase boundaries.
    """

    LAW_ALIASES = {
        "345": "345",
        "3-4-5": "345",
        "polynomial": "345",
        "harmonic": "harmonic",
        "shm": "harmonic",
    }

    def __init__(
        self,
        law: str = "345",
        lift_m: float = 1.0,
        omega_rad_s: float = math.pi,
        phases: PhaseConfig | None = None,
    ) -> None:
        key = str(law).strip().lower()
        if key not in self.LAW_ALIASES:
            raise ValueError("law must be '345'/'3-4-5' or 'harmonic'")
        self.law = self.LAW_ALIASES[key]
        if lift_m <= 0.0:
            raise ValueError("lift_m must be positive")
        self.lift_m = float(lift_m)
        self.omega_rad_s = float(omega_rad_s)
        self.phases = phases or DEFAULT_PHASES

    # ------------------------------------------------------------------
    # phase helpers
    # ------------------------------------------------------------------
    def _phase_angle(self, theta_deg: float) -> float:
        """Return a phase angle in [0, cycle]; exact cycle end stays at cycle."""
        cycle = self.phases.cycle_deg
        t = float(theta_deg) % cycle
        # A positive full turn is the end of the low dwell, not the rise start.
        if t < 1e-12 and theta_deg > 0.0:
            return cycle
        return t

    def phase_at(self, theta_deg: float) -> str:
        t = self._phase_angle(theta_deg)
        p = self.phases
        if t < p.rise_start_deg:
            return "dwell_low"
        if t < p.rise_end_deg:
            return "rise"
        if t < p.high_dwell_end_deg:
            return "dwell_high"
        if t < p.return_end_deg:
            return "return"
        return "dwell_low"

    # ------------------------------------------------------------------
    # polynomial pieces
    # ------------------------------------------------------------------
    @staticmethod
    def _p345(u: float) -> float:
        return 10.0 * u ** 3 - 15.0 * u ** 4 + 6.0 * u ** 5

    @staticmethod
    def _dp345(u: float) -> float:
        return 30.0 * u ** 2 - 60.0 * u ** 3 + 30.0 * u ** 4

    @staticmethod
    def _d2p345(u: float) -> float:
        return 60.0 * u - 180.0 * u ** 2 + 120.0 * u ** 3

    def _rise_345(self, angle_deg: float, beta_rad: float) -> tuple[float, float, float]:
        u = math.radians(angle_deg) / beta_rad
        return (
            self.lift_m * self._p345(u),
            self.lift_m / beta_rad * self._dp345(u),
            self.lift_m / (beta_rad ** 2) * self._d2p345(u),
        )

    def _return_345(self, angle_deg: float, beta_rad: float) -> tuple[float, float, float]:
        u = math.radians(angle_deg) / beta_rad
        return (
            self.lift_m * (1.0 - self._p345(u)),
            -self.lift_m / beta_rad * self._dp345(u),
            -self.lift_m / (beta_rad ** 2) * self._d2p345(u),
        )

    def _rise_harmonic(self, angle_deg: float, beta_rad: float) -> tuple[float, float, float]:
        u = math.radians(angle_deg) / beta_rad
        return (
            0.5 * self.lift_m * (1.0 - math.cos(math.pi * u)),
            0.5 * self.lift_m * (math.pi / beta_rad) * math.sin(math.pi * u),
            0.5 * self.lift_m * (math.pi / beta_rad) ** 2 * math.cos(math.pi * u),
        )

    def _return_harmonic(self, angle_deg: float, beta_rad: float) -> tuple[float, float, float]:
        u = math.radians(angle_deg) / beta_rad
        return (
            0.5 * self.lift_m * (1.0 + math.cos(math.pi * u)),
            -0.5 * self.lift_m * (math.pi / beta_rad) * math.sin(math.pi * u),
            -0.5 * self.lift_m * (math.pi / beta_rad) ** 2 * math.cos(math.pi * u),
        )

    # ------------------------------------------------------------------
    # public sampling
    # ------------------------------------------------------------------
    def sample(self, theta_deg: float) -> MotionSample:
        theta = float(theta_deg)
        t = self._phase_angle(theta)
        p = self.phases

        s = ds = d2s = 0.0
        phase = "dwell_low"

        if t < p.rise_start_deg:
            phase = "dwell_low"
        elif t < p.rise_end_deg:
            phase = "rise"
            local = t - p.rise_start_deg
            beta = math.radians(p.rise_end_deg - p.rise_start_deg)
            if self.law == "345":
                s, ds, d2s = self._rise_345(local, beta)
            else:
                s, ds, d2s = self._rise_harmonic(local, beta)
        elif t < p.high_dwell_end_deg:
            phase = "dwell_high"
            s = self.lift_m
        elif t < p.return_end_deg:
            phase = "return"
            beta = math.radians(p.return_end_deg - p.high_dwell_end_deg)
            local = t - p.high_dwell_end_deg
            if self.law == "345":
                s, ds, d2s = self._return_345(local, beta)
            else:
                s, ds, d2s = self._return_harmonic(local, beta)
        else:
            phase = "dwell_low"

        return MotionSample(
            theta_deg=theta,
            theta_mod_deg=theta % p.cycle_deg,
            phase=phase,
            s_m=s,
            ds_dtheta_m_per_rad=ds,
            d2s_dtheta2_m_per_rad2=d2s,
            v_m_s=self.omega_rad_s * ds,
            a_m_s2=self.omega_rad_s ** 2 * d2s,
            omega_rad_s=self.omega_rad_s,
        )

    def sample_cycle(self, step_deg: float = 1.0) -> List[MotionSample]:
        """Sample from 0 through one full turn, inclusive.

        ``step_deg`` must be positive.  The final 360 deg sample is always
        included even when the step does not divide 360 exactly.
        """
        if step_deg <= 0.0:
            raise ValueError("step_deg must be positive")
        count = int(round(self.phases.cycle_deg / step_deg))
        angles = [step_deg * i for i in range(count + 1)]
        if abs(angles[-1] - self.phases.cycle_deg) > 1e-9:
            angles.append(self.phases.cycle_deg)
        return [self.sample(a) for a in angles]
