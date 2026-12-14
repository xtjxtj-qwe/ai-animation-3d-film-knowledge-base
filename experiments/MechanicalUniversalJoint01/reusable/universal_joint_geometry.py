"""Teaching geometry for a single Cardan (cross-pin) universal joint.

Frame: input shaft along +X, joint centre at the origin.  The output shaft
axis is obtained by rotating +X about +Z by ``angle_rad``.  All lengths are
metres, all angles radians.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field


@dataclass(frozen=True)
class UJSpec:
    angle_rad: float = math.radians(15.0)
    fork_radius_m: float = 0.042
    fork_arm_width_m: float = 0.016
    fork_arm_thickness_m: float = 0.014
    cross_pin_radius_m: float = 0.008
    cross_half_span_m: float = 0.052
    tube_radius_m: float = 0.018
    input_length_m: float = 0.230
    output_length_m: float = 0.230
    phase_rad: float = 0.0

    def __post_init__(self) -> None:
        if not 0.0 <= self.angle_rad <= math.radians(45.0):
            raise ValueError("shaft angle must be within [0, 45] deg")
        for name in ("fork_radius_m", "fork_arm_width_m", "fork_arm_thickness_m",
                     "cross_pin_radius_m", "cross_half_span_m", "tube_radius_m",
                     "input_length_m", "output_length_m"):
            if getattr(self, name) <= 0:
                raise ValueError(f"{name} must be positive")
        if self.cross_half_span_m <= self.fork_radius_m:
            raise ValueError("cross span must exceed fork radius")
        if self.tube_radius_m >= self.fork_radius_m:
            raise ValueError("tube radius must be smaller than fork radius")
        if self.output_length_m + self.input_length_m < 2.0 * self.fork_radius_m:
            raise ValueError("shafts too short for the fork envelope")

    @property
    def angle_deg(self) -> float:
        return math.degrees(self.angle_rad)

    @property
    def input_axis(self) -> tuple[float, float, float]:
        return (1.0, 0.0, 0.0)

    @property
    def output_axis(self) -> tuple[float, float, float]:
        c, s = math.cos(self.angle_rad), math.sin(self.angle_rad)
        return (c, s, 0.0)

    @property
    def joint_centre(self) -> tuple[float, float, float]:
        return (0.0, 0.0, 0.0)

    @property
    def is_constant_velocity(self) -> bool:
        return abs(self.angle_rad) < 1e-12

    @property
    def kinematic_summary(self) -> dict:
        a = self.angle_rad
        return {
            "angle_deg": math.degrees(a),
            "ratio_min": math.cos(a),
            "ratio_max": 1.0 / math.cos(a) if math.cos(a) > 0 else float("inf"),
            "ratio_min_theta_deg": 0.0,
            "ratio_max_theta_deg": 90.0,
            "average_ratio_per_rev": 1.0,
        }


def rotate_about_z(vec: tuple[float, float, float], angle: float) -> tuple[float, float, float]:
    c, s = math.cos(angle), math.sin(angle)
    x, y, z = vec
    return (c * x - s * y, s * x + c * y, z)


def dot(a: tuple[float, float, float], b: tuple[float, float, float]) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a: tuple[float, float, float], b: tuple[float, float, float]):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def normalize(vec: tuple[float, float, float]) -> tuple[float, float, float]:
    n = math.sqrt(dot(vec, vec))
    if n < 1e-15:
        raise ValueError("cannot normalize a zero vector")
    return (vec[0] / n, vec[1] / n, vec[2] / n)


def cross_trunnion_axes(spec: UJSpec, theta: float, phi: float | None = None) -> tuple:
    """Return the two cross-pin axes in world coordinates.

    Convention (the one that makes ``tan(phi)=cos(alpha) tan(theta)`` exact):

    * at ``theta = 0`` the input trunnion is along +Z, i.e. perpendicular to the
      plane that contains both shaft axes;
    * the output trunnion at ``phi = 0`` is along ``(sin a, -cos a, 0)``, i.e.
      inside the shaft plane.

    ``axis_a`` rotates with the input, ``axis_b`` rotates with the output.  The
    two stay perpendicular for every theta only if ``phi`` obeys the Cardan law,
    so this function doubles as a geometric check of the kinematics.
    """
    a = spec.angle_rad
    t = theta + spec.phase_rad
    axis_a = normalize((0.0, -math.sin(t), math.cos(t)))
    if phi is None:
        phi = math.atan2(math.cos(a) * math.sin(t), math.cos(t))
    b0 = (math.sin(a), -math.cos(a), 0.0)
    w = cross(spec.output_axis, b0)
    axis_b = normalize((
        b0[0] * math.cos(phi) + w[0] * math.sin(phi),
        b0[1] * math.cos(phi) + w[1] * math.sin(phi),
        b0[2] * math.cos(phi) + w[2] * math.sin(phi),
    ))
    return axis_a, axis_b


@dataclass
class MeshData:
    vertices: list = field(default_factory=list)
    faces: list = field(default_factory=list)

    @property
    def vertex_count(self) -> int:
        return len(self.vertices)


def _ring(radius: float, segments: int, x_offset: float = 0.0, y: float = 0.0, z: float = 0.0) -> list:
    pts = []
    for i in range(segments):
        a = 2.0 * math.pi * i / segments
        pts.append((x_offset, y + radius * math.cos(a), z + radius * math.sin(a)))
    return pts


def build_tube(spec: UJSpec, length: float, segments: int = 20, direction: int = 1) -> MeshData:
    """Shaft tube along the local X axis, starting at the joint centre.

    ``direction=1`` grows towards +X (output side), ``-1`` towards -X (input
    side, i.e. behind the joint when the input axis is +X).
    """
    md = MeshData()
    r = spec.tube_radius_m
    back = _ring(r, segments, 0.0)
    front = _ring(r, segments, direction * length)
    md.vertices.extend(back)
    md.vertices.extend(front)
    for i in range(segments):
        j = (i + 1) % segments
        md.faces.append((i, j, segments + j))
        md.faces.append((i, segments + j, segments + i))
    md.faces.append(tuple(range(segments - 1, -1, -1)))
    md.faces.append(tuple(range(segments, 2 * segments)))
    return md


def build_fork(spec: UJSpec, direction: int = 1, segments: int = 20,
               arm_axis: str = "Z") -> MeshData:
    """Two-arm yoke: collar on the local X axis plus arms at +/-``arm_axis``.

    ``arm_axis="Z"`` gives arms at +/-Z (input yoke reference frame),
    ``"Y"`` rotates the arms onto +/-Y (output yoke reference frame).
    ``direction=+1`` puts the arms in front of the collar (x in [0, base], used
    for the input yoke which reaches towards the cross); ``-1`` puts them
    behind (x in [-base, 0], used for the output yoke which reaches back).
    """
    md = MeshData()
    r = spec.fork_radius_m
    w = spec.fork_arm_width_m / 2.0
    base = 0.42 * r
    z_in = 0.52 * r
    z_out = 1.00 * r

    # Collar: short cylinder centred on the joint plane.
    hub_r = 0.66 * r
    hub_len = 0.62 * r
    for x in (-hub_len / 2.0, hub_len / 2.0):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            md.vertices.append((x, hub_r * math.cos(a), hub_r * math.sin(a)))
    for i in range(segments):
        j = (i + 1) % segments
        md.faces.append((i, j, segments + j))
        md.faces.append((i, segments + j, segments + i))
    md.faces.append(tuple(range(segments - 1, -1, -1)))
    md.faces.append(tuple(range(segments, 2 * segments)))

    # Two arms as boxes straddling the +X or -X side of the collar.
    x0, x1 = (0.0, base) if direction > 0 else (-base, 0.0)
    for sign in (1.0, -1.0):
        lo, hi = sign * z_in, sign * z_out
        lo, hi = min(lo, hi), max(lo, hi)
        idx = len(md.vertices)
        md.vertices.extend([
            (x0, -w, lo), (x1, -w, lo), (x1, w, lo), (x0, w, lo),
            (x0, -w, hi), (x1, -w, hi), (x1, w, hi), (x0, w, hi),
        ])
        for f in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2),
                  (2, 6, 7, 3), (3, 7, 4, 0)):
            md.faces.append(tuple(idx + k for k in f))

    if arm_axis.upper() == "Y":
        md.vertices = [(x, z, -y) for (x, y, z) in md.vertices]
    elif arm_axis.upper() != "Z":
        raise ValueError("arm_axis must be 'Y' or 'Z'")
    return md


def build_cross(spec: UJSpec, segments: int = 12) -> MeshData:
    """Cross pin in local coordinates: arm A along +Z, arm B along +Y."""
    md = MeshData()
    r = spec.cross_pin_radius_m
    half = spec.cross_half_span_m
    for axis in ("Z", "Y"):
        start = len(md.vertices)
        for t in (-half, half):
            for i in range(segments):
                ang = 2.0 * math.pi * i / segments
                cy, cz = r * math.cos(ang), r * math.sin(ang)
                if axis == "Z":
                    md.vertices.append((cy, cz, t))
                else:
                    md.vertices.append((cy, t, cz))
        for i in range(segments):
            j = (i + 1) % segments
            md.faces.append((start + i, start + j, start + segments + j))
            md.faces.append((start + i, start + segments + j, start + segments + i))
        md.faces.append(tuple(start + k for k in range(segments - 1, -1, -1)))
        md.faces.append(tuple(start + k for k in range(segments, 2 * segments)))
    return md