"""Programmatic screw, thread and nut geometry using only the Python standard library.

The geometry is a teaching / motion-study approximation.  It is not a
manufacturing thread profile: flanks are simplified trapezoids, the nut thread
is a narrow helical ridge, and no tolerances, runout or true conjugate contact
are solved.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Dict, List, Sequence, Tuple

Vec3 = Tuple[float, float, float]


def _validate_positive(name: str, value: float) -> None:
    if not math.isfinite(value) or value <= 0:
        raise ValueError(f"{name} must be finite and > 0, got {value}")


@dataclass(frozen=True)
class ScrewSpec:
    """A straight screw with a trapezoidal teaching thread.

    Units: metres, radians.  ``pitch_m`` is the axial distance between
    neighbouring thread starts; ``lead_m = starts * pitch_m`` is the axial
    advance per full turn.
    """

    pitch_m: float
    starts: int
    major_diameter_m: float
    length_m: float
    hand: str = "right"
    thread_depth_m: float | None = None
    nut_length_m: float = 0.030
    nut_wall_m: float = 0.010
    radial_clearance_m: float = 0.0008
    segments: int = 72

    def __post_init__(self) -> None:
        _validate_positive("pitch_m", self.pitch_m)
        _validate_positive("major_diameter_m", self.major_diameter_m)
        _validate_positive("length_m", self.length_m)
        _validate_positive("nut_length_m", self.nut_length_m)
        _validate_positive("nut_wall_m", self.nut_wall_m)
        _validate_positive("radial_clearance_m", self.radial_clearance_m)
        if isinstance(self.starts, bool) or not isinstance(self.starts, int) or self.starts < 1:
            raise ValueError("starts must be an integer >= 1")
        if self.hand not in ("right", "left"):
            raise ValueError("hand must be 'right' or 'left'")
        if self.segments < 24:
            raise ValueError("segments must be >= 24")
        if self.thread_depth_m is not None:
            _validate_positive("thread_depth_m", self.thread_depth_m)
        if self.lead_m <= 0:
            raise ValueError("lead must be positive")
        if self.root_diameter_m <= 0:
            raise ValueError("thread depth removes the whole screw core")

    @property
    def lead_m(self) -> float:
        return self.starts * self.pitch_m

    @property
    def hand_sign(self) -> int:
        return 1 if self.hand == "right" else -1

    @property
    def depth_m(self) -> float:
        if self.thread_depth_m is not None:
            return self.thread_depth_m
        return min(self.pitch_m * 0.55, self.major_diameter_m * 0.08)

    @property
    def major_radius_m(self) -> float:
        return self.major_diameter_m * 0.5

    @property
    def root_radius_m(self) -> float:
        return self.major_radius_m - self.depth_m

    @property
    def root_diameter_m(self) -> float:
        return 2.0 * self.root_radius_m

    @property
    def mean_diameter_m(self) -> float:
        return self.major_diameter_m - self.depth_m

    @property
    def lead_angle_rad(self) -> float:
        return math.atan2(self.lead_m, math.pi * self.mean_diameter_m)

    @property
    def lead_angle_deg(self) -> float:
        return math.degrees(self.lead_angle_rad)

    def self_locking_margin(self, friction_coefficient: float) -> float:
        """Return tan(lambda) - mu; negative means the simple locking criterion.

        This is a geometry/friction indicator only.  Material, lubrication,
        load direction and thread form must not be reduced to this number.
        """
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

    def bounds(self) -> Dict[str, Tuple[float, float]]:
        if not self.vertices:
            return {}
        return {
            axis: (min(v[i] for v in self.vertices), max(v[i] for v in self.vertices))
            for i, axis in enumerate(("x", "y", "z"))
        }

    def append(self, other: "MeshData") -> "MeshData":
        offset = len(self.vertices)
        self.vertices.extend(other.vertices)
        self.faces.extend(tuple(i + offset for i in f) for f in other.faces)
        return self


def _cylinder(radius: float, length: float, segments: int, name: str,
             x0: float = 0.0) -> MeshData:
    """Closed cylinder along +X from x0 to x0+length."""
    verts: List[Vec3] = []
    faces: List[Tuple[int, ...]] = []
    for x in (x0, x0 + length):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            verts.append((x, radius * math.cos(a), radius * math.sin(a)))
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(segments + i for i in range(segments)))
    return MeshData(name, verts, faces)


def _helix_center(theta: float, spec: ScrewSpec, start_index: int = 0) -> Vec3:
    x = spec.lead_m * theta / (2.0 * math.pi) + start_index * spec.pitch_m
    return (x, 0.0, 0.0)


def helix_point(theta: float, radius: float, spec: ScrewSpec,
                start_index: int = 0) -> Vec3:
    """Point on a helix that stays within x=0..length for both hands.

    The x coordinate always advances with ``theta``; handedness changes the
    circumferential direction (the sign of the winding angle), not the sign of
    the body coordinate.  Axial motion sign is handled by ``ScrewDrive``.
    """
    x = spec.lead_m * theta / (2.0 * math.pi) + start_index * spec.pitch_m
    angle = theta if spec.hand == "right" else -theta
    return (x, radius * math.cos(angle), radius * math.sin(angle))


def thread_ribbon(spec: ScrewSpec, start_index: int, steps_per_turn: int = 48,
                  thread_width_m: float | None = None) -> MeshData:
    """One helical thread as a closed trapezoidal ribbon.

    The ribbon is built station-by-station around a helix.  Four profile points
    per station form a narrow solid ridge; this is intentionally not a true
    thread root/fillet or conjugate flank.
    """
    if thread_width_m is None:
        thread_width_m = max(spec.pitch_m * 0.28, 0.00025)
    # Axial extent of this start: starts at k*p plus the half ribbon width so
    # the swept profile stays inside the screw body at both ends.
    half_width = 0.5 * thread_width_m
    x_start = start_index * spec.pitch_m + half_width
    if x_start >= spec.length_m:
        return MeshData(f"thread_{start_index}", [], [])
    theta_start = 2.0 * math.pi * half_width / spec.lead_m
    theta_end = theta_start + 2.0 * math.pi * (
        spec.length_m - 2.0 * half_width - start_index * spec.pitch_m
    ) / spec.lead_m
    stations = max(8, int(math.ceil(theta_end / (2.0 * math.pi) * steps_per_turn)))
    verts: List[Vec3] = []
    faces: List[Tuple[int, ...]] = []
    profile = [
        (-0.5 * thread_width_m, 0.0),
        (-0.22 * thread_width_m, spec.depth_m),
        (0.22 * thread_width_m, spec.depth_m),
        (0.5 * thread_width_m, 0.0),
    ]
    for s in range(stations + 1):
        theta = theta_start + (theta_end - theta_start) * s / stations
        base = helix_point(theta, spec.root_radius_m, spec, start_index)
        angle = theta if spec.hand == "right" else -theta
        for axial, rad_off in profile:
            verts.append((
                base[0] + axial,
                (spec.root_radius_m + rad_off) * math.cos(angle),
                (spec.root_radius_m + rad_off) * math.sin(angle),
            ))
    n = len(profile)
    for s in range(stations):
        for k in range(n):
            a = s * n + k
            b = s * n + (k + 1) % n
            c = (s + 1) * n + (k + 1) % n
            d = (s + 1) * n + k
            faces.append((a, b, c, d))
    faces.append(tuple(range(n - 1, -1, -1)))
    last = stations * n
    faces.append(tuple(last + i for i in range(n)))
    return MeshData(f"thread_{start_index}", verts, faces)


def screw_core(spec: ScrewSpec) -> MeshData:
    return _cylinder(spec.root_radius_m, spec.length_m, spec.segments, "screw_core")


def screw_threads(spec: ScrewSpec, steps_per_turn: int = 48) -> List[MeshData]:
    return [thread_ribbon(spec, k, steps_per_turn) for k in range(spec.starts)]


def nut_ring(spec: ScrewSpec) -> MeshData:
    """Hollow nut body with an inner bore and two annular end caps."""
    seg = spec.segments
    outer = spec.major_radius_m + spec.nut_wall_m
    inner = spec.major_radius_m + spec.radial_clearance_m
    x0, x1 = -0.5 * spec.nut_length_m, 0.5 * spec.nut_length_m
    verts: List[Vec3] = []
    # four rings: end outer, end inner, other outer, other inner
    for x in (x0, x1):
        for r in (outer, inner):
            for i in range(seg):
                a = 2.0 * math.pi * i / seg
                verts.append((x, r * math.cos(a), r * math.sin(a)))
    faces: List[Tuple[int, ...]] = []
    def ring(which: int, i: int) -> int:
        return which * seg + i
    for i in range(seg):
        j = (i + 1) % seg
        # outer wall ring 0 -> 2
        faces.append((ring(0, i), ring(0, j), ring(2, j), ring(2, i)))
        # inner wall ring 1 -> 3
        faces.append((ring(1, j), ring(1, i), ring(3, i), ring(3, j)))
        # left cap outer->inner
        faces.append((ring(0, j), ring(0, i), ring(1, i), ring(1, j)))
        # right cap inner->outer
        faces.append((ring(3, j), ring(3, i), ring(2, i), ring(2, j)))
    return MeshData("nut_body", verts, faces)


def nut_internal_thread(spec: ScrewSpec, steps_per_turn: int = 36,
                        start_index: int = 0) -> MeshData:
    """A simplified internal helical ridge for the nut bore."""
    # A clearance-biased internal ridge: it is kept just outside the screw
    # crest so the simplified geometry does not fake a conjugate contact.
    r_base = spec.major_radius_m + spec.radial_clearance_m + 0.0012
    depth = min(spec.depth_m * 0.45, 0.0015)
    width = max(spec.pitch_m * 0.22, 0.0002)
    turns = max(1.0, spec.nut_length_m / spec.lead_m)
    theta_end = 2.0 * math.pi * turns
    stations = max(8, int(math.ceil(theta_end / (2.0 * math.pi) * steps_per_turn)))
    verts: List[Vec3] = []
    faces: List[Tuple[int, ...]] = []
    profile = [(-0.5 * width, 0.0), (-0.2 * width, -depth),
               (0.2 * width, -depth), (0.5 * width, 0.0)]
    for s in range(stations + 1):
        theta = theta_end * s / stations
        x = spec.lead_m * theta / (2.0 * math.pi) - 0.5 * spec.nut_length_m
        x += start_index * spec.pitch_m
        angle = theta if spec.hand == "right" else -theta
        for axial, rad_off in profile:
            verts.append((
                x + axial,
                (r_base + rad_off) * math.cos(angle),
                (r_base + rad_off) * math.sin(angle),
            ))
    n = len(profile)
    for s in range(stations):
        for k in range(n):
            faces.append((s * n + k, s * n + (k + 1) % n,
                          (s + 1) * n + (k + 1) % n, (s + 1) * n + k))
    faces.append(tuple(range(n - 1, -1, -1)))
    last = stations * n
    faces.append(tuple(last + i for i in range(n)))
    return MeshData("nut_internal_thread", verts, faces)


@dataclass
class ScrewAssembly:
    spec: ScrewSpec
    core: MeshData
    threads: List[MeshData]
    nut: MeshData
    nut_thread: MeshData

    def all_meshes(self) -> Dict[str, MeshData]:
        result = {"screw_core": self.core, "nut_body": self.nut,
                  "nut_internal_thread": self.nut_thread}
        for i, m in enumerate(self.threads):
            if m.vertices:
                result[f"screw_thread_{i}"] = m
        return result

    def bounds(self) -> Dict[str, Dict[str, Tuple[float, float]]]:
        return {name: mesh.bounds() for name, mesh in self.all_meshes().items()}

    def thread_axial_span_m(self) -> Tuple[float, float]:
        xs = [v[0] for m in self.threads for v in m.vertices]
        if not xs:
            return (0.0, 0.0)
        return (min(xs), max(xs))


def build_screw_assembly(spec: ScrewSpec, steps_per_turn: int = 48) -> ScrewAssembly:
    threads = screw_threads(spec, steps_per_turn)
    return ScrewAssembly(spec, screw_core(spec), threads, nut_ring(spec),
                         nut_internal_thread(spec))
