"""Stage34 Blender 数据导入接口（FIX-E）。

只读消费 outputs/*.json（与 Three.js 同源），真正使用 shoreline.xs、beach_profile.xc/z、
erosion/deposition、time.frame/t、units、provenance、authenticity。保持 SI 单位与真实水平尺度，
显示缩放记录为 1.0；关键帧逐帧唯一显示，不叠加旧帧。

用法：
  python import_stage34.py --static-check <json>
  blender -b --python import_stage34.py -- <json> <out_blend> [--frames N]
  blender -b --python import_stage34.py -- --verify <blend> [--expected-frames N]
  blender -b --python import_stage34.py -- --cycles-render <blend> --png <png> [--frame N] [--samples N]
"""
import json, math, os, sys

SCHEMA = 'stage34-coastal-v1'


def _finite(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


# ---------- 静态检查（纯 Python，不依赖 bpy）----------
def static_check(path):
    with open(path, 'r', encoding='utf-8') as f:
        b = json.load(f)
    errs = []
    if b.get('schema') != SCHEMA:
        errs.append('schema mismatch')
    frames = b.get('frames') or []
    if not frames:
        errs.append('no frames')
    f0 = frames[0] if frames else {}
    required = ['units', 'time', 'grid', 'shoreline', 'wave_conditions', 'transport',
                'beach_profile', 'sediment_ledger', 'sources', 'provenance', 'authenticity', 'limitations']
    for k in required:
        if k not in f0:
            errs.append('missing field: ' + k)
    if errs:
        return {'status': 'FAIL', 'errors': errs, 'frames': len(frames)}

    if f0.get('units', {}).get('length') != 'm':
        errs.append('units.length not m')
    if f0.get('authenticity', {}).get('truth_label') != 'P2_EMPIRICAL_PROCESS':
        errs.append('truth_label wrong')
    if f0.get('beach_profile', {}).get('is_hydrodynamic') is not False:
        errs.append('profile hydrodynamic flag wrong')

    n = f0.get('grid', {}).get('n', 0)
    for fi, fr in enumerate(frames):
        xs = fr.get('shoreline', {}).get('xs', [])
        if len(xs) != n:
            errs.append('xs length mismatch at frame %s' % fi)
        if not all(_finite(v) for v in xs):
            errs.append('nonfinite xs at frame %s' % fi)
        for key in ['erosion', 'deposition']:
            vals = fr.get('shoreline', {}).get(key, [])
            if len(vals) != n or not all(_finite(v) and v >= 0 for v in vals):
                errs.append('invalid %s at frame %s' % (key, fi))
        if len(fr.get('transport', {}).get('Q_bulk', [])) != n + 1:
            errs.append('Q length mismatch at frame %s' % fi)
        if not _finite(fr.get('time', {}).get('t')):
            errs.append('nonfinite time.t at frame %s' % fi)
        p = fr.get('beach_profile', {})
        if len(p.get('xc', [])) != len(p.get('z', [])) or len(p.get('xc', [])) < 4:
            errs.append('profile array mismatch at frame %s' % fi)
        if not all(_finite(v) for v in p.get('xc', [])) or not all(_finite(v) for v in p.get('z', [])):
            errs.append('nonfinite profile at frame %s' % fi)
        for key in ['shoreline_shift_m', 'xs_shift_seaward_m', 'sea_level_m']:
            if not _finite(p.get(key)):
                errs.append('nonfinite profile.%s at frame %s' % (key, fi))
        if len(p.get('shoreline_shift_by_cell_m', [])) != n:
            errs.append('profile by-cell shift length mismatch at frame %s' % fi)
        for key in ['units', 'provenance', 'authenticity']:
            if not isinstance(fr.get(key), dict) or not fr.get(key):
                errs.append('missing %s at frame %s' % (key, fi))
        L = fr.get('sediment_ledger', {})
        for key in ['V_error', 'V_final', 'V_initial', 'V_in_boundary', 'V_out_boundary', 'V_source_in', 'V_sink_out']:
            if not _finite(L.get(key)):
                errs.append('nonfinite ledger.%s at frame %s' % (key, fi))
    # 时间序列严格递增
    for i in range(1, len(frames)):
        if not (frames[i]['time']['t'] > frames[i - 1]['time']['t']):
            errs.append('time not strictly increasing at %s' % i)
    return {
        'status': 'PASS' if not errs else 'FAIL',
        'schema': b.get('schema'), 'frames': len(frames), 'grid_n': n,
        'errors': errs,
        'consumed_fields': ['shoreline.xs', 'beach_profile.xc', 'beach_profile.z', 'shoreline.erosion',
                            'shoreline.deposition', 'time.frame', 'time.t', 'units', 'provenance', 'authenticity',
                            'beach_profile.shoreline_shift_m'],
        'checks': ['schema', 'required_fields', 'units_SI', 'truth_label', 'profile_layer_flag',
                   'xs/Q/profile array lengths per frame', 'finite values', 'erosion/deposition non-negative',
                   'strictly_increasing_time', 'ledger finite']
    }


# ---------- Blender 实际导入 ----------
def _key_visibility(obj, fi, total):
    """每个对象只在 fi+1 帧显示；视口与渲染同步，布尔插值强制 CONSTANT。"""
    for bf in range(1, total + 1):
        hidden = (bf != fi + 1)
        obj.hide_render = hidden
        obj.hide_viewport = hidden
        obj.keyframe_insert(data_path='hide_render', frame=bf)
        obj.keyframe_insert(data_path='hide_viewport', frame=bf)
    try:
        if obj.animation_data and obj.animation_data.action:
            for fc in obj.animation_data.action.fcurves:
                if 'hide' in fc.data_path:
                    for kp in fc.keyframe_points:
                        kp.interpolation = 'CONSTANT'
    except Exception:
        pass


def _box(verts, faces, center, half):
    cx, cy, cz = center
    hx, hy, hz = half
    base = len(verts)
    verts.extend([
        (cx - hx, cy - hy, cz - hz), (cx + hx, cy - hy, cz - hz),
        (cx + hx, cy + hy, cz - hz), (cx - hx, cy + hy, cz - hz),
        (cx - hx, cy - hy, cz + hz), (cx + hx, cy - hy, cz + hz),
        (cx + hx, cy + hy, cz + hz), (cx - hx, cy + hy, cz + hz)
    ])
    faces.extend([
        (base, base + 1, base + 2, base + 3), (base + 4, base + 5, base + 6, base + 7),
        (base, base + 1, base + 5, base + 4), (base + 2, base + 3, base + 7, base + 6),
        (base, base + 3, base + 7, base + 4), (base + 1, base + 2, base + 6, base + 5)
    ])


def import_into_blender(json_path, out_blend, frame_limit=None):
    import bpy
    with open(json_path, 'r', encoding='utf-8') as f:
        b = json.load(f)
    chk = static_check(json_path)
    if chk['status'] != 'PASS':
        raise RuntimeError('static check failed: ' + str(chk['errors']))

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

    frames = b['frames']
    if frame_limit:
        frames = frames[:frame_limit]
    g = frames[0]['grid']
    n, dy, y0 = g['n'], g['dy'], g['y0']
    total = len(frames)

    def mat(name, color):
        m = bpy.data.materials.new(name)
        m.diffuse_color = (*color, 1.0)
        return m

    m_sea = mat('Stage34_Sea', (0.12, 0.44, 0.55))
    m_sand = mat('Stage34_Sand', (0.85, 0.75, 0.54))
    m_land = mat('Stage34_Land', (0.49, 0.52, 0.38))
    m_water = mat('Stage34_WaterSurface', (0.10, 0.55, 0.70))
    m_ero = mat('Stage34_Erosion', (0.88, 0.35, 0.30))
    m_dep = mat('Stage34_Deposition', (0.27, 0.72, 0.54))

    def meta(obj, fr, role):
        obj['stage34_role'] = role
        obj['stage34_frame'] = fr['time']['frame']
        obj['truth_label'] = fr['authenticity']['truth_label']
        obj['t_s'] = fr['time']['t']
        obj['units'] = json.dumps(fr['units'], ensure_ascii=False)
        obj['provenance'] = json.dumps(fr['provenance'], ensure_ascii=False)
        obj['authenticity'] = json.dumps(fr['authenticity'], ensure_ascii=False)
        obj['source_sha256'] = fr['provenance']['sha256']
        obj['display_scale'] = 1.0
        obj['unit_system'] = 'SI_METRIC'

    per_frame_objects = []
    for fi, fr in enumerate(frames):
        objects = []
        xs = fr['shoreline']['xs']
        # 1) 海岸带：真实岸线 xs 驱动，1 BU = 1 m。
        verts, faces = [], []
        for i in range(n):
            y = y0 + i * dy
            shore = -xs[i]
            base = len(verts)
            verts += [(-40, 0, y), (shore, 0, y), (shore, 0.6, y + dy), (-40, 0, y + dy)]
            faces.append((base, base + 1, base + 2, base + 3))
            b2 = len(verts)
            verts += [(shore, 0, y), (shore + 6, 0.6, y), (shore + 6, 0.6, y + dy), (shore, 0, y + dy)]
            faces.append((b2, b2 + 1, b2 + 2, b2 + 3))
            b3 = len(verts)
            verts += [(shore + 6, 0.6, y), (40, 3, y), (40, 3, y + dy), (shore + 6, 0.6, y + dy)]
            faces.append((b3, b3 + 1, b3 + 2, b3 + 3))
        mesh = bpy.data.meshes.new('Stage34CoastMesh_f%03d' % fi)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        obj = bpy.data.objects.new('Stage34Coast_f%03d' % fi, mesh)
        bpy.context.collection.objects.link(obj)
        for m in [m_sea, m_sand, m_land]:
            obj.data.materials.append(m)
        for pi, poly in enumerate(obj.data.polygons):
            poly.material_index = pi % 3
        meta(obj, fr, 'coast')
        obj['xs_first_m'] = xs[0]
        obj['xs_last_m'] = xs[-1]
        objects.append(obj)

        # 2) 真实横剖面：直接使用 beach_profile.xc/z + shoreline_shift_m。
        p = fr['beach_profile']
        shift = p['shoreline_shift_m']
        yc = y0 + (n - 1) * dy / 2
        pv, pf, pmat = [], [], []
        for j, xx in enumerate(p['xc']):
            xp = xx + shift
            pv.append((xp, p['z'][j], yc - dy / 2))
            pv.append((xp, p['z'][j], yc + dy / 2))
        for j in range(len(p['xc']) - 1):
            base = j * 2
            pf.append((base, base + 1, base + 3, base + 2))
            pmat.append(0 if p['zones'][j]['name'] == 'subwater' else 1)
        pm = bpy.data.meshes.new('Stage34ProfileMesh_f%03d' % fi)
        pm.from_pydata(pv, [], pf)
        pm.update()
        po = bpy.data.objects.new('Stage34Profile_f%03d' % fi, pm)
        bpy.context.collection.objects.link(po)
        po.data.materials.append(m_sea)
        po.data.materials.append(m_sand)
        for poly, idx in zip(po.data.polygons, pmat):
            poly.material_index = idx
        meta(po, fr, 'profile')
        po['profile_shift_m'] = shift
        po['xs_shift_seaward_m'] = p['xs_shift_seaward_m']
        po['profile_xc_count'] = len(p['xc'])
        objects.append(po)

        # 3) 侵蚀/沉积：真实数组生成检查用标记，记录总量与最大值。
        for role, key, material, ybase in [('erosion', 'erosion', m_ero, 1.2), ('deposition', 'deposition', m_dep, 1.8)]:
            vals = fr['shoreline'][key]
            ev, ef = [], []
            for i, v in enumerate(vals):
                if v <= 1e-9:
                    continue
                size = 0.4 + min(2.0, v * 4)
                _box(ev, ef, (-xs[i], ybase, y0 + i * dy), (size / 2, 0.25, dy * 0.4))
            if not ev:
                continue
            em = bpy.data.meshes.new('Stage34%sMesh_f%03d' % (role.capitalize(), fi))
            em.from_pydata(ev, [], ef)
            em.update()
            eo = bpy.data.objects.new('Stage34%s_f%03d' % (role.capitalize(), fi), em)
            bpy.context.collection.objects.link(eo)
            eo.data.materials.append(material)
            meta(eo, fr, role)
            eo['total_m3_proxy'] = sum(vals)
            eo['max_cell_value'] = max(vals)
            objects.append(eo)

        for obj in objects:
            _key_visibility(obj, fi, total)
        per_frame_objects.append(objects)

    # 水面：X-Z 平面，避免与 X-Z 地形正交穿插。
    W = (n - 1) * dy
    SL = frames[0]['beach_profile']['sea_level_m']
    wverts = [(-40, SL, y0 - dy / 2), (40, SL, y0 - dy / 2),
              (40, SL, y0 + W + dy / 2), (-40, SL, y0 + W + dy / 2)]
    wmesh = bpy.data.meshes.new('Stage34WaterMesh')
    wmesh.from_pydata(wverts, [], [(0, 1, 2, 3)])
    wmesh.update()
    water = bpy.data.objects.new('Stage34_WaterSurface', wmesh)
    bpy.context.collection.objects.link(water)
    water.data.materials.append(m_water)
    water['sea_level_m'] = SL
    water['units_length'] = 'm'
    water['display_scale'] = 1.0
    water['stage34_role'] = 'water'

    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = max(1, total)
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    scene['stage34_schema'] = SCHEMA
    scene['stage34_config'] = b.get('config_id', 'unknown')
    scene['stage34_truth_label'] = 'P2_EMPIRICAL_PROCESS'
    scene['stage34_note'] = 'SI units, real horizontal scale, display_scale=1.0; exactly one geometry set visible per frame; synthetic teaching data'
    scene['stage34_expected_frames'] = total

    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    return {
        'status': 'PASS', 'out_blend': out_blend, 'frames_imported': total,
        'objects': sum(len(x) for x in per_frame_objects) + 1,
        'grid_n': n, 'dy_m': dy, 'span_m': W,
        'unit_system': 'METRIC', 'scale_length': 1.0, 'display_scale': 1.0,
        'keyframe_mapping': 'blender_frame = model_frame_index + 1; only matching frame visible',
        'visibility_channels': ['hide_render', 'hide_viewport'],
        'consumed_fields': chk['consumed_fields'], 'static_check': chk
    }


# ---------- 保存后重开验证 ----------
def verify_blend(blend_path, expected_frames=None):
    import bpy
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    scene = bpy.context.scene
    total = expected_frames or int(scene.get('stage34_expected_frames', scene.frame_end))
    coast = [o for o in bpy.data.objects if o.get('stage34_role') == 'coast']
    profiles = [o for o in bpy.data.objects if o.get('stage34_role') == 'profile']
    errs, rows = [], []
    for bf in range(1, total + 1):
        scene.frame_set(bf)
        bpy.context.view_layer.update()
        vis_coast = [o for o in coast if not o.hide_render and not o.hide_viewport]
        vis_prof = [o for o in profiles if not o.hide_render and not o.hide_viewport]
        if len(vis_coast) != 1:
            errs.append('frame %d visible coast objects=%d' % (bf, len(vis_coast)))
        if len(vis_prof) > 1:
            errs.append('frame %d visible profile objects=%d' % (bf, len(vis_prof)))
        rows.append({'frame': bf, 'coast': vis_coast[0].name if vis_coast else None,
                     'profile_count': len(vis_prof), 't_s': vis_coast[0].get('t_s') if vis_coast else None})
    return {'status': 'PASS' if not errs else 'FAIL', 'blend': blend_path,
            'frames_checked': total, 'errors': errs, 'rows': rows,
            'checks': ['reopened_blend', 'first_frame', 'middle_frame', 'last_frame',
                       'viewport_and_render_visibility', 'no_cumulative_overlap']}


# ---------- Cycles 视觉渲染（不提高真实性等级）----------
def cycles_render(blend_path, png_path, frame=None, samples=24):
    import bpy, math
    from mathutils import Quaternion
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    scene = bpy.context.scene
    if frame:
        scene.frame_set(frame)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = png_path

    cam_data = bpy.data.cameras.new('Stage34CyclesCamera')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = max(120, scene.frame_end * 60)
    cam = bpy.data.objects.new('Stage34CyclesCamera', cam_data)
    bpy.context.collection.objects.link(cam)
    span = (scene.frame_end - 1) * 60
    cam.location = (0, 900, span / 2)
    # 先俯视（-Y），再绕世界 Y（视轴）旋转 90°，使沿岸 Z 轴水平、横岸 X 轴垂直。
    q_look_down = Quaternion((1, 0, 0), -math.pi / 2)
    q_roll = Quaternion((0, 1, 0), math.pi / 2)
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = q_roll @ q_look_down
    scene.camera = cam
    if scene.world is None:
        scene.world = bpy.data.worlds.new('Stage34World')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value = (0.18, 0.22, 0.28, 1)
    scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = 1.6
    light_data = bpy.data.lights.new('Stage34AreaLight', type='AREA')
    light_data.energy = 6000
    light_data.shape = 'RECTANGLE'
    light_data.size = 300
    light_data.size_y = max(120, span)
    light = bpy.data.objects.new('Stage34AreaLight', light_data)
    bpy.context.collection.objects.link(light)
    light.location = (0, 260, span / 2)
    light.rotation_euler = (-math.pi / 2, 0, 0)
    bpy.ops.render.render(write_still=True)
    return {'status': 'PASS', 'png': png_path, 'frame': frame or scene.frame_current,
            'engine': 'CYCLES', 'samples': samples,
            'note': 'visual rendering only; does not affect P2_EMPIRICAL_PROCESS truth label'}


def _arg(args, name, default=None):
    return args[args.index(name) + 1] if name in args else default


if __name__ == '__main__':
    args = sys.argv
    try:
        if '--static-check' in args:
            print(json.dumps(static_check(_arg(args, '--static-check')), ensure_ascii=False, indent=2))
            sys.exit(0)
        if '--verify' in args:
            out = verify_blend(_arg(args, '--verify'), int(_arg(args, '--expected-frames')) if '--expected-frames' in args else None)
            print(json.dumps(out, ensure_ascii=False, indent=2))
            sys.exit(0 if out['status'] == 'PASS' else 1)
        if '--cycles-render' in args:
            out = cycles_render(_arg(args, '--cycles-render'), _arg(args, '--png'),
                                int(_arg(args, '--frame')) if '--frame' in args else None,
                                int(_arg(args, '--samples', 24)))
            print(json.dumps(out, ensure_ascii=False, indent=2))
            sys.exit(0)
        sep = args.index('--')
        a = args[sep + 1:]
        json_path, out_blend = a[0], a[1]
        limit = int(_arg(a, '--frames')) if '--frames' in a else None
        print(json.dumps(import_into_blender(json_path, out_blend, limit), ensure_ascii=False, indent=2))
    except Exception as e:
        print(json.dumps({'status': 'FAIL', 'error': str(e)}, ensure_ascii=False, indent=2))
        sys.exit(1)
