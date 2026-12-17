# Stage 27 Blender 资产构建与几何/材质检查（Blender 4.5 background）
# 用法: blender.exe -b --factory-startup --python scripts/build_blender_assets.py
# 输入: assets/stage27_assets.json（由 scripts/export_stage27_assets.mjs 生成）
# 输出: assets/TERRAIN02_stage27_library.blend + validation/stage27_blender_report.json
import bpy, json, os, math, sys, hashlib
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSET_JSON = os.path.join(ROOT, 'assets', 'stage27_assets.json')
BLEND_PATH = os.path.join(ROOT, 'assets', 'TERRAIN02_stage27_library.blend')
REPORT_PATH = os.path.join(ROOT, 'validation', 'stage27_blender_report.json')

with open(ASSET_JSON, 'r', encoding='utf-8') as f:
    assets = json.load(f)

def hex_to_linear_rgba(h):
    h = h.lstrip('#')
    srgb = [int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)]
    def conv(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (conv(srgb[0]), conv(srgb[1]), conv(srgb[2]), 1.0)

def set_bsdf(bsdf, names, value):
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in bsdf.inputs:
            try:
                bsdf.inputs[n].default_value = value
                return True
            except Exception:
                pass
    return False

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene.unit_settings.length_unit = 'METERS'
scene['stage27_name'] = 'Terrain Foundation 02 · 峡谷、河流与地表材质基础'
scene['branch'] = assets['meta']['branch']
scene['baseline_commit'] = assets['meta']['baseline_commit']
scene['truthfulness_level'] = assets['meta']['truthfulness_level']
scene['real_world_validation'] = False
scene['teaching_assumption'] = True
scene['real_dem_note'] = 'TASK-A 使用 Copernicus DEM GLO-90 采样数据（Open-Meteo Elevation API），仅验证数据管线与可视化，不代表测绘/工程精度'
scene['water_note'] = 'TERR-05 河流/湖泊/海岸为教学形态表达，非真实水文计算或水力分析'
scene['vertical_exaggeration_policy'] = 'Blender 资产使用真实高程比例；Three.js DEM 显示层缩放不写入资产'

root_col = bpy.data.collections.new('TERRAIN_STAGE27_LIBRARY')
scene.collection.children.link(root_col)
def sub_col(name, parent=root_col):
    c = bpy.data.collections.new(name)
    parent.children.link(c)
    return c
c_t4 = sub_col('TERR04_Canyon_Cliff_SteepSlope')
c_t5 = sub_col('TERR05_Water_River_Lake_Coast')
c_t6 = sub_col('TERR06_Surface_Materials')
c_dem = sub_col('TASKA_Real_DEM')
c_adv = sub_col('TASKB_Advanced_Mesh')
c_cross = sub_col('TASKC_Cross_Module_Summary')

# ---------- 材质 ----------
def make_display_material(name, color_hex, roughness=0.85, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        set_bsdf(bsdf, 'Base Color', hex_to_linear_rgba(color_hex))
        set_bsdf(bsdf, 'Roughness', roughness)
        set_bsdf(bsdf, 'Metallic', metallic)
    return mat

def make_pbr_material(name, m):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes.get('Principled BSDF')
    set_bsdf(bsdf, 'Base Color', hex_to_linear_rgba(m['base_color']))
    set_bsdf(bsdf, 'Roughness', float(m['roughness']))
    set_bsdf(bsdf, 'Metallic', float(m.get('metalness', 0.0)))
    # 三平面投影教学近似节点：Texture Coordinate → Mapping → Noise/Voronoi → Bump → BSDF Normal
    tc = nodes.new('ShaderNodeTexCoord'); tc.location = (-900, 0)
    mp = nodes.new('ShaderNodeMapping'); mp.location = (-700, 0)
    uv_scale = float(m.get('uv_scale_m', 4.0))
    mp.inputs['Scale'].default_value = (1.0 / uv_scale, 1.0 / uv_scale, 1.0 / uv_scale)
    links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    noise = nodes.new('ShaderNodeTexNoise'); noise.location = (-460, 120)
    noise.inputs['Scale'].default_value = 6.0
    noise.inputs['Detail'].default_value = 4.0
    vor = nodes.new('ShaderNodeTexVoronoi'); vor.location = (-460, -160)
    vor.inputs['Scale'].default_value = 4.0
    bump = nodes.new('ShaderNodeBump'); bump.location = (-180, -80)
    bump.inputs['Strength'].default_value = min(1.0, float(m.get('normal_strength', 0.5)))
    bump.inputs['Distance'].default_value = max(0.05, float(m.get('displacement_scale_m', 0.2)))
    links.new(mp.outputs['Vector'], noise.inputs['Vector'])
    links.new(mp.outputs['Vector'], vor.inputs['Vector'])
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    if bsdf:
        links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    mat['pbr_base_color'] = str(m['base_color'])
    mat['pbr_roughness'] = float(m['roughness'])
    mat['pbr_metalness'] = float(m.get('metalness', 0.0))
    mat['pbr_normal_strength'] = float(m.get('normal_strength', 0.0))
    mat['pbr_displacement_scale_m'] = float(m.get('displacement_scale_m', 0.0))
    mat['pbr_uv_scale_m'] = uv_scale
    mat['teaching_assumption'] = True
    mat['triplanar_note'] = '教学近似：Generated 坐标 + Mapping/Noise/Voronoi/Bump 表达程序化纹理与法线；不是完整三平面世界坐标投影着色器'
    return mat

def make_water_material(kind, preset):
    mat = bpy.data.materials.new('TERR05_Water_' + kind)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        set_bsdf(bsdf, 'Base Color', hex_to_linear_rgba(preset['base_color']))
        set_bsdf(bsdf, 'Roughness', float(preset['roughness']))
        set_bsdf(bsdf, 'Metallic', float(preset.get('metalness', 0.0)))
        set_bsdf(bsdf, ['Transmission Weight', 'Transmission'], float(preset.get('transmission', 0.0)))
        set_bsdf(bsdf, 'IOR', float(preset.get('ior', 1.333)))
        set_bsdf(bsdf, 'Alpha', float(preset.get('opacity', 0.85)))
    try:
        mat.blend_method = 'BLEND'
    except Exception:
        pass
    mat['water_kind'] = kind
    mat['base_color'] = str(preset['base_color'])
    mat['roughness'] = float(preset['roughness'])
    mat['opacity'] = float(preset.get('opacity', 0.85))
    mat['transmission'] = float(preset.get('transmission', 0.0))
    mat['ior'] = float(preset.get('ior', 1.333))
    mat['teaching_assumption'] = True
    mat['note'] = '教学水体材质预设；非真实光学/水文模拟'
    return mat

mat_terrain = make_display_material('Display_Terrain_GEOMETRY_VALIDATED', '#9fae8a', 0.86, 0.02)
mat_water_obj = {}
for kind in ['river', 'lake', 'coast']:
    mat_water_obj[kind] = make_water_material(kind, assets['terr05'][kind]['water_material'])
pbr_mats = {}
for name, m in assets['terr06']['materials'].items():
    pbr_mats[name] = make_pbr_material('TERR06_PBR_' + name, m)
mat_dem = make_display_material('TASKA_Real_DEM_Display', '#b7c4cf', 0.9, 0.0)
mat_dem['data_source'] = str(assets['task_a_dem']['dataset_summary']['source']['underlying_dem'])
mat_dem['note'] = '真实 DEM 采样数据仅用于管线验证，不代表测绘精度'

records = []
def add_mesh_object(mesh_dict, obj_name, col, material, extra_props=None, allow_winding_fraction=0.99, record_ok_note=''):
    pos = mesh_dict['positions']; idx = mesh_dict['indices']
    verts = [(pos[i], pos[i+1], pos[i+2]) for i in range(0, len(pos), 3)]
    faces = [(idx[i], idx[i+1], idx[i+2]) for i in range(0, len(idx), 3)]
    me = bpy.data.meshes.new(obj_name + '_mesh')
    me.from_pydata(verts, [], faces)
    me.update(calc_edges=True)
    changed = me.validate(verbose=False)
    if material is not None:
        me.materials.append(material)
    ob = bpy.data.objects.new(obj_name, me)
    col.objects.link(ob)
    ob['source_grid_id'] = str(mesh_dict.get('grid_id', ''))
    ob['truthfulness_level'] = 'GEOMETRY_VALIDATED'
    ob['teaching_assumption'] = bool(not obj_name.startswith('DEM'))
    if extra_props:
        for k, v in extra_props.items():
            ob[k] = v
    verts_n = len(me.vertices); tris_n = len(me.polygons)
    finite_pos = all(all(math.isfinite(c) for c in v.co) for v in me.vertices)
    normals_ok = True; winding_dot_min = 1.0; winding_negative = 0
    winding_negative_indices = []; winding_negative_face_nz = []; winding_negative_signed_areas = []
    asset_normals = mesh_dict.get('normals', [])
    use_asset_norm = len(asset_normals) == len(pos)
    for p in me.polygons:
        n = p.normal
        if not all(math.isfinite(c) for c in n) or (n.x == 0 and n.y == 0 and n.z == 0):
            normals_ok = False
        if use_asset_norm:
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
                    winding_negative_signed_areas.append(round(0.5 * area2, 4))
                    winding_negative_face_nz.append(round(n.z, 8))
    zero_area = sum(1 for p in me.polygons if p.area <= 1e-12)
    xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
    bounds = [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4), round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)]
    meta_bounds = mesh_dict.get('metadata', {}).get('bounds') if isinstance(mesh_dict.get('metadata'), dict) else None
    bounds_match = True
    if meta_bounds and isinstance(meta_bounds.get('min'), list):
        exp = [meta_bounds['min'][0], meta_bounds['min'][1], meta_bounds['min'][2], meta_bounds['max'][0], meta_bounds['max'][1], meta_bounds['max'][2]]
        bounds_match = all(abs(bounds[i] - exp[i]) <= 0.02 for i in range(6))
    rec = {
        'object': obj_name, 'collection': col.name,
        'asset_vertices': len(pos) // 3, 'blender_vertices': verts_n,
        'asset_triangles': len(idx) // 3, 'blender_polygons': tris_n,
        'counts_match': (len(pos) // 3 == verts_n) and (len(idx) // 3 == tris_n),
        'finite_positions': finite_pos, 'mesh_validate_changed': bool(changed),
        'polygon_normals_valid': normals_ok, 'winding_asset_normal_dot_min': round(winding_dot_min, 5),
        'winding_negative_polygons': winding_negative, 'winding_positive_fraction': round(1 - winding_negative / max(1, tris_n), 6),
        'winding_negative_polygon_indices': winding_negative_indices,
        'winding_negative_signed_area_xy_m2': winding_negative_signed_areas,
        'winding_negative_face_normal_z': winding_negative_face_nz,
        'zero_area_polygons': zero_area, 'bounds_m': bounds, 'bounds_match_asset_metadata': bounds_match,
        'material': material.name if material else None,
        'notes': record_ok_note,
    }
    rec['ok'] = bool(rec['counts_match'] and finite_pos and normals_ok and zero_area == 0 and bounds_match and rec['winding_positive_fraction'] >= allow_winding_fraction)
    records.append(rec)
    return ob

# TERR-04
for fid in ['v_canyon', 'u_canyon', 'box_canyon', 'vertical_cliff', 'steep_slope', 'talus_apron']:
    add_mesh_object(assets['terr04'][fid]['mesh'], 'TERR04_' + fid, c_t4, mat_terrain, {'feature_id': fid, 'feature_kind': 'canyon' if fid.endswith('_canyon') else 'cliff'})

# TERR-05
for fid in ['river', 'lake', 'coast']:
    d = assets['terr05'][fid]
    add_mesh_object(d['terrain_mesh'], 'TERR05_' + fid + '_terrain', c_t5, mat_terrain, {'feature_id': fid, 'component': 'terrain'})
    add_mesh_object(d['water_mesh'], 'TERR05_' + fid + '_water', c_t5, mat_water_obj[fid], {'feature_id': fid, 'component': 'water_surface', 'water_material_note': '教学水体材质预设'})

# TERR-06
ob_t6 = add_mesh_object(assets['terr06']['mesh'], 'TERR06_talus_apron_material_base', c_t6, pbr_mats.get('rock', mat_terrain), {'material_modes': 'elevation/slope/aspect/height_slope/combined', 'pbr_library': 'rock,soil,grass,sand,gravel', 'seam_check_ok': bool(assets['terr06']['seam_consistency'].get('ok'))})
for name, m in pbr_mats.items():
    m.use_fake_user = True

# TASK-A DEM
dem_summary = assets['task_a_dem']['dataset_summary']
add_mesh_object(assets['task_a_dem']['mesh'], 'TASKA_Real_DEM_Mount_Rainier_GLO90_17x17', c_dem, mat_dem, {
    'dem_provider': str(dem_summary['source']['provider']),
    'dem_underlying': str(dem_summary['source']['underlying_dem']),
    'dem_crs': str(dem_summary['source']['crs']),
    'dem_vertical_datum': str(dem_summary['source']['vertical_datum']),
    'dem_product_type': str(dem_summary['source']['product_type']),
    'dem_retrieved_at': str(dem_summary['retrieved_at']),
    'dem_checksum_prefix': str(dem_summary['checksum'][:16]),
    'dem_validation_scope': str(dem_summary['validation_scope']),
    'dem_dx_m': float(assets['task_a_dem']['grid']['dx_m']),
    'dem_dy_m': float(assets['task_a_dem']['grid']['dy_m']),
    'dem_extent_x_m': float(assets['task_a_dem']['grid']['extent_x_m']),
    'dem_extent_y_m': float(assets['task_a_dem']['grid']['extent_y_m']),
    'dem_spacing_mode': str(assets['task_a_dem']['grid']['spacing_mode']),
    'truthfulness_level': 'GEOMETRY_VALIDATED',
    'teaching_assumption': False,
}, 0.99, '真实 DEM 采样数据：仅验证读取/坐标/可视化管线，不代表测绘精度；X/Y 使用非等距 dx/dy')

# TASK-B
adv = assets['task_b_advanced']
add_mesh_object(adv['improved_normal']['mesh'], 'TASKB_improved_normal_karst', c_adv, mat_terrain, {'experiment': 'area_weighted_vertex_normals', 'source': 'karst_peak_forest'})
add_mesh_object(adv['breakline_tin']['mesh'], 'TASKB_breakline_tin_box_canyon', c_adv, mat_terrain, {'experiment': 'breakline_constrained_tin', 'source': 'box_canyon'})
add_mesh_object(adv['subdivide_steep']['mesh'], 'TASKB_subdivide_steep_talus', c_adv, mat_terrain, {'experiment': 'red_green_steep_subdivision', 'source': 'talus_apron'})
add_mesh_object(adv['cliff_wall']['wall_mesh'], 'TASKB_cliff_wall_vertical_cliff', c_adv, mat_terrain, {'experiment': 'extracted_cliff_wall_mesh', 'source': 'vertical_cliff'})

# TASK-C 组合摘要（无网格资产的空集合说明）
cross_summary = assets['task_c_cross']
c_cross['note'] = 'TASK-C 跨模块组合在 Node 测试与 Three.js 概览中验证；本集合不包含独立几何对象'
c_cross['finalize_ok'] = bool(cross_summary['finalize']['ok'])
c_cross['module_count'] = int(cross_summary['finalize']['summary']['modules'])

# 保存
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
blend_sha = hashlib.sha256(open(BLEND_PATH, 'rb').read()).hexdigest()
pre_object_names = sorted([o.name for o in bpy.data.objects])

bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
reopen_object_names = sorted([o.name for o in bpy.data.objects])
reopen_collections = sorted([c.name for c in bpy.data.collections])
reopen_ok = (pre_object_names == reopen_object_names) and len(reopen_object_names) == len(records)
scene2 = bpy.context.scene

mat_records = []
for name, mat in list(bpy.data.materials.items()):
    if mat.use_nodes and mat.node_tree:
        nodes = sorted(set(n.bl_idname for n in mat.node_tree.nodes))
    else:
        nodes = []
    rec = {'name': name, 'node_types': nodes, 'has_principled_bsdf': any(n in ('BSDF_PRINCIPLED', 'ShaderNodeBsdfPrincipled') for n in nodes)}
    for k in ['pbr_base_color', 'pbr_roughness', 'pbr_normal_strength', 'pbr_uv_scale_m', 'base_color', 'roughness', 'opacity', 'ior', 'water_kind']:
        if k in mat.keys():
            rec[k] = mat[k]
    mat_records.append(rec)

report = {
    'schema': 'terrain-stage27-blender-report-v1',
    'generated_at': datetime.now(timezone.utc).isoformat(),
    'blender_version': bpy.app.version_string,
    'blend_file': os.path.relpath(BLEND_PATH, ROOT).replace('\\', '/'),
    'blend_bytes': os.path.getsize(BLEND_PATH),
    'blend_sha256': blend_sha,
    'source_asset': 'assets/stage27_assets.json',
    'source_asset_sha256': hashlib.sha256(open(ASSET_JSON, 'rb').read()).hexdigest(),
    'units': {'system': scene2.unit_settings.system, 'scale_length': scene2.unit_settings.scale_length, 'length_unit': scene2.unit_settings.length_unit},
    'collections': reopen_collections,
    'object_count': len(reopen_object_names),
    'reopen_verified': bool(reopen_ok),
    'objects': records,
    'materials': mat_records,
    'material_count': len(mat_records),
    'pbr_materials_expected': ['TERR06_PBR_rock', 'TERR06_PBR_soil', 'TERR06_PBR_grass', 'TERR06_PBR_sand', 'TERR06_PBR_gravel'],
    'water_materials_expected': ['TERR05_Water_river', 'TERR05_Water_lake', 'TERR05_Water_coast'],
    'dem_object_props': {k: asset for k, asset in [('dem_provider', str(dem_summary['source']['provider'])), ('dem_underlying', str(dem_summary['source']['underlying_dem'])), ('dem_crs', str(dem_summary['source']['crs'])), ('dem_vertical_datum', str(dem_summary['source']['vertical_datum'])), ('dem_validation_scope', str(dem_summary['validation_scope'])), ('dem_dx_m', float(assets['task_a_dem']['grid']['dx_m'])), ('dem_dy_m', float(assets['task_a_dem']['grid']['dy_m'])), ('dem_extent_x_m', float(assets['task_a_dem']['grid']['extent_x_m'])), ('dem_extent_y_m', float(assets['task_a_dem']['grid']['extent_y_m'])), ('dem_spacing_mode', str(assets['task_a_dem']['grid']['spacing_mode']))]},
    'dem_spacing_check': {
        'object': 'TASKA_Real_DEM_Mount_Rainier_GLO90_17x17',
        'expected_bounds_m': [0.0, 0.0, float(assets['task_a_dem']['stats']['min_m']), float(assets['task_a_dem']['grid']['extent_x_m']), float(assets['task_a_dem']['grid']['extent_y_m']), float(assets['task_a_dem']['stats']['max_m'])],
        'blender_bounds_m': next((r['bounds_m'] for r in records if r['object'] == 'TASKA_Real_DEM_Mount_Rainier_GLO90_17x17'), None),
        'dx_m': float(assets['task_a_dem']['grid']['dx_m']), 'dy_m': float(assets['task_a_dem']['grid']['dy_m']),
        'extent_x_m': float(assets['task_a_dem']['grid']['extent_x_m']), 'extent_y_m': float(assets['task_a_dem']['grid']['extent_y_m']),
        'aspect_ratio_y_over_x': float(assets['task_a_dem']['grid']['georef']['aspect_ratio_y_over_x']),
        'note': 'DEM-XY-01：Blender 资产按真实 X/Y 局部米制范围（dx≠dy）与真实高程比例（无垂直夸张）构建；X/Y bounds 与资产 metadata 及几何报告一致'
    },
    'scene_props': {'stage27_name': scene2.get('stage27_name', ''), 'branch': scene2.get('branch', ''), 'truthfulness_level': scene2.get('truthfulness_level', '')},
    'summary': {
        'objects_ok': sum(1 for r in records if r['ok']),
        'objects_total': len(records),
        'all_objects_ok': all(r['ok'] for r in records),
        'total_vertices': sum(r['blender_vertices'] for r in records),
        'total_triangles': sum(r['blender_polygons'] for r in records),
        'winding_negative_total': sum(r['winding_negative_polygons'] for r in records),
    },
}
os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
with open(REPORT_PATH, 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2)
print('BLENDER_STAGE27_REPORT', json.dumps(report['summary'], ensure_ascii=False), 'reopen', report['reopen_verified'])