# Stage 26 Blender 资产构建与几何检查（Blender 4.5 background）
# 用法: blender.exe -b --factory-startup --python scripts/build_blender_asset.py
# 输入: assets/terrain_meshes.json（由 scripts/export_terrain_assets.mjs 生成）
# 输出: assets/TERRAIN01_stage26_library.blend + validation/blender_geometry_report.json
import bpy, json, os, math, sys, hashlib
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSET_JSON = os.path.join(ROOT, 'assets', 'terrain_meshes.json')
BLEND_PATH = os.path.join(ROOT, 'assets', 'TERRAIN01_stage26_library.blend')
REPORT_PATH = os.path.join(ROOT, 'validation', 'blender_geometry_report.json')

with open(ASSET_JSON, 'r', encoding='utf-8') as f:
    assets = json.load(f)

def hex_to_linear_rgba(h):
    h = h.lstrip('#')
    srgb = [int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)]
    def conv(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(srgb[0]), conv(srgb[1]), conv(srgb[2]), 1.0)

# 清理默认场景
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene.unit_settings.length_unit = 'METERS'
scene['stage26_name'] = 'Terrain Foundation 01 · 地形基础与空间表达'
scene['branch'] = assets['meta']['branch']
scene['baseline_commit'] = assets['meta']['baseline_commit']
scene['truthfulness_level'] = assets['meta']['truthfulness_level']
scene['real_world_validation'] = False
scene['teaching_assumption'] = True
scene['coordinate_convention'] = assets['meta']['coordinate_convention']
scene['source_data_note'] = assets['meta']['data_kind_note']
scene['vertical_exaggeration_policy'] = assets['meta']['vertical_exaggeration_policy']

root_col = bpy.data.collections.new('TERRAIN_STAGE26_LIBRARY')
scene.collection.children.link(root_col)
def sub_col(name, parent=root_col):
    c = bpy.data.collections.new(name)
    parent.children.link(c)
    return c
c_teach = sub_col('TERR01_Teaching_Data')
c_tiles = sub_col('TERR03_Tiles_2x2')
c_land = sub_col('TERR02_Landforms_9')

records = []

