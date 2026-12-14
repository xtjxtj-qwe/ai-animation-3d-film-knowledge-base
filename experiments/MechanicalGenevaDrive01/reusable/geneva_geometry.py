"""Teaching geometry for an external Geneva (Maltese cross) drive."""

from __future__ import annotations

import math
from dataclasses import dataclass, field


@dataclass
class MeshData:
    vertices: list = field(default_factory=list)
    faces: list = field(default_factory=list)

    def bounds(self) -> dict:
        if not self.vertices:
            return {"min": (0, 0, 0), "max": (0, 0, 0)}
        return {
            "min": tuple(min(v[i] for v in self.vertices) for i in range(3)),
            "max": tuple(max(v[i] for v in self.vertices) for i in range(3)),
        }

    @property
    def vertex_count(self) -> int:
        return len(self.vertices)


@dataclass(frozen=True)
class GenevaSpec:
    slots: int = 4
    center_distance_m: float = 0.220
    pin_radius_m: float = 0.0065
    slot_half_width_rad: float = 0.105
    thickness_m: float = 0.022
    rim_margin_fraction: float = 0.060
    lock_clearance_fraction: float = 0.010
    wheel_center: tuple = (0.220, 0.0, 0.0)

    def __post_init__(self) -> None:
        if self.slots < 3:
            raise ValueError("slots must be >= 3")
        if self.center_distance_m <= 0:
            raise ValueError("center distance must be positive")
        if not 0.02 < self.slot_half_width_rad < math.pi / self.slots - 0.02:
            raise ValueError("slot half width outside valid range")
        if self.pin_radius_m <= 0 or self.thickness_m <= 0:
            raise ValueError("pin radius and thickness must be positive")
        if self.rim_margin_fraction <= 0 or self.lock_clearance_fraction <= 0:
            raise ValueError("margins must be positive")
        if self.wheel_radius_m >= self.center_distance_m:
            raise ValueError("wheel radius must be smaller than center distance")

    @property
    def alpha_rad(self) -> float:
        return math.pi / self.slots

    @property
    def index_angle_rad(self) -> float:
        return 2.0 * self.alpha_rad

    @property
    def pin_orbit_radius_m(self) -> float:
        return self.center_distance_m * math.sin(self.alpha_rad)

    @property
    def wheel_radius_m(self) -> float:
        return self.pin_orbit_radius_m + self.rim_margin_fraction * self.center_distance_m

    @property
    def lock_radius_m(self) -> float:
        return self.center_distance_m - self.wheel_radius_m - self.lock_clearance_fraction * self.center_distance_m

    @property
    def crank_half_angle_rad(self) -> float:
        return math.pi / 2.0 - self.alpha_rad

    @property
    def slot_inner_radius_m(self) -> float:
        return 0.15 * self.wheel_radius_m

    def slot_angles_rad(self) -> list[float]:
        base = math.pi + self.alpha_rad
        return [base + j * self.index_angle_rad for j in range(self.slots)]


def build_geneva_wheel(spec: GenevaSpec) -> MeshData:
    """Notched wheel profile in local XZ, extruded along Y."""
    t = spec.thickness_m
    hw = spec.slot_half_width_rad
    r_out = spec.wheel_radius_m
    r_in = spec.slot_inner_radius_m
    angles = spec.slot_angles_rad()
    profile: list[tuple[float, float]] = []
    for j, a in enumerate(angles):
        start = a - hw
        end = a + hw
        profile.append((r_out * math.cos(start), r_out * math.sin(start)))
        profile.append((r_in * math.cos(start), r_in * math.sin(start)))
        profile.append((r_in * math.cos(end), r_in * math.sin(end)))
        profile.append((r_out * math.cos(end), r_out * math.sin(end)))
        next_start = angles[(j + 1) % spec.slots] - hw
        if j == spec.slots - 1:
            next_start += 2.0 * math.pi
        span = next_start - end
        for s in range(1, 4):
            ang = end + span * s / 4.0
            profile.append((r_out * math.cos(ang), r_out * math.sin(ang)))
    md = MeshData()
    n = len(profile)
    for y in (-t / 2.0, t / 2.0):
        for x, z in profile:
            md.vertices.append((x, y, z))
    md.vertices.append((0.0, -t / 2.0, 0.0))
    md.vertices.append((0.0, t / 2.0, 0.0))
    c0, c1 = 2 * n, 2 * n + 1
    for i in range(n):
        j = (i + 1) % n
        md.faces.append((i, j, n + j))
        md.faces.append((i, n + j, n + i))
        md.faces.append((c0, j, i))
        md.faces.append((c1, n + i, n + j))
    return md


def build_lock_cam(spec: GenevaSpec) -> MeshData:
    """C-shaped locking cam with a relief sector facing the wheel (+X)."""
    t = 0.016
    r_out = spec.lock_radius_m
    r_in = max(0.35 * r_out, 0.25 * spec.thickness_m)
    cut = spec.crank_half_angle_rad + 0.08
    pts: list[tuple[float, float]] = []
    for i in range(18):
        ang = cut + (2.0 * math.pi - 2.0 * cut) * i / 17.0
        pts.append((r_out * math.cos(ang), r_out * math.sin(ang)))
    for i in range(18):
        ang = (2.0 * math.pi - cut) - (2.0 * math.pi - 2.0 * cut) * i / 17.0
        pts.append((r_in * math.cos(ang), r_in * math.sin(ang)))
    md = MeshData()
    n = len(pts)
    for y in (-t / 2.0, t / 2.0):
        for x, z in pts:
            md.vertices.append((x, y, z))
    for i in range(n):
        j = (i + 1) % n
        md.faces.append((i, j, n + j))
        md.faces.append((i, n + j, n + i))
    md.faces.append(tuple(range(n - 1, -1, -1)))
    md.faces.append(tuple(range(n, 2 * n)))
    return md


def build_crank_arm(spec: GenevaSpec) -> MeshData:
    r = spec.pin_orbit_radius_m
    w = max(0.010, 0.09 * r)
    t = 0.014
    md = MeshData()
    corners = [(0.0, -w / 2), (r, -w / 2), (r, w / 2), (0.0, w / 2)]
    for y in (-t / 2, t / 2):
        for x, z in corners:
            md.vertices.append((x, y, z))
    for i in range(4):
        j = (i + 1) % 4
        md.faces.append((i, j, 4 + j))
        md.faces.append((i, 4 + j, 4 + i))
    md.faces.append((0, 1, 2, 3))
    md.faces.append((7, 6, 5, 4))
    return md


def build_assembly(spec: GenevaSpec) -> dict:
    return {
        "wheel": build_geneva_wheel(spec),
        "lock_cam": build_lock_cam(spec),
        "crank_arm": build_crank_arm(spec),
        "wheel_center": spec.wheel_center,
        "pin_orbit_radius": spec.pin_orbit_radius_m,
        "lock_radius": spec.lock_radius_m,
    }
