"""Reusable standard external spur-gear geometry and kinematics."""

from .gear_geometry import SpurGear, external_center_distance_m
from .gear_motion import ExternalGearPair, center_positions, standard_external_pair
from .gear_validation import (
    gear_profile,
    interference_scan,
    phase_errors,
    segment_intersection_count,
    validate_pair,
)

__all__ = [
    "SpurGear",
    "external_center_distance_m",
    "ExternalGearPair",
    "center_positions",
    "standard_external_pair",
    "gear_profile",
    "interference_scan",
    "phase_errors",
    "segment_intersection_count",
    "validate_pair",
]
