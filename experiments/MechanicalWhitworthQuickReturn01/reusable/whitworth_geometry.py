"""Teaching geometry for a Whitworth quick-return mechanism."""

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
class WhitworthSpec:
    crank_radius_m: float = 0.055
    pivot_height_m: float = 0.100
    lever_length_m: float = 0.180
    slider_y_m: float = -0.030
    slot_width_m: float = 0.016
    rail_width_m: float = 0.010
    thickness_m: float = 0.018
    slider_length_m: float = 0.060
    slider_height_m: float = 0.034

    def __post_init__(self) -> None:
        if self.crank_radius_m <= 0 or self.pivot_height_m <= 0:
            raise ValueError("crank radius and pivot height must be positive")
        if self.crank_radius_m >= self.pivot_height_m:
            raise ValueError("crank radius must be smaller than pivot height")
        if self.lever_length_m <= self.pivot_height_m:
            raise ValueError("lever length must extend below the crank")
        if self.slider_y_m <= self.pivot_height_m - self.lever_length_m:
            raise ValueError("slider line must lie above the lever-end bottom")
        if self.slot_width_m <= 0 or self.rail_width_m <= 0 or self.thickness_m <= 0:
            raise ValueError("slot/rail/thickness must be positive")

    @property
    def beta_rad(self) -> float:
        return math.asin(self.crank_radius_m / self.pivot_height_m)

    @property
    def quick_ratio(self) -> float:
        return (math.pi + 2 * self.beta_rad) / (math.pi - 2 * self.beta_rad)

    @property
    def link_length_m(self) -> float:
        return self.slider_y_m - (self.pivot_height_m - self.lever_length_m)

    @property
    def lever_end_bottom(self) -> tuple[float, float]:
        return (0.0, self.pivot_height_m - self.lever_length_m)


def _add_box(md: MeshData, cx: float, cz: float, hx: float, hz: float, y0: float, y1: float) -> None:
    base = len(md.vertices)
    for y in (y0, y1):
        for x, z in ((cx - hx, cz - hz), (cx + hx, cz - hz), (cx + hx, cz + hz), (cx - hx, cz + hz)):
            md.vertices.append((x, y, z))
    for i in range(4):
        j = (i + 1) % 4
        md.faces.append((base + i, base + j, base + 4 + j))
        md.faces.append((base + i, base + 4 + j, base + 4 + i))
    md.faces.append((base, base + 1, base + 2, base + 3))
    md.faces.append((base + 7, base + 6, base + 5, base + 4))


def build_slotted_lever(spec: WhitworthSpec) -> MeshData:
    """Two rails with an open slot, local origin at the pivot, extending to -Z."""
    t = spec.thickness_m
    md = MeshData()
    gap = spec.slot_width_m / 2.0
    rw = spec.rail_width_m
    z0 = -0.020
    z1 = -spec.lever_length_m
    for sx in (-1, 1):
        cx = sx * (gap + rw / 2.0)
        _add_box(md, cx, (z0 + z1) / 2.0, rw / 2.0, abs(z1 - z0) / 2.0, -t / 2.0, t / 2.0)
    _add_box(md, 0.0, z1 + 0.008, (gap + rw), 0.008, -t / 2.0, t / 2.0)
    _add_box(md, 0.0, z0 - 0.006, (gap + rw), 0.006, -t / 2.0, t / 2.0)
    return md


def build_crank_disk(spec: WhitworthSpec) -> MeshData:
    r = min(0.034, spec.crank_radius_m * 0.62)
    t = 0.016
    seg = 48
    md = MeshData()
    for y in (-t / 2.0, t / 2.0):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            md.vertices.append((r * math.cos(a), y, r * math.sin(a)))
    c0, c1 = 2 * seg, 2 * seg + 1
    md.vertices.append((0.0, -t / 2.0, 0.0))
    md.vertices.append((0.0, t / 2.0, 0.0))
    for i in range(seg):
        j = (i + 1) % seg
        md.faces.append((i, j, seg + j))
        md.faces.append((i, seg + j, seg + i))
        md.faces.append((c0, j, i))
        md.faces.append((c1, seg + i, seg + j))
    return md


def build_slider(spec: WhitworthSpec) -> MeshData:
    md = MeshData()
    _add_box(md, 0.0, 0.0, spec.slider_length_m / 2.0, spec.slider_height_m / 2.0, -0.016, 0.016)
    return md


def build_assembly(spec: WhitworthSpec) -> dict:
    return {
        "lever": build_slotted_lever(spec),
        "crank_disk": build_crank_disk(spec),
        "slider": build_slider(spec),
        "pivot": (0.0, spec.pivot_height_m),
        "crank_center": (0.0, 0.0),
        "slider_y": spec.slider_y_m,
        "link_length": spec.link_length_m,
    }
