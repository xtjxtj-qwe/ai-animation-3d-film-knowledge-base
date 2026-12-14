"""Layout of the teaching drivetrain: motor -> UJ -> mid shaft -> Oldham -> clutch -> load.

Everything is a station on one polyline through the machine:

* the motor axis is `+X`;
* the universal joint at `origin` turns the line onto `d = Rz(alpha) * X`, so the
  rest of the train (mid shaft, Oldham, clutch, load shaft, brake, flywheel)
  runs along `d`;
* the Oldham coupling needs its output axis **parallel but offset**, so from the
  Oldham onwards the train sits on `O + s*d + e*p` with `p = Rz(alpha) * Y`.

Positions are therefore described by one scalar `s` (metres from the joint
centre) plus an optional lateral/lift offset.  The module stays pure Python; the
Blender script only turns these numbers into transforms.

Lengths in metres, angles in radians.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field, replace

from experiments.MechanicalClutchBrake01.reusable.brake_geometry import BrakeSpec
from experiments.MechanicalClutchBrake01.reusable.clutch_geometry import ClutchSpec
from experiments.MechanicalOldhamCoupling01.reusable.oldham_geometry import OldhamSpec
from experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry import UJSpec


def _unit(v):
    n = math.sqrt(sum(c * c for c in v))
    return tuple(c / n for c in v)


@dataclass(frozen=True)
class DrivetrainSpec:
    alpha_deg: float = 12.0
    origin_xyz: tuple = (0.115, 0.0, 0.020)
    motor_radius_m: float = 0.048
    motor_length_m: float = 0.090
    motor_stub_m: float = 0.065

    uj: UJSpec = field(default_factory=lambda: UJSpec(
        angle_rad=math.radians(12.0), fork_radius_m=0.040, cross_half_span_m=0.054,
        fork_arm_width_m=0.013, tube_radius_m=0.015,
        input_length_m=0.042, output_length_m=0.042))
    oldham: OldhamSpec = field(default_factory=lambda: OldhamSpec(
        offset_m=0.008, disc_radius_m=0.026, disc_thickness_m=0.008,
        tongue_width_m=0.010, tongue_thickness_m=0.005, jaw_radius_m=0.036,
        jaw_thickness_m=0.009, slot_clearance_m=0.0006,
        shaft_radius_m=0.010, shaft_length_m=0.040))
    clutch: ClutchSpec = field(default_factory=lambda: ClutchSpec(
        friction_plates=3, r_outer_m=0.055, r_inner_m=0.030, mu=0.28,
        clamp_force_n=1800.0, plate_thickness_m=0.0035, plate_gap_m=0.0016,
        hub_radius_m=0.016, drum_radius_m=0.062, output_inertia_kgm2=1.2))
    brake: BrakeSpec = field(default_factory=lambda: BrakeSpec(
        disc_radius_m=0.072, disc_thickness_m=0.010, pad_r_outer_m=0.064,
        pad_r_inner_m=0.040, pad_arc_deg=50.0, mu=0.36, clamp_force_n=900.0,
        faces=2, disc_inertia_kgm2=1.2, hub_radius_m=0.020))

    shaft_radius_m: float = 0.012
    flywheel_radius_m: float = 0.058
    flywheel_thickness_m: float = 0.014
    load_inertia_kgm2: float = 1.2

    # station distances from the joint centre along the train axis
    mid_shaft_len_m: float = 0.170
    oldham_s_m: float = 0.195
    clutch_flange_s_m: float = 0.245
    brake_s_m: float = 0.370
    flywheel_s_m: float = 0.432
    shaft_end_s_m: float = 0.455

    base_z_m: float = -0.115
    base_thickness_m: float = 0.018
    base_width_m: float = 0.150

    def __post_init__(self) -> None:
        if not 0.0 <= self.alpha_deg < 45.0:
            raise ValueError("alpha_deg must be within [0, 45)")
        for name in ("motor_radius_m", "motor_length_m", "mid_shaft_len_m",
                     "shaft_radius_m", "flywheel_radius_m", "load_inertia_kgm2"):
            if getattr(self, name) <= 0.0:
                raise ValueError(f"{name} must be positive")
        ordered = [self.oldham_s_m, self.clutch_flange_s_m, self.brake_s_m,
                   self.flywheel_s_m, self.shaft_end_s_m]
        if any(b <= a for a, b in zip(ordered, ordered[1:])):
            raise ValueError("stations must increase: oldham < clutch < brake < flywheel < shaft end")
        if self.oldham_s_m <= self.mid_shaft_len_m:
            raise ValueError("oldham must sit beyond the mid shaft end")
        if self.base_z_m + self.base_thickness_m >= self.origin_xyz[2] - self.motor_radius_m:
            raise ValueError("base plate would collide with the motor")
        # alpha_deg is the single source of truth: the joint spec must agree with
        # it, otherwise the geometry and the kinematics would describe two
        # different machines.
        if abs(self.uj.angle_rad - self.alpha_rad) > 1e-12:
            object.__setattr__(self, "uj", replace(self.uj, angle_rad=self.alpha_rad))

    # --- the two axes ------------------------------------------------------
    @property
    def alpha_rad(self) -> float:
        return math.radians(self.alpha_deg)

    @property
    def axis(self) -> tuple:
        a = self.alpha_rad
        return (math.cos(a), math.sin(a), 0.0)

    @property
    def perp(self) -> tuple:
        a = self.alpha_rad
        return (-math.sin(a), math.cos(a), 0.0)

    @property
    def origin(self) -> tuple:
        return tuple(self.origin_xyz)

    @property
    def offset_m(self) -> float:
        return self.oldham.offset_m

    # --- stations ----------------------------------------------------------
    @property
    def stations(self) -> dict:
        return {
            "motor_centre": -0.5 * (self.motor_length_m + self.motor_stub_m),
            "uj": 0.0,
            "mid_shaft_end": self.mid_shaft_len_m,
            "oldham": self.oldham_s_m,
            "clutch_flange": self.clutch_flange_s_m,
            "clutch_end": self.clutch_flange_s_m + self.clutch.pack_length_open_m,
            "brake": self.brake_s_m,
            "flywheel": self.flywheel_s_m,
            "shaft_end": self.shaft_end_s_m,
        }

    def world(self, s: float, lateral: float = 0.0, lift: float = 0.0) -> tuple:
        """World point at station ``s`` with in-plane offset ``lateral`` and height ``lift``."""
        o, d, p = self.origin, self.axis, self.perp
        return (o[0] + s * d[0] + lateral * p[0],
                o[1] + s * d[1] + lateral * p[1],
                o[2] + lift)

    def downstream_world(self, s: float, lift: float = 0.0) -> tuple:
        """Point on the clutch/load axis: after the Oldham the line is offset by e."""
        return self.world(s, lateral=(self.offset_m if s >= self.oldham_s_m - 1e-9 else 0.0),
                          lift=lift)

    # --- interference screening -------------------------------------------
    def part_boxes(self) -> dict:
        """Axis-aligned envelopes in the (s, lateral, lift) frame.

        Each value is ``(s0, s1, l0, l1, z0, z1)``.  Cylindrical parts are
        reduced to their bounding envelope, which is conservative: if these
        boxes do not overlap, the parts certainly do not.
        """
        st = self.stations
        r = self.shaft_radius_m
        e = self.offset_m
        uj_r = self.uj.fork_radius_m
        boxes = {}

        boxes["motor"] = (st["motor_centre"] - 0.5 * self.motor_length_m,
                          st["motor_centre"] + 0.5 * self.motor_length_m,
                          -self.motor_radius_m, self.motor_radius_m,
                          -self.motor_radius_m, self.motor_radius_m)
        boxes["motor_stub"] = (st["motor_centre"] + 0.5 * self.motor_length_m,
                               -0.020, -r, r, -r, r)
        boxes["uj"] = (-0.020, 0.020, -self.uj.cross_half_span_m, self.uj.cross_half_span_m,
                       -self.uj.cross_half_span_m, self.uj.cross_half_span_m)
        boxes["mid_shaft"] = (0.020, st["mid_shaft_end"],
                              -self.uj.tube_radius_m, self.uj.tube_radius_m,
                              -self.uj.tube_radius_m, self.uj.tube_radius_m)
        jr = self.oldham.jaw_radius_m
        boxes["oldham"] = (st["oldham"] - 0.5 * (self.oldham.jaw_thickness_m * 2 + self.oldham.disc_thickness_m),
                           st["oldham"] + 0.5 * (self.oldham.jaw_thickness_m * 2 + self.oldham.disc_thickness_m),
                           e - jr, e + jr, -jr, jr)
        pack_open = self.clutch.pack_length_open_m
        boxes["clutch"] = (st["clutch_flange"], st["clutch_flange"] + pack_open,
                           e - self.clutch.drum_radius_m, e + self.clutch.drum_radius_m,
                           -self.clutch.drum_radius_m, self.clutch.drum_radius_m)
        boxes["load_shaft"] = (st["clutch_flange"] + pack_open, st["shaft_end"],
                               e - r, e + r, -r, r)
        br = self.brake
        boxes["brake_disc"] = (st["brake"] - 0.5 * br.disc_thickness_m,
                               st["brake"] + 0.5 * br.disc_thickness_m,
                               e - br.disc_radius_m, e + br.disc_radius_m,
                               -br.disc_radius_m, br.disc_radius_m)
        boxes["flywheel"] = (st["flywheel"] - 0.5 * self.flywheel_thickness_m,
                             st["flywheel"] + 0.5 * self.flywheel_thickness_m,
                             e - self.flywheel_radius_m, e + self.flywheel_radius_m,
                             -self.flywheel_radius_m, self.flywheel_radius_m)
        return boxes

    @staticmethod
    def box_overlap(a, b) -> float:
        """Overlap volume proxy: 0 when the boxes are disjoint, else the longest shared span."""
        spans = []
        for lo_a, hi_a, lo_b, hi_b in ((a[0], a[1], b[0], b[1]),
                                       (a[2], a[3], b[2], b[3]),
                                       (a[4], a[5], b[4], b[5])):
            spans.append(min(hi_a, hi_b) - max(lo_a, lo_b))
        if min(spans) <= 0.0:
            return 0.0
        return max(spans)

    def screen(self, pairs=None) -> list:
        """Return ``[(name_a, name_b, overlap_m)]`` for pairs that must not touch."""
        boxes = self.part_boxes()
        if pairs is None:
            pairs = [
                ("motor", "uj"),
                ("uj", "oldham"), ("mid_shaft", "oldham"),
                ("oldham", "clutch"), ("clutch", "brake_disc"),
                ("clutch", "flywheel"), ("brake_disc", "flywheel"),
            ]
        return [(a, b, self.box_overlap(boxes[a], boxes[b])) for a, b in pairs]

    @property
    def summary(self) -> dict:
        st = self.stations
        return {
            "alpha_deg": self.alpha_deg,
            "axis": [round(c, 6) for c in self.axis],
            "perp": [round(c, 6) for c in self.perp],
            "origin": [round(c, 6) for c in self.origin],
            "oldham_offset_mm": round(self.offset_m * 1000.0, 3),
            "stations_mm": {k: round(v * 1000.0, 2) for k, v in st.items()},
            "total_length_m": round(st["shaft_end"] - st["motor_centre"]
                                    + 0.5 * self.motor_length_m, 4),
            "clutch": self.clutch.summary,
            "brake": self.brake.summary,
            "oldham": self.oldham.kinematic_summary,
            "uj": self.uj.kinematic_summary,
            "load_inertia_kgm2": self.load_inertia_kgm2,
        }


def ring_x(r_in: float, r_out: float, x0: float, x1: float, segments: int = 40):
    """Annular prism along local X: (vertices, faces) for ``from_pydata``."""
    verts = []
    for x in (x0, x1):
        for r in (r_in, r_out):
            for i in range(segments):
                a = 2.0 * math.pi * i / segments
                verts.append((x, r * math.cos(a), r * math.sin(a)))
    faces = []
    inner0, outer0 = 0, segments
    inner1, outer1 = 2 * segments, 3 * segments
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((outer0 + i, outer0 + j, outer1 + j, outer1 + i))
        faces.append((inner0 + i, inner1 + i, inner1 + j, inner0 + j))
        faces.append((outer0 + i, inner0 + i, inner0 + j, outer0 + j))
        faces.append((outer1 + i, outer1 + j, inner1 + j, inner1 + i))
    return verts, faces


def box(s0: float, s1: float, l0: float, l1: float, z0: float, z1: float):
    verts = [(s0, l0, z0), (s1, l0, z0), (s1, l1, z0), (s0, l1, z0),
             (s0, l0, z1), (s1, l0, z1), (s1, l1, z1), (s0, l1, z1)]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return verts, faces


def cylinder_x(radius: float, x0: float, x1: float, segments: int = 32):
    verts = []
    for x in (x0, x1):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            verts.append((x, radius * math.cos(a), radius * math.sin(a)))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j))
        faces.append((i, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(range(segments, 2 * segments)))
    return verts, faces


def slotted_ring(r_in: float, r_out: float, slot_half_width: float, x0: float, x1: float,
                 segments: int = 48):
    """Annular prism with one straight through-slot, used for the Oldham jaws.

    The slot runs along local Y (module convention), so a jaw whose slot must
    point along the rotating `u` direction is simply rotated about X.
    """
    verts = []
    for x in (x0, x1):
        for r in (r_in, r_out):
            for i in range(segments):
                a = 2.0 * math.pi * i / segments
                y, z = r * math.cos(a), r * math.sin(a)
                if abs(y) < slot_half_width:
                    y = math.copysign(slot_half_width, y if y != 0.0 else 1.0)
                verts.append((x, y, z))
    faces = []
    inner0, outer0 = 0, segments
    inner1, outer1 = 2 * segments, 3 * segments
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((outer0 + i, outer0 + j, outer1 + j, outer1 + i))
        faces.append((inner0 + i, inner1 + i, inner1 + j, inner0 + j))
        faces.append((outer0 + i, inner0 + i, inner0 + j, outer0 + j))
        faces.append((outer1 + i, outer1 + j, inner1 + j, inner1 + i))
    return verts, faces