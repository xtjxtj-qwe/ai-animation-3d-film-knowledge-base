"""Spatial validation tests (6 required scenarios) -> collision_test_results.json.

Run: python validation/run_collision_tests.py
No Blender.  Uses the graded validator: AABB coarse -> OBB SAT -> exact triangles.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "reusable" / "spatial_validation"))

from collision_detection import Mesh, AABB, OBB, triangles_intersect  # noqa: E402
from spatial_validator import SpatialValidator, MotionSpatialValidator  # noqa: E402


def box_mesh(center, size):
    cx, cy, cz = center
    hx, hy, hz = (s / 2 for s in size)
    v = [
        (cx - hx, cy - hy, cz - hz), (cx + hx, cy - hy, cz - hz),
        (cx + hx, cy + hy, cz - hz), (cx - hx, cy + hy, cz - hz),
        (cx - hx, cy - hy, cz + hz), (cx + hx, cy - hy, cz + hz),
        (cx + hx, cy + hy, cz + hz), (cx - hx, cy + hy, cz + hz),
    ]
    f = [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6),
         (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2),
         (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)]
    return Mesh(v, f)


def test_separated(v):
    a = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    b = box_mesh((0.5, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("A", "B", a, b)
    return r, (not r.aabb_candidate and not r.exact_collision and r.verdict == "safe")


def test_slight_overlap(v):
    a = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    b = box_mesh((0.09, 0, 0), (0.1, 0.1, 0.1))  # 0.01 m overlap
    r = v.check_pair("A", "B", a, b)
    return r, (r.aabb_candidate and r.exact_collision and r.verdict == "collision")


def test_containment(v):
    a = box_mesh((0, 0, 0), (0.4, 0.4, 0.4))
    b = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("outer", "inner", a, b)
    # nested closed shells do not share a surface triangle; AABB is a candidate.
    return r, (r.aabb_candidate and r.clearance.sampled_min_m > 0.1)


def test_aabb_false_positive(v):
    # Two PARALLEL diagonal bars offset perpendicular to their axis.  Their
    # X-Z AABBs overlap substantially, but the surfaces never touch.
    def bar(x0, x1, z0, z1, y):
        # diagonal prism approximated by 4 points extruded in Y
        verts2d = [(x0, z0), (x1, z1)]
        width = 0.004
        nx, nz = -(z1 - z0), (x1 - x0)
        n = math.hypot(nx, nz)
        nx, nz = nx / n * width, nz / n * width
        poly = [(x0 + nx, z0 + nz), (x1 + nx, z1 + nz),
                (x1 - nx, z1 - nz), (x0 - nx, z0 - nz)]
        vv = [(px, y - 0.003, pz) for px, pz in poly] + [(px, y + 0.003, pz) for px, pz in poly]
        ff = [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6),
              (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2),
              (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)]
        return Mesh(vv, ff)
    a = bar(-0.3, 0.3, -0.3, 0.3, 0.0)
    b = bar(-0.3, 0.3, 0.0, 0.6, 0.0)   # parallel, +0.3 m Z offset
    r = v.check_pair("barA", "barB", a, b)
    return r, (r.aabb_candidate and not r.exact_collision and
               r.verdict == "candidate_only")


def test_motion_collision():
    # A fixed box; B moves along X and hits it at frame 5.
    fixed = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    m = MotionSpatialValidator(threshold_m=0.001)
    for f in range(1, 9):
        x = 0.3 - 0.06 * f
        m.add_frame(f, {"fixed": fixed, "moving": box_mesh((x, 0, 0), (0.1, 0.1, 0.1))},
                    [("fixed", "moving")])
    s = m.summary()
    ok = 5 in s["collision_frames"] and s["exact_collisions"] > 0
    return m, s, ok


def test_motion_clearance():
    # Safe corridor: 0.05 m gap always, threshold 0.005 m.
    fixed = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    m = MotionSpatialValidator(threshold_m=0.005)
    for f in range(1, 9):
        x = 0.2 + 0.01 * f
        m.add_frame(f, {"fixed": fixed, "moving": box_mesh((x, 0, 0), (0.1, 0.1, 0.1))},
                    [("fixed", "moving")])
    s = m.summary()
    ok = (s["exact_collisions"] == 0 and s["clearance_warnings"] == 0 and
          s["min_sampled_clearance_m"] >= 0.005)
    return m, s, ok


def main():
    v = SpatialValidator(threshold_m=0.005)
    results = {"meta": {
        "note": "AABB/OBB hits are candidates only; exact triangle intersection "
                "is required before claiming collision. Clearance is vertex-triangle sampled.",
        "unit": "m", "level_order": ["broad:AABB", "narrow:OBB-SAT", "exact:triangles"],
    }, "tests": []}
    passed = 0
    total = 0
    static = [
        ("T1_separated", "两个物体完全分离", test_separated),
        ("T2_slight_overlap", "两个物体轻微相交", test_slight_overlap),
        ("T3_containment", "一个物体完全包含另一个", test_containment),
        ("T4_aabb_false_positive", "旋转/斜置物体包围盒相交但网格不相交", test_aabb_false_positive),
    ]
    for tid, desc, fn in static:
        total += 1
        r, ok = fn(v)
        passed += int(ok)
        results["tests"].append({"id": tid, "description": desc, "pass": ok,
                                 "result": r.as_dict()})
        print(f"{tid}: {'PASS' if ok else 'FAIL'} verdict={r.verdict} "
              f"aabb={r.aabb_candidate} exact={r.exact_collision}")

    for tid, desc, fn in [
        ("T5_motion_collision", "两个运动物体在某一帧发生碰撞", test_motion_collision),
        ("T6_motion_clearance", "整个运动区间保持安全间隙", test_motion_clearance),
    ]:
        total += 1
        m, s, ok = fn()
        passed += int(ok)
        results["tests"].append({"id": tid, "description": desc, "pass": ok, "summary": s})
        print(f"{tid}: {'PASS' if ok else 'FAIL'} collisions={s['exact_collisions']} "
              f"frames={s['collision_frames']} min_gap={s['min_sampled_clearance_m']}")

    results["summary"] = {"total": total, "pass": passed, "fail": total - passed}
    out = HERE / "collision_test_results.json"
    out.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"TOTAL {total}: PASS {passed} / FAIL {total - passed}")
    print(f"saved {out}")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
