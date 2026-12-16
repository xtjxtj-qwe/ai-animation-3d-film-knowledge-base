# ARCH-18 Blender headless: 地下结构/防水/节点/土层/水位/回填 分层建模 + 几何自检 + 资产导出。
# 运行（在 experiments/ArchitectureFoundation06 目录执行，路径可改为绝对路径）：
#   "C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background \
#     --python tests/blender_build_check.py -- \
#     assets/model_dump.json assets/basement_library.blend \
#     assets/basement_library.glb validation/blender_geometry_report.json
# 输入兼容两种形态：
#   (a) ARCH-17 式 {"scenarios": {"FULL": {...}, ...}}
#   (b) 单模型式 {"meta":..., "scenario":..., "components":..., "relations":..., "soil":..., "groundwater":...}
import bpy
import json
import math
import os
import sys
import datetime

USAGE = ('Usage: blender --background --python tests/blender_build_check.py -- '
         '<model_dump.json> <out.blend> <out.glb> <report.json>')

argv = sys.argv
argv = argv[argv.index('--') + 1:] if '--' in argv else []
if len(argv) < 4:
    sys.stderr.write(USAGE + '\n')
    sys.exit(2)
dump_path, blend_path, glb_path, report_path = argv[:4]
dump_path = os.path.abspath(dump_path)
base = os.path.dirname(os.path.dirname(dump_path))


def resolve(p):
    return p if os.path.isabs(p) else os.path.join(base, p)


blend_path, glb_path, report_path = resolve(blend_path), resolve(glb_path), resolve(report_path)
log_path = os.path.join(base, 'logs', 'blender_checks.log')

