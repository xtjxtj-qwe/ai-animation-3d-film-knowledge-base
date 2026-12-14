"""Teaching geometry for a two-link toggle with over-centre stop."""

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
class ToggleSpec:
    crank_radius_m: float = 0.035
    crank_pivot_y_m: float = -0.030
    input_link_m: float = 0.095      # fixed pivot -> junction
    output_link_m: float = 0.075     # crank pin -> junction
    bar_width_m: float = 0.011
    bar_thickness_m: float = 0.014
    clamp_pad_width_m: float = 0.040
    clamp_pad_height_m: float = 0.014
    workpiece_top_y_m: float = 0.0029
    over_center_stop_rad: float = 0.160
    near_dead_stop_rad: float = -0.004

    def __post_init__(self) -> None:
        if self.crank_radius_m <= 0 or self.input_link_m <= 0 or self.output_link_m <= 0:
            raise ValueError("radius and links must be positive")
        if self.input_link_m + self.output_link_m <= self.crank_radius_m:
            raise ValueError("links too short for the crank")
        if self.bar_width_m <= 0 or self.bar_thickness_m <= 0:
            raise ValueError("bar dimensions must be positive")
        if not -math.pi / 2 < self.over_center_stop_rad < math.pi / 2:
            raise ValueError("over-centre stop outside range")
        if self.near_dead_stop_rad >= 0:
            raise ValueError("near-dead stop must be before dead centre")

    @property
    def fixed_pivot(self) -> tuple[float, float]:
        return (0.0, self.dead_joint[1] + self.input_link_m)

    @property
    def dead_crank_pin(self) -> tuple[float, float]:
        return (0.0, self.crank_pivot_y_m - self.crank_radius_m)

    @property
    def dead_joint(self) -> tuple[float, float]:
        # Collinear chain: fixed pivot -> junction -> crank pin.
        y = self.crank_pivot_y_m - self.crank_radius_m + self.output_link_m
        return (0.0, y)

    @property
    def total_link_m(self) -> float:
        return self.input_link_m + self.output_link_m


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


def link_between(p: tuple[float, float], q: tuple[float, float], width: float,
                 thickness: float, y_center: float = 0.0) -> MeshData:
    """Rectangle from p to q in the XZ plane, extruded along Y."""
    dx, dz = q[0] - p[0], q[1] - p[1]
    length = math.hypot(dx, dz)
    if length <= 0:
        raise ValueError("link endpoints coincide")
    nx, nz = -dz / length * width / 2, dx / length * width / 2
    md = MeshData()
    for y in (y_center - thickness / 2, y_center + thickness / 2):
        for sx, sz in ((p[0] + nx, p[1] + nz), (q[0] + nx, q[1] + nz),
                       (q[0] - nx, q[1] - nz), (p[0] - nx, p[1] - nz)):
            md.vertices.append((sx, y, sz))
    md.faces.append((0, 1, 2, 3))
    md.faces.append((7, 6, 5, 4))
    for i in range(4):
        j = (i + 1) % 4
        md.faces.append((i, j, 4 + j))
        md.faces.append((i, 4 + j, 4 + i))
    return md


def build_crank_disk(spec: ToggleSpec) -> MeshData:
    r = min(0.030, spec.crank_radius_m * 0.85)
    seg = 40
    t = 0.014
    md = MeshData()
    for y in (-t / 2, t / 2):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            md.vertices.append((r * math.cos(a), y, r * math.sin(a)))
    c0, c1 = 2 * seg, 2 * seg + 1
    md.vertices.append((0.0, -t / 2, 0.0))
    md.vertices.append((0.0, t / 2, 0.0))
    for i in range(seg):
        j = (i + 1) % seg
        md.faces.append((i, j, seg + j))
        md.faces.append((i, seg + j, seg + i))
        md.faces.append((c0, j, i))
        md.faces.append((c1, seg + i, seg + j))
    return md


def build_clamp_pad(spec: ToggleSpec) -> MeshData:
    md = MeshData()
    _add_box(md, 0.0, 0.0, spec.clamp_pad_width_m / 2, spec.clamp_pad_height_m / 2, -0.014, 0.014)
    return md


def build_workpiece(spec: ToggleSpec) -> MeshData:
    md = MeshData()
    top = spec.workpiece_top_y_m
    _add_box(md, 0.0, top - 0.015, 0.075, 0.015, -0.020, 0.020)
    return md


def build_assembly(spec: ToggleSpec) -> dict:
    return {
        "crank_disk": build_crank_disk(spec),
        "clamp_pad": build_clamp_pad(spec),
        "workpiece": build_workpiece(spec),
        "fixed_pivot": spec.fixed_pivot,
        "crank_pivot": (0.0, spec.crank_pivot_y_m),
        "dead_joint": spec.dead_joint,
    }
