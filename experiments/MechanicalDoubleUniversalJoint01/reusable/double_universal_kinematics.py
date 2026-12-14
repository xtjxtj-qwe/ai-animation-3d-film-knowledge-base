"""Kinematics of the double Cardan joint.

Two single joints in series with one intermediate shaft.  Each joint obeys
``tan(phi) = cos(angle) * tan(input)``; the intermediate shaft carries the two
yokes, and ``phase_rad`` (psi) is the clocking between them.

For joint A (input theta, intermediate phi_mid, angle a)::

    tan(phi_mid) = cos(a) * tan(theta)

For joint B, expressing the perpendicularity of its two trunnions gives::

    cos(b) * cos(s) * cos(phi_out) + sin(s) * sin(phi_out) = 0,
    s = phi_mid + psi

so ``phi_out = atan2(-cos(b) * cos(s), sin(s))`` and, differentiating::

    d(phi_out)/d(phi_mid) = cos(b) / (1 - sin^2(b) * cos^2(s))

which is the single-joint law with ``s`` in place of ``theta``.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from .double_universal_geometry import DoubleUJSpec, trunnion_axes, unit, dot, wrap


@dataclass(frozen=True)
class DoubleUJState:
    theta_rad: float
    phi_mid_rad: float
    phi_mid_unwrapped_rad: float
    mid_ratio: float
    phi_out_rad: float
    phi_out_unwrapped_rad: float
    out_ratio: float
    phase_rad: float


class DoubleUniversalJoint:
    """Ideal rigid-body model of a two-joint Cardan chain."""

    def __init__(self, spec: DoubleUJSpec | None = None) -> None:
        self.spec = spec or DoubleUJSpec()
        self._cos_a = math.cos(self.spec.angle_a_rad)
        self._cos_b = math.cos(self.spec.angle_b_rad)
        self._sin2_a = math.sin(self.spec.angle_a_rad) ** 2
        self._sin2_b = math.sin(self.spec.angle_b_rad) ** 2

    # --- joint A ----------------------------------------------------------
    def phi_mid_raw(self, theta: float) -> float:
        return math.atan2(self._cos_a * math.sin(theta), math.cos(theta))

    def phi_mid_unwrapped(self, theta: float) -> float:
        return theta + wrap(self.phi_mid_raw(theta) - theta)

    def mid_ratio(self, theta: float) -> float:
        return self._cos_a / (1.0 - self._sin2_a * math.sin(theta) ** 2)

    # --- joint B ----------------------------------------------------------
    def s_of_theta(self, theta: float) -> float:
        return self.phi_mid_unwrapped(theta) + self.spec.phase_rad

    def phi_out_raw(self, theta: float) -> float:
        s = self.s_of_theta(theta)
        return math.atan2(-self._cos_b * math.cos(s), math.sin(s))

    def phi_out_unwrapped(self, theta: float) -> float:
        s = self.s_of_theta(theta)
        return s + wrap(self.phi_out_raw(theta) - s)

    def out_local_ratio(self, theta: float) -> float:
        s = self.s_of_theta(theta)
        return self._cos_b / (1.0 - self._sin2_b * math.cos(s) ** 2)

    def ratio(self, theta: float) -> float:
        return self.mid_ratio(theta) * self.out_local_ratio(theta)

    def total_phase_offset(self) -> float:
        """Constant offset ``phi_out - theta`` for the in-phase equal-angle case."""
        theta = 0.0
        return wrap(self.phi_out_unwrapped(theta) - theta)

    # --- sampling ---------------------------------------------------------
    def sample(self, theta: float) -> DoubleUJState:
        return DoubleUJState(
            theta_rad=theta,
            phi_mid_rad=self.phi_mid_raw(theta),
            phi_mid_unwrapped_rad=self.phi_mid_unwrapped(theta),
            mid_ratio=self.mid_ratio(theta),
            phi_out_rad=self.phi_out_raw(theta),
            phi_out_unwrapped_rad=self.phi_out_unwrapped(theta),
            out_ratio=self.ratio(theta),
            phase_rad=self.spec.phase_rad,
        )

    def numeric_ratio(self, theta: float, h: float = 1e-6) -> float:
        return (self.phi_out_unwrapped(theta + h) - self.phi_out_unwrapped(theta - h)) / (2.0 * h)

    def numeric_mid_ratio(self, theta: float, h: float = 1e-6) -> float:
        return (self.phi_mid_unwrapped(theta + h) - self.phi_mid_unwrapped(theta - h)) / (2.0 * h)

    # --- aggregate measures ----------------------------------------------
    def ratio_scan(self, turns: float = 1.0, samples: int = 720) -> dict:
        lo, hi = float("inf"), float("-inf")
        span = turns * 2.0 * math.pi
        for i in range(samples):
            r = self.ratio(span * i / samples)
            lo, hi = min(lo, r), max(hi, r)
        return {"ratio_min": lo, "ratio_max": hi, "fluctuation": hi - lo}

    def output_uniformity_error(self, samples: int = 1440, turns: float = 2.0) -> float:
        """Max |d(phi_out)/d(theta) - 1| over the scan; zero for a true CV joint."""
        span = turns * 2.0 * math.pi
        worst = 0.0
        for i in range(samples):
            worst = max(worst, abs(self.ratio(span * i / samples) - 1.0))
        return worst

    def output_offset_spread(self, samples: int = 720, turns: float = 1.0) -> float:
        """Spread of ``phi_out - theta``; zero means "same angular position"."""
        span = turns * 2.0 * math.pi
        values = [wrap(self.phi_out_unwrapped(span * i / samples) - span * i / samples)
                  for i in range(samples)]
        return max(values) - min(values)

    def trunnion_axes(self, theta: float) -> dict:
        state = self.sample(theta)
        return trunnion_axes(self.spec, theta, state.phi_mid_unwrapped_rad, state.phi_out_unwrapped_rad)

    def perpendicularity_errors(self, theta: float) -> dict:
        axes = self.trunnion_axes(theta)
        return {
            "joint_a": abs(dot(axes["a1"], axes["b1"])),
            "joint_b": abs(dot(axes["a2"], axes["b2"])),
            "b1_a2_phase": math.degrees(math.acos(max(-1.0, min(1.0,
                abs(dot(axes["b1"], axes["a2"])))))),
            "unit": max(abs(sum(c * c for c in axes[k]) - 1.0) for k in axes),
        }