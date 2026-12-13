"""Geometric contact validation for the reusable radial-cam model.

The validator measures the shortest distance from each roller centre to the
sampled working profile.  For a correct contact:

    distance = roller_radius + gap

so a negative gap is penetration and a positive gap is separation/floating.
The pressure angle is reported as an unsigned acute angle between the
contact normal and the follower translation direction, matching the
audited experiment's convention.

No contact solver, spring, friction or inertia model is implemented.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

try:  # package import
    from .cam_profile import CamProfile, Point2D, unsigned_acute_pressure_angle_deg
except ImportError:  # direct import from the reusable directory
    from cam_profile import CamProfile, Point2D, unsigned_acute_pressure_angle_deg


@dataclass(frozen=True)
class ContactSample:
    theta_deg: float
    phase: str
    roller_center_x_m: float
    roller_center_z_m: float
    contact_x_m: float
    contact_z_m: float
    distance_m: float
    gap_m: float
    penetration_m: float
    separation_m: float
    pressure_angle_deg: float
    contact_segment_index: int

    def as_dict(self) -> dict:
        return {
            "theta_deg": self.theta_deg,
            "phase": self.phase,
            "roller_center_x_m": self.roller_center_x_m,
            "roller_center_z_m": self.roller_center_z_m,
            "contact_x_m": self.contact_x_m,
            "contact_z_m": self.contact_z_m,
            "distance_m": self.distance_m,
            "gap_m": self.gap_m,
            "penetration_m": self.penetration_m,
            "separation_m": self.separation_m,
            "pressure_angle_deg": self.pressure_angle_deg,
            "contact_segment_index": self.contact_segment_index,
        }


@dataclass(frozen=True)
class ContactReport:
    samples: List[ContactSample]
    min_gap_m: float
    max_gap_m: float
    max_penetration_m: float
    max_separation_m: float
    max_pressure_angle_deg: float
    max_pressure_angle_at_theta_deg: float
    tolerance_m: float
    passes_tolerance: bool

    def summary(self) -> dict:
        return {
            "sample_count": len(self.samples),
            "min_gap_m": self.min_gap_m,
            "max_gap_m": self.max_gap_m,
            "max_penetration_m": self.max_penetration_m,
            "max_separation_m": self.max_separation_m,
            "max_pressure_angle_deg": self.max_pressure_angle_deg,
            "max_pressure_angle_at_theta_deg": self.max_pressure_angle_at_theta_deg,
            "tolerance_m": self.tolerance_m,
            "passes_tolerance": self.passes_tolerance,
        }


def nearest_on_polyline(
    point: Point2D,
    points: Sequence[Point2D],
) -> Tuple[float, Point2D, int]:
    """Return ``(distance, nearest point, segment index)`` for a closed polyline."""
    if len(points) < 2:
        raise ValueError("polyline needs at least two points")
    best_distance = float("inf")
    best_point = points[0]
    best_index = -1
    count = len(points) - 1
    for i in range(count):
        distance, q, _ = CamProfile.point_segment_distance(point, points[i], points[i + 1])
        if distance < best_distance:
            best_distance = distance
            best_point = q
            best_index = i
    return best_distance, best_point, best_index


def validate_contact(
    profile: CamProfile,
    sample_count: int = 720,
    profile_samples: int = 1440,
    tolerance_m: float = 0.001,
) -> ContactReport:
    """Validate roller contact at ``sample_count + 1`` angles over one turn.

    Parameters
    ----------
    profile:
        A :class:`CamProfile` with ``motion``, ``base_radius_m`` and
        ``roller_radius_m``.
    sample_count:
        Number of intervals used for contact sampling; angles are
        ``360 * i / sample_count`` from 0 through 360 inclusive.
    profile_samples:
        Number of working-profile segments used for nearest-point search.
    tolerance_m:
        Allowed maximum absolute penetration and separation.
    """
    if sample_count < 1:
        raise ValueError("sample_count must be at least 1")
    if profile_samples < 3:
        raise ValueError("profile_samples must be at least 3")

    points = profile.working_points(profile_samples, closed=True)
    records: List[ContactSample] = []
    for i in range(sample_count + 1):
        theta = 360.0 * i / float(sample_count)
        motion_sample = profile.motion.sample(theta)
        t = math.radians(motion_sample.theta_mod_deg)
        r_pitch = profile.base_radius_m + profile.roller_radius_m + motion_sample.s_m
        rx = r_pitch * math.sin(t)
        rz = r_pitch * math.cos(t)

        distance, nearest, segment_index = nearest_on_polyline((rx, rz), points)
        gap = distance - profile.roller_radius_m
        ex, ez = rx - nearest[0], rz - nearest[1]
        normal_length = math.hypot(ex, ez)
        if normal_length > 1e-15:
            # Outward contact normal, from cam surface to roller centre.
            follower_dot = (ex / normal_length) * math.sin(t) + (ez / normal_length) * math.cos(t)
        else:
            follower_dot = 1.0
        pressure = unsigned_acute_pressure_angle_deg(follower_dot)

        records.append(ContactSample(
            theta_deg=theta,
            phase=motion_sample.phase,
            roller_center_x_m=rx,
            roller_center_z_m=rz,
            contact_x_m=nearest[0],
            contact_z_m=nearest[1],
            distance_m=distance,
            gap_m=gap,
            penetration_m=max(0.0, -gap),
            separation_m=max(0.0, gap),
            pressure_angle_deg=pressure,
            contact_segment_index=segment_index,
        ))

    min_gap = min(r.gap_m for r in records)
    max_gap = max(r.gap_m for r in records)
    max_penetration = max(r.penetration_m for r in records)
    max_separation = max(r.separation_m for r in records)
    max_pressure_record = max(records, key=lambda r: r.pressure_angle_deg)

    return ContactReport(
        samples=records,
        min_gap_m=min_gap,
        max_gap_m=max_gap,
        max_penetration_m=max_penetration,
        max_separation_m=max_separation,
        max_pressure_angle_deg=max_pressure_record.pressure_angle_deg,
        max_pressure_angle_at_theta_deg=max_pressure_record.theta_deg,
        tolerance_m=tolerance_m,
        passes_tolerance=(max(max_penetration, max_separation) <= tolerance_m),
    )
