"""Straight bevel gear teaching modules."""

from .bevel_geometry import (  # noqa: F401
    BevelAssembly,
    BevelSpec,
    MeshData,
    build_bevel_gear,
    build_bevel_pair,
    build_shaft,
)
from .bevel_motion import (  # noqa: F401
    BevelPair,
    BevelState,
    pitch_line_speed,
    wheel_turn_per_pinion_turn_deg,
)
from .bevel_validation import validate_bevel_pair  # noqa: F401

__all__ = [
    "BevelAssembly", "BevelSpec", "MeshData", "build_bevel_gear",
    "build_bevel_pair", "build_shaft", "BevelPair", "BevelState",
    "pitch_line_speed", "wheel_turn_per_pinion_turn_deg", "validate_bevel_pair",
]
