"""Motion of the Oldham coupling.

The ideal Oldham coupling is a constant-velocity joint: the output turns at
exactly the input speed, in the same direction, for any offset.  What moves
non-uniformly is the **disc centre**, which orbits at twice the shaft
frequency, and the tongues, which slide sinusoidally in the two slots.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from .oldham_geometry import (
    OldhamSpec,
    apply2,
    disc_centre,
    rot2,
    slide_in_input_slot,
    slide_in_output_slot,
    slot_direction,
    cross_slot_direction,
)


@dataclass(frozen=True)
class OldhamState:
    theta_rad: float
    centre_xy: tuple
    disc_twist_rad: float
    slide_input_m: float
    slide_output_m: float
    ratio: float
    orbit_radius_m: float


class OldhamCoupling:
    """Ideal rigid-body model; ``theta`` is the input shaft angle."""

    def __init__(self, spec: OldhamSpec | None = None) -> None:
        self.spec = spec or OldhamSpec()

    # --- the one and only kinematic law ----------------------------------
    def output_angle(self, theta: float) -> float:
        """Output angle: identical to the input, same direction."""
        return theta

    def output_ratio(self, theta: float) -> float:
        return 1.0

    def disc_twist(self, theta: float) -> float:
        """The disc turns with the shafts; only its centre moves off-axis."""
        return theta

    def centre(self, theta: float) -> tuple:
        return disc_centre(self.spec, theta)

    def slide_input(self, theta: float) -> float:
        return slide_in_input_slot(self.spec, theta)

    def slide_output(self, theta: float) -> float:
        return slide_in_output_slot(self.spec, theta)

    def slide_speed_input(self, theta: float) -> float:
        """d(slide)/d(theta) in the input slot."""
        return -self.spec.offset_m * math.sin(theta)

    def slide_speed_output(self, theta: float) -> float:
        """d(slide)/d(theta) in the output slot (same convention as the slide)."""
        return self.spec.offset_m * math.cos(theta)

    # --- consistency checks used by the validator ------------------------
    def slot_residual(self, theta: float) -> dict:
        """How far the disc centre sits off each slot line (must be zero)."""
        cx, cy = self.centre(theta)
        ux, uy = slot_direction(theta)
        ox, oy = self.spec.input_axis_xy
        # Cross product of (C - O1) with the slot direction.
        res_in = (cx - ox) * uy - (cy - oy) * ux

        vx, vy = cross_slot_direction(theta)
        px, py = self.spec.output_axis_xy
        res_out = (cx - px) * vy - (cy - py) * vx
        return {"input_slot_m": res_in, "output_slot_m": res_out}

    def tongue_perpendicularity(self, theta: float) -> float:
        """Dot product of the two tongue directions (must be zero)."""
        ux, uy = slot_direction(theta)
        vx, vy = cross_slot_direction(theta)
        return ux * vx + uy * vy

    def measures(self, samples: int = 720, turns: float = 1.0) -> dict:
        """Aggregate numbers over ``turns`` input revolutions."""
        span = turns * 2.0 * math.pi
        radii, centres = [], []
        for i in range(samples):
            t = span * i / samples
            c = self.centre(t)
            centres.append(c)
            radii.append(math.hypot(*c))
        slides_a = [self.slide_input(span * i / samples) for i in range(samples)]
        slides_b = [self.slide_output(span * i / samples) for i in range(samples)]
        speeds = [abs(self.slide_speed_input(span * i / samples)) for i in range(samples)]
        return {
            "orbit_radius_measured_m": max(radii),
            "orbit_radius_expected_m": self.spec.orbit_radius_m,
            "centre_max_abs_m": max(max(abs(c[0]), abs(c[1])) for c in centres),
            "slide_input_amplitude_m": max(abs(v) for v in slides_a),
            "slide_output_amplitude_m": max(abs(v) for v in slides_b),
            "peak_slide_speed_m_per_rad": max(speeds),
            "centre_return_period_rad": self._centre_period(),
        }

    def _centre_period(self) -> float:
        """Smallest dtheta with C(theta+dtheta) == C(theta): pi, not 2*pi."""
        c0 = self.centre(0.0)
        for k in range(1, 721):
            d = math.pi * k / 720.0
            c = self.centre(d)
            if math.hypot(c[0] - c0[0], c[1] - c0[1]) < 1e-9:
                return d
        return float("nan")

    def numeric_output_ratio(self, theta: float, h: float = 1e-6) -> float:
        return (self.output_angle(theta + h) - self.output_angle(theta - h)) / (2.0 * h)

    def sample(self, theta: float) -> OldhamState:
        return OldhamState(
            theta_rad=theta,
            centre_xy=self.centre(theta),
            disc_twist_rad=self.disc_twist(theta),
            slide_input_m=self.slide_input(theta),
            slide_output_m=self.slide_output(theta),
            ratio=self.output_ratio(theta),
            orbit_radius_m=self.spec.orbit_radius_m,
        )

    # --- placed geometry, for renderers --------------------------------
    def disc_frame(self, theta: float) -> dict:
        """Where the disc and its two tongues sit, in world XY.

        ``tongue_a`` runs along the input slot, ``tongue_b`` along the output
        slot; both are diameters of the disc, so their half length is
        ``disc_radius_m``.
        """
        cx, cy = self.centre(theta)
        ux, uy = slot_direction(theta)
        vx, vy = cross_slot_direction(theta)
        r = self.spec.disc_radius_m
        return {
            "centre": (cx, cy),
            "tongue_a": ((cx - r * ux, cy - r * uy), (cx + r * ux, cy + r * uy)),
            "tongue_b": ((cx - r * vx, cy - r * vy), (cx + r * vx, cy + r * vy)),
            "twist_rad": self.disc_twist(theta),
        }