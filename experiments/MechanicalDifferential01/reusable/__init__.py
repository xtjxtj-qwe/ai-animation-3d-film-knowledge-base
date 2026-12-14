"""Open bevel-gear differential teaching modules."""

from .differential_geometry import (  # noqa: F401
    BevelSpec,
    DifferentialAssembly,
    DifferentialSpec,
    MeshData,
    build_carrier,
    build_cross_pin,
    build_differential,
    mirror_x,
    mirror_z,
)
from .differential_motion import (  # noqa: F401
    DifferentialState,
    OpenDifferential,
    output_speeds,
)
from .differential_validation import validate_differential  # noqa: F401

__all__ = [
    "BevelSpec", "DifferentialAssembly", "DifferentialSpec", "MeshData",
    "build_carrier", "build_cross_pin", "build_differential", "mirror_x",
    "mirror_z", "DifferentialState", "OpenDifferential", "output_speeds",
    "validate_differential",
]
