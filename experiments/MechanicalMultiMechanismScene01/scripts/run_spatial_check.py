"""Graded spatial check for the multi-mechanism station (requirement 4.D).

Reuses the repo's existing spatial module instead of writing a second collision checker:
    experiments/MechanicalSpatialAssembly01/reusable/spatial_validation
        collision_detection.py   AABB / OBB+SAT / triangle tests / point-in-solid
        clearance_check.py       sampled clearance
        spatial_validator.py     SpatialValidator.check_pair -> graded verdict

Levels (kept, never upgraded):
    COLLISION        surface intersection or solid containment (triangle level)
    APPROXIMATION    AABB or OBB overlap that the exact stage could not resolve, or a
                     clearance below threshold - a CANDIDATE, not a collision
    UNKNOWN          open / non-manifold mesh: containment undecidable
    SAFE             separated (safe_by_obb = the AABB hit was rejected by the real OBB)

Discrete frames only. No swept volume, no continuous-time claim, no penetration depth.

Input : validation/data/spatial_frames.json  (produced by scripts/export_spatial_frames.js)
Output: validation/spatial_results.json
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[1]
SPATIAL_DIR = ROOT / "experiments" / "MechanicalSpatialAssembly01" / "reusable" / "spatial_validation"
sys.path.insert(0, str(SPATIAL_DIR))

from collision_detection import Mesh, point_in_solid_multi  # noqa: E402
from spatial_validator import SpatialValidator  # noqa: E402

IN = HERE / "validation" / "data" / "spatial_frames.json"
OUT = HERE / "validation" / "spatial_results.json"


class MatTransform:
    """Minimal transform for Mesh.from_local: column-major 4x4 + quaternion (x,y,z,w)."""

    def __init__(self, m, q):
        self.m = m
        self.quaternion = tuple(q)

    def apply(self, p):
        x, y, z = p
        m = self.m
        return (m[0] * x + m[4] * y + m[8] * z + m[12],
                m[1] * x + m[5] * y + m[9] * z + m[13],
                m[2] * x + m[6] * y + m[10] * z + m[14])


LEVEL_ORDER = {"SAFE": 0, "APPROXIMATION": 1, "UNKNOWN": 2, "COLLISION": 3}


def verdict_to_level(r):
    if r.exact_collision:
        return "COLLISION"
    if r.verdict == "unknown":
        return "UNKNOWN"
    if r.verdict in ("candidate_only", "clearance_warning"):
        return "APPROXIMATION"
    return "SAFE"


def main() -> None:
    data = json.loads(IN.read_text(encoding="utf-8"))
    frames = data["frames"]
    local = data["local"]
    world = data["world"]
    pairs = data["pairs"]
    threshold = data["clearance_threshold_m"]

    validator = SpatialValidator(threshold_m=threshold, use_obb=True, use_exact=True)

    verts_cache = {}

    def local_verts(gid):
        if gid not in verts_cache:
            flat = local[gid]["vertices"]
            verts_cache[gid] = [tuple(flat[i:i + 3]) for i in range(0, len(flat), 3)]
        return verts_cache[gid]

    def mesh_at(gid, frame):
        pose = world[gid][str(frame)]
        return Mesh.from_local(local_verts(gid), local[gid]["triangles"],
                               MatTransform(pose["matrix_world"], pose["quaternion"]))

    per_pair = {}
    records = []
    for frame in frames:
        meshes = {gid: mesh_at(gid, frame) for gid in data["parts"]}
        for p in pairs:
            a, b = p["a"], p["b"]
            r = validator.check_pair(a, b, meshes[a], meshes[b], frame=frame,
                                     clearance_max_distance=0.06)
            level = verdict_to_level(r)
            key = a + " | " + b
            rec = per_pair.setdefault(key, {
                "pair": [a, b], "designed_contact": bool(p.get("designed_contact")),
                "note": p.get("note", ""), "levels": {}, "min_clearance_m": None,
                "collision_frames": [], "unsafe_frames": [], "points": 0,
                "triangle_level": level,
            })
            rec["levels"][level] = rec["levels"].get(level, 0) + 1
            rec["points"] += 1
            gap = r.clearance.sampled_min_m
            if gap is not None and math.isfinite(gap):
                rec["min_clearance_m"] = gap if rec["min_clearance_m"] is None else min(
                    rec["min_clearance_m"], gap)
            if level == "COLLISION":
                rec["collision_frames"].append(frame)
                if r.collision_type:
                    rec["collision_type"] = r.collision_type
            if level != "SAFE":
                rec["unsafe_frames"].append(frame)
            if LEVEL_ORDER[level] > LEVEL_ORDER[rec["triangle_level"]]:
                rec["triangle_level"] = level
            records.append({
                "frame": frame, "pair": [a, b], "level": level,
                "aabb_candidate": r.aabb_candidate, "obb_candidate": r.obb_candidate,
                "exact_collision": r.exact_collision, "safe_by_obb": r.safe_by_obb,
                "verdict": r.verdict, "collision_type": r.collision_type,
                "surface_intersection": r.surface_intersection,
                "min_clearance_m": r.clearance.sampled_min_m,
            })

    # ---- payload vs index table, at the solid level -------------------------------
    slot_checks = []
    for frame in frames:
        wheel = mesh_at("IDX::geneva_wheel", frame)
        pay = mesh_at("SCENE::payload", frame)
        c = (sum(pay.vertices[i][0] for i in range(len(pay.vertices))) / len(pay.vertices),
             sum(pay.vertices[i][1] for i in range(len(pay.vertices))) / len(pay.vertices),
             sum(pay.vertices[i][2] for i in range(len(pay.vertices))) / len(pay.vertices))
        inside = point_in_solid_multi(wheel, c)
        slot_checks.append({"frame": frame, "payload_center_inside_wheel_solid": inside})

    # ---- instance static envelopes ----------------------------------------------
    def envelope(gid_prefix):
        lo = [math.inf] * 3
        hi = [-math.inf] * 3
        for gid in data["parts"]:
            if not gid.startswith(gid_prefix):
                continue
            pose0 = world[gid][str(frames[0])]
            T = MatTransform(pose0["matrix_world"], pose0["quaternion"])
            for p in local_verts(gid):
                wp = T.apply(p)
                for k in range(3):
                    lo[k] = min(lo[k], wp[k])
                    hi[k] = max(hi[k], wp[k])
        return lo, hi

    idx_lo, idx_hi = envelope("IDX")
    feed_lo, feed_hi = envelope("FEED")
    gap_x = max(0.0, feed_lo[0] - idx_hi[0])

    collisions = [r for r in records if r["level"] == "COLLISION"]
    approximations = [r for r in records if r["level"] == "APPROXIMATION"]
    unknowns = [r for r in records if r["level"] == "UNKNOWN"]

    out = {
        "scene_id": data["scene_id"],
        "module_reused": str(SPATIAL_DIR.relative_to(ROOT)).replace("\\", "/"),
        "frames_checked": frames,
        "pairs_checked": len(pairs),
        "pair_frame_checks": len(records),
        "clearance_threshold_m": threshold,
        "summary": {
            "collision_records": len(collisions),
            "approximation_records": len(approximations),
            "unknown_records": len(unknowns),
            "safe_records": len(records) - len(collisions) - len(approximations) - len(unknowns),
        },
        "per_pair": list(per_pair.values()),
        "envelopes": {
            "indexer": {"min": [round(v, 6) for v in idx_lo], "max": [round(v, 6) for v in idx_hi]},
            "feeder": {"min": [round(v, 6) for v in feed_lo], "max": [round(v, 6) for v in feed_hi]},
            "x_gap_m": round(gap_x, 6),
            "level": "APPROXIMATION",
            "note": "axis-aligned envelopes of the exported parts; AABB only, no verdict",
        },
        "payload_inside_wheel_solid": slot_checks,
        "records": records,
        "levels_definition": {
            "COLLISION": "triangle intersection or solid containment",
            "APPROXIMATION": "AABB/OBB overlap not resolved exactly, or clearance below threshold",
            "UNKNOWN": "open / non-manifold mesh, containment undecidable",
            "SAFE": "separated (AABB hit rejected by OBB, or no AABB overlap)",
        },
        "limits": [
            "discrete frame sampling, not continuous-time swept volume",
            "clearance is a vertex-triangle sample, not a signed distance field",
            "no penetration depth, no contact force, no dynamics",
            "geometry is a teaching-level procedural model, not CAD",
        ],
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps({
        "status": "OK",
        "out": str(OUT.relative_to(HERE)).replace("\\", "/"),
        "pair_frame_checks": out["pair_frame_checks"],
        "summary": out["summary"],
        "pair_levels": {k: v["triangle_level"] for k, v in per_pair.items()},
        "payload_inside_wheel_solid_frames": [s["frame"] for s in slot_checks
                                              if s["payload_center_inside_wheel_solid"] is True],
        "x_gap_m": out["envelopes"]["x_gap_m"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
