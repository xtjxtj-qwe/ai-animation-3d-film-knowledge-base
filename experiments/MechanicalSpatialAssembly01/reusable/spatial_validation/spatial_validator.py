"""Graded spatial validator: static interference, motion collision, clearance.

Usage pattern
-------------
    validator = SpatialValidator(threshold_m=0.005)
    report = validator.check_pair("GearA", "GearB", mesh_a, mesh_b, frame=12)

    motion = MotionSpatialValidator(threshold_m=0.005)
    for frame, meshes in frames:            # meshes: name -> Mesh at this frame
        motion.add_frame(frame, meshes)
    report = motion.summary()

Every result keeps the detection level.  A coarse "candidate" is never renamed
as a confirmed collision.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable

from collision_detection import (
    AABB, OBB, Sphere, obb_sat_overlap, mesh_triangles_intersect,
    analyze_containment, ContainmentResult,
)
from clearance_check import mesh_clearance, ClearanceResult


@dataclass
class PairResult:
    name_a: str
    name_b: str
    frame: int | None
    aabb_candidate: bool
    obb_candidate: bool
    exact_collision: bool
    clearance: ClearanceResult
    verdict: str          # collision | candidate_only | safe | clearance_warning | unknown
    surface_intersection: bool = False
    containment: ContainmentResult | None = None
    collision_type: str | None = None
    safe_by_obb: bool = False

    def as_dict(self):
        return {
            "pair": [self.name_a, self.name_b],
            "frame": self.frame,
            "aabb_candidate": self.aabb_candidate,
            "obb_candidate": self.obb_candidate,
            "safe_by_obb": self.safe_by_obb,
            "surface_intersection": self.surface_intersection,
            "containment": self.containment.as_dict() if self.containment else None,
            "collision_type": self.collision_type,
            "exact_collision": self.exact_collision,
            "clearance": self.clearance.as_dict(),
            "verdict": self.verdict,
        }


class SpatialValidator:
    """Static check of one pose; can also be reused frame-by-frame."""

    def __init__(self, threshold_m: float = 0.005, use_obb: bool = True,
                 use_exact: bool = True):
        self.threshold_m = float(threshold_m)
        self.use_obb = bool(use_obb)
        self.use_exact = bool(use_exact)

    def check_pair(self, name_a: str, name_b: str, mesh_a, mesh_b,
                   frame: int | None = None, clearance_stride: int = 1,
                   clearance_max_distance: float | None = None) -> PairResult:
        aabb_a, aabb_b = mesh_a.aabb(), mesh_b.aabb()
        aabb_gap = aabb_a.distance(aabb_b)
        aabb_hit = aabb_a.overlaps(aabb_b)
        obb_hit = False
        surface, contained = False, ContainmentResult("not_checked", "unknown", "unknown")
        if aabb_hit and self.use_obb:
            obb_hit = obb_sat_overlap(mesh_a.obb(), mesh_b.obb())
        if not aabb_hit:
            contained = ContainmentResult(
                "not_applicable", mesh_a.topology().status(), mesh_b.topology().status())
        elif self.use_exact and (not self.use_obb or obb_hit):
            surface, _ = mesh_triangles_intersect(mesh_a, mesh_b)
            contained = analyze_containment(mesh_a, mesh_b, surface)
        exact = surface or contained.a_contained_in_b or contained.b_contained_in_a
        if surface and contained.partial_volume_overlap:
            collision_type = "partial_volume_overlap"
        elif surface:
            collision_type = "surface_intersection"
        elif contained.a_contained_in_b:
            collision_type = "solid_containment_a_in_b"
        elif contained.b_contained_in_a:
            collision_type = "solid_containment_b_in_a"
        else:
            collision_type = None
        if clearance_max_distance is not None and aabb_gap > clearance_max_distance:
            # Conservative AABB lower bound; no need for the expensive sampled test.
            clearance = ClearanceResult(
                aabb_gap, aabb_gap, aabb_gap, aabb_gap < self.threshold_m,
                self.threshold_m, level="aabb_lower_bound")
        else:
            clearance = mesh_clearance(mesh_a, mesh_b, self.threshold_m,
                                       sample_stride=clearance_stride)
        if exact:
            verdict = "collision"
            clearance.signed_m = -abs(clearance.sampled_min_m) if clearance.sampled_min_m else 0.0
            clearance.below_threshold = True
        elif aabb_hit and contained.status.startswith("unknown"):
            # Open / non-manifold mesh: containment cannot be decided.
            verdict = "unknown"
        elif self.use_obb and aabb_hit and not obb_hit:
            # Real OBB separation is a valid rejection of the AABB false positive.
            verdict = "safe"
        elif aabb_hit or obb_hit:
            verdict = "candidate_only"
        elif clearance.below_threshold:
            verdict = "clearance_warning"
        else:
            verdict = "safe"
        return PairResult(name_a, name_b, frame, aabb_hit, obb_hit, exact,
                          clearance, verdict, surface, contained, collision_type,
                          safe_by_obb=(verdict == "safe" and aabb_hit))


@dataclass
class MotionSpatialValidator:
    """Collect per-frame pair results and summarise collisions / gaps."""
    threshold_m: float = 0.005
    use_obb: bool = True
    use_exact: bool = True
    pairs: list[tuple[str, str]] = field(default_factory=list)
    results: list[PairResult] = field(default_factory=list)

    def __post_init__(self):
        self._validator = SpatialValidator(self.threshold_m, self.use_obb, self.use_exact)

    def add_frame(self, frame: int, meshes: dict, pairs: list[tuple[str, str]] | None = None):
        for a, b in pairs or self.pairs:
            if a not in meshes or b not in meshes:
                continue
            self.results.append(self._validator.check_pair(a, b, meshes[a], meshes[b], frame))

    def summary(self) -> dict:
        collisions = [r for r in self.results if r.exact_collision]
        candidates = [r for r in self.results if not r.exact_collision and
                      (r.aabb_candidate or r.obb_candidate)]
        warnings = [r for r in self.results if r.verdict == "clearance_warning"]
        unknown = [r for r in self.results if r.verdict == "unknown"]
        contained = [r for r in collisions if r.collision_type and
                     r.collision_type.startswith("solid_containment")]
        frames = sorted({r.frame for r in collisions if r.frame is not None})
        min_gap = min((r.clearance.sampled_min_m for r in self.results), default=float("inf"))

        def brief(r: PairResult):
            return {"pair": [r.name_a, r.name_b], "frame": r.frame,
                    "aabb": r.aabb_candidate, "obb": r.obb_candidate}

        return {
            "frames_checked": len({r.frame for r in self.results if r.frame is not None}),
            "pair_checks": len(self.results),
            "exact_collisions": len(collisions),
            "containment_collisions": len(contained),
            "collision_pairs": brief_list(collisions),
            "collision_frames": frames,
            "coarse_only_candidates": len(candidates),
            "candidate_pairs": brief_list(candidates[:50]),
            "unknown_verdicts": len(unknown),
            "clearance_warnings": len(warnings),
            "warning_pairs": brief_list(warnings[:50]),
            "min_sampled_clearance_m": None if min_gap == float("inf") else min_gap,
            "threshold_m": self.threshold_m,
            "note": "AABB/OBB hits are candidates only; surface intersection or "
                    "solid containment is exact. Open/non-manifold meshes give UNKNOWN. "
                    "Motion is discrete frame sampling, not swept-volume detection. "
                    "Clearance is a vertex-triangle sample.",
        }

    def as_json(self) -> dict:
        out = self.summary()
        out["records"] = [r.as_dict() for r in self.results]
        return out


def brief_list(items):
    return [
        {"pair": [r.name_a, r.name_b], "frame": r.frame,
         "aabb": r.aabb_candidate, "obb": r.obb_candidate,
         "exact": r.exact_collision}
        for r in items
    ]


__all__ = ["SpatialValidator", "MotionSpatialValidator", "PairResult"]
