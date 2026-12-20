#!/usr/bin/env python3
"""Compare Blender-exported GLB specs against real Three.js GLTFLoader metrics.

Inputs:
  evidence/blender_export.json
  evidence/threejs_transfer.json
Output:
  evidence/cross_software_comparison.json

Coordinate rule:
  Blender is Z-up; glTF/Three.js is Y-up.  The exporter/importer convention is
  p_three = C @ p_blender, C = Rx(-90 deg) = [[1,0,0],[0,0,1],[0,-1,0]].
  Rotations: R_three = C @ R_blender @ C^T, q_three = q_C * q_blender * q_C^-1.
  Axis-aligned world bounds: [min_x, min_z, -max_y] .. [max_x, max_z, -min_y].

All tolerances are explicit below.  Vertex counts are compared in the glTF
post-export (triangulated + normal-split) basis because Blender's glTF exporter
triangulates faces and duplicates vertices at sharp-normal boundaries.  The
Blender source counts are still recorded alongside the glTF-expected and
Three.js counts, and the three-way table makes the delta transparent.
"""

import json
import hashlib
import math
import os
import sys
from datetime import datetime, timezone

here = os.path.dirname(os.path.abspath(__file__))
delivery = os.path.dirname(here)
evidence_dir = os.path.join(delivery, "evidence")
blender_path = os.path.join(evidence_dir, "blender_export.json")
three_path = os.path.join(evidence_dir, "threejs_transfer.json")
out_path = os.path.join(evidence_dir, "cross_software_comparison.json")

TOL = {
    "position_m": 1e-5,
    "world_aabb_m": 1e-5,
    "world_dimensions_m": 1e-5,
    "rotation_rad": 1e-4,
    "world_scale": 1e-5,
    "material_color_linear": 1e-5,
    "material_roughness": 1e-5,
    "material_metallic": 1e-5,
    "floating_note": "GLB stores float32; Blender JSON uses float64-rounded values. Thresholds are absolute, not relative.",
}


def load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def mat3_mul_vec(m, v):
    return [sum(m[i][j] * v[j] for j in range(3)) for i in range(3)]


C = [[1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, -1.0, 0.0]]


def qmul(a, b):
    # w, x, y, z
    aw, ax, ay, az = a
    bw, bx, by, bz = b
    return [
        aw * bw - ax * bx - ay * by - az * bz,
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
    ]


def qconj(q):
    return [q[0], -q[1], -q[2], -q[3]]


def qnorm(q):
    n = math.sqrt(sum(x * x for x in q))
    return [x / n for x in q]


def qangle(q1, q2):
    q1 = qnorm(q1)
    q2 = qnorm(q2)
    dot = abs(sum(a * b for a, b in zip(q1, q2)))
    dot = max(-1.0, min(1.0, dot))
    return 2.0 * math.acos(dot)


s = math.sqrt(0.5)
Q_C = [s, -s, 0.0, 0.0]  # Rx(-90 deg) in wxyz
assert all(abs(a - b) < 1e-12 for a, b in zip(mat3_mul_vec(C, [0, 1, 0]), [0, 0, -1]))
assert all(abs(a - b) < 1e-12 for a, b in zip(mat3_mul_vec(C, [0, 0, 1]), [0, 1, 0]))


def max_abs_pair(a, b):
    return max(abs(x - y) for x, y in zip(a, b)), [abs(x - y) for x, y in zip(a, b)]


def check_le(label, err, tol):
    return {"label": label, "error": err, "tolerance": tol, "pass": bool(err <= tol)}


def expected_aabb_from_blender(bb):
    bmin, bmax = bb["min"], bb["max"]
    # world corners transformed by C; since C is an axis permutation with sign,
    # min/max map as follows.
    return {
        "min": [bmin[0], bmin[2], -bmax[1]],
        "max": [bmax[0], bmax[2], -bmin[1]],
        "dimensions": [bmax[0] - bmin[0], bmax[2] - bmin[2], bmax[1] - bmin[1]],
    }


