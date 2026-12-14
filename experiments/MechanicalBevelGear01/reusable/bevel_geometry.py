"""Parametric straight bevel gears with intersecting axes.

Teaching geometry only.  The teeth are block approximations, not conjugate
straight-bevel flanks; no contact or manufacturing claim is made.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Iterable


@dataclass
class MeshData:
    vertices: list[tuple[float, float, float]]
    faces: list[tuple[int, ...]]

    @property
    def vertex_count(self) -> int:
        return len(self.vertices)

    @property
    def face_count(self) -> int:
        return len(self.faces)

    def bounds(self) -> dict:
        if not self.vertices:
            return {"min": [0.0, 0.0, 0.0], "max": [0.0, 0.0, 0.0]}
        xs = [v[0] for v in self.vertices]
        ys = [v[1] for v in self.vertices]
        zs = [v[2] for v in self.vertices]
        return {"min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]}


@dataclass(frozen=True)
class BevelSpec:
    module_m: float
    pinion_teeth: int
    wheel_teeth: int
    face_width_ratio: float = 0.33
    inner_ratio: float = 0.55
    segments: int = 96

    def __post_init__(self) -> None:
        if self.module_m <= 0:
            raise ValueError("module_m must be positive")
        if self.pinion_teeth < 6 or self.wheel_teeth < 6:
            raise ValueError("tooth counts must be >= 6")
        if not 0.15 <= self.face_width_ratio <= 0.45:
            raise ValueError("face_width_ratio must be in [0.15, 0.45]")
        if not 0.30 <= self.inner_ratio < 1.0:
            raise ValueError("inner_ratio must be in [0.30, 1.0)")

    # --- cone geometry -------------------------------------------------
    @property
    def shaft_angle_deg(self) -> float:
        return 90.0

    @property
    def ratio(self) -> float:
        return self.wheel_teeth / self.pinion_teeth

    @property
    def pinion_cone_angle_rad(self) -> float:
        return math.atan2(self.pinion_teeth, self.wheel_teeth)

    @property
    def wheel_cone_angle_rad(self) -> float:
        return math.pi / 2.0 - self.pinion_cone_angle_rad

    @property
    def pinion_cone_angle_deg(self) -> float:
        return math.degrees(self.pinion_cone_angle_rad)

    @property
    def wheel_cone_angle_deg(self) -> float:
        return math.degrees(self.wheel_cone_angle_rad)

    @property
    def cone_distance_m(self) -> float:
        return self.module_m / 2.0 * math.hypot(self.pinion_teeth, self.wheel_teeth)

    @property
    def pitch_radius_pinion_m(self) -> float:
        return self.module_m * self.pinion_teeth / 2.0

    @property
    def pitch_radius_wheel_m(self) -> float:
        return self.module_m * self.wheel_teeth / 2.0

    @property
    def face_width_m(self) -> float:
        return self.face_width_ratio * self.cone_distance_m

    @property
    def inner_cone_distance_m(self) -> float:
        return self.cone_distance_m - self.face_width_m

    @property
    def addendum_m(self) -> float:
        return self.module_m

    def cone_height(self, member: str) -> float:
        return self.apex_to_face(member) * math.cos(self.cone_angle(member))

    def cone_angle(self, member: str) -> float:
        if member == "pinion":
            return self.pinion_cone_angle_rad
        if member == "wheel":
            return self.wheel_cone_angle_rad
        raise ValueError("member must be 'pinion' or 'wheel'")

    def teeth(self, member: str) -> int:
        if member == "pinion":
            return self.pinion_teeth
        if member == "wheel":
            return self.wheel_teeth
        raise ValueError("member must be 'pinion' or 'wheel'")

    def apex_to_face(self, member: str) -> float:
        return self.cone_distance_m

    # --- transformation from canonical +Z cone to world axis -----------
    @staticmethod
    def axis_for(member: str) -> str:
        return "+X" if member == "pinion" else "+Z"

    def angular_pitch(self, member: str) -> float:
        return 2.0 * math.pi / self.teeth(member)


def _rotate_z_to_x(p: tuple[float, float, float]) -> tuple[float, float, float]:
    x, y, z = p
    return (z, y, -x)


def _rotate_identity(p: tuple[float, float, float]) -> tuple[float, float, float]:
    return p


_TRANSFORMS = {"pinion": _rotate_z_to_x, "wheel": _rotate_identity}


def _ring(radius: float, height: float, segments: int) -> list[tuple[float, float, float]]:
    return [
        (radius * math.cos(2.0 * math.pi * i / segments),
         radius * math.sin(2.0 * math.pi * i / segments), height)
        for i in range(segments)
    ]


def _frustum_body(spec: BevelSpec, member: str) -> MeshData:
    """Truncated cone body between inner and outer face cones."""
    angle = spec.cone_angle(member)
    segments = spec.segments
    r_outer = spec.inner_ratio * spec.cone_distance_m * math.sin(angle)
    r_inner = spec.inner_ratio * spec.cone_distance_m * math.sin(angle)
    # Outer and inner radii on the cone: r = d * sin(delta), d measured from apex.
    d0 = spec.inner_cone_distance_m
    d1 = spec.cone_distance_m
    r0 = d0 * math.sin(angle)
    r1 = d1 * math.sin(angle)
    z0 = d0 * math.cos(angle)
    z1 = d1 * math.cos(angle)
    verts = _ring(r0, z0, segments) + _ring(r1, z1, segments)
    faces: list[tuple[int, ...]] = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j, segments + i))
    # End caps, as triangle fans to the local axis.
    verts.append((0.0, 0.0, z0))
    verts.append((0.0, 0.0, z1))
    inner_center = 2 * segments
    outer_center = 2 * segments + 1
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((inner_center, j, i))
        faces.append((outer_center, segments + i, segments + j))
    return MeshData(verts, faces)


def _tooth_blocks(spec: BevelSpec, member: str, phase_rad: float) -> MeshData:
    """Radial block teeth on the outer half of the pitch cone."""
    angle = spec.cone_angle(member)
    count = spec.teeth(member)
    d_mid = 0.80 * spec.cone_distance_m
    r_mid = d_mid * math.sin(angle)
    z_mid = d_mid * math.cos(angle)
    radial_depth = 0.75 * spec.addendum_m
    tangent_half = 0.22 * spec.angular_pitch(member) * r_mid
    axial_half = 0.36 * spec.face_width_m * math.cos(angle)
    verts: list[tuple[float, float, float]] = []
    faces: list[tuple[int, ...]] = []
    for k in range(count):
        a = phase_rad + 2.0 * math.pi * k / count
        ca, sa = math.cos(a), math.sin(a)
        radial = (ca, sa, 0.0)
        tangential = (-sa, ca, 0.0)
        for (dr, dt, dz) in ((-0.25, -1, -1), (-0.25, 1, -1),
                             (-0.25, 1, 1), (-0.25, -1, 1),
                             (1.0, -1, -1), (1.0, 1, -1),
                             (1.0, 1, 1), (1.0, -1, 1)):
            p = (
                r_mid * radial[0] + radial_depth * dr * radial[0] + tangent_half * dt * tangential[0],
                r_mid * radial[1] + radial_depth * dr * radial[1] + tangent_half * dt * tangential[1],
                z_mid + axial_half * dz,
            )
            verts.append(p)
        b = len(verts) - 8
        faces.extend([
            (b, b + 1, b + 2, b + 3),
            (b + 4, b + 7, b + 6, b + 5),
            (b, b + 4, b + 5, b + 1),
            (b + 1, b + 5, b + 6, b + 2),
            (b + 2, b + 6, b + 7, b + 3),
            (b + 3, b + 7, b + 4, b),
        ])
    return MeshData(verts, faces)


def build_bevel_gear(spec: BevelSpec, member: str, phase_rad: float = 0.0) -> MeshData:
    """Return one bevel gear in world coordinates.

    ``pinion`` points along ``+X``; ``wheel`` points along ``+Z``.
    Both pitch cones share the apex at the origin.
    """
    transform = _TRANSFORMS[member]
    body = _frustum_body(spec, member)
    teeth = _tooth_blocks(spec, member, phase_rad)
    verts = [transform(p) for p in body.vertices] + [transform(p) for p in teeth.vertices]
    offset = len(body.vertices)
    faces = list(body.faces) + [tuple(i + offset for i in f) for f in teeth.faces]
    return MeshData(verts, faces)


def build_shaft(member: str, spec: BevelSpec, length_ratio: float = 1.35,
                radius_ratio: float = 0.16, segments: int = 24) -> MeshData:
    """Simple shaft behind the gear, along the member axis."""
    transform = _TRANSFORMS[member]
    r = radius_ratio * spec.module_m * spec.teeth(member) / 2.0
    length = length_ratio * spec.cone_distance_m
    # canonical +Z shaft; start slightly behind apex and extend outward.
    z0 = -0.12 * spec.cone_distance_m
    z1 = length
    verts = _ring(r, z0, segments) + _ring(r, z1, segments)
    verts += [(0.0, 0.0, z0), (0.0, 0.0, z1)]
    faces: list[tuple[int, ...]] = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j, segments + i))
    c0, c1 = 2 * segments, 2 * segments + 1
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((c0, i, j))
        faces.append((c1, segments + j, segments + i))
    return MeshData([transform(p) for p in verts], faces)


@dataclass
class BevelAssembly:
    pinion: MeshData
    wheel: MeshData
    pinion_shaft: MeshData
    wheel_shaft: MeshData

    def all_meshes(self) -> Iterable[MeshData]:
        return (self.pinion, self.wheel, self.pinion_shaft, self.wheel_shaft)

    def bounds(self) -> dict:
        all_vertices = [v for m in self.all_meshes() for v in m.vertices]
        return MeshData(all_vertices, []).bounds()


def build_bevel_pair(spec: BevelSpec,
                     pinion_phase_rad: float = 0.0,
                     wheel_phase_rad: float = 0.0) -> BevelAssembly:
    return BevelAssembly(
        pinion=build_bevel_gear(spec, "pinion", pinion_phase_rad),
        wheel=build_bevel_gear(spec, "wheel", wheel_phase_rad),
        pinion_shaft=build_shaft("pinion", spec),
        wheel_shaft=build_shaft("wheel", spec),
    )
