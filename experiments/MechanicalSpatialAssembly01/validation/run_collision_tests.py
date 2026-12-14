"""Spatial validation tests: original T1-T6 + supplement T7-T15.

Run: python validation/run_collision_tests.py
Pure Python: graded detector AABB -> real OBB SAT -> exact surface intersection
+ closed-manifold point-in-solid containment.  Separate PASS statistics are kept
for the original suite and the supplement suite.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
for sub in ("spatial_validation", "assembly_structure"):
    p = str(ROOT / "reusable" / sub)
    if p not in sys.path:
        sys.path.insert(0, p)

from collision_detection import (  # noqa: E402
    Mesh, AABB, OBB, obb_sat_overlap, triangles_intersect, point_in_solid_multi,
)
from spatial_validator import SpatialValidator, MotionSpatialValidator  # noqa: E402
from transform import Transform, quat_rotate  # noqa: E402

BOX_FACES = [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6),
             (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2),
             (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)]
TETRA_VERTS = [(0, 0, 0), (0.1, 0, 0), (0, 0.1, 0), (0, 0, 0.1)]
TETRA_FACES = [(0, 2, 1), (0, 1, 3), (1, 2, 3), (2, 0, 3)]


def local_box_vertices(size):
    hx, hy, hz = (s / 2 for s in size)
    # Index order must match BOX_FACES (bottom loop then top loop).
    return [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
            (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]


def box_mesh(center, size, angle_rad=0.0):
    """Closed box; angle_rad rotates about world +Y with a real transform."""
    q = (0.0, math.sin(angle_rad / 2), 0.0, math.cos(angle_rad / 2))
    return Mesh.from_local(local_box_vertices(size), BOX_FACES,
                           Transform(tuple(center), q))


def open_box_mesh(center, size):
    """Box with one face removed: boundary edges => UNKNOWN containment."""
    return Mesh.from_local(local_box_vertices(size), BOX_FACES[:-1],
                           Transform(tuple(center)))


def tetra_mesh(center):
    return Mesh.from_local(TETRA_VERTS, TETRA_FACES, Transform(tuple(center)))


def close(a, b, tol=1e-9):
    return all(abs(x - y) <= tol for x, y in zip(a, b))


# --- original T1-T6 --------------------------------------------------------
def test_separated(v):
    a, b = box_mesh((0, 0, 0), (0.1, 0.1, 0.1)), box_mesh((0.5, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("A", "B", a, b)
    return r, (not r.aabb_candidate and not r.exact_collision and r.verdict == "safe")


def test_slight_overlap(v):
    a, b = box_mesh((0, 0, 0), (0.1, 0.1, 0.1)), box_mesh((0.09, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("A", "B", a, b)
    return r, (r.aabb_candidate and r.exact_collision and r.verdict == "collision")


def test_containment(v):
    a, b = box_mesh((0, 0, 0), (0.4, 0.4, 0.4)), box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("outer", "inner", a, b)
    # FIX: full containment is now an exact solid interference, not a candidate.
    return r, (r.exact_collision and r.collision_type == "solid_containment_b_in_a")


def test_aabb_false_positive(v):
    # Two parallel diagonal bars: AABBs overlap, surfaces do not.
    def bar(x0, x1, z0, z1, y):
        verts2d = [(x0, z0), (x1, z1)]
        width = 0.004
        nx, nz = -(z1 - z0), (x1 - x0)
        n = math.hypot(nx, nz)
        nx, nz = nx / n * width, nz / n * width
        poly = [(x0 + nx, z0 + nz), (x1 + nx, z1 + nz),
                (x1 - nx, z1 - nz), (x0 - nx, z0 - nz)]
        vv = [(px, y - 0.003, pz) for px, pz in poly] + [(px, y + 0.003, pz) for px, pz in poly]
        return Mesh(vv, [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6),
                         (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2),
                         (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)])
    r = v.check_pair("barA", "barB",
                     bar(-0.3, 0.3, -0.3, 0.3, 0.0),
                     bar(-0.3, 0.3, 0.0, 0.6, 0.0))
    return r, (r.aabb_candidate and not r.exact_collision and r.verdict == "candidate_only")


def test_motion_collision():
    fixed = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    m = MotionSpatialValidator(threshold_m=0.001)
    for f in range(1, 9):
        x = 0.3 - 0.06 * f
        m.add_frame(f, {"fixed": fixed, "moving": box_mesh((x, 0, 0), (0.1, 0.1, 0.1))},
                    [("fixed", "moving")])
    s = m.summary()
    return m, s, (5 in s["collision_frames"] and s["exact_collisions"] > 0)


def test_motion_clearance():
    fixed = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    m = MotionSpatialValidator(threshold_m=0.005)
    for f in range(1, 9):
        x = 0.2 + 0.01 * f
        m.add_frame(f, {"fixed": fixed, "moving": box_mesh((x, 0, 0), (0.1, 0.1, 0.1))},
                    [("fixed", "moving")])
    s = m.summary()
    return m, s, (s["exact_collisions"] == 0 and s["clearance_warnings"] == 0 and
                  s["min_sampled_clearance_m"] >= 0.005)


# --- supplement T7-T15 -----------------------------------------------------
def test_t7_full_containment(v):
    outer = box_mesh((0, 0, 0), (0.4, 0.4, 0.4))
    inner = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("outer", "inner", outer, inner)
    c = r.containment
    ok = (r.exact_collision and not r.surface_intersection and
          r.collision_type == "solid_containment_b_in_a" and
          c.status.startswith("checked") and c.topology_a == "closed" and
          c.topology_b == "closed")
    return r, ok


def test_t8_partial_volume_overlap(v):
    a = box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    b = box_mesh((0.09, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("A", "B", a, b)
    ok = (r.exact_collision and r.surface_intersection and
          r.collision_type == "partial_volume_overlap" and
          r.containment.inside_a_in_b > 0 and r.containment.inside_b_in_a > 0)
    return r, ok


def test_t9_surface_intersection(v):
    a = box_mesh((0, 0, 0), (0.2, 0.02, 0.02))
    b = box_mesh((0, 0, 0), (0.2, 0.02, 0.02), math.radians(90))
    r = v.check_pair("A", "B", a, b)
    ok = (r.exact_collision and r.surface_intersection and
          r.collision_type == "surface_intersection")
    return r, ok


def test_t10_open_mesh_unknown(v):
    closed = box_mesh((0, 0, 0), (0.4, 0.4, 0.4))
    opened = open_box_mesh((0, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("outer", "open_inner", closed, opened)
    ok = (r.containment.status == "unknown_open_mesh" and
          r.containment.topology_b == "open" and r.verdict == "unknown" and
          not r.exact_collision)
    return r, ok


def test_t11_separated_closed_safe(v):
    a, b = box_mesh((0, 0, 0), (0.1, 0.1, 0.1)), box_mesh((0.5, 0, 0), (0.1, 0.1, 0.1))
    r = v.check_pair("A", "B", a, b)
    ok = (r.verdict == "safe" and not r.exact_collision and
          r.containment.status in ("checked", "not_applicable") and
          not r.aabb_candidate)
    return r, ok


def test_t12_obb_rejects_aabb_false_positive(v):
    # Crossed bars: AABBs overlap; real rotated OBBs are separated.
    a = box_mesh((0, 0, 0), (0.5, 0.02, 0.02), math.radians(30))
    b = box_mesh((0.05, 0, 0.25), (0.5, 0.02, 0.02), math.radians(-30))
    r = v.check_pair("barA", "barB", a, b)
    ok = (r.aabb_candidate and not r.obb_candidate and not r.exact_collision and
          r.safe_by_obb and r.verdict == "safe" and
          not close(a.obb().axes[0], (1, 0, 0)))
    return r, ok


def test_t13_rotated_boxes_overlap(v):
    a = box_mesh((0, 0, 0), (0.12, 0.04, 0.04), math.radians(30))
    b = box_mesh((0.08, 0, -0.046), (0.12, 0.04, 0.04), math.radians(30))
    r = v.check_pair("A", "B", a, b)
    ok = (r.aabb_candidate and r.obb_candidate and r.exact_collision and
          r.surface_intersection)
    return r, ok


def test_t14_obb_hit_mesh_clear(v):
    # Tetrahedra occupy only part of their local bounding boxes: OBBs overlap,
    # real surfaces do not.  Remains a candidate, never an exact collision.
    a, b = tetra_mesh((0, 0, 0)), tetra_mesh((0.05, 0.02, 0.1))
    r = v.check_pair("tetA", "tetB", a, b)
    ok = (r.aabb_candidate and r.obb_candidate and not r.exact_collision and
          r.verdict == "candidate_only" and
          r.containment.status.startswith("checked"))
    return r, ok


def test_t15_obb_roundtrip():
    angle = math.radians(37)
    q = (0.0, math.sin(angle / 2), 0.0, math.cos(angle / 2))
    t = Transform((0.3, 0.0, 0.2), q)
    m = Mesh.from_local(local_box_vertices((0.2, 0.1, 0.06)), BOX_FACES, t)
    obb = m.obb()
    want_axis = quat_rotate(q, (1.0, 0.0, 0.0))
    correct_world = (close(obb.center, (0.3, 0.0, 0.2)) and
                     close(obb.axes[0], want_axis) and
                     close(obb.half, (0.1, 0.05, 0.03)))
    back = obb.apply_transform(t.inverse())
    correct_local = (close(back.center, (0.0, 0.0, 0.0), 1e-8) and
                     close(back.axes[0], (1.0, 0.0, 0.0), 1e-8) and
                     close(back.axes[1], (0.0, 1.0, 0.0), 1e-8) and
                     close(back.axes[2], (0.0, 0.0, 1.0), 1e-8))
    return obb, (correct_world and correct_local)


def main():
    v = SpatialValidator(threshold_m=0.005)
    out = {"meta": {
        "unit": "m",
        "level_order": ["broad:AABB", "narrow:real_OBB_SAT",
                        "exact:surface_triangles + point_in_solid"],
        "groups": {
            "original_tests": "T1-T6, unchanged scenarios (T3 now requires containment verdict)",
            "new_tests": "T7-T11 containment, T12-T15 real OBB direction",
        },
        "note": "AABB/OBB hits are candidates only. Closed-manifold containment is exact; "
                "open/non-manifold meshes return UNKNOWN. Motion is discrete sampling.",
    }, "original_tests": [], "new_tests": []}

    original = [
        ("T1_separated", "两个物体完全分离", test_separated),
        ("T2_slight_overlap", "两个物体轻微相交", test_slight_overlap),
        ("T3_containment", "一个物体完全包含另一个（实体干涉）", test_containment),
        ("T4_aabb_false_positive", "包围盒相交但网格不相交", test_aabb_false_positive),
        ("T5_motion_collision", "两个运动物体在某一帧发生碰撞", test_motion_collision),
        ("T6_motion_clearance", "整个运动区间保持安全间隙", test_motion_clearance),
    ]
    n_op = n_ot = 0
    for tid, desc, fn in original:
        values = fn(v) if fn in (test_separated, test_slight_overlap,
                                 test_containment, test_aabb_false_positive) else fn()
        if len(values) == 3:
            obj, summary, ok = values
        else:
            obj, ok = values
            summary = None
        n_op += 1
        n_ot += int(ok)
        entry = {"id": tid, "description": desc, "pass": ok}
        if hasattr(obj, "as_dict"):
            entry["result"] = obj.as_dict()
        elif summary is not None:
            entry["summary"] = summary
        out["original_tests"].append(entry)
        print(f"[{tid}] {'PASS' if ok else 'FAIL'}")

    supplement = [
        ("T7_full_containment", "小实体完全位于大实体内部", test_t7_full_containment),
        ("T8_partial_volume", "两个封闭实体部分体积重叠", test_t8_partial_volume_overlap),
        ("T9_surface_intersection", "两个封闭实体表面相交", test_t9_surface_intersection),
        ("T10_open_mesh_unknown", "开放网格无法可靠判断实体包含", test_t10_open_mesh_unknown),
        ("T11_separated_closed", "两个完全分离的封闭实体仍 SAFE", test_t11_separated_closed_safe),
        ("T12_obb_rejects_aabb", "旋转包围盒分离、AABB 重叠", test_t12_obb_rejects_aabb_false_positive),
        ("T13_rotated_overlap", "两个旋转包围盒相交", test_t13_rotated_boxes_overlap),
        ("T14_obb_mesh_clear", "OBB 相交但真实网格不相交", test_t14_obb_hit_mesh_clear),
        ("T15_obb_roundtrip", "旋转变换往返后 OBB 中心与方向正确", test_t15_obb_roundtrip),
    ]
    n_np = n_nt = 0
    for tid, desc, fn in supplement:
        obj, ok = fn(v) if fn.__name__ != "test_t15_obb_roundtrip" else fn()
        n_np += 1
        n_nt += int(ok)
        entry = {"id": tid, "description": desc, "pass": ok}
        if hasattr(obj, "as_dict"):
            entry["result"] = obj.as_dict()
        elif isinstance(obj, dict):
            entry["summary"] = obj
        else:
            entry["result"] = obj.to_dict()
        out["new_tests"].append(entry)
        print(f"[{tid}] {'PASS' if ok else 'FAIL'}")

    out["summary"] = {
        "original": {"total": n_op, "pass": n_ot, "fail": n_op - n_ot},
        "new": {"total": n_np, "pass": n_nt, "fail": n_np - n_nt},
        "total": {"total": n_op + n_np, "pass": n_ot + n_nt,
                  "fail": n_op + n_np - n_ot - n_nt},
    }
    dest = HERE / "collision_test_results.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"ORIGINAL {n_op}: PASS {n_ot} / FAIL {n_op - n_ot}")
    print(f"NEW {n_np}: PASS {n_nt} / FAIL {n_np - n_nt}")
    print(f"saved {dest}")
    return 0 if n_ot == n_op and n_nt == n_np else 1


if __name__ == "__main__":
    sys.exit(main())