def main():
    blender = load_json(blender_path)
    three = load_json(three_path)
    three_metrics = three["metrics"]
    b_objects = {o["name"]: o for o in blender["objects"]}
    t_meshes = {m["name"]: m for m in three_metrics["meshes"]}
    glb_nodes = {n["name"]: n for n in blender["glb_expected"]["nodes"]}
    b_matrex = {m["name"]: m for m in blender["glb_expected"]["materials"]}

    report = {
        "schema": "stage36.pipeline_validation.cross_software_comparison.v1",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "command": "python scripts/compare_blender_threejs.py",
        "inputs": {
            "blender_export_json": {"path": "evidence/blender_export.json", "sha256": sha256_file(blender_path)},
            "threejs_transfer_json": {"path": "evidence/threejs_transfer.json", "sha256": sha256_file(three_path)},
            "glb": {"path": "assets/test_scene.glb", "sha256": sha256_file(os.path.join(delivery, "assets", "test_scene.glb"))},
        },
        "coordinate_rule": blender["coordinate_conversion_rule"],
        "tolerances": TOL,
        "comparison_methods": {
            "position": "expected_three_position = C @ blender.origin_world; absolute component error (m).",
            "world_aabb": "expected three world AABB = [min_x, min_z, -max_y] .. [max_x, max_z, -min_y]; absolute min/max component error (m).",
            "world_dimensions": "expected = [dx_b, dz_b, dy_b]; compared against Three.js Box3.setFromObject(mesh, true).getSize() (m).",
            "world_rotation": "expected_q_wxyz = q_C * q_blender_world * q_C^-1; rotation angle error = 2*acos(|dot(normalize(q_expected), normalize(q_actual))|) rad; double-cover handled by abs(dot).",
            "world_scale": "expected [1,1,1]; absolute component error against Matrix4.decompose scale.",
            "materials": "material name arrays exact; linear baseColor RGB, roughness, metallic compared to glTF material factors/Blender Principled values with absolute tolerance.",
            "vertex_count": "Three.js BufferGeometry.attributes.position.count is compared exact to glTF POSITION accessor count (the actual post-export geometry). Blender source vertex count is recorded alongside; delta is caused by known glTF triangulation + flat-normal vertex splitting, verified by Blender re-import counts.",
            "object_count_and_names": "exact set equality between Blender mesh objects, GLB mesh nodes and Three.js GLTFLoader meshes.",
        },
        "object_count": {
            "blender_mesh_objects": len(b_objects),
            "glb_mesh_nodes": len([n for n in glb_nodes.values() if n.get("mesh_name")]),
            "three_meshes": len(t_meshes),
            "pass": len(b_objects) == len(t_meshes) == len([n for n in glb_nodes.values() if n.get("mesh_name")]),
        },
        "name_sets": {
            "blender": sorted(b_objects.keys()),
            "glb": sorted(k for k, n in glb_nodes.items() if n.get("mesh_name")),
            "three": sorted(t_meshes.keys()),
            "pass": set(b_objects) == set(t_meshes) == {k for k, n in glb_nodes.items() if n.get("mesh_name")},
        },
        "objects": [],
        "global_max_errors": {},
        "failures": [],
        "pass": False,
    }

    gmax = {k: 0.0 for k in ["position_m", "world_aabb_min_m", "world_aabb_max_m", "world_dimensions_m", "rotation_rad", "world_scale", "material_color_linear", "material_roughness", "material_metallic"]}

    for name in sorted(b_objects):
        b = b_objects[name]
        t = t_meshes.get(name)
        gnode = glb_nodes.get(name)
        if t is None or gnode is None:
            report["objects"].append({"name": name, "present_in_three": t is not None, "present_in_glb": gnode is not None, "pass": False})
            report["failures"].append(f"{name}: missing in Three/GLB")
            continue
        checks = []
        # Position
        exp_pos = mat3_mul_vec(C, b["origin_world"])
        pos_err, pos_axis = max_abs_pair(exp_pos, t["world_position"])
        checks.append(check_le("world_position", pos_err, TOL["position_m"]))
        # AABB min/max/dims
        exp_bb = expected_aabb_from_blender(b["world_aabb"])
        bbmin_err, bbmin_axis = max_abs_pair(exp_bb["min"], t["world_aabb_min"])
        bbmax_err, bbmax_axis = max_abs_pair(exp_bb["max"], t["world_aabb_max"])
        dim_err, dim_axis = max_abs_pair(exp_bb["dimensions"], t["world_aabb_dimensions"])
        # Also verify Three's internal max-min consistency.
        derived_dims = [t["world_aabb_max"][i] - t["world_aabb_min"][i] for i in range(3)]
        dim_internal_err, _ = max_abs_pair(derived_dims, t["world_aabb_dimensions"])
        checks.append(check_le("world_aabb_min", bbmin_err, TOL["world_aabb_m"]))
        checks.append(check_le("world_aabb_max", bbmax_err, TOL["world_aabb_m"]))
        checks.append(check_le("world_dimensions_vs_transformed_blender_aabb", dim_err, TOL["world_dimensions_m"]))
        checks.append(check_le("three_aabb_size_internal_consistency", dim_internal_err, TOL["world_dimensions_m"]))
        # Rotation
        qb = b["rotation_world_quaternion_wxyz"]
        exp_q_wxyz = qmul(qmul(Q_C, qb), qconj(Q_C))
        tq = t["world_quaternion_xyzw"]
        actual_q_wxyz = [tq[3], tq[0], tq[1], tq[2]]
        rot_err = qangle(exp_q_wxyz, actual_q_wxyz)
        checks.append(check_le("world_rotation", rot_err, TOL["rotation_rad"]))
        # Scale
        scale_err, scale_axis = max_abs_pair([1.0, 1.0, 1.0], t["world_scale"])
        checks.append(check_le("world_scale", scale_err, TOL["world_scale"]))
        # Materials names
        mat_names_match = b["materials"] == t["material_names"]
        checks.append({"label": "material_names_exact", "expected": b["materials"], "actual": t["material_names"], "pass": mat_names_match})
        # Material property comparison through glTF material factors and Blender Principled.
        mat_checks = []
        for tm in t["materials"]:
            gm = b_matrex.get(tm["name"])
            if gm is None:
                mat_checks.append({"name": tm["name"], "pass": False, "reason": "missing in GLB materials"})
                continue
            # glTF baseColorFactor and Blender linear RGBA should be the same linear values.
            bm = next((m for m in blender["materials"] if m["name"] == tm["name"]), None)
            if bm is None:
                mat_checks.append({"name": tm["name"], "pass": False, "reason": "missing in Blender materials"})
                continue
            color_ref = gm["baseColorFactor"][:3]
            color_err_gltf, _ = max_abs_pair(color_ref, tm["color_linear_rgb"])
            color_err_blender, _ = max_abs_pair(bm["base_color_linear_rgba"][:3], tm["color_linear_rgb"])
            rough_err = abs(gm["roughnessFactor"] - tm["roughness"])
            metal_err = abs(gm["metallicFactor"] - tm["metalness"])
            mat_ok = (color_err_gltf <= TOL["material_color_linear"] and color_err_blender <= TOL["material_color_linear"]
                      and rough_err <= TOL["material_roughness"] and metal_err <= TOL["material_metallic"])
            mat_checks.append({
                "name": tm["name"],
                "linear_rgb_three": tm["color_linear_rgb"],
                "linear_rgb_gltf_factor": color_ref,
                "linear_rgb_blender": bm["base_color_linear_rgba"][:3],
                "color_error_vs_gltf": color_err_gltf,
                "color_error_vs_blender": color_err_blender,
                "roughness_error": rough_err,
                "metallic_error": metal_err,
                "pass": bool(mat_ok),
            })
            gmax["material_color_linear"] = max(gmax["material_color_linear"], color_err_gltf, color_err_blender)
            gmax["material_roughness"] = max(gmax["material_roughness"], rough_err)
            gmax["material_metallic"] = max(gmax["material_metallic"], metal_err)
        checks.append({"label": "material_properties", "all_pass": all(x["pass"] for x in mat_checks), "per_material": mat_checks, "pass": all(x["pass"] for x in mat_checks)})
        # Vertex count: Three vs glTF POSITION accessor; Blender source recorded for transparency.
        prims = gnode["primitives"]
        gltf_vertex_count = sum(p["position_accessor_count"] for p in prims)
        gltf_triangles = sum(p["triangles"] for p in prims)
        vertex_pass = t["vertex_count"] == gltf_vertex_count
        tri_pass = int(t["triangles"]) == gltf_triangles
        checks.append({
            "label": "vertex_count_vs_gltf_expected",
            "blender_source_vertex_count": b["vertices_source"],
            "gltf_position_accessor_count": gltf_vertex_count,
            "threejs_position_attribute_count": t["vertex_count"],
            "delta_blender_source_to_gltf": gltf_vertex_count - b["vertices_source"],
            "delta_reason": "glTF exporter triangulates n-gons and splits vertices at flat face normal boundaries; re-import check in blender_export.json shows identical post-export vertex counts.",
            "pass": bool(vertex_pass),
        })
        checks.append({
            "label": "triangle_count_vs_gltf_expected",
            "blender_source_triangles": b["triangles_source"],
            "gltf_triangles": gltf_triangles,
            "threejs_triangles": t["triangles"],
            "pass": bool(tri_pass and b["triangles_source"] == gltf_triangles),
        })
        local_checks_pass = all(c["pass"] for c in checks)
        report["objects"].append({
            "name": name,
            "expected_three_position": [round(x, 9) for x in exp_pos],
            "actual_three_position": t["world_position"],
            "position_axis_abs_errors": pos_axis,
            "expected_world_aabb": exp_bb,
            "actual_world_aabb": {"min": t["world_aabb_min"], "max": t["world_aabb_max"], "dimensions": t["world_aabb_dimensions"]},
            "world_aabb_min_axis_abs_errors": bbmin_axis,
            "world_aabb_max_axis_abs_errors": bbmax_axis,
            "world_dimensions_axis_abs_errors": dim_axis,
            "expected_three_rotation_quaternion_xyzw": [exp_q_wxyz[1], exp_q_wxyz[2], exp_q_wxyz[3], exp_q_wxyz[0]],
            "actual_three_rotation_quaternion_xyzw": tq,
            "checks": checks,
            "pass": bool(local_checks_pass),
        })
        gmax["position_m"] = max(gmax["position_m"], pos_err)
        gmax["world_aabb_min_m"] = max(gmax["world_aabb_min_m"], bbmin_err)
        gmax["world_aabb_max_m"] = max(gmax["world_aabb_max_m"], bbmax_err)
        gmax["world_dimensions_m"] = max(gmax["world_dimensions_m"], dim_err)
        gmax["rotation_rad"] = max(gmax["rotation_rad"], rot_err)
        gmax["world_scale"] = max(gmax["world_scale"], scale_err)
        if not local_checks_pass:
            for c in checks:
                if not c["pass"]:
                    report["failures"].append(f"{name}: failed check {c['label']}")

    report["global_max_errors"] = {k: round(v, 12) for k, v in gmax.items()}
    camera = blender["camera"]
    camera_check = three_metrics.get("camera_fixed", {})
    report["camera_relationship_check"] = {
        "blender_camera_location_z_up": camera["location_world"],
        "blender_camera_target_z_up": camera["target_world"],
        "expected_three_camera_position": mat3_mul_vec(C, camera["location_world"]),
        "expected_three_camera_target": mat3_mul_vec(C, camera["target_world"]),
        "three_camera_check": camera_check,
        "pass": bool(camera_check.get("pass")),
        "note": "Three.js page derives camera position/target/FOV by applying the documented axis map C to the Blender camera record.",
    }
    report["vertex_count_accounting"] = {
        "method": "Compare Three.js position attribute counts to glTF POSITION accessor counts; also show Blender source counts and re-import counts.",
        "blender_reimport_vertex_counts": {c["name"]: c["reimported_vertices"] for c in blender["reimport_check"]["objects"]},
        "three_vertex_counts": {n: t_meshes[n]["vertex_count"] for n in sorted(t_meshes)},
        "gltf_expected_vertex_counts": {n: sum(p["position_accessor_count"] for p in glb_nodes[n]["primitives"]) for n in sorted(glb_nodes) if glb_nodes[n].get("mesh_name")},
        "reimport_matches_gltf_expected": all(
            c["reimported_vertices"] == sum(p["position_accessor_count"] for p in glb_nodes[c["name"]]["primitives"])
            for c in blender["reimport_check"]["objects"] if c.get("present")
        ),
    }
    all_pass = (
        report["object_count"]["pass"]
        and report["name_sets"]["pass"]
        and all(o.get("pass") for o in report["objects"])
        and report["camera_relationship_check"]["pass"]
        and report["vertex_count_accounting"]["reimport_matches_gltf_expected"]
        and len(report["objects"]) == len(b_objects)
    )
    report["pass"] = bool(all_pass)

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print(json.dumps({
        "pass": report["pass"],
        "object_count": report["object_count"],
        "name_sets_pass": report["name_sets"]["pass"],
        "global_max_errors": report["global_max_errors"],
        "tolerances": {k: TOL[k] for k in ("position_m", "world_aabb_m", "world_dimensions_m", "rotation_rad", "world_scale", "material_color_linear")},
        "camera_pass": report["camera_relationship_check"]["pass"],
        "failures": report["failures"],
    }, indent=2))
    if not report["pass"]:
        sys.exit(1)


if __name__ == "__main__":
    main()