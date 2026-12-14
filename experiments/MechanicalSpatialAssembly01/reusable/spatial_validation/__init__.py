"""Reusable spatial validation (stage 08). Pure Python, no Blender import."""

import sys
from pathlib import Path

_HERE = str(Path(__file__).resolve().parent)
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from collision_detection import (  # noqa: E402,F401
    AABB, OBB, Sphere, Mesh, aabb_overlap, obb_sat_overlap,
    mesh_triangles_intersect, triangles_intersect, point_triangle_distance,
)
from clearance_check import ClearanceResult, mesh_clearance, box_clearance  # noqa: E402,F401
from spatial_validator import (  # noqa: E402,F401
    SpatialValidator, MotionSpatialValidator, PairResult,
)

__all__ = [
    "AABB", "OBB", "Sphere", "Mesh", "aabb_overlap", "obb_sat_overlap",
    "mesh_triangles_intersect", "triangles_intersect", "point_triangle_distance",
    "ClearanceResult", "mesh_clearance", "box_clearance",
    "SpatialValidator", "MotionSpatialValidator", "PairResult",
]
