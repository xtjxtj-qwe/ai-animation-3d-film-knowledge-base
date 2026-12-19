"""
Blender 数据导入接口（Stage33 M6-C / FIX-01）：把真实可视化 JSON 转为 Blender 网格与形变时间序列。
不制作最终渲染；仅提供后续材质/灯光/相机/渲染可继续使用的数据通道。

Blender 后台导入：
  blender -b --python import_glacier.py -- <visualization.json> [output.blend]

无 Blender 的数据校验（无需 bpy）：
  python import_glacier.py --validate <visualization.json>

数据契约：stage33-visualization-v1（见 ../schema/VISUALIZATION_SCHEMA.json）
保留 SI 单位：1 Blender unit = 1 m；物理时间→动画时间映射由 time_scale.acceleration_ratio 给出。
概念冰碛（V_deposit 四类）仅作教学标签，不代表真实沉积预测。
"""
import json
import math
import sys
from pathlib import Path

try:
    import bpy
except ImportError:  # 允许在无 Blender 环境做纯数据校验与静态测试
    bpy = None

SCHEMA_VERSION = "stage33-visualization-v1"
TRUTH_LABEL = "P2_TEACHING_APPROXIMATION"
BLENDER_FPS = 30
UNIT_WIDTH_M = 1.0
CELL_CHANNELS = ("z_b", "s", "H", "u_b", "SMB", "erosion_rate", "delta_z_b")
FACE_CHANNELS = ("q_def", "q_slide")
DEPOSIT_KEYS = ("ground", "lateral", "terminal", "outwash")


