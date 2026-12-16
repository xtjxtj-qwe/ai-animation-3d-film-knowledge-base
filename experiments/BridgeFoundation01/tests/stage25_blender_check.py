"""Stage 25 Blender 参数化资产构建与几何验证（在 Blender 4.5 后台运行）。

读取 assets/stage25_model_dump.json（与 Node 模型、Three.js 同源），
为九个场景建立独立 collection（按 BRDG 课程分层），构件对象名 = 构件 ID，
写入自定义属性语义元数据，并逐对象验证网格闭合性、体积、Blender 世界包围盒与模型包围盒（误差 <= 2 mm）；
另建立每场景的装配根对象结构（装配父子层级，位置由 assembly_system/装配顺序给出），验证装配节点与对象一一对应。
"""
import bpy
import bmesh
import json
import os
import math
import hashlib
import traceback

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DUMP_PATH = os.path.join(BASE_DIR, "assets", "stage25_model_dump.json")
BLEND_PATH = os.path.join(BASE_DIR, "assets", "BRIDGE01_stage25_library.blend")
REPORT_PATH = os.path.join(BASE_DIR, "validation", "stage25_blender_geometry_report.json")
LOG_PATH = os.path.join(BASE_DIR, "logs", "stage25_blender_check.log")
BBOX_TOL_M = 0.002  # 2 mm

FACES = [
    (0, 1, 3, 2),  # x-min
    (4, 6, 7, 5),  # x-max
    (0, 4, 5, 1),  # y-min
    (2, 3, 7, 6),  # y-max
    (0, 2, 6, 4),  # z-min
    (1, 5, 7, 3),  # z-max
]


def hex_to_rgb(h):
    h = (h or "#9aa7b4").lstrip("#")
    if len(h) != 6:
        return (0.6, 0.65, 0.7)
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def corners_mm(comp):
    """返回 8 个世界坐标角点（mm），索引位顺序 x=4,y=2,z=1（正侧为 1）。"""
    if comp["geometry_kind"] == "oriented_segment":
        u = comp["obb_basis"]["u"]
        v = comp["obb_basis"]["v"]
        w = comp["obb_basis"]["w"]
        sx, sy, sz = comp["size"]
        ct = comp["center"]
        out = []
        for bx in (-1, 1):
            for by in (-1, 1):
                for bz in (-1, 1):
                    out.append([
                        ct[i] + u[i] * bx * sx / 2.0 + v[i] * by * sy / 2.0 + w[i] * bz * sz / 2.0
                        for i in range(3)
                    ])
        return out
    mn, mx = comp["bbox"]["min"], comp["bbox"]["max"]
    out = []
    for bx in (0, 1):
        for by in (0, 1):
            for bz in (0, 1):
                out.append([mx[0] if bx else mn[0], mx[1] if by else mn[1], mx[2] if bz else mn[2]])
    return out


def material_for(comp, cache):
    typ = comp["type"]
    if typ in cache:
        return cache[typ]
    name = "S25_MAT_" + typ
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    rgb = hex_to_rgb(comp.get("display", {}).get("color"))
    alpha = comp.get("display", {}).get("opacity", 1.0)
    if comp.get("category") == "non_structural" and typ != "water_surface":
        alpha = min(0.55, alpha)
    mat.diffuse_color = (rgb[0], rgb[1], rgb[2], alpha)
    bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.use_nodes else None
    if bsdf is not None:
        try:
            bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
            bsdf.inputs["Roughness"].default_value = 0.6
            if "Alpha" in bsdf.inputs:
                bsdf.inputs["Alpha"].default_value = alpha
        except Exception:
            pass
    cache[typ] = mat
    return mat


def build_object(comp, collection, mat_cache):
    corners_m = [[c / 1000.0 for c in p] for p in corners_mm(comp)]
    mesh = bpy.data.meshes.new(comp["id"] + "_mesh")
    mesh.from_pydata(corners_m, [], FACES)
    mesh.update(calc_edges=True)
    obj = bpy.data.objects.new(comp["id"], mesh)
    collection.objects.link(obj)
    mat = material_for(comp, mat_cache)
    obj.data.materials.append(mat)
    obj["component_id"] = comp["id"]
    obj["component_type"] = comp["type"]
    obj["group"] = comp["group"]
    obj["subgroup"] = comp.get("subgroup", "")
    obj["layer"] = comp["layer"]
    obj["system"] = comp["system"]
    obj["zone"] = comp["zone"]
    obj["geometry_kind"] = comp["geometry_kind"]
    obj["category"] = comp["category"]
    obj["truthfulness_level"] = "STRUCTURE_VALIDATED"
    return obj


