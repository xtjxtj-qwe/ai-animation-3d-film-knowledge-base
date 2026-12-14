"""Teaching geometry for a saw-tooth ratchet wheel and its pawls."""

from __future__ import annotations

import math
from dataclasses import dataclass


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
        return {"min": [min(v[i] for v in self.vertices) for i in range(3)],
                "max": [max(v[i] for v in self.vertices) for i in range(3)]}


@dataclass(frozen=True)
class RatchetSpec:
    teeth: int = 24
    outer_radius_m: float = 0.120
    root_radius_m: float = 0.104
    thickness_m: float = 0.026
    pawl_pivot_radius_m: float = 0.172
    pawl_length_m: float = 0.062
    pawl_width_m: float = 0.012
    pawl_thickness_m: float = 0.020
    drive_pawl_angle_deg: float = 90.0
    lock_pawl_angle_deg: float = -68.0
    lift_deg: float = 24.0

    def __post_init__(self) -> None:
        if self.teeth < 8:
            raise ValueError("teeth must be >= 8")
        if not 0 < self.root_radius_m < self.outer_radius_m:
            raise ValueError("require 0 < root_radius < outer_radius")
        if self.thickness_m <= 0 or self.pawl_length_m <= 0:
            raise ValueError("thickness and pawl length must be positive")
        if self.pawl_pivot_radius_m <= self.outer_radius_m:
            raise ValueError("pawl pivot must lie outside the wheel")

    @property
    def tooth_angle_rad(self) -> float:
        return 2.0 * math.pi / self.teeth

    @property
    def tooth_angle_deg(self) -> float:
        return 360.0 / self.teeth

    @property
    def pitch_radius_m(self) -> float:
        return (self.outer_radius_m + self.root_radius_m) / 2.0

    def step_angle(self, teeth_per_step: int = 1) -> float:
        if not 1 <= teeth_per_step <= self.teeth:
            raise ValueError("teeth_per_step must be in [1, teeth]")
        return teeth_per_step * self.tooth_angle_rad


def _extrude_profile(profile: list[tuple[float, float]], thickness: float) -> MeshData:
    """Extrude a closed XZ polygon along Y."""
    n = len(profile)
    half = thickness / 2.0
    verts = [(x, -half, z) for x, z in profile] + [(x, half, z) for x, z in profile]
    faces: list[tuple[int, ...]] = []
    # Side quads.
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    # Front/back fans to a centre vertex.
    centre = len(verts)
    verts.append((0.0, -half, 0.0))
    verts.append((0.0, half, 0.0))
    for i in range(n):
        j = (i + 1) % n
        faces.append((centre, j, i))
        faces.append((centre + 1, n + i, n + j))
    return MeshData(verts, faces)


def build_ratchet_wheel(spec: RatchetSpec) -> MeshData:
    """Saw-tooth wheel in the XZ plane, extruded along Y.

    Each tooth has a slow rise and a steep locking face, as viewed in +Y.
    """
    n = spec.teeth
    step = 2.0 * math.pi / n
    profile: list[tuple[float, float]] = []
    for i in range(n):
        a0 = i * step
        a_tip = a0 + 0.78 * step
        a1 = a0 + step
        # Root at the start, gradual rise, then steep drop at the next root.
        for angle, radius in ((a0, spec.root_radius_m),
                              ((a0 + a_tip) / 2.0, (spec.root_radius_m + spec.outer_radius_m) / 2.0),
                              (a_tip, spec.outer_radius_m),
                              (a1, spec.root_radius_m)):
            profile.append((radius * math.cos(angle), radius * math.sin(angle)))
    return _extrude_profile(profile, spec.thickness_m)


def pawl_base_rotation(spec: RatchetSpec, pawl_angle_deg: float) -> float:
    """Rotation about Y that points the local -Z pawl bar toward the wheel centre."""
    return math.pi / 2.0 - math.radians(pawl_angle_deg)


def build_pawl_local(spec: RatchetSpec) -> MeshData:
    """Pawl geometry in local coordinates: pivot at origin, tip toward -Z."""
    w = spec.pawl_width_m / 2.0
    t = spec.pawl_thickness_m / 2.0
    L = spec.pawl_length_m
    tip_h = 0.012
    verts = [
        (-w, -t, 0.0), (w, -t, 0.0), (w, t, 0.0), (-w, t, 0.0),
        (-w * 0.75, -t, -L + tip_h), (w * 0.75, -t, -L + tip_h),
        (w * 0.75, t, -L + tip_h), (-w * 0.75, t, -L + tip_h),
        (0.0, -t, -L), (0.0, t, -L),
    ]
    faces = [
        (0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0),
        (4, 8, 9, 7), (4, 5, 8), (5, 6, 9), (6, 7, 9), (7, 8, 9),
    ]
    return MeshData(verts, faces)


def pawl_pivot_world(spec: RatchetSpec, pawl_angle_deg: float) -> tuple[float, float, float]:
    a = math.radians(pawl_angle_deg)
    return (spec.pawl_pivot_radius_m * math.cos(a), 0.0,
            spec.pawl_pivot_radius_m * math.sin(a))


def build_assembly(spec: RatchetSpec) -> dict:
    return {
        "wheel": build_ratchet_wheel(spec),
        "drive_pawl": build_pawl_local(spec),
        "lock_pawl": build_pawl_local(spec),
        "drive_pivot": pawl_pivot_world(spec, spec.drive_pawl_angle_deg),
        "lock_pivot": pawl_pivot_world(spec, spec.lock_pawl_angle_deg),
        "drive_base_rotation": pawl_base_rotation(spec, spec.drive_pawl_angle_deg),
        "lock_base_rotation": pawl_base_rotation(spec, spec.lock_pawl_angle_deg),
    }
