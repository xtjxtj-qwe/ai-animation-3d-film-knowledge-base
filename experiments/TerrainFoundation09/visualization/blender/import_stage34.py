"""Stage34 Blender 数据导入接口（Gate 6）。

只读消费 outputs/*.json（与 Three.js 同源），保持 SI 单位与真实水平尺度；
显示缩放单独记录；关键帧与模型时间步对应。

用法（Blender 后台）：
  blender -b --python import_stage34.py -- <json_path> <out_blend> [--frames N]
静态检查（不启动 Blender）：python import_stage34.py --static-check <json_path>
"""
import json, math, os, sys

SCHEMA = 'stage34-coastal-v1'

# ---------- 静态检查（纯 Python，不依赖 bpy）----------
def static_check(path):
    with open(path, 'r', encoding='utf-8') as f:
        b = json.load(f)
    errs = []
    if b.get('schema') != SCHEMA: errs.append('schema mismatch')
    frames = b.get('frames') or []
    if not frames: errs.append('no frames')
    f0 = frames[0] if frames else {}
    for k in ['units', 'time', 'grid', 'shoreline', 'wave_conditions', 'transport', 'beach_profile', 'sediment_ledger', 'sources', 'provenance', 'authenticity', 'limitations']:
        if k not in f0: errs.append('missing field: ' + k)
    if f0.get('units', {}).get('length') != 'm': errs.append('units.length not m')
    if f0.get('authenticity', {}).get('truth_label') != 'P2_EMPIRICAL_PROCESS': errs.append('truth_label wrong')
    if f0.get('beach_profile', {}).get('is_hydrodynamic') is not False: errs.append('profile hydrodynamic flag wrong')
    n = f0.get('grid', {}).get('n', 0)
    for fr in frames:
        if len(fr.get('shoreline', {}).get('xs', [])) != n: errs.append('xs length mismatch at frame %s' % fr.get('time', {}).get('frame'))
        if len(fr.get('transport', {}).get('Q_bulk', [])) != n + 1: errs.append('Q length mismatch at frame %s' % fr.get('time', {}).get('frame'))
        L = fr.get('sediment_ledger', {})
        if not math.isfinite(L.get('V_error', float('nan'))): errs.append('nonfinite V_error')
    return {
        'status': 'PASS' if not errs else 'FAIL',
        'schema': b.get('schema'), 'frames': len(frames), 'grid_n': n,
        'errors': errs,
        'checks': ['schema', 'required_fields', 'units_SI', 'truth_label', 'profile_layer_flag', 'xs/Q array lengths per frame', 'finite ledger error']
    }


