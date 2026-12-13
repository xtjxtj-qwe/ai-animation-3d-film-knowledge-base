"""Geometry for a planar radial cam and a translating roller follower.

The module works in the cam-fixed X-Z plane, in metres.  The follower axis
at cam angle ``theta`` is the direction ``(sin(theta), cos(theta))``.  The
roller-centre pitch point is::

    P(theta) = (Rb + Rr + s(theta)) * (sin(theta), cos(theta))

The working cam profile is the inward normal offset of the pitch curve by
the roller radius::

    C(theta) = P(theta) - Rr * n(theta)

where ``n`` is the outward unit normal of the pitch curve.  This is the
physical cam boundary; it is not the pitch curve itself.

Only standard-library Python is used.  No Blender object names, scene paths
or absolute paths are part of this module.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

try:  # package import
    from .cam_motion import CamMotion, MotionSample
except ImportError:  # direct import from the reusable directory
    from cam_motion import CamMotion, MotionSample

Point2D = Tuple[float, float]


def unsigned_acute_pressure_angle_deg(dot: float) -> float:
    """Return the unsigned acute angle between two unoriented lines, in degrees.

    The public contract of this module is ``0 <= angle <= 90``.  A raw
    ``acos(dot)`` can return a 90-180 degree obtuse angle when the normal
    points against the follower direction; using ``abs(dot)`` keeps the
    documented unsigned-acute convention.  This intentionally does not
    encode which side the normal leans toward.
    """
    value = min(1.0, abs(float(dot)))
    return math.degrees(math.acos(value))


@dataclass(frozen=True)
class CamProfileSample:
    """One sampled point on the pitch curve and working profile."""

    theta_deg: float
    theta_mod_deg: float
    phase: str
    s_m: float
    pitch_radius_m: float
    pitch_x_m: float
    pitch_z_m: float
    normal_x: float
    normal_z: float
    profile_x_m: float
    profile_z_m: float
    profile_radius_m: float
    pressure_angle_deg: float

    def as_dict(self) -> dict:
        return {
            "theta_deg": self.theta_deg,
            "theta_mod_deg": self.theta_mod_deg,
            "phase": self.phase,
            "s_m": self.s_m,
            "pitch_radius_m": self.pitch_radius_m,
            "pitch_x_m": self.pitch_x_m,
            "pitch_z_m": self.pitch_z_m,
            "normal_x": self.normal_x,
            "normal_z": self.normal_z,
            "profile_x_m": self.profile_x_m,
            "profile_z_m": self.profile_z_m,
            "profile_radius_m": self.profile_radius_m,
            "pressure_angle_deg": self.pressure_angle_deg,
        }


class CamProfile:
    """Build pitch/work profiles from a :class:`CamMotion` instance."""

    def __init__(
        self,
        motion: CamMotion,
        base_radius_m: float,
        roller_radius_m: float,
    ) -> None:
        if base_radius_m <= 0.0:
            raise ValueError("base_radius_m must be positive")
        if roller_radius_m < 0.0:
            raise ValueError("roller_radius_m must be non-negative")
        self.motion = motion
        self.base_radius_m = float(base_radius_m)
        self.roller_radius_m = float(roller_radius_m)

    # ------------------------------------------------------------------
    # one angle
    # ------------------------------------------------------------------
    def sample(self, theta_deg: float) -> CamProfileSample:
        """Evaluate pitch point, normal, working point and pressure angle."""
        m: MotionSample = self.motion.sample(theta_deg)
        t = math.radians(m.theta_mod_deg)
        r_pitch = self.base_radius_m + self.roller_radius_m + m.s_m

        px = r_pitch * math.sin(t)
        pz = r_pitch * math.cos(t)

        # dR/dtheta = ds/dtheta (per radian).
        dx = m.ds_dtheta_m_per_rad * math.sin(t) + r_pitch * math.cos(t)
        dz = m.ds_dtheta_m_per_rad * math.cos(t) - r_pitch * math.sin(t)
        tangent_len = math.hypot(dx, dz)
        if tangent_len < 1e-15:
            raise ValueError("degenerate pitch-curve tangent")
        nx = -dz / tangent_len
        nz = dx / tangent_len

        cx = px - self.roller_radius_m * nx
        cz = pz - self.roller_radius_m * nz

        follower_x = math.sin(t)
        follower_z = math.cos(t)
        dot = nx * follower_x + nz * follower_z
        pressure_deg = unsigned_acute_pressure_angle_deg(dot)

        return CamProfileSample(
            theta_deg=m.theta_deg,
            theta_mod_deg=m.theta_mod_deg,
            phase=m.phase,
            s_m=m.s_m,
            pitch_radius_m=r_pitch,
            pitch_x_m=px,
            pitch_z_m=pz,
            normal_x=nx,
            normal_z=nz,
            profile_x_m=cx,
            profile_z_m=cz,
            profile_radius_m=math.hypot(cx, cz),
            pressure_angle_deg=pressure_deg,
        )

    def samples(self, count: int = 1440) -> List[CamProfileSample]:
        """Return ``count`` samples over 0 <= theta < 360 (no duplicate)."""
        if count < 3:
            raise ValueError("count must be at least 3")
        return [self.sample(360.0 * i / float(count)) for i in range(count)]

    def working_points(self, count: int = 1440, closed: bool = True) -> List[Point2D]:
        """Return working-profile points as a plain list of ``(x, z)``."""
        points = [(s.profile_x_m, s.profile_z_m) for s in self.samples(count)]
        if closed:
            points.append(points[0])
        return points

    def pitch_points(self, count: int = 1440, closed: bool = True) -> List[Point2D]:
        points = [(s.pitch_x_m, s.pitch_z_m) for s in self.samples(count)]
        if closed:
            points.append(points[0])
        return points

    def closure_error(self) -> float:
        """Distance between independently evaluated theta=0 and theta=360."""
        a = self.sample(0.0)
        b = self.sample(self.motion.phases.cycle_deg)
        return math.hypot(a.profile_x_m - b.profile_x_m, a.profile_z_m - b.profile_z_m)

    # ------------------------------------------------------------------
    # geometry checks
    # ------------------------------------------------------------------
    @staticmethod
    def point_segment_distance(
        p: Point2D,
        a: Point2D,
        b: Point2D,
    ) -> Tuple[float, Point2D, float]:
        """Distance from point ``p`` to segment ``ab`` and the projection."""
        vx, vz = b[0] - a[0], b[1] - a[1]
        wx, wz = p[0] - a[0], p[1] - a[1]
        vv = vx * vx + vz * vz
        if vv < 1e-15:
            return math.hypot(p[0] - a[0], p[1] - a[1]), a, 0.0
        t = max(0.0, min(1.0, (wx * vx + wz * vz) / vv))
        q = (a[0] + t * vx, a[1] + t * vz)
        return math.hypot(p[0] - q[0], p[1] - q[1]), q, t

    @staticmethod
    def curvature_radii(points: Sequence[Point2D]) -> List[Tuple[int, float, float]]:
        """Return ``(index, signed_curvature, radius)`` for a polyline.

        Positive curvature is counter-clockwise/convex under the usual
        x-z orientation.  ``radius`` is ``inf`` for a locally straight
        neighbourhood.  The function accepts an optionally closed list
        whose last point equals the first.
        """
        if len(points) < 3:
            raise ValueError("need at least three points")
        closed = points[0] == points[-1]
        m = len(points) - 1 if closed else len(points)
        out: List[Tuple[int, float, float]] = []
        for i in range(m):
            p0 = points[(i - 1) % m]
            p1 = points[i]
            p2 = points[(i + 1) % m]
            a = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
            b = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
            c = math.hypot(p2[0] - p0[0], p2[1] - p0[1])
            area2 = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
            denom = a * b * c
            kappa = 2.0 * area2 / denom if denom > 1e-15 else 0.0
            radius = 1.0 / abs(kappa) if abs(kappa) > 1e-15 else float("inf")
            out.append((i, kappa, radius))
        return out

    @staticmethod
    def segment_intersection_count(points: Sequence[Point2D]) -> int:
        """Count proper self-intersections of a closed polyline.

        Adjacent segments and the first/last closure pair are excluded.
        This is the same simple counting rule used by the audited experiment.
        """
        if len(points) < 4:
            return 0
        closed = points[0] == points[-1]
        m = len(points) - 1 if closed else len(points)
        count = 0
        for i in range(m):
            a = points[i]
            b = points[(i + 1) % m]
            for j in range(i + 2, m):
                if i == 0 and j == m - 1:
                    continue
                c = points[j]
                d = points[(j + 1) % m]

                def cross(o: Point2D, p: Point2D, q: Point2D) -> float:
                    return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])

                def on_seg(o: Point2D, p: Point2D, q: Point2D) -> bool:
                    return (min(o[0], q[0]) <= p[0] <= max(o[0], q[0])
                            and min(o[1], q[1]) <= p[1] <= max(o[1], q[1]))

                d1 = cross(c, d, a)
                d2 = cross(c, d, b)
                d3 = cross(a, b, c)
                d4 = cross(a, b, d)
                hit = False
                if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and \
                   ((d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)):
                    hit = True
                elif abs(d1) < 1e-12 and on_seg(c, d, a):
                    hit = True
                elif abs(d2) < 1e-12 and on_seg(c, d, b):
                    hit = True
                elif abs(d3) < 1e-12 and on_seg(a, b, c):
                    hit = True
                elif abs(d4) < 1e-12 and on_seg(a, b, d):
                    hit = True
                if hit:
                    count += 1
        return count

    def statistics(self, count: int = 1440) -> dict:
        """Return sampled geometry checks and pressure-angle extrema."""
        if count < 3:
            raise ValueError("count must be at least 3")
        samples = self.samples(count)
        points = [(s.profile_x_m, s.profile_z_m) for s in samples]
        points.append(points[0])

        curv = self.curvature_radii(points)
        finite_radii = [r for _, _, r in curv if math.isfinite(r)]
        min_radius = min(finite_radii) if finite_radii else float("inf")
        max_pressure = max(samples, key=lambda s: s.pressure_angle_deg)
        profile_radii = [s.profile_radius_m for s in samples]
        pitch_radii = [s.pitch_radius_m for s in samples]

        return {
            "profile_samples": count,
            "closure_error_m": self.closure_error(),
            "profile_self_intersections": self.segment_intersection_count(points),
            "min_curvature_radius_m": min_radius,
            "max_abs_curvature_1_per_m": max(
                (abs(k) for _, k, _ in curv), default=0.0
            ),
            "profile_radius_min_m": min(profile_radii),
            "profile_radius_max_m": max(profile_radii),
            "pitch_radius_min_m": min(pitch_radii),
            "pitch_radius_max_m": max(pitch_radii),
            "max_pressure_angle_deg": max_pressure.pressure_angle_deg,
            "max_pressure_angle_at_theta_deg": max_pressure.theta_mod_deg,
            "roller_radius_m": self.roller_radius_m,
            "roller_radius_is_larger_than_min_curvature": (
                self.roller_radius_m > min_radius
            ),
        }
