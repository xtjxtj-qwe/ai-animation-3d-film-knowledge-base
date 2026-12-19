"""
Blender 数据导入接口（Stage33 M6-C）：把真实可视化 JSON 转为 Blender 网格与形变时间序列。
不制作最终渲染；仅提供后续材质/灯光/相机/渲染可继续使用的数据通道。

用法（Blender 后台）：
  blender -b --python import_glacier.py -- <visualization.json> [output.blend]

数据契约：stage33-visualization-v1（见 ../schema/VISUALIZATION_SCHEMA.json）
保留 SI 单位：1 Blender unit = 1 m；物理时间→动画时间映射由 time_scale.acceleration_ratio 给出。
概念冰碛（V_deposit 四类）仅作教学标签，不代表真实沉积预测。
"""
import bpy
import json
import sys
from pathlib import Path


def read_payload(path):
    with open(path, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    if data.get("schema_version") != "stage33-visualization-v1":
        raise ValueError("可视化数据 schema_version 不匹配")
    if data.get("truth_label") != "P2_TEACHING_APPROXIMATION":
        raise ValueError("truth_label 非 P2 教学近似，拒绝导入")
    frames = data.get("frames") or []
    if not frames:
        raise ValueError("无帧数据")
    return data, frames


def make_surface_mesh(name, xs, zs, thickness=None):
    """从 (x, z) 生成带状网格；若给 thickness 则生成上下两层的闭合冰体截面。"""
    mesh = bpy.data.meshes.new(name)
    verts = []
    faces = []
    if thickness is None:
        verts = [(x, 0.0, z) for x, z in zip(xs, zs)]
        faces = [(i, i + 1, i + 1, i) for i in range(len(xs) - 1)]  # 退化为线段占位
        # 用细长面片以便在 Blender 中可见（单位宽度=1m）
        n = len(xs)
        verts = [(x, -0.5, z) for x, z in zip(xs, zs)] + [(x, 0.5, z) for x, z in zip(xs, zs)]
        faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    else:
        n = len(xs)
        verts = [(x, -0.5, z) for x, z in zip(xs, zs)] + [(x, 0.5, z) for x, z in zip(xs, zs)]
        base = [z - h for z, h in zip(zs, thickness)]
        verts += [(x, -0.5, z) for x, z in zip(xs, base)] + [(x, 0.5, z) for x, z in zip(xs, base)]
        faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
        faces += [(2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1) for i in range(n - 1)]
        faces += [(i, n + i, n + i + 1, i + 1) for i in range(n - 1)]
        faces += [(2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i) for i in range(n - 1)]
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def import_visualization(payload_path, out_blend=None):
    data, frames = read_payload(payload_path)
    xs = data["grid_definition"]["x"]
    accel = data["time_scale"]["acceleration_ratio"]
    scene = bpy.context.scene
    scene["stage33_schema"] = data["schema_version"]
    scene["stage33_acceleration_ratio"] = accel
    scene["stage33_truth_label"] = data["truth_label"]
    scene.frame_start = 1
    scene.frame_end = len(frames)

    bed_obj = make_surface_mesh("stage33_bedrock", xs, frames[0]["channels"]["z_b"])
    ice_obj = make_surface_mesh("stage33_ice", xs, frames[0]["channels"]["s"],
                                frames[0]["channels"]["H"])
    bed_obj["stage33_channel"] = "z_b"
    ice_obj["stage33_channel"] = "s + H (ice body)"
    ice_obj["stage33_truth"] = "P2_TEACHING_APPROXIMATION"

    for idx, frame in enumerate(frames):
        scene.frame_set(idx + 1)
        ch = frame["channels"]
        # 基底面：直接给顶点坐标插入 keyframe
        for vi, (x, z) in enumerate(zip(xs, ch["z_b"])):
            bed_obj.data.vertices[vi].co.z = z
            bed_obj.data.vertices[vi].keyframe_insert(data_path="co", frame=idx + 1)
        n = len(xs)
        for vi, (x, s) in enumerate(zip(xs, ch["s"])):
            ice_obj.data.vertices[vi].co.z = s
            ice_obj.data.vertices[vi].keyframe_insert(data_path="co", frame=idx + 1)
            ice_obj.data.vertices[n + vi].co.z = s
            ice_obj.data.vertices[n + vi].keyframe_insert(data_path="co", frame=idx + 1)
            ice_obj.data.vertices[2 * n + vi].co.z = ch["z_b"][vi]
            ice_obj.data.vertices[2 * n + vi].keyframe_insert(data_path="co", frame=idx + 1)
            ice_obj.data.vertices[3 * n + vi].co.z = ch["z_b"][vi]
            ice_obj.data.vertices[3 * n + vi].keyframe_insert(data_path="co", frame=idx + 1)
        scene["stage33_physical_time_s"] = frame["physical_time_s"]
        scene["stage33_animation_time_s"] = frame["animation_time_s"]
        scene["stage33_V_transit_m3"] = ch["V_transit"]
        scene["stage33_V_deposit_m3"] = json.dumps(ch["V_deposit"])

    scene.frame_set(1)
    if out_blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    return {"frames": len(frames), "bed_object": bed_obj.name, "ice_object": ice_obj.name,
            "acceleration_ratio": accel, "schema": data["schema_version"]}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if not argv:
        raise SystemExit("用法: blender -b --python import_glacier.py -- <visualization.json> [output.blend]")
    result = import_visualization(Path(argv[0]), Path(argv[1]) if len(argv) > 1 else None)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