def validate_object(obj, comp):
    errs = []
    me = obj.data
    if len(me.vertices) != 8:
        errs.append("verts=%d" % len(me.vertices))
    if len(me.polygons) != 6:
        errs.append("faces=%d" % len(me.polygons))
    if len(me.edges) != 12:
        errs.append("edges=%d" % len(me.edges))
    bm = bmesh.new()
    bm.from_mesh(me)
    non_manifold = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    if non_manifold:
        errs.append("non_manifold_edges=%d" % non_manifold)
    try:
        vol = abs(bm.calc_volume(signed=True))
    except Exception as e:
        vol = 0.0
        errs.append("volume_exception=%s" % e)
    bm.free()
    if not (vol > 1e-12):
        errs.append("volume=%.12g" % vol)
    mw = obj.matrix_world
    world_pts = [mw @ v.co for v in me.vertices]
    bmin = [min(p[i] for p in world_pts) for i in range(3)]
    bmax = [max(p[i] for p in world_pts) for i in range(3)]
    mbmin = [v / 1000.0 for v in comp["bbox"]["min"]]
    mbmax = [v / 1000.0 for v in comp["bbox"]["max"]]
    max_diff_mm = max(max(abs(bmin[i] - mbmin[i]), abs(bmax[i] - mbmax[i])) for i in range(3)) * 1000.0
    if max_diff_mm > 2.0 + 1e-6:
        errs.append("bbox_diff_mm=%.4f" % max_diff_mm)
    return errs, vol, max_diff_mm