with open(dump_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

log_lines = []


def log(msg):
    line = str(msg)
    print(line)
    log_lines.append(line)


# ---------------------------------------------------------------------------
# 通用取值工具（对字段缺失/表达差异保持宽容）
# ---------------------------------------------------------------------------
def g(obj, *keys, default=None):
    cur = obj
    for k in keys:
        if isinstance(cur, dict) and k in cur:
            cur = cur[k]
        else:
            return default
    return cur


def as_num(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) else None


def seq3(v, default=(0.0, 0.0, 0.0)):
    if isinstance(v, (list, tuple)) and len(v) >= 3:
        out = [as_num(x) for x in v[:3]]
        if all(x is not None for x in out):
            return tuple(out)
    return tuple(default)


def comp_center(c):
    ctr = as_num_seq = None
    v = g(c, 'center', default=None)
    ctr = seq3(v, default=None) if v is not None else None
    if ctr is None:
        mn, mx = comp_bbox(c)
        ctr = tuple((mn[i] + mx[i]) / 2.0 for i in range(3))
    return ctr


def comp_bbox(c):
    b = g(c, 'bbox', default=None)
    mn = mx = None
    if isinstance(b, dict):
        mn, mx = b.get('min'), b.get('max')
    elif isinstance(b, (list, tuple)) and len(b) >= 2:
        mn, mx = b[0], b[1]
    if mn is not None:
        mnv, mxv = seq3(mn, default=None), seq3(mx, default=None)
        if mnv is not None and mxv is not None:
            return mnv, mxv
    sz = seq3(g(c, 'size', default=None), default=(0.0, 0.0, 0.0))
    ctr = seq3(g(c, 'center', default=None), default=(0.0, 0.0, 0.0))
    return (tuple(ctr[i] - sz[i] / 2.0 for i in range(3)),
            tuple(ctr[i] + sz[i] / 2.0 for i in range(3)))


def comp_span(c):
    mn, mx = comp_bbox(c)
    return tuple(abs(mx[i] - mn[i]) for i in range(3))


def comp_thickness(c):
    return min(comp_span(c))


def zr(c):
    mn, mx = comp_bbox(c)
    return mn[2], mx[2]


def bbox_touch(c1, c2, tol_mm=2.0):
    a0, a1 = comp_bbox(c1)
    b0, b1 = comp_bbox(c2)
    for i in range(3):
        if a1[i] + tol_mm < b0[i] or b1[i] + tol_mm < a0[i]:
            return False
    return True


def union_xy(comps):
    boxes = [comp_bbox(c) for c in comps]
    if not boxes:
        return None
    x0 = min(b[0][0] for b in boxes)
    y0 = min(b[0][1] for b in boxes)
    x1 = max(b[1][0] for b in boxes)
    y1 = max(b[1][1] for b in boxes)
    return x0, y0, x1, y1


def center_xy(comps):
    u = union_xy(comps)
    if u is None:
        return None
    return ((u[0] + u[2]) / 2.0, (u[1] + u[3]) / 2.0)


def layer_index(c):
    attrs = g(c, 'attrs', default={})
    if isinstance(attrs, dict):
        return as_num(attrs.get('layer_index'))
    return None


# ---------------------------------------------------------------------------
# 输入归一化：统一成 {scenario_key: model_dict}
# ---------------------------------------------------------------------------
VALID_TYPES = {
    'basement_slab', 'wall_exterior', 'wall_interior', 'basement_column', 'basement_beam',
    'roof_slab', 'cushion', 'superstructure_column', 'superstructure_slab',
    'wp_membrane', 'wp_coating', 'wp_protection', 'wp_extra', 'waterstop_plate',
    'waterstop_band', 'sleeve', 'pipe', 'joint_post_pour', 'joint_construction',
    'soil_layer', 'soil_excavation', 'groundwater', 'backfill', 'top_soil', 'restored_ground'
}
VALID_GROUPS = {'structure', 'waterproof', 'node', 'soil', 'water', 'backfill', 'superstructure'}
VALID_SYSTEMS = {'basement', 'wp_A', 'wp_B', 'joint', 'excavation', 'backfill', 'site'}
VALID_REL_KINDS = {
    'support', 'adjacent', 'wp_covers', 'wp_protected_by', 'wp_continuous', 'pierces',
    'sleeved_by', 'waterstops', 'backfills', 'excavates', 'joint_at', 'story_link'
}
CANON_KEYS = {
    'FULL', 'SECTION', 'WP_A', 'WP_B', 'NODE_WALL_SLAB', 'NODE_JOINT', 'NODE_PIPE',
    'BACKFILL_BEFORE', 'BACKFILL_DURING', 'BACKFILL_AFTER'
}


def normalize_model(m, key):
    meta = g(m, 'meta', default={}) if isinstance(g(m, 'meta', default=None), dict) else {}
    comps = m.get('components') if isinstance(m.get('components'), list) else []
    rels = m.get('relations') if isinstance(m.get('relations'), list) else []
    soil = m.get('soil')
    soil_layer_keys = [x for x in (m.get('soil_layer_keys') or [])]
    if not soil_layer_keys:
        if isinstance(soil, dict):
            for L in (soil.get('layers') or []):
                if isinstance(L, dict) and L.get('key'):
                    soil_layer_keys.append(L['key'])
        elif isinstance(soil, list):
            soil_layer_keys = [L.get('key') for L in soil if isinstance(L, dict) and L.get('key')]
    space_ids = [sp.get('id') for sp in (m.get('spaces') or []) if isinstance(sp, dict) and sp.get('id')]
    if not space_ids:
        space_ids = [x for x in (m.get('space_ids') or [])]
    return {
        'key': key,
        'label': m.get('label') or m.get('scenarioLabel') or meta.get('label') or key,
        'hash': m.get('hash') or meta.get('hash') or '',
        'hashFull': m.get('hashFull') or meta.get('hashFull') or '',
        'components': comps,
        'relations': rels,
        'soil': soil,
        'groundwater': m.get('groundwater') if m.get('groundwater') is not None else data.get('groundwater'),
        'soil_layer_keys': soil_layer_keys,
        'space_ids': space_ids,
        'groundwater_z': m.get('groundwater_z', data.get('groundwater_z')),
        'params': m.get('params') if m.get('params') is not None else data.get('params'),
    }


def normalize_input(d):
    scenarios = {}
    raw = d.get('scenarios')
    if isinstance(raw, dict) and raw:
        for k, v in raw.items():
            if isinstance(v, dict):
                scenarios[str(k)] = normalize_model(v, str(k))
    if not scenarios and isinstance(d.get('components'), list):
        key = str(d.get('scenario') or g(d, 'meta', 'scenario', default='FULL'))
        scenarios[key] = normalize_model(d, key)
    return scenarios


models = normalize_input(data)

# ---------------------------------------------------------------------------
# 场景 / 材质 / 集合
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

COLORS = {
    'basement_slab': (0.74, 0.77, 0.80, 1), 'wall_exterior': (0.66, 0.70, 0.74, 1),
    'wall_interior': (0.78, 0.81, 0.84, 1), 'basement_column': (0.55, 0.59, 0.63, 1),
    'basement_beam': (0.60, 0.64, 0.68, 1), 'roof_slab': (0.80, 0.83, 0.86, 1),
    'cushion': (0.45, 0.42, 0.38, 1),
    'superstructure_column': (0.86, 0.87, 0.89, 1), 'superstructure_slab': (0.88, 0.89, 0.91, 1),
    'wp_membrane': (0.95, 0.55, 0.12, 1), 'wp_coating': (0.92, 0.72, 0.20, 1),
    'wp_protection': (0.96, 0.85, 0.55, 1), 'wp_extra': (0.98, 0.40, 0.30, 1),
    'waterstop_plate': (0.90, 0.25, 0.25, 1), 'waterstop_band': (0.95, 0.30, 0.45, 1),
    'sleeve': (0.30, 0.65, 0.75, 1), 'pipe': (0.25, 0.45, 0.70, 1),
    'joint_post_pour': (0.85, 0.30, 0.55, 1), 'joint_construction': (0.80, 0.45, 0.65, 1),
    'soil_layer': (0.61, 0.55, 0.43, 1), 'soil_excavation': (0.62, 0.44, 0.29, 1),
    'groundwater': (0.18, 0.62, 0.88, 0.45), 'backfill': (0.66, 0.58, 0.45, 1),
    'top_soil': (0.55, 0.50, 0.38, 1), 'restored_ground': (0.50, 0.62, 0.42, 1),
}
GROUP_COLORS = {
    'structure': (0.76, 0.79, 0.82, 1), 'waterproof': (0.95, 0.60, 0.20, 1),
    'node': (0.88, 0.28, 0.35, 1), 'soil': (0.61, 0.55, 0.43, 1),
    'water': (0.18, 0.62, 0.88, 0.5), 'backfill': (0.66, 0.58, 0.45, 1),
    'superstructure': (0.86, 0.88, 0.90, 1),
}
mats = {}


def get_mat(ctype, group):
    key = ctype if ctype in COLORS else ('G_' + group if group in GROUP_COLORS else 'other')
    if key in mats:
        return mats[key]
    col = COLORS.get(ctype) or GROUP_COLORS.get(group) or (0.68, 0.71, 0.75, 1)
    mat = bpy.data.materials.new('AF18_' + key)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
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


def ensure_collection(parent, name):
    full = parent.name + '__' + name
    coll = bpy.data.collections.get(full)
    if coll is None:
        coll = bpy.data.collections.new(full)
        parent.children.link(coll)
    return coll


report = {
    'generated_by': 'tests/blender_build_check.py',
    'blender_version': bpy.app.version_string,
    'generated_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'input': os.path.relpath(dump_path, base).replace('\\', '/'),
    'cli': {
        'blender': 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe',
        'args': '--background --python tests/blender_build_check.py -- '
                'assets/model_dump.json assets/basement_library.blend '
                'assets/basement_library.glb validation/blender_geometry_report.json',
        'cwd': 'experiments/ArchitectureFoundation06',
        'note': '所有路径可替换为绝对路径；参数顺序固定：dump blend glb report。'
    },
    'checks': [], 'scenarios': {}, 'ok': True,
}


def add_check(cid, desc, ok, detail, status=None):
    st = status or ('pass' if ok else 'fail')
    entry = {'id': cid, 'description': desc, 'ok': bool(ok), 'detail': str(detail), 'status': st}
    report['checks'].append(entry)
    if st == 'fail':
        report['ok'] = False
    log(('PASS' if st == 'pass' else ('NA  ' if st == 'na' else 'FAIL')) + ' ' + cid + ' ' + desc + ' :: ' + str(detail))


def add_na(cid, desc, detail):
    add_check(cid, desc, True, 'N/A: ' + str(detail), status='na')


# ---------------------------------------------------------------------------
# 建模：按 group / system / type 分层集合；每构件一个立方体；关系端点空物体
# ---------------------------------------------------------------------------
built = {}
all_names = set()
duplicate_names = []

for key, model in models.items():
    scen_coll = bpy.data.collections.new('ARCH18_' + key)
    scene.collection.children.link(scen_coll)

    root = bpy.data.objects.new('ARCH18_ROOT_' + key, None)
    root.empty_display_type = 'PLAIN_AXES'
    scen_coll.objects.link(root)
    root['scenario'] = key
    root['model_hash'] = model['hash']
    root['model_hash_full'] = model['hashFull']
    root['label'] = model['label']

    rel_coll = ensure_collection(scen_coll, 'RELATIONS')
    endpoint_objs = {}

    objs = []
    type_counts = {}
    total_vol = 0.0
    for c in model['components']:
        cid = str(c.get('id', ''))
        ctype = str(c.get('type', '') or 'unknown')
        group = str(c.get('group', '') or 'structure')
        system = str(c.get('system', '') or ('basement' if group == 'structure' else 'site'))
        cx, cy, cz = comp_center(c)
        dx, dy, dz = comp_span(c)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx / 1000.0, cy / 1000.0, cz / 1000.0))
        ob = bpy.context.active_object
        ob.name = 'AF18_%s_%s' % (key, cid)
        ob.dimensions = (dx / 1000.0, dy / 1000.0, dz / 1000.0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        ob.parent = root
        ob['component_id'] = cid
        ob['component_type'] = ctype
        ob['component_group'] = group
        ob['component_system'] = system
        ob['scenario'] = key
        li = layer_index(c)
        if li is not None:
            ob['layer_index'] = li
        z0, z1 = zr(c)
        ob['z_range_mm'] = [round(z0, 3), round(z1, 3)]
        ob['truth_tag'] = str(g(c, 'attrs', default={}))
        ob.data.materials.append(get_mat(ctype, group))
        for uc in list(ob.users_collection):
            uc.objects.unlink(ob)
        type_coll = ensure_collection(ensure_collection(
            ensure_collection(scen_coll, 'G_' + group), 'S_' + system), 'T_' + ctype)
        type_coll.objects.link(ob)
        ob['type_collection'] = type_coll.name
        if ob.name in all_names:
            duplicate_names.append(ob.name)
        all_names.add(ob.name)
        objs.append((ob, c))
        type_counts[ctype] = type_counts.get(ctype, 0) + 1
        total_vol += (dx / 1000.0) * (dy / 1000.0) * (dz / 1000.0)

    by_id = {str(c.get('id')): c for c in model['components']}
    for r in model['relations']:
        rid = str(r.get('id', ''))
        for ep in (r.get('from'), r.get('to')):
            if ep is None or str(ep) in endpoint_objs:
                continue
            ep = str(ep)
            target = by_id.get(ep)
            p = comp_center(target) if target is not None else (0.0, 0.0, 0.0)
            e = bpy.data.objects.new('REL_%s_%s' % (key, ep), None)
            e.empty_display_type = 'SPHERE'
            e.location = tuple(v / 1000.0 for v in p)
            e['endpoint_id'] = ep
            rel_coll.objects.link(e)
            endpoint_objs[ep] = e
        mk = bpy.data.objects.new('RELM_%s_%s' % (key, rid), None)
        mk.empty_display_type = 'CUBE'
        a = comp_center(by_id.get(str(r.get('from')))) if str(r.get('from')) in by_id else (0.0, 0.0, 0.0)
        b = comp_center(by_id.get(str(r.get('to')))) if str(r.get('to')) in by_id else (0.0, 0.0, 0.0)
        mk.location = tuple((a[i] + b[i]) / 2000.0 for i in range(3))
        mk['relation_id'] = rid
        mk['relation_kind'] = r.get('kind')
        mk['relation_from'] = str(r.get('from'))
        mk['relation_to'] = str(r.get('to'))
        rel_coll.objects.link(mk)

    zmin = min((zr(c)[0] for c in model['components']), default=0.0) / 1000.0
    zmax = max((zr(c)[1] for c in model['components']), default=0.0) / 1000.0
    report['scenarios'][key] = {
        'label': model['label'], 'hash': model['hash'], 'hash_full': model['hashFull'],
        'objects': len(objs), 'mesh_objects': len(objs), 'relation_markers': len(model['relations']),
        'type_counts': type_counts, 'z_min_m': round(zmin, 4), 'z_max_m': round(zmax, 4),
        'total_volume_m3': round(total_vol, 3),
        'collection': scen_coll.name, 'root': root.name,
    }
    built[key] = {'model': model, 'objects': objs, 'root': root, 'coll': scen_coll, 'rel_coll': rel_coll}

    # 每场景 5 项基础检查
    exp = len(model['components'])
    add_check('BL18-%s-COUNT' % key, '场景 %s Blender 网格对象数量与模型一致' % key,
              len(objs) == exp, '%d/%d' % (len(objs), exp))

    bad_dims = [str(c.get('id')) for c in model['components']
                if min(comp_span(c)) <= 0 or any(not math.isfinite(v) for v in comp_span(c))]
    bad_bounds = [str(c.get('id')) for c in model['components']
                  if any(not math.isfinite(v) for box in [comp_bbox(c)] for v in (box[0] + box[1]))]
    add_check('BL18-%s-DIMS' % key, '场景 %s 构件尺寸为正且有限（mm→m）' % key,
              not bad_dims and not bad_bounds,
              'bad_dims=%d bad_bounds=%d' % (len(bad_dims), len(bad_bounds)))

    dim_errors = []
    for ob, c in objs:
        expected = tuple(round(v / 1000.0, 6) for v in comp_span(c))
        actual = tuple(round(v, 6) for v in ob.dimensions)
        if any(abs(expected[i] - actual[i]) > 0.002 for i in range(3)):
            dim_errors.append({'id': c.get('id'), 'expected': expected, 'actual': actual})
    add_check('BL18-%s-DIMCHECK' % key, '场景 %s 外形尺寸误差≤2mm' % key,
              not dim_errors, 'checked=%d errors=%d sample=%s' % (len(objs), len(dim_errors), dim_errors[:2]))

    valid_ids = {str(c.get('id')) for c in model['components']}
    valid_ids |= {str(x) for x in (model['soil_layer_keys'] + model['space_ids'])}
    bad_rel = [str(r.get('id')) for r in model['relations']
               if str(r.get('from')) not in valid_ids or str(r.get('to')) not in valid_ids]
    add_check('BL18-%s-REL' % key, '场景 %s 关系端点均指向存在的构件/土层/空间' % key,
              not bad_rel, 'relations=%d bad=%d sample=%s' % (len(model['relations']), len(bad_rel), bad_rel[:3]))

    has_above = any(zr(c)[1] > 0 for c in model['components'])
    add_check('BL18-%s-RANGE' % key, '场景 %s 竖向范围含地下结构且高程有效' % key,
              zmin < 0 and zmax > zmin,
              'z=[%.2f,%.2f]m volume=%.2fm3 above_ground=%s'
              % (zmin, zmax, total_vol, has_above))

# ---------------------------------------------------------------------------
# 全局 / 语义检查
# ---------------------------------------------------------------------------
all_comps = [c for m in models.values() for c in m['components']]
all_rels = [r for m in models.values() for r in m['relations']]
total_comps = sum(len(m['components']) for m in models.values())
total_meshes = sum(len(v['objects']) for v in built.values())

add_check('BL18-INPUT-PARSE', '输入 JSON 可解析且包含构件数据',
          bool(models) and total_comps > 0, 'scenarios=%d components=%d' % (len(models), total_comps))
bad_keys = [k for k in models if k not in CANON_KEYS]
add_check('BL18-SCEN-KEYS', '场景键属于 CONVENTIONS 规定的 10 个固定键',
          bool(models) and not bad_keys, 'keys=%s bad=%s' % (sorted(models.keys()), bad_keys))
add_check('BL18-TOTAL-COUNT', '全部场景网格对象总数与输入构件总数一致',
          total_meshes == total_comps, '%d/%d' % (total_meshes, total_comps))
add_check('BL18-UNIQUE-NAMES', 'Blender 对象命名唯一',
          not duplicate_names, 'total=%d duplicates=%d' % (len(all_names), len(duplicate_names)))

bad_type = sorted({str(c.get('type')) for c in all_comps if c.get('type') not in VALID_TYPES})
add_check('BL18-TYPE-WHITELIST', '所有构件 type 在白名单内', not bad_type, 'bad=%s' % bad_type)
bad_group = sorted({str(c.get('group')) for c in all_comps if c.get('group') not in VALID_GROUPS})
add_check('BL18-GROUP-WHITELIST', '所有构件 group 在白名单内', not bad_group, 'bad=%s' % bad_group)
system_seen = sorted({str(c.get('system')) for c in all_comps})
valid_lower = {s.lower() for s in VALID_SYSTEMS}
bad_system = sorted(s for s in system_seen if s.lower() not in valid_lower)
add_check('BL18-SYSTEM-WHITELIST', '所有构件 system 在白名单内（大小写归一）',
          not bad_system, 'seen=%s bad=%s' % (system_seen, bad_system))

dup_ids = []
for key, m in models.items():
    ids = [str(c.get('id')) for c in m['components']]
    if len(ids) != len(set(ids)):
        dup_ids.append(key)
add_check('BL18-ID-UNIQUE', '每个场景内构件 id 唯一', not dup_ids, 'bad_scenarios=%s' % dup_ids)

bad_coord = []
for ob, c in [pair for v in built.values() for pair in v['objects']]:
    mn, mx = comp_bbox(c)
    if any(not math.isfinite(x) for box in (mn, mx) for x in box):
        bad_coord.append(c.get('id'))
add_check('BL18-NO-NAN-COORDS', '所有构件坐标均为有限数值', not bad_coord, 'bad=%d' % len(bad_coord))

coord_err = []
for v in built.values():
    for ob, c in v['objects']:
        exp = tuple(round(x / 1000.0, 6) for x in comp_center(c))
        act = tuple(round(x, 6) for x in ob.location)
        if any(abs(exp[i] - act[i]) > 1e-5 for i in range(3)):
            coord_err.append(c.get('id'))
add_check('BL18-COORD-MM2M', 'Blender 位置与模型 center×0.001 一致（mm→m，Z 向上）',
          not coord_err, 'checked=%d errors=%d' % (total_meshes, len(coord_err)))

add_check('BL18-UNIT-SCALE', '场景单位 METRIC 且 scale_length=1',
          scene.unit_settings.system == 'METRIC' and abs(scene.unit_settings.scale_length - 1.0) < 1e-9,
          'system=%s scale=%s' % (scene.unit_settings.system, scene.unit_settings.scale_length))
rot_bad = [ob.name for v in built.values() for ob, _ in v['objects']
           if any(abs(x) > 1e-9 for x in ob.rotation_euler)]
add_check('BL18-Z-UP', '所有网格无旋转，Z 轴保持向上', not rot_bad, 'rotated=%d' % len(rot_bad))

no_hash = [k for k, v in built.items() if not v['root'].get('model_hash')]
add_check('BL18-HASH-PROPS', '每场景根 Empty 记录 model hash',
          models and not no_hash, 'missing=%s' % no_hash)

coll_bad = []
for v in built.values():
    for ob, c in v['objects']:
        expected_coll = ob.get('type_collection')
        if not expected_coll or not any(uc.name == expected_coll for uc in ob.users_collection):
            coll_bad.append(ob.name)
add_check('BL18-COLLECTIONS', '构件落入 group/system/type 分层集合',
          not coll_bad, 'checked=%d bad=%d sample=%s'
          % (total_meshes, len(coll_bad), coll_bad[:3]))

rel_kind_bad = sorted({str(r.get('kind')) for r in all_rels if r.get('kind') not in VALID_REL_KINDS})
add_check('BL18-REL-KINDS', '关系 kind 在白名单内', not rel_kind_bad, 'bad=%s' % rel_kind_bad)

truth_keys = ('teaching_assumption', 'visual_only', 'teaching_only')
truth_bad = []
for c in all_comps:
    attrs = c.get('attrs')
    if isinstance(attrs, dict):
        ok_attr = any(k in attrs for k in truth_keys)
    elif isinstance(attrs, str):
        ok_attr = any(k in attrs for k in truth_keys)
    else:
        ok_attr = False
    if not ok_attr:
        truth_bad.append(c.get('id'))
add_check('BL18-ATTR-TRUTH', '构件 attrs 含教学/可视化真实性标记',
          not truth_bad, 'missing=%d sample=%s' % (len(truth_bad), truth_bad[:3]))

# ---- 语义检查：选构件最多的场景作为“综合场景” ----
primary = max(models.values(), key=lambda m: len(m['components'])) if models else None
if primary is None:
    add_na('BL18-SEMANTIC', '语义检查', '无可用场景')
else:
    P = primary
    comps = P['components']

    def find_id(cid):
        return next((c for c in comps if str(c.get('id')) == cid), None)

    def first_type(t):
        return next((c for c in comps if c.get('type') == t), None)

    def by_type(t):
        return [c for c in comps if c.get('type') == t]

    def find_id_or_type(cid, t):
        return find_id(cid) or first_type(t)

    structures = [c for c in comps if c.get('group') == 'structure' or
                  (c.get('type') in ('cushion', 'basement_slab', 'wall_exterior', 'wall_interior',
                                     'basement_column', 'basement_beam', 'roof_slab'))]
    slab = find_id_or_type('SLAB_BASE', 'basement_slab')
    roof = find_id_or_type('SLAB_ROOF', 'roof_slab')
    cushion = find_id_or_type('CUSHION_BASE', 'cushion')
    walls = [find_id('WALL_EXT_%d' % i) for i in range(1, 5)]
    walls = [w for w in walls if w is not None] or by_type('wall_exterior')

    # 底板—外墙—顶板竖向连续
    if slab and walls and roof:
        st = zr(slab)[1]
        wb = [zr(w)[0] for w in walls]
        wt = [zr(w)[1] for w in walls]
        rb = zr(roof)[0]
        ok1 = all(abs(b - st) <= 2.0 for b in wb)
        ok2 = all(abs(t - rb) <= 2.0 for t in wt)
        add_check('BL18-VERT-CONTINUITY', '底板顶—外墙底—外墙顶—顶板底竖向连续（≤2mm）',
                  ok1 and ok2,
                  'slab_top=%.1f wall_bottom=%s wall_top=%s roof_bottom=%.1f'
                  % (st, [round(x, 1) for x in wb], [round(x, 1) for x in wt], rb))
    else:
        add_na('BL18-VERT-CONTINUITY', '底板—外墙—顶板竖向连续',
               '综合场景缺少 slab/wall/roof 规范构件')

    if cushion and slab:
        gap = zr(slab)[0] - zr(cushion)[1]
        ok = 0.0 <= gap <= 120.0  # 58mm 防水叠层允许位于垫层与底板之间
        add_check('BL18-CUSHION-BELOW-SLAB', '垫层位于底板之下，其间防水叠层间隙合理',
                  ok, 'cushion_top=%.1f slab_bottom=%.1f gap=%.1fmm'
                  % (zr(cushion)[1], zr(slab)[0], gap))
    else:
        add_na('BL18-CUSHION-BELOW-SLAB', '垫层位置', '缺少垫层或底板')

    # 防水层：卷材/涂层贴结构，保护层贴防水层。
    # FIX-01：WP_B 体系在结构面与涂料之间设找平层，涂料贴找平层、找平层贴结构，
    # 两者均视为合法承托面；但找平层自身必须与结构面贴合，不得悬空。
    membranes = [c for c in comps if c.get('type') in ('wp_membrane', 'wp_coating')]
    protections = by_type('wp_protection')
    levelings = [c for c in comps if c.get('type') == 'wp_extra' and '_LEVEL_' in str(c.get('id', ''))]
    if membranes:
        substrates = structures + levelings
        mem_bad = [c.get('id') for c in membranes if not any(bbox_touch(c, s) for s in substrates)]
        lev_bad = [c.get('id') for c in levelings if not any(bbox_touch(c, s) for s in structures)]
        ok = not mem_bad and not lev_bad
        add_check('BL18-WP-TOUCH-STRUCTURE', '防水膜/涂层贴结构面或找平层，找平层贴结构面（≤2mm）',
                  ok, 'membranes=%d touch_fail=%d levelings=%d leveling_fail=%d bad=%s'
                  % (len(membranes), len(mem_bad), len(levelings), len(lev_bad),
                     (mem_bad + lev_bad)[:4]))
    else:
        add_na('BL18-WP-TOUCH-STRUCTURE', '防水膜/涂层位置', '缺少防水层构件')

    if membranes or protections:
        thin_bad = [c.get('id') for c in membranes if not (0 < comp_thickness(c) <= 20.0)]
        prot_bad = [c.get('id') for c in protections if not (0 < comp_thickness(c) <= 80.0)]
        add_check('BL18-WP-THICKNESS', '卷材/涂层厚度≤20mm、保护层厚度≤80mm 且为正',
                  not thin_bad and not prot_bad,
                  'thin_bad=%s prot_bad=%s' % (thin_bad, prot_bad))
    else:
        add_na('BL18-WP-THICKNESS', '防水层厚度', '缺少防水层构件')

    # 保护层位于防水外侧：优先 layer_index，退化用离建筑中心距离
    if protections and membranes:
        bc = center_xy(structures)
        pair_bad = []
        used = set()
        for p in protections:
            part = str(p.get('id', ''))
            suffix = part.split('_PROT_', 1)[1] if '_PROT_' in part else None
            cand = None
            if suffix:
                cand = next((c for c in membranes
                             if str(c.get('id', '')).endswith('_MEM_' + suffix) or
                             str(c.get('id', '')).endswith('_COAT_' + suffix)), None)
            if cand is None:
                cand = min(membranes, key=lambda c: math.dist(comp_center(c), comp_center(p)))
            lp, lm = layer_index(p), layer_index(cand)
            if lp is not None and lm is not None:
                ok_pair = lp > lm
            elif bc is not None:
                cp, cm = comp_center(p), comp_center(cand)
                dp = math.hypot(cp[0] - bc[0], cp[1] - bc[1])
                dm = math.hypot(cm[0] - bc[0], cm[1] - bc[1])
                ok_pair = dp >= dm - 2.0
            else:
                ok_pair = True
            if not ok_pair:
                pair_bad.append(str(p.get('id')))
            used.add(id(cand))
        add_check('BL18-WP-PROT-OUTSIDE', '保护层位于防水层外侧（layer_index / 几何）',
                  not pair_bad, 'protections=%d bad=%s' % (len(protections), pair_bad))
    else:
        add_na('BL18-WP-PROT-OUTSIDE', '保护层位置', '缺少保护层或防水层')

    # FIX-01: 顶板防水/保护层必须在顶板上方，且覆土不得直接压在结构上。
    roof_mem = find_id('WP_A_MEM_ROOF') or find_id('WP_B_MEM_ROOF')
    roof_prot = find_id('WP_A_PROT_ROOF') or find_id('WP_B_PROT_ROOF')
    topsoil = find_id_or_type('TOP_SOIL', 'top_soil')
    if roof and roof_mem and roof_prot and topsoil:
        ok = (zr(roof_mem)[0] >= zr(roof)[1] - 2.0 and
              zr(roof_prot)[0] >= zr(roof_mem)[1] - 2.0 and
              zr(topsoil)[0] >= zr(roof_prot)[1] - 2.0)
        add_check('BL18-ROOF-WATERPROOF-STACK', '顶板防水→保护层→覆土层次正确',
                  ok, 'roof=%s mem=%s prot=%s soil=%s'
                  % ([round(x, 1) for x in zr(roof)], [round(x, 1) for x in zr(roof_mem)],
                     [round(x, 1) for x in zr(roof_prot)], [round(x, 1) for x in zr(topsoil)]))
    else:
        add_na('BL18-ROOF-WATERPROOF-STACK', '顶板防水叠层', '缺少顶板防水/保护层或覆土')

    # 穿墙套管与管道同轴：取管道最长边为轴向，另两轴中心对齐
    sleeve = find_id_or_type('NODE_PIPE_SLEEVE', 'sleeve')
    pipe = find_id_or_type('NODE_PIPE_BODY', 'pipe')
    if sleeve and pipe:
        sp = comp_span(pipe)
        axis = max(range(3), key=lambda i: sp[i])
        others = [i for i in range(3) if i != axis]
        cs, cp = comp_center(sleeve), comp_center(pipe)
        off = [abs(cs[i] - cp[i]) for i in others]
        add_check('BL18-SLEEVE-PIPE-COAXIAL', '穿墙套管与管道同轴（非轴向中心偏差≤2mm）',
                  all(v <= 2.0 for v in off),
                  'axis=%s offset_mm=%s' % ('XYZ'[axis], [round(v, 2) for v in off]))
        ss = comp_span(sleeve)
        enclose = all(ss[i] >= sp[i] - 0.5 for i in others)
        add_check('BL18-SLEEVE-ENCLOSE', '套管横截面大于管道（包围管道）',
                  enclose, 'sleeve=%s pipe=%s' % ([round(v, 1) for v in ss], [round(v, 1) for v in sp]))
    else:
        add_na('BL18-SLEEVE-PIPE-COAXIAL', '套管/管道同轴', '缺少套管或管道')
        add_na('BL18-SLEEVE-ENCLOSE', '套管包围管道', '缺少套管或管道')

    ring = find_id('NODE_PIPE_RING')
    if ring and pipe:
        sp = comp_span(pipe)
        axis = max(range(3), key=lambda i: sp[i])
        others = [i for i in range(3) if i != axis]
        cr, cp = comp_center(ring), comp_center(pipe)
        off = [abs(cr[i] - cp[i]) for i in others]
        add_check('BL18-RING-COAXIAL', '止水翼环位于管道轴线上（偏差≤2mm）',
                  all(v <= 2.0 for v in off), 'offset_mm=%s' % [round(v, 2) for v in off])
    else:
        add_na('BL18-RING-COAXIAL', '止水翼环轴线', '缺少翼环或管道')

    root_ids = ['NODE_PIPE_WP_ROOT_W', 'NODE_PIPE_WP_ROOT_E', 'NODE_PIPE_WP_ROOT_S', 'NODE_PIPE_WP_ROOT_N']
    pipe_wp = find_id('NODE_PIPE_WP_WALL')
    roots = [find_id(x) for x in root_ids]
    if pipe_wp and all(roots):
        touch_ok = all(bbox_touch(pipe_wp, x, 20.0) for x in roots)
        add_check('BL18-PIPE-ROOT-WP', '穿墙管根大面防水与四个附加收头构件存在且搭接',
                  touch_ok, 'patch=1 roots=%d touch_fail=%d'
                  % (len(roots), sum(1 for x in roots if not bbox_touch(pipe_wp, x, 20.0))))
    else:
        add_na('BL18-PIPE-ROOT-WP', '管根防水', '缺少大面防水或管根收头构件')

    # 回填不侵入地下室内部（外墙外包矩形）
    backfills = by_type('backfill')
    env = union_xy(walls or structures)
    if backfills and env is not None:
        intrude = []
        for bf in backfills:
            mn, mx = comp_bbox(bf)
            ox = min(mx[0], env[2]) - max(mn[0], env[0])
            oy = min(mx[1], env[3]) - max(mn[1], env[1])
            if ox > 2.0 and oy > 2.0:
                intrude.append(str(bf.get('id')))
        add_check('BL18-BACKFILL-NO-INTRUSION', '回填不侵入地下室外墙包围的内部空间',
                  not intrude, 'layers=%d intrude=%s' % (len(backfills), intrude))
        ok_layers = all(comp_thickness(bf) > 0 for bf in backfills)
        add_check('BL18-BACKFILL-LAYERS', '回填分层厚度为正',
                  ok_layers, 'layers=%d thickness_mm=%s'
                  % (len(backfills), [round(comp_thickness(bf), 1) for bf in backfills[:6]]))
    else:
        add_na('BL18-BACKFILL-NO-INTRUSION', '回填侵入检查', '缺少回填层或外墙参照')
        add_na('BL18-BACKFILL-LAYERS', '回填分层', '缺少回填层')

    topsoil = find_id_or_type('TOP_SOIL', 'top_soil')
    if topsoil and roof:
        ok = zr(topsoil)[0] >= zr(roof)[1] - 2.0 and comp_thickness(topsoil) > 0
        add_check('BL18-TOP-SOIL', '顶板覆土位于顶板之上且厚度为正',
                  ok, 'topsoil_bottom=%.1f roof_top=%.1f thickness=%.1f'
                  % (zr(topsoil)[0], zr(roof)[1], comp_thickness(topsoil)))
    else:
        add_na('BL18-TOP-SOIL', '顶板覆土位置', '缺少覆土或顶板')

    # 水位标高：从 dump 的 groundwater / params 中提取配置值
    gw_level = None
    for src in (P.get('groundwater'), data.get('groundwater'),
                P.get('groundwater_z'), data.get('groundwater_z'),
                g(P, 'params', 'groundwater', default=None)):
        if src is None:
            continue
        v = as_num(src)
        if v is not None:
            gw_level = v
            break
        if isinstance(src, dict):
            for k in ('level_mm', 'level', 'z', 'z_mm', 'level_z', 'elevation_mm',
                      'elevation', 'water_level_mm', 'water_level'):
                v = as_num(src.get(k))
                if v is not None:
                    gw_level = v
                    break
        if gw_level is not None:
            break
    gw = find_id_or_type('GW_PLANE', 'groundwater')
    if gw_level is not None and gw is not None:
        z0, z1 = zr(gw)
        ok = (abs(z0 - gw_level) <= 2.0 or abs(z1 - gw_level) <= 2.0 or (z0 <= gw_level <= z1))
        add_check('BL18-GW-ELEVATION', '地下水位标高与配置一致',
                  ok, 'config=%.1fmm plane_z=[%.1f,%.1f]mm' % (gw_level, z0, z1))
    else:
        add_na('BL18-GW-ELEVATION', '水位标高', '配置水位或水位面构件缺失')

    soil_cfg = P.get('soil') or data.get('soil')
    cfg_layers = None
    if isinstance(soil_cfg, dict):
        cfg_layers = soil_cfg.get('layers')
    elif isinstance(soil_cfg, list):
        cfg_layers = soil_cfg
    if not cfg_layers:
        cfg_layers = P.get('soil_layer_keys')
    soil_comps = by_type('soil_layer')
    if soil_comps:
        ok = all(comp_thickness(s) > 0 for s in soil_comps)
        add_check('BL18-SOIL-LAYERS', '土层厚度为正', ok,
                  'layers=%d thickness_mm=%s'
                  % (len(soil_comps), [round(comp_thickness(s), 1) for s in soil_comps[:6]]))
        if isinstance(cfg_layers, list) and cfg_layers:
            # FIX-01: 每层土被拆成坑外保留体与坑内可开挖体；按 soil_key 唯一值计数，
            # 而不是按构件数计数，才能真实表达开挖前后几何而不误判为层数增加。
            soil_keys = sorted({str(c.get('attrs', {}).get('soil_key'))
                                for c in soil_comps if isinstance(c.get('attrs'), dict)
                                and c.get('attrs', {}).get('soil_key')})
            if all(isinstance(x, str) for x in cfg_layers):
                cfg_keys = sorted({str(x) for x in cfg_layers})
            else:
                cfg_keys = sorted({str(x.get('key')) for x in cfg_layers if isinstance(x, dict) and x.get('key')})
            add_check('BL18-SOIL-CONFIG-COUNT', '土层键集合与配置一致（坑内/坑外分段不重复计数）',
                      soil_keys == cfg_keys,
                      'model_keys=%s config_keys=%s segments=%d' % (soil_keys, cfg_keys, len(soil_comps)))
        else:
            add_na('BL18-SOIL-CONFIG-COUNT', '土层数量与配置一致', '配置未提供可解析的土层列表')
    else:
        add_na('BL18-SOIL-LAYERS', '土层厚度', '综合场景无土层构件')
        add_na('BL18-SOIL-CONFIG-COUNT', '土层数量与配置一致', '综合场景无土层构件')

    extra = find_id('NODE_WS_EXTRA')
    if extra and slab:
        lo = zr(cushion)[0] if cushion else zr(slab)[0]
        hi = zr(slab)[1]
        ok = zr(extra)[1] >= lo - 200.0 and zr(extra)[0] <= hi + 200.0 and comp_thickness(extra) > 0
        add_check('BL18-WS-EXTRA-JOINT', '墙底节点附加层位于底板/垫层防水标高带内',
                  ok, 'extra_z=[%.1f,%.1f] slab=[%.1f,%.1f]'
                  % (zr(extra)[0], zr(extra)[1], zr(slab)[0], zr(slab)[1]))
    else:
        add_na('BL18-WS-EXTRA-JOINT', '墙底附加层位置', '缺少附加层或底板')

    joint = find_id_or_type('NODE_JOINT_STRIP', 'joint_post_pour')
    env2 = union_xy(structures)
    if joint and env2 is not None:
        cc = comp_center(joint)
        inside = env2[0] - 2.0 <= cc[0] <= env2[2] + 2.0 and env2[1] - 2.0 <= cc[1] <= env2[3] + 2.0
        ok = comp_thickness(joint) >= 0 and inside
        add_check('BL18-JOINT-STRIP', '后浇带位于地下室范围内且厚度为正',
                  ok, 'center=%s thickness=%.1f' % ([round(v, 1) for v in cc], comp_thickness(joint)))
    else:
        add_na('BL18-JOINT-STRIP', '后浇带位置', '缺少后浇带或结构参照')

    sup = [c for c in comps if c.get('group') == 'superstructure' or
           str(c.get('type', '')).startswith('superstructure_')]
    if sup:
        ok = any(zr(c)[1] > 0 for c in sup)
        add_check('BL18-SUPERSTRUCTURE', '地上主体存在地面以上构件',
                  ok, 'members=%d max_z=%.1f' % (len(sup), max(zr(c)[1] for c in sup)))
    else:
        add_na('BL18-SUPERSTRUCTURE', '地上主体', '综合场景无地上主体构件')

# ---------------------------------------------------------------------------
# 保存 / 导出 / 写报告与日志
# ---------------------------------------------------------------------------
scene['ARCH18_model_hashes'] = json.dumps({k: models[k]['hash'] for k in models})
scene['ARCH18_note'] = 'ARCH-18 teaching geometry only; teaching assumptions; no engineering validation'

os.makedirs(os.path.dirname(blend_path), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
blend_size = os.path.getsize(blend_path) if os.path.exists(blend_path) else 0
report['blend'] = {'path': os.path.relpath(blend_path, base).replace('\\', '/'), 'size_bytes': blend_size}
add_check('BL18-BLEND-SAVED', 'BLEND 资产库保存成功', blend_size > 1000, '%d bytes' % blend_size)

os.makedirs(os.path.dirname(glb_path), exist_ok=True)
try:
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB',
                              export_apply=True, export_yup=True)
    glb_size = os.path.getsize(glb_path) if os.path.exists(glb_path) else 0
    report['glb'] = {'path': os.path.relpath(glb_path, base).replace('\\', '/'), 'size_bytes': glb_size}
    add_check('BL18-EXPORT-GLB', 'GLB 资产导出成功', glb_size > 1000, '%d bytes' % glb_size)
except Exception as e:
    report['glb'] = {'path': os.path.relpath(glb_path, base).replace('\\', '/'), 'error': str(e)}
    add_check('BL18-EXPORT-GLB', 'GLB 资产导出成功', False, str(e))

report['checks_total'] = len(report['checks'])
report['checks_passed'] = sum(1 for c in report['checks'] if c['status'] == 'pass')
report['checks_failed'] = sum(1 for c in report['checks'] if c['status'] == 'fail')
report['checks_na'] = sum(1 for c in report['checks'] if c['status'] == 'na')

os.makedirs(os.path.dirname(report_path), exist_ok=True)
with open(report_path, 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2)

log('BLENDER_REPORT %s %s checks=%d pass=%d fail=%d na=%d'
    % (os.path.relpath(report_path, base).replace('\\', '/'),
       'OK' if report['ok'] else 'FAILED',
       report['checks_total'], report['checks_passed'], report['checks_failed'], report['checks_na']))
os.makedirs(os.path.dirname(log_path), exist_ok=True)
with open(log_path, 'w', encoding='utf-8') as f:
    f.write('\n'.join(log_lines) + '\n')

sys.exit(0 if report['ok'] else 1)
