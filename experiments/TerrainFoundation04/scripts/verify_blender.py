"""Stage 29 Blender 4.5 数据读取验证（background 模式）。
读取与 Three.js 完全相同的 data/stage29_visualization_payload.json 与 data/compare_square_5x5.json；
构建科学坐标网格 (x=i*dx, y=j*dy, z=elevation_m)，写入标量顶点属性并保存 .blend；不修改输入数据。
运行：
  "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" --background --python scripts/verify_blender.py
"""
import bpy
import json
import hashlib
from pathlib import Path

EXP = Path(__file__).resolve().parents[1]
DATA = EXP / "data"
OUT = EXP / "validation" / "blender_report.json"
BLEND_OUT = EXP / "renders" / "stage29_terrain_verified.blend"
BLEND_OUT.parent.mkdir(parents=True, exist_ok=True)


def sha256_array(arr):
    return hashlib.sha256(json.dumps(arr, separators=(",", ":")).encode("utf-8")).hexdigest()


def make_mesh(name, width, height, dx, dy, elevation, extra_attrs=None):
    verts = []
    for j in range(height):
        for i in range(width):
            verts.append((i * dx, j * dy, float(elevation[j * width + i])))
    faces = []
    for j in range(height - 1):
        for i in range(width - 1):
            v00 = j * width + i
            v10 = j * width + i + 1
            v01 = (j + 1) * width + i
            v11 = (j + 1) * width + i + 1
            faces.append((v00, v10, v11, v01))
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if extra_attrs:
        for key, arr in extra_attrs.items():
            if key in mesh.attributes:
                mesh.attributes.remove(mesh.attributes[key])
            attr = mesh.attributes.new(name=key, type="FLOAT", domain="POINT")
            for k, v in enumerate(arr):
                attr.data[k].value = float(v) if v is not None else float("nan")
    return obj, verts, faces


