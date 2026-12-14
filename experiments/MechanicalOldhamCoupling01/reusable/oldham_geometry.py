"""Geometry of an Oldham (double-slider) coupling.

Two parallel shafts with offset ``e`` (distance between the two axes), joined by
a floating disc that carries two perpendicular tongues.  Each tongue rides in a
diametral slot in one of the half-couplings.

World frame: both axes are parallel to ``+Z`` (the coupling transmits rotation
about Z), input shaft axis at ``(-e/2, 0)``, output shaft axis at ``(+e/2, 0)``,
so the mid-point of the two axes is the origin.  All lengths in metres.

Geometric facts that everything else follows from (derivation in
``knowledge/KINEMATICS.md``):

* the disc centre ``C`` runs on a circle of radius ``e/2`` about the origin,
  at **twice** the shaft frequency;
* the disc itself turns at exactly the shaft frequency;
* each tongue slides +-e inside its slot, peak sliding speed ``e * omega``.
"""

from __future__ import annotations

import math
from dataclasses import dataclass


@dataclass(frozen=True)
class OldhamSpec:
    offset_m: float = 0.005
    disc_radius_m: float = 0.044
    disc_thickness_m: float = 0.009
    tongue_width_m: float = 0.013
    tongue_thickness_m: float = 0.005
    jaw_radius_m: float = 0.058
    jaw_thickness_m: float = 0.012
    slot_clearance_m: float = 0.0008
    shaft_radius_m: float = 0.013
    shaft_length_m: float = 0.105

    def __post_init__(self) -> None:
        if self.offset_m < 0.0:
            raise ValueError("offset_m must be non-negative")
        for name in ("disc_radius_m", "disc_thickness_m", "tongue_width_m",
                     "tongue_thickness_m", "jaw_radius_m", "jaw_thickness_m",
                     "slot_clearance_m", "shaft_radius_m", "shaft_length_m"):
            if getattr(self, name) <= 0:
                raise ValueError(f"{name} must be positive")
        if self.tongue_width_m >= 2.0 * self.disc_radius_m:
            raise ValueError("tongue wider than the disc")
        if self.disc_radius_m > self.jaw_radius_m:
            raise ValueError("disc must not overhang the jaw")
        # The tongue is a diameter of the disc; when the disc sits at maximum
        # offset (|C - O| = e) its far end reaches e + disc_radius from the axis.
        if self.jaw_radius_m < self.offset_m + self.disc_radius_m - 1e-12:
            raise ValueError("jaw too small: the tongue would run past the jaw rim")
        if self.slot_clearance_m <= 0.0:
            raise ValueError("slot clearance must be positive")

    # --- derived dimensions ----------------------------------------------
    @property
    def slot_width_m(self) -> float:
        """Width of the slot cut in each jaw: tongue plus clearance."""
        return self.tongue_width_m + 2.0 * self.slot_clearance_m

    @property
    def required_slot_length_m(self) -> float:
        """Slot must let the tongue travel +-e, and hold the whole tongue."""
        return 2.0 * (self.offset_m + self.disc_radius_m)

    @property
    def orbit_radius_m(self) -> float:
        """Radius of the disc-centre circle = half the shaft offset."""
        return 0.5 * self.offset_m

    @property
    def input_axis_xy(self) -> tuple:
        return (-0.5 * self.offset_m, 0.0)

    @property
    def output_axis_xy(self) -> tuple:
        return (0.5 * self.offset_m, 0.0)

    @property
    def axis_offset_m(self) -> float:
        ox, oy = self.input_axis_xy
        px, py = self.output_axis_xy
        return math.hypot(px - ox, py - oy)

    @property
    def is_collinear(self) -> bool:
        return self.offset_m < 1e-12

    @property
    def kinematic_summary(self) -> dict:
        return {
            "offset_m": self.offset_m,
            "orbit_radius_m": self.orbit_radius_m,
            "orbit_frequency_ratio": 2.0,
            "speed_ratio": 1.0,
            "slide_amplitude_m": self.offset_m,
            "peak_slide_speed_m_per_rad": self.offset_m,
            "slot_width_m": self.slot_width_m,
            "required_slot_length_m": self.required_slot_length_m,
        }


def rot2(angle: float) -> tuple:
    c, s = math.cos(angle), math.sin(angle)
    return ((c, -s), (s, c))


def apply2(m: tuple, v: tuple) -> tuple:
    return (m[0][0] * v[0] + m[0][1] * v[1], m[1][0] * v[0] + m[1][1] * v[1])


def slot_direction(theta: float) -> tuple:
    """Direction of the input jaw's slot (and of the disc's first tongue)."""
    return (math.cos(theta), math.sin(theta))


def cross_slot_direction(theta: float) -> tuple:
    """Direction of the output jaw's slot; perpendicular to the first one."""
    return (-math.sin(theta), math.cos(theta))


def disc_centre(spec: OldhamSpec, theta: float) -> tuple:
    """Centre of the floating disc, on a circle of radius e/2 at 2*theta."""
    r = spec.orbit_radius_m
    return (r * math.cos(2.0 * theta), r * math.sin(2.0 * theta))


def slide_in_input_slot(spec: OldhamSpec, theta: float) -> float:
    """Signed position of the disc centre along the input slot, measured from O1."""
    return spec.offset_m * math.cos(theta)


def slide_in_output_slot(spec: OldhamSpec, theta: float) -> float:
    """Signed position along the output slot, measured from O2 along v.

    v = (-sin, cos) is u turned by +90 deg, and the projection of (C - O2) onto v
    is exactly ``+e sin(theta)``.  (An earlier draft of this module carried a
    minus here, which disagreed with its own stated convention by 2e; the Blender
    readback caught it.)
    """
    return spec.offset_m * math.sin(theta)


def mesh_box(centre_xy: tuple, size_xy: tuple, z0: float, z1: float) -> tuple:
    """Axis-aligned box as (vertices, faces), used by the Blender builder."""
    cx, cy = centre_xy
    hx, hy = 0.5 * size_xy[0], 0.5 * size_xy[1]
    verts = [
        (cx - hx, cy - hy, z0), (cx + hx, cy - hy, z0), (cx + hx, cy + hy, z0), (cx - hx, cy + hy, z0),
        (cx - hx, cy - hy, z1), (cx + hx, cy - hy, z1), (cx + hx, cy + hy, z1), (cx - hx, cy + hy, z1),
    ]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return verts, faces


def mesh_cylinder(centre_xy: tuple, radius: float, z0: float, z1: float, segments: int = 24) -> tuple:
    cx, cy = centre_xy
    verts = []
    for z in (z0, z1):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            verts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), z))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j))
        faces.append((i, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(range(segments, 2 * segments)))
    return verts, faces
