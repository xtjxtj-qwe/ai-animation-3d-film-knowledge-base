# ARCH-17 Blender headless: 五类基础场景建模、集合组织、几何检查与资产导出。
# 运行：blender --background --python tests/blender_build_check.py -- assets/model_dump.json assets/foundation_library.blend assets/foundation_library.glb validation/blender_geometry_report.json
import bpy
import json
import math
import os
import sys
import datetime

argv = sys.argv
argv = argv[argv.index('--') + 1:] if '--' in argv else []
dump_path, blend_path, glb_path, report_path = argv[:4]
if not os.path.isabs(dump_path):
    dump_path = os.path.abspath(dump_path)
base = os.path.dirname(os.path.dirname(dump_path))
def resolve(p):
    return p if os.path.isabs(p) else os.path.join(base, p)
blend_path, glb_path, report_path = resolve(blend_path), resolve(glb_path), resolve(report_path)

with open(dump_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

COLORS = {
    'soil_layer': (0.61, 0.55, 0.43, 1), 'soil_excavation': (0.62, 0.44, 0.29, 1), 'soil_backfill': (0.66, 0.58, 0.45, 1),
    'groundwater': (0.18, 0.62, 0.88, 0.5), 'rebar': (0.84, 0.27, 0.18, 1), 'column_dowel': (0.84, 0.33, 0.0, 1),
    'pile_dowel': (0.84, 0.33, 0.0, 1), 'formwork': (0.85, 0.55, 0.17, 0.65), 'setting_out': (0.18, 0.53, 0.87, 0.6),
    'foundation_cushion': (0.44, 0.41, 0.36, 1), 'pile': (0.55, 0.59, 0.62, 1), 'pile_cap': (0.69, 0.72, 0.75, 1),
    'foundation_isolated_step': (0.76, 0.78, 0.81, 1), 'foundation_strip': (0.76, 0.78, 0.81, 1),
    'foundation_combined': (0.76, 0.78, 0.81, 1), 'foundation_raft': (0.74, 0.76, 0.79, 1),
    'foundation_beam': (0.66, 0.70, 0.73, 1), 'column': (0.80, 0.82, 0.85, 1), 'beam': (0.65, 0.69, 0.73, 1),
    'slab': (0.82, 0.84, 0.87, 1), 'shear_wall': (0.73, 0.76, 0.80, 1), 'wall': (0.75, 0.78, 0.81, 1),
    'box_base_slab': (0.71, 0.74, 0.77, 1), 'box_top_slab': (0.78, 0.80, 0.83, 1), 'box_wall': (0.67, 0.70, 0.74, 1),
    'pit_boundary': (0.91, 0.71, 0.09, 1)
}

# Reset scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

mats = {}
def get_mat(ctype):
    key = ctype if ctype in COLORS else 'default'
    if key in mats:
        return mats[key]
    col = COLORS.get(ctype, (0.68, 0.71, 0.75, 1))
    mat = bpy.data.materials.new('AF17_' + (ctype if ctype in COLORS else 'other'))
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (col[0], col[1], col[2], 1.0)
        bsdf.inputs['Roughness'].default_value = 0.72
        if col[3] < 1.0:
            bsdf.inputs['Alpha'].default_value = col[3]
            try:
                mat.blend_method = 'BLEND'
            except Exception:
                pass
    mats[key] = mat
    return mat

SCEN_ORDER = ['A', 'B', 'C', 'D', 'TYPES']
SCEN_OFFSET_X = {s: i * 70.0 for i, s in enumerate(SCEN_ORDER)}
report = {
    'generated_by': 'tests/blender_build_check.py', 'blender_version': bpy.app.version_string,
    'generated_at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'input': os.path.relpath(dump_path, base),
    'checks': [], 'scenarios': {}, 'ok': True
}
def add_check(cid, desc, ok, detail):
    report['checks'].append({'id': cid, 'description': desc, 'ok': bool(ok), 'detail': str(detail)})
    report['ok'] = report['ok'] and bool(ok)
    print(('PASS' if ok else 'FAIL'), cid, desc, '::', detail)

all_names = set()
for s in SCEN_ORDER:
    sc = data['scenarios'][s]
    coll = bpy.data.collections.new('ARCH17_' + s)
    scene.collection.children.link(coll)
    root = bpy.data.objects.new('ARCH17_ROOT_' + s, None)
    root.empty_display_type = 'PLAIN_AXES'
    root.location = (SCEN_OFFSET_X[s], 0, 0)
    coll.objects.link(root)
    root['scenario'] = s
    root['model_hash'] = sc['hash']
    root['model_hash_full'] = sc['hashFull']
    root['label'] = sc['label']
    created = 0
    bad_dims = []
    bad_bounds = []
    type_counts = {}
    total_vol = 0.0
    for c in sc['components']:
        x0, y0, z0 = c['bbox']['min']; x1, y1, z1 = c['bbox']['max']
        cx, cy, cz = c['center']
        dx, dy, dz = (x1 - x0) / 1000.0, (y1 - y0) / 1000.0, (z1 - z0) / 1000.0
        if min(dx, dy, dz) <= 0 or any(math.isnan(v) for v in (dx, dy, dz)):
            bad_dims.append(c['id'])
        if any(math.isnan(v) for v in (x0, y0, z0, x1, y1, z1)):
            bad_bounds.append(c['id'])
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(SCEN_OFFSET_X[s] + cx / 1000.0, cy / 1000.0, cz / 1000.0))
        ob = bpy.context.active_object
        ob.name = 'AF17_' + s + '_' + c['id']
        ob.dimensions = (dx, dy, dz)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        ob.parent = root
        ob['component_id'] = c['id']; ob['component_type'] = c['type']; ob['component_group'] = c['group']; ob['scenario'] = s
        ob.data.materials.append(get_mat(c['type']))
        # move from default scene collection to scenario collection
        for uc in list(ob.users_collection):
            uc.objects.unlink(ob)
        coll.objects.link(ob)
        if ob.name in all_names:
            report['duplicate_names'] = report.get('duplicate_names', []) + [ob.name]
        all_names.add(ob.name)
        created += 1
        type_counts[c['type']] = type_counts.get(c['type'], 0) + 1
        total_vol += dx * dy * dz
    exp = len(sc['components'])
    add_check('BL-' + s + '-COUNT', f'场景 {s} Blender 对象数量与模型一致', created == exp, f'{created}/{exp}')
    add_check('BL-' + s + '-DIMS', f'场景 {s} 所有构件尺寸为正且有限（mm→m 换算）', not bad_dims and not bad_bounds, f'bad_dims={len(bad_dims)} bad_bounds={len(bad_bounds)}')
    # verify dimensions of actual Blender objects after apply (bounding box dimensions)
    dim_errors = []
    checked = 0
    for ob in coll.objects:
        if ob.type != 'MESH':
            continue
        cid = ob.get('component_id')
        comp = next((c for c in sc['components'] if c['id'] == cid), None)
        if not comp:
            continue
        expected = tuple(round(v / 1000.0, 4) for v in comp['size'])
        actual = tuple(round(v, 4) for v in ob.dimensions)
        checked += 1
        if any(abs(expected[i] - actual[i]) > 0.002 for i in range(3)):
            dim_errors.append({'id': cid, 'expected': expected, 'actual': actual})
    add_check('BL-' + s + '-DIMCHECK', f'场景 {s} Blender 对象外形尺寸与模型一致（误差≤2mm）', len(dim_errors) == 0, f'checked={checked} errors={len(dim_errors)} sample={dim_errors[:2]}')
    valid_ids = {c['id'] for c in sc['components']} | set(sc.get('soil_layer_keys', [])) | set(sc.get('space_ids', []))
    bad_rel = [r['id'] for r in sc['relations'] if r['from'] not in valid_ids or r['to'] not in valid_ids]
    add_check('BL-' + s + '-REL', f'场景 {s} 关系端点均指向存在的构件/土层/空间', len(bad_rel) == 0, f'relations={len(sc["relations"])} bad={len(bad_rel)}')
    zmin = min(c['bbox']['min'][2] for c in sc['components']) / 1000.0
    zmax = max(c['bbox']['max'][2] for c in sc['components']) / 1000.0
    has_above = any(c['bbox']['max'][2] > 0 for c in sc['components'])
    add_check('BL-' + s + '-RANGE', f'场景 {s} 竖向范围与地面以上结构存在', has_above and zmax > 0 and zmin < 0, f'z=[{zmin:.2f},{zmax:.2f}]m total_volume={total_vol:.2f}m3')
    report['scenarios'][s] = {'label': sc['label'], 'hash': sc['hash'], 'hash_full': sc['hashFull'], 'objects': created, 'mesh_objects': checked,
        'type_counts': type_counts, 'z_min_m': zmin, 'z_max_m': zmax, 'total_volume_m3': round(total_vol, 3), 'collection': coll.name, 'root': root.name}