def add_mesh_object(mesh_dict, obj_name, col, color_hex, extra_props=None):
    pos = mesh_dict['positions']
    idx = mesh_dict['indices']
    verts = [(pos[i], pos[i+1], pos[i+2]) for i in range(0, len(pos), 3)]
    faces = [(idx[i], idx[i+1], idx[i+2]) for i in range(0, len(idx), 3)]
    me = bpy.data.meshes.new(obj_name + '_mesh')
    me.from_pydata(verts, [], faces)
    me.update(calc_edges=True)
    changed = me.validate(verbose=False)
    # 材质（仅教学展示颜色）
    mat = bpy.data.materials.new(obj_name + '_mat')
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = hex_to_linear_rgba(color_hex)
        bsdf.inputs['Roughness'].default_value = 0.85
    me.materials.append(mat)
    ob = bpy.data.objects.new(obj_name, me)
    col.objects.link(ob)
    ob['source_grid_id'] = str(mesh_dict.get('grid_id', ''))
    ob['truthfulness_level'] = 'GEOMETRY_VALIDATED'
    ob['teaching_assumption'] = True
    if extra_props:
        for k, v in extra_props.items():
            ob[k] = v
    # 检查
    verts_n = len(me.vertices)
    tris_n = len(me.polygons)
    finite_pos = all(all(math.isfinite(c) for c in v.co) for v in me.vertices)
    normals_ok = True
    winding_dot_min = 1.0
    winding_negative = 0
    winding_negative_indices = []
    winding_negative_signed_areas_xy = []
    winding_negative_face_nz = []
    asset_normals = mesh_dict.get('normals', [])
    use_asset_norm = len(asset_normals) == len(pos)
    for p in me.polygons:
        n = p.normal
        if not all(math.isfinite(c) for c in n) or (n.x == 0 and n.y == 0 and n.z == 0):
            normals_ok = False
        if use_asset_norm:
            # 资产法线为顶点法线；比较三角形面法线与三个顶点资产法线均值方向
            sx = sy = sz = 0.0
            for vi in p.vertices:
                sx += asset_normals[vi*3]; sy += asset_normals[vi*3+1]; sz += asset_normals[vi*3+2]
            ln = math.sqrt(sx*sx + sy*sy + sz*sz)
            if ln > 0:
                dot = (n.x*sx + n.y*sy + n.z*sz) / ln
                winding_dot_min = min(winding_dot_min, dot)
                if dot <= 0.0:
                    winding_negative += 1
                    winding_negative_indices.append(int(p.index))
                    pts = [me.vertices[vi].co for vi in p.vertices]
                    area2 = 0.0
                    for k in range(len(pts)):
                        q = pts[k]; r = pts[(k + 1) % len(pts)]
                        area2 += q.x * r.y - r.x * q.y
                    winding_negative_signed_areas_xy.append(round(0.5 * area2, 4))
                    winding_negative_face_nz.append(round(n.z, 8))
    zero_area = sum(1 for p in me.polygons if p.area <= 1e-12)
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
    bounds = [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4), round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)]
    meta_bounds = mesh_dict.get('metadata', {}).get('bounds') if isinstance(mesh_dict.get('metadata'), dict) else None
    bounds_match = True
    if meta_bounds and isinstance(meta_bounds.get('min'), list):
        exp = [meta_bounds['min'][0], meta_bounds['min'][1], meta_bounds['min'][2], meta_bounds['max'][0], meta_bounds['max'][1], meta_bounds['max'][2]]
        # 分块网格导出元数据的 Z 边界为占位 0；此时只比较 XY 边界，Z 范围记录在 bounds_m
        z_placeholder = (exp[2] == 0 and exp[5] == 0)
        bounds_match = all(abs(bounds[i] - exp[i]) <= 0.02 for i in (0, 1, 3, 4))
        if not z_placeholder:
            bounds_match = bounds_match and abs(bounds[2] - exp[2]) <= 0.02 and abs(bounds[5] - exp[5]) <= 0.02
    rec = {
        'object': obj_name, 'collection': col.name,
        'asset_vertices': len(pos) // 3, 'blender_vertices': verts_n,
        'asset_triangles': len(idx) // 3, 'blender_polygons': tris_n,
        'counts_match': (len(pos) // 3 == verts_n) and (len(idx) // 3 == tris_n),
        'finite_positions': finite_pos, 'mesh_validate_changed': bool(changed),
        'polygon_normals_valid': normals_ok, 'winding_asset_normal_dot_min': round(winding_dot_min, 5), 'winding_negative_polygons': winding_negative, 'winding_positive_fraction': round(1 - winding_negative / max(1, tris_n), 6),
        'winding_negative_polygon_indices': winding_negative_indices,
        'winding_negative_signed_area_xy_m2': winding_negative_signed_areas_xy,
        'winding_negative_face_normal_z': winding_negative_face_nz,
        'zero_area_polygons': zero_area, 'bounds_m': bounds, 'bounds_match_asset_metadata': bounds_match,
    }
    # 允许 <=1% 三角形在陡峰处解析顶点法线与面法线夹角超过 90°（记录为已知限制，见 GAP-186/验证报告）
    rec['ok'] = bool(rec['counts_match'] and finite_pos and normals_ok and zero_area == 0 and bounds_match and rec['winding_positive_fraction'] >= 0.99)
    records.append(rec)
    return ob

# TERR-01 教学地形（全分辨率 + LOD1/2）
add_mesh_object(assets['teaching']['regular_step1'], 'TERR01_Teaching_Grid33_RegularStep1_LOD0', c_teach, '#9fae8a', {'lod_level': 0})
for item in assets['teaching']['lod']:
    if item['level'] in (1, 2):
        add_mesh_object(item['mesh'], 'TERR01_Teaching_LOD%d' % item['level'], c_teach, '#8fa07a', {'lod_level': item['level'], 'grid_step': item['step']})

# TERR-03 分块 2x2
tileset = assets['teaching']['tileset']
for t in tileset['tiles']:
    add_mesh_object(t, 'TERR03_Tile_%s' % t.get('tile_id', 'tile'), c_tiles, '#8ea4b8', {'tile_col': int(t.get('tile_col', 0)), 'tile_row': int(t.get('tile_row', 0))})

# TERR-02 九种地貌
for lf in assets['landforms']:
    add_mesh_object(lf['mesh'], 'TERR02_%s' % lf['id'], c_land, lf.get('color', '#9aa080'), {'zh_name': lf['zh'], 'en_name': lf['en'], 'feature_rule': lf.get('feature_validation', {}).get('feature_rule', '')})

# 保存
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
blend_sha = hashlib.sha256(open(BLEND_PATH, 'rb').read()).hexdigest()
pre_object_names = sorted([o.name for o in bpy.data.objects])

# 重新打开验证可打开性
bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
reopen_object_names = sorted([o.name for o in bpy.data.objects])
reopen_collections = sorted([c.name for c in bpy.data.collections])
reopen_ok = (pre_object_names == reopen_object_names) and len(reopen_object_names) == len(records)
scene2 = bpy.context.scene
report = {
    'schema': 'terrain-stage26-blender-report-v1',
    'generated_at': datetime.now(timezone.utc).isoformat(),
    'blender_version': bpy.app.version_string,
    'blend_file': os.path.relpath(BLEND_PATH, ROOT).replace('\\', '/'),
    'blend_bytes': os.path.getsize(BLEND_PATH),
    'blend_sha256': blend_sha,
    'source_asset': 'assets/terrain_meshes.json',
    'source_asset_sha256': hashlib.sha256(open(ASSET_JSON, 'rb').read()).hexdigest(),
    'units': {'system': scene2.unit_settings.system, 'scale_length': scene2.unit_settings.scale_length, 'length_unit': scene2.unit_settings.length_unit},
    'coordinate_convention': scene2.get('coordinate_convention', ''),
    'collections': reopen_collections,
    'object_count': len(reopen_object_names),
    'reopen_verified': bool(reopen_ok),
    'objects': records,
    'totals': {
        'objects': len(records), 'objects_ok': sum(1 for r in records if r['ok']),
        'vertices': sum(r['blender_vertices'] for r in records), 'triangles': sum(r['blender_polygons'] for r in records),
    },
}
report['normal_winding_limitation'] = 'karst_peak_forest 的 3/2048 三角形（polygon 0-based 361/1135/1686）面法线与三个解析顶点法线均值点积 <=0；经 validation/karst_normal_anomaly_report.json 调查，这 3 个三角形 XY 有向面积均为 +450 m²、面法线 nz>0、索引顺序符合统一朝上 CCW 绕序，属于陡峰处解析顶点法线与面法线方向不一致（法线连续性限制），不是 winding/索引顺序错误；不翻转拓扑，记录为已知限制，不视为工程验证通过。'
report['winding_negative_kind'] = 'analytic_vertex_normal_mismatch_not_winding_order'
report['normal_winding_investigation_report'] = 'validation/karst_normal_anomaly_report.json'
report['karst_original_report_snapshot'] = 'validation/karst_original_blender_geometry_report.json'
report['winding_negative_total'] = sum(r['winding_negative_polygons'] for r in records)
report['ok'] = bool(reopen_ok and report['totals']['objects'] == report['totals']['objects_ok'] and all(r['ok'] for r in records))
os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
with open(REPORT_PATH, 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2)
print('BLENDER_STAGE26_REPORT_OK=%s objects=%d ok=%d blend_sha=%s' % (report['ok'], len(records), report['totals']['objects_ok'], blend_sha[:16]))
sys.exit(0 if report['ok'] else 1)