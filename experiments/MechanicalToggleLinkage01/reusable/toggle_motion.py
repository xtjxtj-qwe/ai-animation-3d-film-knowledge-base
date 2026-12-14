"""Two-link toggle kinematics with branch selection at dead centre."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .toggle_geometry import ToggleSpec


@dataclass(frozen=True)
class ToggleState:
    crank_angle_rad: float
    pin: tuple[float, float]
    joint: tuple[float, float]
    input_link: tuple
    output_link: tuple
    clamp_gap_m: float
    mechanical_gain: float
    over_center: bool
    locked: bool
    stop_limited: bool


class ToggleDrive:
    def __init__(self, spec: ToggleSpec, allow_over_center: bool = False) -> None:
        self.spec = spec
        self.allow_over_center = allow_over_center
        self.max_phi = spec.over_center_stop_rad if allow_over_center else 0.0
        self.min_phi = -0.5 if allow_over_center else spec.near_dead_stop_rad

    def pin(self, phi: float) -> tuple[float, float]:
        r = self.spec.crank_radius_m
        return (r * math.sin(phi), self.spec.crank_pivot_y_m - r * math.cos(phi))

    def joint(self, phi: float) -> tuple[float, float]:
        fx, fy = self.spec.fixed_pivot
        sx, sy = self.pin(phi)
        dx, dy = sx - fx, sy - fy
        d = math.hypot(dx, dy)
        a = self.spec.input_link_m
        b = self.spec.output_link_m
        if d <= 0:
            raise ValueError("zero pivot distance")
        u = (a * a - b * b + d * d) / (2.0 * d * d)
        q = a * a / (d * d) - u * u
        if q < -1e-12:
            raise ValueError("links cannot close for this crank angle")
        v = math.sqrt(max(0.0, q))
        if phi < 0:
            v = -v
        jx = fx + u * dx + v * (-dy)
        jy = fy + u * dy + v * dx
        return (jx, jy)

    def gain(self, phi: float) -> float:
        eps = 1e-5
        p0 = self.pin(phi - eps)
        p1 = self.pin(phi + eps)
        j0 = self.joint(phi - eps)
        j1 = self.joint(phi + eps)
        dx_in = abs(p1[0] - p0[0])
        dy_out = abs(j1[1] - j0[1])
        if dy_out < 1e-9:
            return 1e6
        return min(1e6, dx_in / dy_out)

    def sample(self, phi: float) -> ToggleState:
        raw = phi
        phi = min(self.max_phi, max(self.min_phi, phi))
        p = self.pin(phi)
        j = self.joint(phi)
        gap = j[1] - self.spec.clamp_pad_height_m / 2.0 - self.spec.workpiece_top_y_m
        over = phi > 1e-6
        locked = self.allow_over_center and phi >= self.max_phi - 1e-9
        return ToggleState(
            phi, p, j, (self.spec.fixed_pivot, j), (p, j), gap, self.gain(phi),
            over, locked, abs(raw - phi) > 1e-9,
        )