add_check('BL-UNIQUE-NAMES', 'Blender 资产库对象命名唯一', 'duplicate_names' not in report, f'total={len(all_names)}')
add_check('BL-TOTAL', '五场景对象总数与输入一致', len(all_names) == sum(len(data['scenarios'][s]['components']) for s in SCEN_ORDER), f'{len(all_names)}')

scene['ARCH17_model_hashes'] = json.dumps({s: data['scenarios'][s]['hash'] for s in SCEN_ORDER})
scene['ARCH17_note'] = 'ARCH-17 teaching geometry only; teaching assumptions; no engineering validation'

os.makedirs(os.path.dirname(blend_path), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
report['blend'] = {'path': os.path.relpath(blend_path, base), 'size_bytes': os.path.getsize(blend_path)}
try:
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB', export_apply=True, export_yup=True)
    report['glb'] = {'path': os.path.relpath(glb_path, base), 'size_bytes': os.path.getsize(glb_path) if os.path.exists(glb_path) else 0}
    add_check('BL-EXPORT-GLB', 'GLB 资产导出成功', os.path.exists(glb_path) and os.path.getsize(glb_path) > 1000, f'{report["glb"]["size_bytes"]} bytes')
except Exception as e:
    report['glb'] = {'path': os.path.relpath(glb_path, base), 'error': str(e)}
    add_check('BL-EXPORT-GLB', 'GLB 资产导出成功', False, str(e))

os.makedirs(os.path.dirname(report_path), exist_ok=True)
with open(report_path, 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2)
print('BLENDER_REPORT', os.path.relpath(report_path, base), 'OK' if report['ok'] else 'FAILED')
sys.exit(0 if report['ok'] else 1)