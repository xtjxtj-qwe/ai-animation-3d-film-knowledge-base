"""Reusable standard rack-and-pinion geometry and kinematics."""

from .rack_geometry import PinionGear, Rack
from .rack_motion import RackPinionPair, center_positions, standard_rack_pinion
from .rack_validation import (
    interference_scan,
    phase_errors,
    rack_profile,
    segment_intersection_count,
    validate_pair,
)

__all__ = [
    "PinionGear",
    "Rack",
    "RackPinionPair",
    "center_positions",
    "standard_rack_pinion",
    "interference_scan",
    "phase_errors",
    "rack_profile",
    "segment_intersection_count",
    "validate_pair",
]
