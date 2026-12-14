"""Frame-by-frame spatial validation of the reopened Blender assembly.

Uses the actual mesh surfaces of the assembled objects.  AABB / OBB are graded
candidates; only exact triangle intersection is counted as a collision.
Intended mates (shaft-bearing, slider-guide) are recorded but separated from
unexpected collisions.

Run:
  blender -b blend/MechanicalSpatialAssembly01.blend \
      --python scripts/run_scene_spatial_validation.py
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
for path in (STAGE / "reusable" / "assembly_structure",
             STAGE / "reusable" / "spatial_validation"):
    path_str = str(path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

from collision_detection import Mesh  # noqa: E402
from spatial_validator import SpatialValidator  # noqa: E402
from transform import matrix4_to_quat  # noqa: E402
from mathutils import Vector  # noqa: E402


class BlenderWorldTransform:
    """Adapter exposing quaternion + apply() for the pure-Python OBB builder."""

    def __init__(self, matrix):
        self._matrix = matrix.copy()
        self.quaternion = matrix4_to_quat(tuple(tuple(row) for row in matrix))

    def apply(self, point):
        return tuple(self._matrix @ Vector(point))

THRESHOLD_M = 0.003
PAIRS = [
    ("Slider", "Table", "clearance"),
    ("Slider", "GuideRail", "intended_contact"),
    ("ConnectingRod", "GuideRail", "clearance"),
    ("Crank", "Table", "clearance"),
    ("GearDriver", "GearDriven", "gear_mesh"),
    ("GearDriver", "Motor", "intended_contact"),
    ("GearDriven", "Crank", "intended_contact"),
    ("CamDisc", "Workpiece", "clearance"),
    ("ClampPad", "Workpiece", "intended_contact"),
    ("ClampPad", "Table", "clearance"),
    ("ClampArm", "Table", "clearance"),
]
# The involute profile is dense; exact intersection is sampled on these frames.
DETAIL_EVERY = 4
EXACT_EVERY_BY_PAIR = {("GearDriver", "GearDriven"): 16}
CLEARANCE_STRIDE_BY_PAIR = {("GearDriver", "GearDriven"): 4}


def world_mesh(obj: bpy.types.Object) -> Mesh:
    """Keep local vertices + the real world transform (true OBB construction)."""
    data = obj.data
    data.calc_loop_triangles()
    verts = [tuple(v.co) for v in data.vertices]
    tris = [tuple(tri.vertices) for tri in data.loop_triangles]
    return Mesh.from_local(verts, tris, BlenderWorldTransform(obj.matrix_world))


def main():
    scene = bpy.context.scene
    objects = {o.name: o for o in scene.objects if o.get("assembly_kind") == "part"}
    for a, b, _ in PAIRS:
        if a not in objects or b not in objects:
            raise SystemExit(f"missing object for collision pair: {a} / {b}")

    validator = SpatialValidator(threshold_m=THRESHOLD_M)
    records = []
    for frame_no in range(scene.frame_start, scene.frame_end + 1):
        scene.frame_set(frame_no)
        meshes = {name: world_mesh(obj) for name, obj in objects.items()}
        frame_index = frame_no - scene.frame_start
        detailed = frame_index % DETAIL_EVERY == 0
        for a, b, category in PAIRS:
            exact_every = EXACT_EVERY_BY_PAIR.get((a, b), DETAIL_EVERY)
            use_exact = detailed and frame_index % exact_every == 0
            local = SpatialValidator(THRESHOLD_M, use_obb=True, use_exact=use_exact)
            result = local.check_pair(
                a, b, meshes[a], meshes[b], frame_no,
                clearance_stride=CLEARANCE_STRIDE_BY_PAIR.get((a, b), 2),
                clearance_max_distance=0.03 if detailed else -1.0,
            )
            doc = result.as_dict()
            doc["category"] = category
            doc["exact_check_enabled"] = use_exact
            records.append(doc)

    exact_hits = [r for r in records if r["exact_collision"]]
    unexpected = [r for r in exact_hits if r["category"] not in ("intended_contact", "gear_mesh")]
    gear_hits = [r for r in exact_hits if r["category"] == "gear_mesh"]
    contact_hits = [r for r in exact_hits if r["category"] == "intended_contact"]
    candidates = [r for r in records if not r["exact_collision"] and
                  (r["aabb_candidate"] or r["obb_candidate"])]
    warnings = [r for r in records if r["verdict"] == "clearance_warning"]
    unknown = [r for r in records if r["verdict"] == "unknown"]
    containment_hits = [r for r in records if (r["collision_type"] or "").startswith("solid_containment")]
    surface_hits = [r for r in records if r["collision_type"] == "surface_intersection"]
    partial_hits = [r for r in records if r["collision_type"] == "partial_volume_overlap"]
    obb_rejected = [r for r in records if r.get("safe_by_obb")]
    gaps = [r["clearance"]["sampled_min_m"] for r in records
            if r["clearance"]["sampled_min_m"] != float("inf")]

    def brief(items, limit=30):
        return [{"pair": r["pair"], "frame": r["frame"],
                 "aabb": r["aabb_candidate"], "obb": r["obb_candidate"],
                 "exact": r["exact_collision"], "category": r["category"]}
                for r in items[:limit]]

    summary = {
        "frames_checked": scene.frame_end - scene.frame_start + 1,
        "pairs_per_frame": len(PAIRS),
        "pair_checks": len(records),
        "threshold_m": THRESHOLD_M,
        "exact_sampling": "AABB/OBB every frame; exact triangle + sampled clearance every 4 frames "
                          "(gear pair every 16 frames)",
        "unexpected_exact_collisions": len(unexpected),
        "unexpected_collision_frames": sorted({r["frame"] for r in unexpected}),
        "unexpected_collision_pairs": brief(unexpected),
        "gear_mesh_exact_collisions": len(gear_hits),
        "gear_mesh_exact_frames": sorted({r["frame"] for r in gear_hits}),
        "surface_intersection_hits": len(surface_hits),
        "partial_volume_overlap_hits": len(partial_hits),
        "solid_containment_hits": len(containment_hits),
        "solid_containment_examples": brief(containment_hits, 12),
        "intended_contact_exact_hits": len(contact_hits),
        "intended_contact_hits": brief(contact_hits, 12),
        "coarse_only_candidates": len(candidates),
        "candidate_examples": brief(candidates, 20),
        "aabb_false_positives_rejected_by_obb": len(obb_rejected),
        "unknown_verdicts": len(unknown),
        "unknown_examples": brief(unknown, 12),
        "clearance_warnings": len(warnings),
        "warning_examples": brief(warnings, 20),
        "min_sampled_clearance_m": min(gaps) if gaps else None,
        "verdict_counts": dict(Counter(r["verdict"] for r in records)),
        "collision_type_counts": dict(Counter(r["collision_type"] for r in records)),
        "note": "AABB is broad; OBB is built from LOCAL bounding box + real matrix_world rotation "
                "and only narrows candidates. Exact = surface triangle intersection OR closed-manifold "
                "point-in-solid containment. Open/non-manifold meshes give UNKNOWN. Sampling is discrete "
                "(not swept volume); clearance is a sampled vertex-to-triangle distance (APPROXIMATION).",
    }
    out = {"summary": summary, "pairs": [{"pair": [a, b], "category": c} for a, b, c in PAIRS],
           "records": records}
    dest = STAGE / "validation" / "scene_collision_results.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print("[scene_spatial] " + json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
