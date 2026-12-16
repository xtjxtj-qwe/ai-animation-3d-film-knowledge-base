# ARCH-19 Blender 资产与几何检查（blender --background --factory-startup --python tests/blender_build_check.py）
import bpy, json, os, math
from mathutils import Vector

EXP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(EXP, 'assets', 'model_dump.json'), 'r', encoding='utf-8') as f:
    dump = json.load(f)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

PALETTE = {
    'column': (0.55, 0.58, 0.62, 1), 'main_beam': (0.85, 0.58, 0.25, 1), 'secondary_beam': (0.92, 0.72, 0.32, 1),
    'edge_beam': (0.75, 0.45, 0.20, 1), 'slab': (0.72, 0.78, 0.84, 1), 'screed': (0.85, 0.82, 0.75, 1),
    'rib': (0.90, 0.62, 0.30, 1), 'column_capital': (0.60, 0.45, 0.70, 1), 'drop_panel': (0.50, 0.40, 0.62, 1),
    'steel_column': (0.25, 0.35, 0.48, 1), 'steel_beam': (0.22, 0.42, 0.65, 1), 'steel_deck': (0.45, 0.58, 0.70, 1),
    'deck_rib': (0.55, 0.67, 0.78, 1), 'shear_stud': (0.95, 0.35, 0.25, 1), 'concrete_topping': (0.80, 0.80, 0.78, 1),
    'precast_hollow_slab': (0.68, 0.78, 0.62, 1), 'precast_composite_panel': (0.62, 0.72, 0.56, 1),
    'topping_layer': (0.78, 0.78, 0.74, 1), 'joint_fill': (0.55, 0.55, 0.50, 1), 'joint_sealant': (0.18, 0.18, 0.18, 1),
    'support_beam': (0.78, 0.55, 0.30, 1), 'finish_layer': (0.88, 0.86, 0.80, 1)
}
def mat_for(type_name):
    m = bpy.data.materials.get('M_' + type_name)
    if m: return m
    m = bpy.data.materials.new('M_' + type_name)
    m.diffuse_color = PALETTE.get(type_name, (0.7, 0.7, 0.7, 1))
    return m

report = {'generated_by': 'tests/blender_build_check.py', 'blender_version': bpy.app.version_string, 'stage': 'ARCH-19', 'scenes': {}, 'errors': []}
total_objects = 0
for sid, sc in dump['scenes'].items():
    coll = bpy.data.collections.new('ARCH19_' + sid + '_' + sc['name'])
    scene.collection.children.link(coll)
    bad = []
    comps = sc['components']
    for c in comps:
        mn, mx = c['bbox']['min'], c['bbox']['max']
        size = [mx[i] - mn[i] for i in range(3)]
        if any(s <= 0 for s in size):
            bad.append(c['id'] + ':nonpositive'); continue
        loc = [(mn[0] + mx[0]) / 2000.0, (mn[1] + mx[1]) / 2000.0, (mn[2] + mx[2]) / 2000.0]
        dims = [s / 1000.0 for s in size]
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        obj = bpy.context.active_object
        obj.name = c['id']
        obj.dimensions = Vector(dims)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.data.materials.append(mat_for(c['type']))
        # 移入本场景集合
        for col in list(obj.users_collection):
            col.objects.unlink(obj)
        coll.objects.link(obj)
        total_objects += 1
        # 几何回读检查
        if len(obj.data.vertices) != 8 or len(obj.data.polygons) != 6:
            bad.append(c['id'] + ':topology')
        got = [obj.dimensions[i] for i in range(3)]
        if any(abs(got[i] - dims[i]) > 1e-4 for i in range(3)):
            bad.append(c['id'] + ':dimension_mismatch')
        # 非流形边检查（立方体应为 0）
        edge_face_counts = {}
        for poly in obj.data.polygons:
            for ek in poly.edge_keys:
                edge_face_counts[ek] = edge_face_counts.get(ek, 0) + 1
        if any(v != 2 for v in edge_face_counts.values()):
            bad.append(c['id'] + ':nonmanifold')
    # 场景级 bbox 统计
    all_min = [min(c['bbox']['min'][i] for c in comps) for i in range(3)]
    all_max = [max(c['bbox']['max'][i] for c in comps) for i in range(3)]
    report['scenes'][sid] = {'name': sc['name'], 'objects_expected': len(comps), 'objects_created': len(coll.objects), 'components_with_voids': len(sc.get('openings', [])), 'bbox_min_mm': all_min, 'bbox_max_mm': all_max, 'bad': bad, 'ok': len(bad) == 0 and len(coll.objects) == len(comps)}
    if bad: report['errors'].append(sid + ':' + ','.join(bad[:5]))

report['total_objects'] = total_objects
report['ok'] = all(v['ok'] for v in report['scenes'].values()) and len(report['scenes']) == 6
os.makedirs(os.path.join(EXP, 'validation'), exist_ok=True)
os.makedirs(os.path.join(EXP, 'logs'), exist_ok=True)
with open(os.path.join(EXP, 'validation', 'blender_geometry_report.json'), 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2); f.write('\n')
blend = os.path.join(EXP, 'assets', 'ARCH19_floor_library.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend)
with open(os.path.join(EXP, 'logs', 'blender_checks.log'), 'a', encoding='utf-8') as f:
    f.write('[%s] Blender geometry check scenes=%d objects=%d ok=%s blend=%s\n' % (__import__('datetime').datetime.utcnow().isoformat() + 'Z', len(report['scenes']), total_objects, report['ok'], os.path.basename(blend)))
print('BLENDER CHECK scenes=%d objects=%d ok=%s' % (len(report['scenes']), total_objects, report['ok']))