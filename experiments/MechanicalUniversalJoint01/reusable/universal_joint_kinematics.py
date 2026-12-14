"""Ideal kinematics of a single Cardan universal joint.

Convention: the input yoke's trunnion axis lies in the plane perpendicular to
the input shaft and coincides with +Y at ``theta = 0``.  With that reference,

    tan(phi) = cos(alpha) * tan(theta)
    omega_out / omega_in = cos(alpha) / (1 - sin^2(alpha) * sin^2(theta))

The guard against quadrant errors comes from ``atan2(cos a * sin t, cos t)``,
which returns the correct branch for every theta instead of only (-pi/2, pi/2).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from .universal_joint_geometry import UJSpec


@dataclass(frozen=True)
class UJState:
    theta_in_rad: float
    phi_out_rad: float
    phi_out_unwrapped_rad: float
    ratio: float
    alpha_rad: float


class UniversalJoint:
    """Single joint; all angles are radians, ``theta`` may be any real value."""

    def __init__(self, spec: UJSpec) -> None:
        self.spec = spec
        self._cos_a = math.cos(spec.angle_rad)
        self._sin_a_sq = math.sin(spec.angle_rad) ** 2

    def ratio(self, theta: float) -> float:
        den = 1.0 - self._sin_a_sq * math.sin(theta) ** 2
        return self._cos_a / den

    def phi_raw(self, theta: float) -> float:
        """Output angle in (-pi, pi], correct quadrant via atan2."""
        return math.atan2(self._cos_a * math.sin(theta), math.cos(theta))

    def phi_unwrapped(self, theta: float) -> float:
        """Continuous output angle.

        The joint maps one input revolution onto one output revolution, so the
        unwrapped output is ``theta`` plus a bounded periodic error.  Writing it
        as ``theta + wrap(phi_raw - theta)`` keeps the branch continuous for
        every theta instead of adding whole turns at a fixed boundary.
        """
        err = self.phi_raw(theta) - theta
        err = (err + math.pi) % (2.0 * math.pi) - math.pi
        return theta + err

    def sample(self, theta: float) -> UJState:
        return UJState(theta, self.phi_raw(theta), self.phi_unwrapped(theta),
                       self.ratio(theta), self.spec.angle_rad)

    def numeric_ratio(self, theta: float, h: float = 1e-7) -> float:
        return (self.phi_unwrapped(theta + h) - self.phi_unwrapped(theta - h)) / (2.0 * h)

    def max_ratio(self) -> float:
        return 1.0 / self._cos_a

    def min_ratio(self) -> float:
        return self._cos_a

    def fluctuation(self) -> float:
        """(max - min) / mean of the instantaneous ratio over one turn."""
        return self.max_ratio() - self.min_ratio()

    def average_ratio(self, samples: int = 4096) -> float:
        """Mean ratio sampled uniformly in theta; converges to 1 for any alpha."""
        total = sum(self.ratio(2.0 * math.pi * i / samples) for i in range(samples))
        return total / samples

    def output_turns(self, theta: float) -> float:
        """Unwrapped output angle divided by 2*pi -- must equal theta/2pi."""
        return self.phi_unwrapped(theta) / (2.0 * math.pi)