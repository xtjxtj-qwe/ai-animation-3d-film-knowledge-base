"""Whitworth quick-return kinematics from closed geometry."""

from __future__ import annotations

import math
from dataclasses import dataclass

from .whitworth_geometry import WhitworthSpec


@dataclass(frozen=True)
class WhitworthState:
    crank_angle_rad: float
    lever_angle_rad: float
    lever_end: tuple[float, float]
    slider_x_m: float
    phase: str
    link_angle_rad: float
    pin: tuple[float, float]


class WhitworthDrive:
    def __init__(self, spec: WhitworthSpec) -> None:
        self.spec = spec

    def pin_position(self, theta: float) -> tuple[float, float]:
        r = self.spec.crank_radius_m
        return (r * math.cos(theta), r * math.sin(theta))

    def lever_angle(self, theta: float) -> float:
        px, py = self.pin_position(theta)
        return math.atan2(py - self.spec.pivot_height_m, px)

    def lever_end(self, theta: float) -> tuple[float, float]:
        a = self.lever_angle(theta)
        L = self.spec.lever_length_m
        return (L * math.cos(a), self.spec.pivot_height_m + L * math.sin(a))

    def slider_x(self, theta: float) -> float:
        ex, ey = self.lever_end(theta)
        dy = self.spec.slider_y_m - ey
        c = self.spec.link_length_m
        dx = math.sqrt(max(0.0, c * c - dy * dy))
        if abs(ex) < 1e-12:
            return 0.0
        return ex + math.copysign(dx, ex)

    def phase(self, theta: float) -> str:
        u = theta % (2 * math.pi)
        b = self.spec.beta_rad
        return "return" if b <= u <= math.pi - b else "work"

    def sample(self, theta: float) -> WhitworthState:
        a = self.lever_angle(theta)
        ex, ey = self.lever_end(theta)
        sx = self.slider_x(theta)
        link_ang = math.atan2(self.spec.slider_y_m - ey, sx - ex)
        return WhitworthState(theta, a, (ex, ey), sx, self.phase(theta), link_ang,
                              self.pin_position(theta))

    @property
    def work_arc_rad(self) -> float:
        return math.pi + 2 * self.spec.beta_rad

    @property
    def return_arc_rad(self) -> float:
        return math.pi - 2 * self.spec.beta_rad

    def slider_stroke(self) -> float:
        pts = [self.slider_x(2 * math.pi * i / 720) for i in range(721)]
        return max(pts) - min(pts)