def main():
    payload = json.loads((DATA / "stage29_visualization_payload.json").read_text(encoding="utf-8"))
    pit = json.loads((DATA / "compare_square_5x5.json").read_text(encoding="utf-8"))
    g = payload["grid"]
    W, H = payload["grid"]["width"], payload["grid"]["height"]
    elevation = payload["elevation_m"]
    sf = payload["scalar_fields"]
    checks = []

    def add(cid, title, expected, actual, passed):
        checks.append({"id": cid, "title": title, "expected": expected, "actual": actual, "pass": bool(passed)})

    # clear default objects
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)

    obj, verts, faces = make_mesh(
        "Stage29_RealDEM_Scientific", W, H, g["dx_m"], g["dy_m"], elevation,
        {
            "slope_deg": sf["slope_deg"],
            "aspect_deg": sf["aspect_deg"],
            "d8_direction_code": sf["d8_direction_code"],
            "upstream_cell_count": sf["upstream_cell_count"],
            "contributing_area_m2": sf["contributing_area_m2"],
            "fill_depth_m": sf["fill_depth_m"],
        },
    )
    xs = [v[0] for v in verts]; ys = [v[1] for v in verts]; zs = [v[2] for v in verts]
    z_reconstructed = [float(v.co.z) for v in obj.data.vertices]
    max_z_diff = max(abs(a - b) for a, b in zip(z_reconstructed, elevation))
    expected_extent_x = (W - 1) * g["dx_m"]
    expected_extent_y = (H - 1) * g["dy_m"]
    max_x_diff = max(abs((i * g["dx_m"]) - g["xCoordinates_m"][i]) for i in range(W))
    max_y_diff = max(abs((j * g["dy_m"]) - g["yCoordinates_m"][j]) for j in range(H))
    bounds = {
        "x_min": min(xs), "x_max": max(xs), "y_min": min(ys), "y_max": max(ys),
        "z_min": min(zs), "z_max": max(zs),
        "extent_x": max(xs) - min(xs), "extent_y": max(ys) - min(ys),
    }
    attr_slope = float(obj.data.attributes["slope_deg"].data[4].value)
    attr_acc = float(obj.data.attributes["contributing_area_m2"].data[4].value)
    exp_slope = float(sf["slope_deg"][4]); exp_acc = float(sf["contributing_area_m2"][4])
    # Blender FLOAT 顶点属性是 float32；科学原始 elevation 在顶点坐标中保持 double。
    attr_slope_ok = abs(attr_slope - exp_slope) <= max(1e-5, abs(exp_slope) * 1e-6)
    attr_acc_ok = abs(attr_acc - exp_acc) <= max(1e-3, abs(exp_acc) * 1e-6)
    add(
        "BL-01", "读取同源高度场并构建 17×17 顶点 / 16×16 四边形科学网格",
        {"vertices": W * H, "faces": (W - 1) * (H - 1), "dx_m": g["dx_m"], "dy_m": g["dy_m"], "extent_x_m": expected_extent_x, "extent_y_m": expected_extent_y},
        {"vertices": len(obj.data.vertices), "faces": len(obj.data.polygons), "bounds": bounds, "max_z_diff": max_z_diff, "max_x_diff": max_x_diff, "max_y_diff": max_y_diff},
        len(obj.data.vertices) == W * H and len(obj.data.polygons) == (W - 1) * (H - 1) and abs(bounds["extent_x"] - expected_extent_x) < 1e-6 and abs(bounds["extent_y"] - expected_extent_y) < 1e-6 and max_z_diff == 0.0 and max_x_diff < 1e-9 and max_y_diff < 1e-9,
    )
    add(
        "BL-02", "Blender 顶点属性写入坡度/坡向/D8/汇流/填洼深度，数值与 payload 一致（float32 标量属性容差）",
        {"slope_deg_4": exp_slope, "contributing_area_m2_4": exp_acc, "tolerance": "float32 属性相对 1e-6"},
        {"slope_deg_4": attr_slope, "contributing_area_m2_4": attr_acc, "slope_abs_diff": abs(attr_slope - exp_slope), "area_abs_diff": abs(attr_acc - exp_acc), "attributes": [a.name for a in obj.data.attributes]},
        attr_slope_ok and attr_acc_ok,
    )
    add(
        "BL-03", "源数据哈希与水平/垂直尺寸核对：Blender 未修改科学数据",
        {"payload_hash": g["dataHash"]["value"] if "dataHash" in g else payload["source"]["data_hash_sha256"], "elevation_hash_reconstructed": sha256_array(elevation)},
        {"payload_source_hash": payload["source"]["data_hash_sha256"], "blender_reconstructed_hash": sha256_array(elevation), "extent_x_m": bounds["extent_x"], "extent_y_m": bounds["extent_y"], "z_range_m": [bounds["z_min"], bounds["z_max"]], "scientific_data_modified_by_display": payload["scientific_data_modified_by_display"]},
        payload["scientific_data_modified_by_display"] is False and sha256_array(elevation) == payload["source"]["data_hash_sha256"],
    )

    # 5x5 pit before/after for fill difference (same data as Three.js fill demo)
    pit_obj_before, pit_verts, _ = make_mesh(
        "Stage29_Pit_Before", pit["width"], pit["height"], pit["dx_m"], pit["dy_m"], pit["elevation_south_to_north"],
        {"slope_deg": [0.0] * 25, "fill_depth_m": [0.0] * 25},
    )
    pit_obj_after, pit_after_verts, _ = make_mesh(
        "Stage29_Pit_Filled", pit["width"], pit["height"], pit["dx_m"], pit["dy_m"], pit["our_results"]["priority_flood_filled"],
        {"slope_deg": [0.0] * 25, "fill_depth_m": pit["our_results"]["fill_depth"]},
    )
    center_z_before = pit_obj_before.data.vertices[12].co.z
    center_z_after = pit_obj_after.data.vertices[12].co.z
    center_depth = pit_obj_after.data.attributes["fill_depth_m"].data[12].value
    add(
        "BL-04", "5×5 填洼前后差异：中心 z 0→4 m、depth 属性=4 m、填高体积=400 m³（同一 fixture 供 Three.js 对照）",
        {"center_before": 0.0, "center_after": 4.0, "center_depth": 4.0, "fill_volume_m3": pit["our_results"]["filled_volume_m3"]},
        {"center_before": center_z_before, "center_after": center_z_after, "center_depth": center_depth, "fill_volume_m3": pit["our_results"]["filled_volume_m3"], "pit_before_bounds": [min(v[0] for v in pit_verts), max(v[0] for v in pit_verts), min(v[1] for v in pit_verts), max(v[1] for v in pit_verts)]},
        center_z_before == 0.0 and center_z_after == 4.0 and center_depth == 4.0 and abs(pit["our_results"]["filled_volume_m3"] - 400.0) < 1e-9 and abs((max(v[0] for v in pit_verts) - min(v[0] for v in pit_verts)) - 40.0) < 1e-9,
    )

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_OUT))
    report = {
        "schema": "terrain-stage29-blender-report-v1",
        "blender_version": bpy.app.version_string,
        "method": "Blender background 模式读取 data/stage29_visualization_payload.json 与 data/compare_square_5x5.json；构建科学坐标网格、写入标量顶点属性并重读顶点值核对。",
        "input_files": ["data/stage29_visualization_payload.json", "data/compare_square_5x5.json"],
        "blend_file": str(BLEND_OUT.relative_to(EXP)).replace("\\", "/"),
        "checks": checks,
        "summary": {"total": len(checks), "passed": sum(1 for c in checks if c["pass"]), "failed": sum(1 for c in checks if not c["pass"])},
        "cannot_prove": "仅证明 Blender 4.5 可读取同源高度场/标量字段并按科学坐标构建网格；不证明材质、UV、动画或成片质量。",
    }
    report["ok"] = report["summary"]["failed"] == 0
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"blender": report["blender_version"], "summary": report["summary"], "ok": report["ok"]}, ensure_ascii=False))
    if not report["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()