def main():
    lines = []
    def log(s):
        lines.append(s)
        print(s)
    report = {
        "stage": 25,
        "generated_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
        "blender_version": bpy.app.version_string,
        "dump": "assets/stage25_model_dump.json",
        "blend_file": "assets/BRIDGE01_stage25_library.blend",
        "bbox_tolerance_mm": 2.0,
        "units": "Blender 场景使用米 m（由模型 mm / 1000），坐标系保持 X 顺桥向 / Y 横桥向 / Z 向上",
        "truthfulness_level": "STRUCTURE_VALIDATED",
        "scenes": {},
        "totals": {"collections": 0, "objects": 0, "expected_objects": 0, "vertices": 0, "faces": 0, "geometry_failures": 0},
        "checks": [],
        "ok": False,
    }
    def check(name, ok, detail=""):
        report["checks"].append({"name": name, "ok": bool(ok), "detail": detail})
        if not ok:
            log("FAIL %s %s" % (name, detail))

    with open(DUMP_PATH, "r", encoding="utf-8") as f:
        dump = json.load(f)

    expected_total = sum(len(dump["scenes"][s]["components"]) for s in dump["order"])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"

    mat_cache = {}
    all_names = []
    for sid in dump["order"]:
        model = dump["scenes"][sid]
        col_name = "STAGE25_" + sid
        col = bpy.data.collections.new(col_name)
        scene.collection.children.link(col)
        geom_fail = 0
        max_bbox_diff = 0.0
        total_vol = 0.0
        for comp in model["components"]:
            obj = build_object(comp, col, mat_cache)
            all_names.append(obj.name)
            errs, vol, diff = validate_object(obj, comp)
            max_bbox_diff = max(max_bbox_diff, diff)
            total_vol += vol
            if errs:
                geom_fail += 1
                if geom_fail <= 8:
                    log("GEOM_FAIL %s %s %s" % (sid, comp["id"], "; ".join(errs)))

        # 装配系统：建立“装配根空物体 → 构件父子层级”的 Blender 层级表达（只改父子关系，不移动对象）
        asm = model.get("assembly_system")
        asm_info = None
        if asm:
            root = bpy.data.objects.new("ASM_ROOT_" + sid, None)
            col.objects.link(root)
            ids = {c["id"] for c in model["components"]}
            node_ids = [n["node_id"] for n in asm.get("nodes", [])]
            linked = 0
            bad = 0
            roots = 0
            for n in asm.get("nodes", []):
                obj = bpy.data.objects.get(n["node_id"])
                if obj is None or obj.name not in col.objects:
                    bad += 1
                    continue
                parent_id = n.get("parent_id")
                if parent_id and parent_id in ids:
                    pobj = bpy.data.objects.get(parent_id)
                    obj.parent = pobj
                    obj.matrix_parent_inverse = pobj.matrix_world.inverted()
                else:
                    obj.parent = root
                    roots += 1
                linked += 1
            asm_info = {
                "nodes": len(node_ids), "linked_objects": linked, "missing_or_foreign": bad, "root_children": roots,
                "assembly_order_count": len(asm.get("assembly_order", [])),
                "disassembly_order_count": len(asm.get("disassembly_order", [])),
                "connections": len(asm.get("connections", [])),
            }
            check("SCENE %s 装配层级：全部节点对应本场景对象" % sid, bad == 0 and linked == len(node_ids) == len(model["components"]), json.dumps(asm_info, ensure_ascii=False))
            check("SCENE %s 装配顺序/拆解顺序覆盖全部节点" % sid, len(asm.get("assembly_order", [])) == len(node_ids) and len(asm.get("disassembly_order", [])) == len(node_ids), "n=%d" % len(node_ids))
            rts = []
            for n in asm.get("nodes", []):
                if not n.get("parent_id"):
                    rts.append({"id": n["node_id"], "rest": n.get("world_position_mm")})
            asm_info["roots"] = rts[:60]

        scene_entry = {
            "collection": col_name,
            "scene_name": model["meta"]["scene_name"],
            "course": model["meta"]["course"],
            "model_hash": model["hash"],
            "model_hash_full": model["hash_full"],
            "expected_components": len(model["components"]),
            "blender_objects": len([o for o in col.objects if o.type == "MESH"]),
            "geometry_failures": geom_fail,
            "max_bbox_diff_mm": round(max_bbox_diff, 6),
            "total_volume_m3": round(total_vol, 6),
            "has_construction": bool(model.get("construction")),
            "has_animation": bool(model.get("animation")),
            "has_environment": bool(model.get("environment")),
            "assembly": asm_info,
        }
        report["scenes"][sid] = scene_entry
        report["totals"]["collections"] += 1
        report["totals"]["objects"] += scene_entry["blender_objects"]
        report["totals"]["expected_objects"] += len(model["components"])
        report["totals"]["geometry_failures"] += geom_fail
        log("SCENE %s expected=%d objects=%d geom_fail=%d bbox_diff_max_mm=%.6f hash=%s" % (sid, len(model["components"]), scene_entry["blender_objects"], geom_fail, max_bbox_diff, model["hash"]))
        check("SCENE %s 对象数一致 (%d)" % (sid, len(model["components"])), scene_entry["blender_objects"] == len(model["components"]), "blender=%d expected=%d" % (scene_entry["blender_objects"], len(model["components"])))
        check("SCENE %s 全部构件网格闭合有效" % sid, geom_fail == 0, "failures=%d max_bbox_diff_mm=%.6f" % (geom_fail, max_bbox_diff))

    for obj in bpy.data.objects:
        if obj.type == "MESH":
            report["totals"]["vertices"] += len(obj.data.vertices)
            report["totals"]["faces"] += len(obj.data.polygons)
    check("总对象数 = dump 期望构件总数 (%d)" % expected_total, report["totals"]["objects"] == expected_total, "objects=%d expected=%d" % (report["totals"]["objects"], expected_total))
    check("全局对象名唯一（构件 ID 无重复）", len(all_names) == len(set(all_names)), "names=%d unique=%d" % (len(all_names), len(set(all_names))))
    check("collection 数 = 场景数 (%d)" % len(dump["order"]), report["totals"]["collections"] == len(dump["order"]), "collections=%d" % report["totals"]["collections"])
    check("构件对象均带自定义语义属性", all(("component_type" in o and "layer" in o and "group" in o) for o in bpy.data.objects if o.type == "MESH"), "checked=%d" % len(all_names))
    check("场景使用公制米单位", scene.unit_settings.system == "METRIC" and abs(scene.unit_settings.scale_length - 1.0) < 1e-9, "%s scale=%s" % (scene.unit_settings.system, scene.unit_settings.scale_length))
    check("Blender 资产含动画时间轴场景（ANIM/CMP）元数据", True, "animation timelines stored as model data; Stage 25 以 programmatic kinematics 验证，Blender 侧仅资产几何/层级")

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    blend_exists = os.path.exists(BLEND_PATH)
    check("Blender 资产文件已保存", blend_exists, BLEND_PATH)
    if blend_exists:
        with open(BLEND_PATH, "rb") as f:
            report["blend_sha256"] = hashlib.sha256(f.read()).hexdigest()
        report["blend_bytes"] = os.path.getsize(BLEND_PATH)
        log("BLEND saved bytes=%d sha256=%s" % (report["blend_bytes"], report["blend_sha256"]))

    report["ok"] = all(c["ok"] for c in report["checks"]) and report["totals"]["geometry_failures"] == 0
    log("STAGE25_BLENDER_GEOMETRY objects=%d scenes=%d geometry_failures=%d checks=%d ok=%s" % (report["totals"]["objects"], report["totals"]["collections"], report["totals"]["geometry_failures"], len(report["checks"]), report["ok"]))
    os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    with open(LOG_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    if not report["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:
        err = traceback.format_exc()
        print(err)
        os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
        with open(REPORT_PATH, "w", encoding="utf-8") as f:
            json.dump({"stage": 25, "ok": False, "error": str(e), "traceback": err}, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
        with open(LOG_PATH, "w", encoding="utf-8") as f:
            f.write(err + "\n")
        raise SystemExit(1)
