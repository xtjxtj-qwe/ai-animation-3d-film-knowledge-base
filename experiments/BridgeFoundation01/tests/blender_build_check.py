# BRIDGE-FOUNDATION-01 Blender 场景资产与几何检查
# blender --background --factory-startup --python tests/blender_build_check.py
import bpy, json, os, math, datetime
from mathutils import Vector

EXP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(EXP, 'assets', 'model_dump.json'), 'r', encoding='utf-8') as f:
    dump = json.load(f)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

PALETTE = {
    'deck_slab': (0.72, 0.78, 0.84, 1), 'girder_web': (0.85, 0.58, 0.25, 1), 'girder_flange': (0.92, 0.72, 0.32, 1),
    'box_top': (0.78, 0.84, 0.90, 1), 'box_bottom': (0.56, 0.62, 0.70, 1), 'box_web': (0.22, 0.42, 0.65, 1),
    'diaphragm': (0.45, 0.58, 0.72, 1), 'hollow_slab': (0.68, 0.78, 0.62, 1), 'wet_joint': (0.55, 0.55, 0.50, 1),
    'arch_rib_segment': (0.85, 0.58, 0.25, 1), 'spandrel_fill': (0.68, 0.55, 0.42, 1), 'spandrel_column': (0.92, 0.72, 0.32, 1),
    'spandrel_arch_segment': (0.90, 0.62, 0.30, 1), 'transverse_brace': (0.52, 0.64, 0.76, 1), 'bearing': (0.95, 0.35, 0.25, 1),
    'abutment': (0.55, 0.58, 0.62, 1), 'pier': (0.42, 0.50, 0.58, 1), 'pier_cap': (0.52, 0.60, 0.68, 1),
    'foundation': (0.36, 0.42, 0.48, 1), 'barrier': (0.80, 0.72, 0.58, 1), 'sidewalk': (0.66, 0.72, 0.78, 1),
    'median': (0.56, 0.66, 0.45, 1), 'lane': (0.32, 0.40, 0.48, 1), 'approach_road': (0.40, 0.48, 0.55, 1),
    'riverbed_terrain': (0.24, 0.30, 0.36, 1)
}

def mat_for(type_name):
    m = bpy.data.materials.get('M_' + type_name)
    if m:
        return m
    m = bpy.data.materials.new('M_' + type_name)
    m.diffuse_color = PALETTE.get(type_name, (0.7, 0.7, 0.7, 1))
    return m

report = {'generated_by': 'tests/blender_build_check.py', 'generated_at': datetime.datetime.utcnow().isoformat() + 'Z', 'blender_version': bpy.app.version_string, 'stage': 23, 'scenes': {}, 'errors': []}
total_objects = 0
for sid, sc in dump['scenes'].items():
    coll = bpy.data.collections.new('BRIDGE01_' + sid + '_' + sc['name'])
    scene.collection.children.link(coll)
    bad = []
    rotated = 0
    comps = sc['components']
    for c in comps:
        mn, mx = c['bbox']['min'], c['bbox']['max']
        size = [mx[i] - mn[i] for i in range(3)]
        if any(s <= 0 for s in size):
            bad.append(c['id'] + ':nonpositive')
            continue
        loc = [(mn[0] + mx[0]) / 2000.0, (mn[1] + mx[1]) / 2000.0, (mn[2] + mx[2]) / 2000.0]
        dims_local = [c['size'][i] / 1000.0 for i in range(3)]
        ry = float((c.get('rotation_rad') or [0, 0, 0])[1])
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        obj = bpy.context.active_object
        obj.name = c['id']
        obj.dimensions = Vector(dims_local)
        obj.rotation_euler[1] = ry
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        obj.data.materials.append(mat_for(c['type']))
        for col in list(obj.users_collection):
            col.objects.unlink(obj)
        coll.objects.link(obj)
        total_objects += 1
        if abs(ry) > 1e-9:
            rotated += 1
        if len(obj.data.vertices) != 8 or len(obj.data.polygons) != 6:
            bad.append(c['id'] + ':topology')
        # 局部尺寸回读（在旋转已应用前记录的 vs 世界 AABB）
        got_world = [obj.dimensions[i] for i in range(3)]
        want_world = [size[i] / 1000.0 for i in range(3)]
        if any(abs(got_world[i] - want_world[i]) > 2e-3 for i in range(3)):
            bad.append(c['id'] + ':world_bbox_mismatch')
        edge_face_counts = {}
        for poly in obj.data.polygons:
            for ek in poly.edge_keys:
                edge_face_counts[ek] = edge_face_counts.get(ek, 0) + 1
        if any(v != 2 for v in edge_face_counts.values()):
            bad.append(c['id'] + ':nonmanifold')
    all_min = [min(c['bbox']['min'][i] for c in comps) for i in range(3)]
    all_max = [max(c['bbox']['max'][i] for c in comps) for i in range(3)]
    report['scenes'][sid] = {
        'name': sc['name'], 'objects_expected': len(comps), 'objects_created': len(coll.objects),
        'rotated_objects': rotated, 'openings_recorded': len(sc.get('openings', [])),
        'bbox_min_mm': all_min, 'bbox_max_mm': all_max, 'bad': bad,
        'ok': len(bad) == 0 and len(coll.objects) == len(comps) and len(comps) > 0
    }
    if bad:
        report['errors'].append(sid + ':' + ','.join(bad[:5]))

report['total_objects'] = total_objects
report['scene_count'] = len(report['scenes'])
report['ok'] = all(v['ok'] for v in report['scenes'].values()) and len(report['scenes']) == 5 and total_objects == 262
os.makedirs(os.path.join(EXP, 'validation'), exist_ok=True)
os.makedirs(os.path.join(EXP, 'logs'), exist_ok=True)
with open(os.path.join(EXP, 'validation', 'blender_geometry_report.json'), 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2); f.write('\n')
blend = os.path.join(EXP, 'assets', 'BRIDGE01_bridge_library.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend)
with open(os.path.join(EXP, 'logs', 'blender_checks.log'), 'a', encoding='utf-8') as f:
    f.write('[%s] Blender geometry check scenes=%d objects=%d ok=%s blend=%s\n' % (datetime.datetime.utcnow().isoformat() + 'Z', len(report['scenes']), total_objects, report['ok'], os.path.basename(blend)))
print('BLENDER CHECK scenes=%d objects=%d ok=%s' % (len(report['scenes']), total_objects, report['ok']))