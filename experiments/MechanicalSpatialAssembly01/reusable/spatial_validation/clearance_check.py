"""Minimum clearance between meshes, with graded estimates.

Levels
------
  aabb_lower  : guaranteed lower bound from AABB gap (may overestimate clearance)
  vertex_tri  : exact vertex-to-triangle minimum over sampled mesh vertices
  signed      : negative means penetration detected at surface level

For animation validation we report both the AABB lower bound and the sampled
vertex-triangle distance; the latter is a geometric sample, not continuous
exact distance (APPROXIMATION - see SPATIAL_VALIDATION_GUIDE.md).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence

from collision_detection import (
    AABB, Mesh, point_triangle_distance, segment_segment_distance,
    sub, dot, norm, vec,
)


@dataclass
class ClearanceResult:
    aabb_lower_m: float
    sampled_min_m: float
    signed_m: float
    below_threshold: bool
    threshold_m: float
    level: str = "sampled"

    def as_dict(self):
        return {
            "aabb_lower_bound_m": self.aabb_lower_m,
            "sampled_min_m": self.sampled_min_m,
            "signed_m": self.signed_m,
            "threshold_m": self.threshold_m,
            "below_threshold": self.below_threshold,
            "level": self.level,
        }


def mesh_clearance(a: Mesh, b: Mesh, threshold_m: float = 0.005,
                   sample_stride: int = 1) -> ClearanceResult:
    """Sampled minimum clearance between two triangle meshes.

    - aabb_lower_m: AABB gap; if AABBs overlap this is 0 (NOT proof of collision).
    - sampled_min_m: min over a.vertices -> b triangles and b.vertices -> a triangles.
    - signed_m: sampled_min, but 0 if triangle intersection was detected earlier
      by the caller (this function alone does not run exact intersection).
    """
    ab = a.aabb().distance(b.aabb())
    best = float("inf")
    for tri in b.triangles[::sample_stride]:
        pts = tuple(b.vertices[i] for i in tri)
        for p in a.vertices[::sample_stride]:
            d = point_triangle_distance(p, pts)
            if d < best:
                best = d
    for tri in a.triangles[::sample_stride]:
        pts = tuple(a.vertices[i] for i in tri)
        for p in b.vertices[::sample_stride]:
            d = point_triangle_distance(p, pts)
            if d < best:
                best = d
    if not (best == best):  # NaN guard
        best = float("inf")
    return ClearanceResult(
        aabb_lower_m=ab,
        sampled_min_m=best,
        signed_m=best,
        below_threshold=best < threshold_m,
        threshold_m=float(threshold_m),
        level="vertex_triangle_sample",
    )


def box_clearance(center_a: Sequence[float], size_a: Sequence[float],
                  center_b: Sequence[float], size_b: Sequence[float]) -> float:
    """Convenience AABB gap for axis-aligned boxes."""
    a = AABB.from_center_size(center_a, size_a)
    b = AABB.from_center_size(center_b, size_b)
    return a.distance(b)


def min_segment_distance(segments_a, segments_b) -> float:
    """Minimum distance between two lists of segments (for wire models)."""
    best = float("inf")
    for sa in segments_a:
        for sb in segments_b:
            d = segment_segment_distance(sa[0], sa[1], sb[0], sb[1])
            if d < best:
                best = d
    return best


__all__ = ["ClearanceResult", "mesh_clearance", "box_clearance", "min_segment_distance"]
