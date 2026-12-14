"""Teaching-level worm and worm-wheel geometry.

Axes: worm axis = +X, wheel axis = +Y (90 deg crossed).  The worm thread and
wheel teeth are swept/extruded teaching approximations, not conjugate worm
gear flanks.  All units are metres and radians.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import List, Tuple

Vec3 = Tuple[float, float, float]


@dataclass(frozen=True)
class WormSpec:
    pitch_m: float
    starts: int
    worm_diameter_m: float
    worm_length_m: float
    wheel_teeth: int
    wheel_radius_m: float
    wheel_width_m: float
    hand: str = "right"
    worm_thread_depth_m: float | None = None
    wheel_tooth_depth_override_m: float | None = None
    segments: int = 64

    def __post_init__(self) -> None:
        for name in ("pitch_m", "worm_diameter_m", "worm_length_m",
                     "wheel_radius_m", "wheel_width_m"):
            value = getattr(self, name)
            if not math.isfinite(value) or value <= 0:
                raise ValueError(f"{name} must be finite and > 0")
        if isinstance(self.starts, bool) or not isinstance(self.starts, int) or self.starts < 1:
            raise ValueError("starts must be integer >= 1")
        if isinstance(self.wheel_teeth, bool) or not isinstance(self.wheel_teeth, int) or self.wheel_teeth < 8:
            raise ValueError("wheel_teeth must be integer >= 8")
        if self.hand not in ("right", "left"):
            raise ValueError("hand must be right or left")
        if self.segments < 24:
            raise ValueError("segments must be >= 24")
        if self.worm_root_radius_m <= 0:
            raise ValueError("worm thread depth removes worm core")
        if self.wheel_root_radius_m <= 0:
            raise ValueError("wheel tooth depth removes wheel disk")

    @property
    def lead_m(self) -> float:
        return self.starts * self.pitch_m

    @property
    def hand_sign(self) -> int:
        return 1 if self.hand == "right" else -1

    @property
    def worm_radius_m(self) -> float:
        return self.worm_diameter_m * 0.5

    @property
    def worm_depth_m(self) -> float:
        if self.worm_thread_depth_m is not None:
            return self.worm_thread_depth_m
        return min(self.pitch_m * 0.55, self.worm_diameter_m * 0.08)

    @property
    def worm_root_radius_m(self) -> float:
        return self.worm_radius_m - self.worm_depth_m

    @property
    def lead_angle_rad(self) -> float:
        return math.atan2(self.lead_m, math.pi * self.worm_diameter_m)

    @property
    def lead_angle_deg(self) -> float:
        return math.degrees(self.lead_angle_rad)

    @property
    def center_distance_m(self) -> float:
        return self.worm_radius_m + self.wheel_radius_m

    @property
    def wheel_tooth_depth_m(self) -> float:
        if self.wheel_tooth_depth_override_m is not None:
            return self.wheel_tooth_depth_override_m
        return min(self.wheel_radius_m * 0.10, 0.010)

    @property
    def wheel_root_radius_m(self) -> float:
        return self.wheel_radius_m - self.wheel_tooth_depth_m

    @property
    def ratio(self) -> float:
        return self.wheel_teeth / self.starts

    def self_locking_margin(self, friction_coefficient: float) -> float:
        if friction_coefficient < 0:
            raise ValueError("friction_coefficient must be >= 0")
        return math.tan(self.lead_angle_rad) - friction_coefficient


@dataclass
class MeshData:
    name: str
    vertices: List[Vec3] = field(default_factory=list)
    faces: List[Tuple[int, ...]] = field(default_factory=list)

    @property
    def vertex_count(self) -> int:
        return len(self.vertices)

    @property
    def face_count(self) -> int:
        return len(self.faces)

    def bounds(self) -> dict:
        if not self.vertices:
            return {}
        return {axis: (min(v[i] for v in self.vertices), max(v[i] for v in self.vertices))
                for i, axis in enumerate(("x", "y", "z"))}


def cylinder_x(radius: float, length: float, segments: int, name: str) -> MeshData:
    verts: List[Vec3] = []
    faces: List[Tuple[int, ...]] = []
    for x in (0.0, length):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            verts.append((x, radius * math.cos(a), radius * math.sin(a)))
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(segments + i for i in range(segments)))
    return MeshData(name, verts, faces)


def worm_helix_point(theta: float, radius: float, spec: WormSpec, start_index: int = 0) -> Vec3:
    x = spec.lead_m * theta / (2.0 * math.pi) + start_index * spec.pitch_m
    angle = theta if spec.hand == "right" else -theta
    return (x, radius * math.cos(angle), radius * math.sin(angle))


def worm_thread_ribbon(spec: WormSpec, start_index: int,
                       steps_per_turn: int = 40) -> MeshData:
    width = max(spec.pitch_m * 0.28, 0.00025)
    half = 0.5 * width
    x_start = start_index * spec.pitch_m + half
    if x_start >= spec.worm_length_m:
        return MeshData(f"worm_thread_{start_index}")
    theta_start = 2.0 * math.pi * half / spec.lead_m
    theta_end = theta_start + 2.0 * math.pi * (
        spec.worm_length_m - 2.0 * half - start_index * spec.pitch_m
    ) / spec.lead_m
    stations = max(8, int(math.ceil((theta_end - theta_start) / (2 * math.pi) * steps_per_turn)))
    profile = [(-0.5 * width, 0.0), (-0.22 * width, spec.worm_depth_m),
               (0.22 * width, spec.worm_depth_m), (0.5 * width, 0.0)]
    verts: List[Vec3] = []
    faces: List[Tuple[int, ...]] = []
    for s in range(stations + 1):
        theta = theta_start + (theta_end - theta_start) * s / stations
        base = worm_helix_point(theta, spec.worm_root_radius_m, spec, start_index)
        angle = theta if spec.hand == "right" else -theta
        for axial, rad in profile:
            verts.append((base[0] + axial,
                          (spec.worm_root_radius_m + rad) * math.cos(angle),
                          (spec.worm_root_radius_m + rad) * math.sin(angle)))
    n = 4
    for s in range(stations):
        for k in range(n):
            faces.append((s * n + k, s * n + (k + 1) % n,
                          (s + 1) * n + (k + 1) % n, (s + 1) * n + k))
    faces.append(tuple(range(n - 1, -1, -1)))
    last = stations * n
    faces.append(tuple(last + i for i in range(n)))
    return MeshData(f"worm_thread_{start_index}", verts, faces)


def worm_core(spec: WormSpec) -> MeshData:
    return cylinder_x(spec.worm_root_radius_m, spec.worm_length_m,
                      spec.segments, "worm_core")


def worm_threads(spec: WormSpec) -> List[MeshData]:
    return [worm_thread_ribbon(spec, k) for k in range(spec.starts)]


def wheel_disc(spec: WormSpec) -> MeshData:
    """Disc with axis +Y and radial thickness in XZ."""
    seg = spec.segments
    y0, y1 = -0.5 * spec.wheel_width_m, 0.5 * spec.wheel_width_m
    verts: List[Vec3] = []
    for y in (y0, y1):
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            r = spec.wheel_root_radius_m
            verts.append((r * math.cos(a), y, r * math.sin(a)))
    faces: List[Tuple[int, ...]] = []
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, seg + j, seg + i))
    faces.append(tuple(range(seg - 1, -1, -1)))
    faces.append(tuple(seg + i for i in range(seg)))
    return MeshData("wheel_disc", verts, faces)


def wheel_teeth(spec: WormSpec) -> MeshData:
    """Separate extruded tooth blocks around the wheel rim, axis +Y."""
    z = spec.wheel_teeth
    half_angle = math.pi / z * 0.35
    r0 = spec.wheel_root_radius_m
    r1 = spec.wheel_radius_m
    y0, y1 = -0.5 * spec.wheel_width_m, 0.5 * spec.wheel_width_m
    verts: List[Vec3] = []
    faces: List[Tuple[int, ...]] = []
    for tooth in range(z):
        center = 2.0 * math.pi * tooth / z
        # 8 vertices: root/outer x front/back at two angular edges.
        ring = []
        for r in (r0, r1):
            for da in (-half_angle, half_angle):
                for y in (y0, y1):
                    a = center + da
                    ring.append((r * math.cos(a), y, r * math.sin(a)))
        base = len(verts)
        verts.extend(ring)
        # indices: r0f0, r0f1, r0b0, r0b1, r1f0, r1f1, r1b0, r1b1
        # six faces of a distorted box.
        faces.extend([
            (0, 1, 3, 2), (4, 6, 7, 5),
            (0, 2, 6, 4), (1, 5, 7, 3),
            (0, 4, 5, 1), (2, 3, 7, 6),
        ])
        faces[-6:] = [tuple(base + i for i in f) for f in faces[-6:]]
    return MeshData("wheel_teeth", verts, faces)


@dataclass
class WormAssembly:
    spec: WormSpec
    core: MeshData
    threads: List[MeshData]
    wheel_disc: MeshData
    wheel_teeth: MeshData

    def all_meshes(self) -> dict:
        out = {"worm_core": self.core, "wheel_disc": self.wheel_disc,
               "wheel_teeth": self.wheel_teeth}
        for i, m in enumerate(self.threads):
            if m.vertices:
                out[f"worm_thread_{i}"] = m
        return out

    def bounds(self) -> dict:
        return {name: mesh.bounds() for name, mesh in self.all_meshes().items()}


def build_worm_assembly(spec: WormSpec) -> WormAssembly:
    return WormAssembly(spec, worm_core(spec), worm_threads(spec),
                        wheel_disc(spec), wheel_teeth(spec))
