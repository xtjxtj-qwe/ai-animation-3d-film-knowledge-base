"""Reusable simple planetary gear geometry and Willis kinematics."""

from .planetary_geometry import (
    ExternalGear,
    PlanetPlacement,
    PlanetaryGearSet,
    planetary_set,
    rotate_point,
    transform_points,
)
from .planetary_kinematics import (
    PlanetaryKinematics,
    PlanetaryState,
    standard_planetary,
)
from .planetary_validation import (
    point_in_polygon,
    segment_intersection_count,
    validate_planetary,
)

__all__ = [
    "ExternalGear",
    "PlanetPlacement",
    "PlanetaryGearSet",
    "PlanetaryKinematics",
    "PlanetaryState",
    "point_in_polygon",
    "planetary_set",
    "rotate_point",
    "segment_intersection_count",
    "standard_planetary",
    "transform_points",
    "validate_planetary",
]
