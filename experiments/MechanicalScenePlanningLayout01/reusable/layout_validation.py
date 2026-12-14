"""Spatial validation of a computed layout.

Reuses stage-8 AABB + true OBB SAT. AABB overlap is only a coarse screen;
OBB separation rejects AABB false positives. This is NOT full engineering
interference verification (see known_limitations).
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent
STAGE8_SV = ROOT / "experiments" / "MechanicalSpatialAssembly01" / "reusable" / "spatial_validation"
if str(STAGE8_SV) not in sys.path:
    sys.path.insert(0, str(STAGE8_SV))

from collision_detection import AABB, OBB, aabb_overlap, obb_sat_overlap  # noqa: E402

LIMITATIONS = [
    "AABB overlap is a coarse screen and may produce false positives",
    "OBB SAT is exact for boxes only; real mechanism meshes are not boxes",
    "motion envelopes are static approximations; motion collision needs discrete frame sampling",
    "clearance is not measured here; stage-8 clearance_check provides sampled estimates",
    "non-convex solid containment uses mesh approximation and can be indeterminate",
    "passing this check does NOT prove dynamic, thermal, manufacturing or maintenance feasibility",
]


def validate_layout(layout: dict, use_obb: bool = True) -> dict:
    placements = layout.get("placements", [])
    aabb_screen = []
    obb_checks = []
    workspace_overlaps = []

    boxes = {}
    for p in placements:
        cid = p["component_id"]
        boxes[cid] = {
            "footprint": AABB.from_center_size(p["position"], p["footprint"]["size"]),
            "workspace": AABB.from_center_size(p["position"], p["workspace"]["size"]),
        }

    ids = sorted(boxes)
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            aabb_hit = aabb_overlap(boxes[a]["footprint"], boxes[b]["footprint"])
            record = {"pair": [a, b], "aabb_candidate": aabb_hit,
                      "gap_m": round(boxes[a]["footprint"].distance(boxes[b]["footprint"]), 6)}
            if aabb_hit and use_obb:
                pa, pb = next(p for p in placements if p["component_id"] == a), \
                         next(p for p in placements if p["component_id"] == b)
                oa = OBB(tuple(pa["position"]), ((1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0)),
                         tuple(s / 2 for s in pa["footprint"]["size"]))
                ob = OBB(tuple(pb["position"]), ((1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0)),
                         tuple(s / 2 for s in pb["footprint"]["size"]))
                hit = obb_sat_overlap(oa, ob)
                record["obb_overlap"] = hit
                record["verdict"] = "candidate_confirmed_by_obb" if hit else "safe_by_obb"
                obb_checks.append({"pair": [a, b], "obb_overlap": hit})
            elif aabb_hit:
                record["verdict"] = "candidate_only"
            else:
                record["verdict"] = "safe_by_aabb"
            aabb_screen.append(record)

            if aabb_overlap(boxes[a]["workspace"], boxes[b]["workspace"]):
                workspace_overlaps.append({"pair": [a, b], "type": "workspace_overlap",
                                           "note": "static envelope overlap; needs frame-by-frame motion check"})

    conflicts = [r for r in aabb_screen if r.get("verdict") == "candidate_confirmed_by_obb"]
    unresolved = layout.get("unresolved_conflicts", [])
    conflicts += [c for c in unresolved if c.get("severity", "blocking") == "blocking"]
    warnings = [c for c in unresolved if c.get("severity") == "warning"]
    verdict = "FAIL" if conflicts else ("PASS_COARSE" if placements else "UNVERIFIED")
    return {
        "layout_id": layout.get("layout_id", ""),
        "component_count": len(placements),
        "aabb_screen": aabb_screen,
        "obb_checks": obb_checks,
        "workspace_overlaps": workspace_overlaps,
        "conflicts": conflicts,
        "warnings": warnings,
        "verdict": verdict,
        "scope": "coarse geometric screen only; not full interference verification",
        "known_limitations": LIMITATIONS,
        "reused_modules": ["MechanicalSpatialAssembly01/reusable/spatial_validation/collision_detection.py"],
    }


if __name__ == "__main__":  # pragma: no cover
    import json
    demo = {"placements": [
        {"component_id": "A", "position": [0, 0, 0.1], "footprint": {"size": [0.2, 0.1, 0.2]}, "workspace": {"size": [0.2, 0.1, 0.2]}},
        {"component_id": "B", "position": [0.3, 0, 0.1], "footprint": {"size": [0.2, 0.1, 0.2]}, "workspace": {"size": [0.2, 0.1, 0.2]}},
    ]}
    print(json.dumps(validate_layout(demo), indent=2, ensure_ascii=False))