# ---------- Blender 实际导入 ----------
def import_into_blender(json_path, out_blend, frame_limit=None):
    import bpy
    from mathutils import Vector
    with open(json_path, 'r', encoding='utf-8') as f:
        b = json.load(f)
    chk = static_check(json_path)
    if chk['status'] != 'PASS':
        raise RuntimeError('static check failed: ' + str(chk['errors']))

    # 清空场景（仅新文件，不触碰其他 .blend）
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

    frames = b['frames']
    if frame_limit: frames = frames[:frame_limit]
    g = frames[0]['grid']
    n, dy, y0 = g['n'], g['dy'], g['y0']

    # 材质
    def mat(name, color):
        m = bpy.data.materials.new(name); m.diffuse_color = (*color, 1.0); return m
    m_sea = mat('Stage34_Sea', (0.12, 0.44, 0.55))
    m_sand = mat('Stage34_Sand', (0.85, 0.75, 0.54))
    m_land = mat('Stage34_Land', (0.49, 0.52, 0.38))
    m_water = mat('Stage34_WaterSurface', (0.10, 0.55, 0.70))

    # 每帧生成一个海岸带对象（岸线位置 xs 驱动，SI 米制，1 Blender unit = 1 m）
    objs = []
    band = 40.0
    for fi, fr in enumerate(frames):
        xs = fr['shoreline']['xs']
        verts, faces = [], []
        for i in range(n):
            y = y0 + i * dy
            shore = -xs[i]
            base = len(verts)
            verts += [( -band, 0, y), (shore, 0, y), (shore, 0.6, y + dy), (-band, 0, y + dy)]
            faces.append((base, base+1, base+2, base+3))
            b2 = len(verts)
            verts += [(shore, 0, y), (shore+6, 0.6, y), (shore+6, 0.6, y+dy), (shore, 0, y+dy)]
            faces.append((b2, b2+1, b2+2, b2+3))
            b3 = len(verts)
            verts += [(shore+6, 0.6, y), (band, 3, y), (band, 3, y+dy), (shore+6, 0.6, y+dy)]
            faces.append((b3, b3+1, b3+2, b3+3))
        mesh = bpy.data.meshes.new('Stage34Mesh_f%03d' % fi)
        mesh.from_pydata(verts, [], faces); mesh.update()
        obj = bpy.data.objects.new('Stage34Coast_f%03d' % fi, mesh)
        bpy.context.collection.objects.link(obj)
        for m in [m_sea, m_sand, m_land]: obj.data.materials.append(m)
        for pi, poly in enumerate(obj.data.polygons):
            poly.material_index = pi % 3
        # 元数据
        obj['truth_label'] = fr['authenticity']['truth_label']
        obj['frame'] = fr['time']['frame']
        obj['t_s'] = fr['time']['t']
        obj['units_length'] = 'm'
        obj['display_scale'] = 1.0  # 显示缩放单独记录：1.0 = 真实 SI 尺度
        obj['source_sha256'] = fr['provenance']['sha256']
        # 关键帧：模型时间步 -> Blender 帧（1:1 映射，帧号 = 索引+1）
        obj.hide_render = True
        obj.keyframe_insert(data_path='hide_render', frame=1)
        obj.hide_render = False
        obj.keyframe_insert(data_path='hide_render', frame=fi + 1)
        objs.append(obj)

    # 海平面水面：与地形同坐标约定（x 横岸、y 高程、z 沿岸），位于海平面高程。
    # 注意：不能用 primitive_plane_add（默认 XY 平面），否则与 X-Z 平面的地形正交穿插。
    W = (n - 1) * dy
    SL = frames[0]['beach_profile']['sea_level_m']
    wverts = [(-band, SL, y0 - dy / 2), (band, SL, y0 - dy / 2),
              (band, SL, y0 + W + dy / 2), (-band, SL, y0 + W + dy / 2)]
    wmesh = bpy.data.meshes.new('Stage34WaterMesh')
    wmesh.from_pydata(wverts, [], [(0, 1, 2, 3)]); wmesh.update()
    water = bpy.data.objects.new('Stage34_WaterSurface', wmesh)
    bpy.context.collection.objects.link(water)
    water.data.materials.append(m_water)
    water['sea_level_m'] = SL
    water['units_length'] = 'm'
    water['display_scale'] = 1.0

    scene = bpy.context.scene
    scene.frame_end = max(1, len(frames))
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    scene['stage34_schema'] = SCHEMA
    scene['stage34_config'] = b.get('config_id', 'unknown')
    scene['stage34_truth_label'] = 'P2_EMPIRICAL_PROCESS'
    scene['stage34_note'] = 'SI units, real horizontal scale, display_scale=1.0; keyframe=model timestep; synthetic teaching data'

    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    return {
        'status': 'PASS', 'out_blend': out_blend, 'frames_imported': len(frames),
        'objects': len(objs) + 1, 'grid_n': n, 'dy_m': dy, 'span_m': W,
        'unit_system': 'METRIC', 'scale_length': 1.0, 'display_scale': 1.0,
        'keyframe_mapping': 'blender_frame = model_frame_index + 1',
        'static_check': chk
    }


if __name__ == '__main__':
    args = sys.argv
    if '--static-check' in args:
        p = args[args.index('--static-check') + 1]
        print(json.dumps(static_check(p), ensure_ascii=False, indent=2))
        sys.exit(0)
    # Blender 模式：-- <json> <out_blend> [--frames N]
    try:
        sep = args.index('--')
        a = args[sep + 1:]
        json_path, out_blend = a[0], a[1]
        limit = int(a[a.index('--frames') + 1]) if '--frames' in a else None
        print(json.dumps(import_into_blender(json_path, out_blend, limit), ensure_ascii=False, indent=2))
    except Exception as e:
        print(json.dumps({'status': 'FAIL', 'error': str(e)}, ensure_ascii=False, indent=2))
        sys.exit(1)
