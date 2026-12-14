"""Single Cardan universal joint: geometry, kinematics, validation."""

from .universal_joint_geometry import (
    MeshData,
    UJSpec,
    build_cross,
    build_fork,
    build_tube,
    cross_trunnion_axes,
    dot,
    normalize,
    rotate_about_z,
)
from .universal_joint_kinematics import UJState, UniversalJoint
from .universal_joint_validation import ANGLES_DEG, validate_universal_joint

__all__ = [
    "MeshData", "UJSpec", "build_cross", "build_fork", "build_tube",
    "cross_trunnion_axes", "dot", "normalize", "rotate_about_z",
    "UJState", "UniversalJoint", "ANGLES_DEG", "validate_universal_joint",
]