def read_payload(path):
    with open(path, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    if data.get("schema_version") != SCHEMA_VERSION:
        raise ValueError("可视化数据 schema_version 不匹配")
    if data.get("truth_label") != TRUTH_LABEL:
        raise ValueError("truth_label 非 P2 教学近似，拒绝导入")
    return data


def validate_payload(data):
    """纯 Python 数据校验；不依赖 bpy。返回可审计摘要。"""
    errors = []
    frames = data.get("frames") or []
    grid = data.get("grid_definition") or {}
    n = grid.get("n")
    xs = grid.get("x") or []
    if not isinstance(n, int) or n < 3:
        errors.append("grid.n 非法")
        return {"ok": False, "errors": errors}
    if len(xs) != n:
        errors.append("grid.x 长度 != n")
    initial_bed = grid.get("initial_bed_elevation_m") or []
    if len(initial_bed) != n:
        errors.append("grid.initial_bed_elevation_m 长度 != n")
    if not frames:
        errors.append("无帧数据")

    for idx, frame in enumerate(frames):
        ch = frame.get("channels") or {}
        sources = frame.get("channel_sources") or {}
        label = "frame {}".format(idx)
        if frame.get("frame_index") != idx:
            errors.append(label + ": frame_index 不连续")
        if not isinstance(frame.get("source_step"), int):
            errors.append(label + ": source_step 缺失")
        for key in CELL_CHANNELS:
            if len(ch.get(key) or []) != n:
                errors.append(label + ": " + key + " 长度 != n")
        for key in FACE_CHANNELS:
            if len(ch.get(key) or []) != n + 1:
                errors.append(label + ": " + key + " 长度 != n+1")
        z_b, s, thick = ch.get("z_b") or [], ch.get("s") or [], ch.get("H") or []
        for i in range(n):
            if i < len(z_b) and i < len(s) and i < len(thick):
                if not math.isclose(s[i], z_b[i] + thick[i], rel_tol=0, abs_tol=1e-9):
                    errors.append(label + ": s != z_b+H @{}".format(i))
                if thick[i] < 0:
                    errors.append(label + ": 负冰厚 @{}".format(i))
        dep = ch.get("V_deposit") or {}
        for key in DEPOSIT_KEYS:
            if key not in dep or dep[key] < 0:
                errors.append(label + ": V_deposit." + key + " 缺失或为负")
        if len(sources) < 13:
            errors.append(label + ": channel_sources 不完整")
        if idx > 0 and frame.get("physical_time_s", 0) <= frames[idx - 1].get("physical_time_s", 0):
            errors.append(label + ": 物理时间重复/倒退")

    finals = [i for i, f in enumerate(frames) if f.get("is_final") is True]
    if len(finals) != 1 or (frames and finals[0] != len(frames) - 1):
        errors.append("必须且只有末帧 is_final=true")
    accel = (data.get("time_scale") or {}).get("acceleration_ratio")
    if not isinstance(accel, (int, float)) or not math.isfinite(accel) or accel <= 0:
        errors.append("acceleration_ratio 非法")
    return {
        "ok": not errors,
        "errors": errors[:20],
        "frames": len(frames),
        "grid_n": n,
        "unit_width_m": UNIT_WIDTH_M,
        "truth_label": data.get("truth_label"),
        "physical_time_s": [f.get("physical_time_s") for f in frames[:1] + frames[-1:]],
        "acceleration_ratio": accel,
    }


def frame_metadata(data, frame, idx):
    ch = frame["channels"]
    return {
        "frame_index": frame["frame_index"],
        "source_step": frame["source_step"],
        "physical_time_s": frame["physical_time_s"],
        "animation_time_s": frame["animation_time_s"],
        "is_final": frame["is_final"],
        "interpolated": frame["interpolated"],
        "V_ice_m3": ch["V_ice"],
        "V_transit_m3": ch["V_transit"],
        "V_deposit_m3": dict(ch["V_deposit"]),
        "V_export_m3": ch["V_export"],
        "delta_z_b_min_m": min(ch["delta_z_b"]),
        "truth_note": "V_deposit 为概念沉积账本，不代表真实沉积地形",
    }


def geometry_for_frame(xs, frame):
    """返回 (bed_verts, bed_faces, ice_verts, ice_faces)。1 BU = 1 m。"""
    n = len(xs)
    ch = frame["channels"]
    z_b = ch["z_b"]
    s = ch["s"]
    h = ch["H"]
    half = UNIT_WIDTH_M / 2.0
    bed_verts = []
    for x, z in zip(xs, z_b):
        bed_verts.append((x, -half, z))
        bed_verts.append((x, half, z))
    bed_faces = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)]

    ice_verts = []
    for x, z in zip(xs, s):
        ice_verts.append((x, -half, z))
        ice_verts.append((x, half, z))
    for x, z in zip(xs, z_b):
        ice_verts.append((x, -half, z))
        ice_verts.append((x, half, z))
    for i in range(n):
        if not math.isclose(s[i] - h[i], z_b[i], rel_tol=0, abs_tol=1e-9):
            raise ValueError("frame {}: 冰体底部 s-H 与 z_b 不一致".format(frame["frame_index"]))
    ice_faces = []
    for i in range(n - 1):
        a, b = 4 * i, 4 * i + 4
        ice_faces.append((a, b, b + 1, a + 1))          # 顶部
        ice_faces.append((a + 2, a + 3, b + 3, b + 2))  # 底部
        ice_faces.append((a, a + 1, a + 3, a + 2))      # 侧面（单元级闭合）
        ice_faces.append((b, b + 2, b + 3, b + 1))
    if len(bed_verts) != 2 * n or len(ice_verts) != 4 * n:
        raise ValueError("顶点数量不符：bed={} ice={} n={}".format(len(bed_verts), len(ice_verts), n))
    return bed_verts, bed_faces, ice_verts, ice_faces


