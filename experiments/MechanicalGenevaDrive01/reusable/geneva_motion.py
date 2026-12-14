"""Exact external Geneva indexing kinematics (ideal, no contact solve)."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .geneva_geometry import GenevaSpec


@dataclass(frozen=True)
class GenevaState:
    crank_angle_rad: float
    wheel_angle_rad: float
    phase: str
    slot_angle_rad: float
    index_fraction: float
    output_omega_ratio: float
    cycle_index: int


class GenevaDrive:
    def __init__(self, spec: GenevaSpec) -> None:
        self.spec = spec

    def pin_position(self, theta: float) -> tuple[float, float]:
        r = self.spec.pin_orbit_radius_m
        return (r * math.cos(theta), r * math.sin(theta))

    def _phi(self, local: float) -> float:
        r = self.spec.pin_orbit_radius_m
        d = self.spec.center_distance_m
        phi = math.atan2(r * math.sin(local), r * math.cos(local) - d)
        if phi < 0:
            phi += 2.0 * math.pi
        return phi

    def _phi_rate(self, theta: float) -> float:
        r = self.spec.pin_orbit_radius_m
        d = self.spec.center_distance_m
        den = r * r + d * d - 2.0 * r * d * math.cos(theta)
        return r * (r - d * math.cos(theta)) / den

    def sample(self, theta: float) -> GenevaState:
        two_pi = 2.0 * math.pi
        rev = math.floor((theta + self.spec.crank_half_angle_rad) / two_pi)
        u = theta - math.floor(theta / two_pi) * two_pi
        beta = self.spec.crank_half_angle_rad
        alpha = self.spec.alpha_rad
        delta = self.spec.index_angle_rad
        tol = 1e-9
        if u <= beta + tol:
            local = u
            engage = True
        elif u >= two_pi - beta - tol:
            local = u - two_pi
            engage = True
        else:
            local = None
            engage = False
        if engage:
            rev = round((theta + beta) / two_pi)
            phi = self._phi(local)
            f = (math.pi + alpha - phi) / delta
            f = min(1.0, max(0.0, f))
            wheel = -delta * (rev + f)
            slot = phi
            ratio = self._phi_rate(local)
            phase = "index"
        else:
            f = 1.0
            wheel = -delta * (rev + 1.0)
            slot = math.pi - alpha
            ratio = 0.0
            phase = "dwell"
        return GenevaState(theta, wheel, phase, slot, f, ratio, rev)

    def wheel_at(self, theta: float) -> float:
        return self.sample(theta).wheel_angle_rad

    def output_omega(self, theta: float, omega_in: float) -> float:
        st = self.sample(theta)
        if st.phase != "index":
            return 0.0
        return omega_in * st.output_omega_ratio


def index_period(theta: float, spec: GenevaSpec) -> bool:
    two_pi = 2.0 * math.pi
    u = theta % two_pi
    b = spec.crank_half_angle_rad
    return u <= b or u >= two_pi - b
