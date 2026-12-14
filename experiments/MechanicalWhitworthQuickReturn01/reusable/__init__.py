"""Whitworth quick-return teaching modules."""

from .whitworth_geometry import (  # noqa: F401
    MeshData,
    WhitworthSpec,
    build_assembly,
    build_crank_disk,
    build_slider,
    build_slotted_lever,
)
from .whitworth_motion import WhitworthDrive, WhitworthState  # noqa: F401
from .whitworth_validation import validate_whitworth  # noqa: F401

__all__ = [
    "MeshData", "WhitworthSpec", "build_assembly", "build_crank_disk",
    "build_slider", "build_slotted_lever", "WhitworthDrive", "WhitworthState",
    "validate_whitworth",
]