def _new_mesh_object(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def _assert_topology(obj, expected_vertices, expected_faces, frame_idx):
    if len(obj.data.vertices) != expected_vertices or len(obj.data.polygons) != expected_faces:
        raise ValueError("frame {}: 顶点/面数量与拓扑不一致".format(frame_idx))


def configure_scene(data, frames):
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0  # 1 Blender unit = 1 m
    frame_duration_s = float(data["animation_time"]["frame_duration_s"])
    fps_base = BLENDER_FPS * frame_duration_s
    scene.render.fps = BLENDER_FPS
    scene.render.fps_base = fps_base
    scene.frame_start = 1
    scene.frame_end = len(frames)
    scene["stage33_schema"] = data["schema_version"]
    scene["stage33_acceleration_ratio"] = data["time_scale"]["acceleration_ratio"]
    scene["stage33_truth_label"] = data["truth_label"]
    scene["stage33_blender_fps"] = BLENDER_FPS
    scene["stage33_blender_fps_base"] = fps_base
    scene["stage33_frame_duration_s"] = frame_duration_s
    scene["stage33_animation_total_duration_s"] = len(frames) * frame_duration_s
    scene["stage33_physical_to_animation_note"] = (
        "animation_time_s = physical_time_s / acceleration_ratio; "
        "Blender 播放帧率只控制展示节奏，不改变物理时间映射"
    )
    return scene, fps_base


def import_visualization(payload_path, out_blend=None):
    data = read_payload(payload_path)
    report = validate_payload(data)
    if not report["ok"]:
        raise ValueError("数据校验失败: " + "; ".join(report["errors"]))
    if bpy is None:
        raise RuntimeError("Blender/bpy 未安装：实际导入 NOT_RUN；已执行纯数据校验")

    frames = data["frames"]
    xs = data["grid_definition"]["x"]
    scene, fps_base = configure_scene(data, frames)
    bed_verts, bed_faces, ice_verts, ice_faces = geometry_for_frame(xs, frames[0])
    bed_obj = _new_mesh_object("stage33_bedrock", bed_verts, bed_faces)
    ice_obj = _new_mesh_object("stage33_ice", ice_verts, ice_faces)
    bed_obj["stage33_channel"] = "z_b（前后两排逐帧同步）"
    ice_obj["stage33_channel"] = "s / z_b（顶/底/两侧逐帧同步）"
    ice_obj["stage33_truth"] = TRUTH_LABEL
    ice_obj["stage33_deposit_note"] = "概念沉积账本，不生成真实沉积地形"

    metadata = []
    for idx, frame in enumerate(frames):
        bv, bf, iv, iff = geometry_for_frame(xs, frame)
        _assert_topology(bed_obj, 2 * len(xs), len(bf), idx)
        _assert_topology(ice_obj, 4 * len(xs), len(iff), idx)
        scene.frame_set(idx + 1)

        # 基底两排必须同时更新（FIX-01 修复点）。
        for vi, coord in enumerate(bv):
            bed_obj.data.vertices[vi].co = coord
            bed_obj.data.vertices[vi].keyframe_insert(data_path="co", frame=idx + 1)
        # 冰体 4 排（顶部两侧 + 底部两侧）逐帧一致更新。
        for vi, coord in enumerate(iv):
            ice_obj.data.vertices[vi].co = coord
            ice_obj.data.vertices[vi].keyframe_insert(data_path="co", frame=idx + 1)

        meta = frame_metadata(data, frame, idx)
        metadata.append(meta)
        scene["stage33_frame_{:04d}".format(idx)] = json.dumps(meta, ensure_ascii=False, sort_keys=True)

    text = bpy.data.texts.new("stage33_frame_metadata")
    text.write(json.dumps(metadata, ensure_ascii=False, indent=2))
    scene.frame_set(1)
    if out_blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    return {
        "frames": len(frames),
        "bed_object": bed_obj.name,
        "ice_object": ice_obj.name,
        "bed_vertices_per_frame": 2 * len(xs),
        "ice_vertices_per_frame": 4 * len(xs),
        "acceleration_ratio": data["time_scale"]["acceleration_ratio"],
        "blender_fps": BLENDER_FPS,
        "blender_fps_base": fps_base,
        "topology_consistent": True,
        "schema": data["schema_version"],
        "blender_import": "RUN",
    }


def main():
    argv = sys.argv[1:]
    if "--validate" in argv:
        idx = argv.index("--validate")
        if idx + 1 >= len(argv):
            raise SystemExit("用法: python import_glacier.py --validate <visualization.json>")
        payload = read_payload(Path(argv[idx + 1]))
        print(json.dumps(validate_payload(payload), ensure_ascii=False, indent=2))
        return
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    if not argv:
        raise SystemExit("用法: blender -b --python import_glacier.py -- <visualization.json> [output.blend]")
    result = import_visualization(Path(argv[0]), Path(argv[1]) if len(argv) > 1 else None)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
