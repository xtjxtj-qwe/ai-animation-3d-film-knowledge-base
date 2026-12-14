"""Teaching geometry for an open, symmetric bevel-gear differential.

Reuses the straight-bevel gear generator from
``experiments/MechanicalBevelGear01/reusable/bevel_geometry.py`` and only adds
mirroring, carrier frame and cross pin.  All gears are 45 degree pitch cones
with their apex at the differential centre, so side gears and planet pinions are
coplanar in the kinematic sense.  This is not a manufacturing tooth form.
"""

from __future__ import annotations

import importlib.util
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable


def _load_bevel_module():
    path = (Path(__file__).resolve().parents[2] / "MechanicalBevelGear01"
            / "reusable" / "bevel_geometry.py")
    if not path.exists():
        raise FileNotFoundError(f"reused bevel module not found: {path}")
    spec = importlib.util.spec_from_file_location("bevel_geometry_reused", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


_BEVEL = _load_bevel_module()
MeshData = _BEVEL.MeshData
BevelSpec = _BEVEL.BevelSpec
build_bevel_gear = _BEVEL.build_bevel_gear
build_shaft = _BEVEL.build_shaft


def mirror_x(mesh: MeshData) -> MeshData:
    return MeshData([(-x, y, z) for x, y, z in mesh.vertices],
                    [tuple(reversed(f)) for f in mesh.faces])


def mirror_z(mesh: MeshData) -> MeshData:
    return MeshData([(x, y, -z) for x, y, z in mesh.vertices],
                    [tuple(reversed(f)) for f in mesh.faces])


@dataclass(frozen=True)
class DifferentialSpec:
    module_m: float = 0.020
    side_teeth: int = 16
    planet_teeth: int = 16
    segments: int = 72
    carrier_radius_ratio: float = 1.35
    carrier_half_length_ratio: float = 1.12

    def __post_init__(self) -> None:
        if self.module_m <= 0:
            raise ValueError("module_m must be positive")
        if self.side_teeth < 8 or self.planet_teeth < 8:
            raise ValueError("tooth counts must be >= 8")
        if self.side_teeth != self.planet_teeth:
            raise ValueError("this teaching model requires equal side/planet tooth counts")
        if not 1.0 <= self.carrier_radius_ratio <= 1.8:
            raise ValueError("carrier_radius_ratio out of range")

    @property
    def side_spec(self) -> BevelSpec:
        return BevelSpec(self.module_m, self.side_teeth, self.side_teeth,
                         face_width_ratio=0.33, inner_ratio=0.55,
                         segments=self.segments)

    @property
    def planet_spec(self) -> BevelSpec:
        return BevelSpec(self.module_m, self.planet_teeth, self.planet_teeth,
                         face_width_ratio=0.33, inner_ratio=0.55,
                         segments=self.segments)

    @property
    def cone_angle_deg(self) -> float:
        return 45.0

    @property
    def side_cone_distance_m(self) -> float:
        return self.side_spec.cone_distance_m

    @property
    def planet_cone_distance_m(self) -> float:
        return self.planet_spec.cone_distance_m

    @property
    def side_pitch_radius_m(self) -> float:
        return self.module_m * self.side_teeth / 2.0

    @property
    def planet_pitch_radius_m(self) -> float:
        return self.module_m * self.planet_teeth / 2.0

    @property
    def carrier_radius_m(self) -> float:
        return self.carrier_radius_ratio * self.side_cone_distance_m

    @property
    def carrier_half_length_m(self) -> float:
        return self.carrier_half_length_ratio * self.side_cone_distance_m


def _box(cx, cy, cz, ax, ay, az) -> MeshData:
    verts = [
        (cx - ax, cy - ay, cz - az), (cx + ax, cy - ay, cz - az),
        (cx + ax, cy + ay, cz - az), (cx - ax, cy + ay, cz - az),
        (cx - ax, cy - ay, cz + az), (cx + ax, cy - ay, cz + az),
        (cx + ax, cy + ay, cz + az), (cx - ax, cy + ay, cz + az),
    ]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
             (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return MeshData(verts, faces)


def build_carrier(spec: DifferentialSpec) -> MeshData:
    """Open carrier frame: two rims, four radial spokes, hub and cross pin."""
    R = spec.carrier_radius_m
    half = spec.carrier_half_length_m
    seg = 48
    rim_thick = 0.012 * R / 0.3
    rim_radial = 0.010 * R / 0.3
    verts: list[tuple[float, float, float]] = []
    faces: list[tuple[int, ...]] = []
    for x0 in (-half, half):
        start = len(verts)
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            for dr in (-rim_radial, rim_radial):
                for dx in (-rim_thick, rim_thick):
                    verts.append((x0 + dx, (R + dr) * math.cos(a), (R + dr) * math.sin(a)))
        for i in range(seg):
            j = (i + 1) % seg
            base_i = start + 4 * i
            base_j = start + 4 * j
            faces.extend([
                (base_i, base_j, base_j + 1, base_i + 1),
                (base_i + 2, base_i + 3, base_j + 3, base_j + 2),
                (base_i, base_i + 2, base_j + 2, base_j),
                (base_i + 1, base_j + 1, base_j + 3, base_i + 3),
            ])
    # Four spokes lie in the YZ plane, so the open sectors show the internal gears.
    for a in (0.0, math.pi / 2.0, math.pi, 3.0 * math.pi / 2.0):
        r0, r1 = 0.06 * R, R
        cx, cy = 0.0, (r0 + r1) / 2.0 * math.cos(a)
        cz = (r0 + r1) / 2.0 * math.sin(a)
        # oriented box: radial direction is (cos a, sin a) in YZ.
        wx = 0.018 * R / 0.3
        wt = 0.010 * R / 0.3
        length = (r1 - r0) / 2.0
        ca, sa = math.cos(a), math.sin(a)
        base = len(verts)
        for sx in (-wx, wx):
            for sr in (-length, length):
                for st in (-wt, wt):
                    rr = (r0 + r1) / 2.0 + sr
                    yy = rr * ca - st * sa
                    zz = rr * sa + st * ca
                    verts.append((sx, yy, zz))
        faces.extend([
            (base, base + 1, base + 3, base + 2),
            (base + 4, base + 6, base + 7, base + 5),
            (base, base + 2, base + 6, base + 4),
            (base + 1, base + 5, base + 7, base + 3),
            (base, base + 4, base + 5, base + 1),
            (base + 2, base + 3, base + 7, base + 6),
        ])
    # Hub around the axle.
    hub_r, hub_l = 0.055 * R / 0.3, 0.10 * R / 0.3
    start = len(verts)
    for i in range(seg):
        a = 2.0 * math.pi * i / seg
        for x0 in (-hub_l, hub_l):
            verts.append((x0, hub_r * math.cos(a), hub_r * math.sin(a)))
    for i in range(seg):
        j = (i + 1) % seg
        faces.extend([(start + 2 * i, start + 2 * j, start + 2 * j + 1, start + 2 * i + 1)])
    return MeshData(verts, faces)


def build_cross_pin(spec: DifferentialSpec) -> MeshData:
    R = spec.carrier_radius_m
    r = 0.012 * R / 0.3
    seg = 24
    verts: list[tuple[float, float, float]] = []
    for i in range(seg):
        a = 2.0 * math.pi * i / seg
        for z0 in (-R, R):
            verts.append((r * math.cos(a), r * math.sin(a), z0))
    faces = []
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return MeshData(verts, faces)


@dataclass
class DifferentialAssembly:
    right_side: MeshData
    left_side: MeshData
    top_planet: MeshData
    bottom_planet: MeshData
    right_shaft: MeshData
    left_shaft: MeshData
    carrier: MeshData
    cross_pin: MeshData

    def all_meshes(self) -> Iterable[MeshData]:
        return (self.right_side, self.left_side, self.top_planet, self.bottom_planet,
                self.right_shaft, self.left_shaft, self.carrier, self.cross_pin)


def build_differential(spec: DifferentialSpec) -> DifferentialAssembly:
    right = build_bevel_gear(spec.side_spec, "pinion")
    left = mirror_x(right)
    top = build_bevel_gear(spec.planet_spec, "wheel")
    bottom = mirror_z(top)
    right_shaft = build_shaft("pinion", spec.side_spec, length_ratio=2.2)
    left_shaft = mirror_x(right_shaft)
    return DifferentialAssembly(right, left, top, bottom,
                                right_shaft, left_shaft,
                                build_carrier(spec), build_cross_pin(spec))
