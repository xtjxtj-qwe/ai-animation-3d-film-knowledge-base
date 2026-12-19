# Stage35 Blender independent validator (WP-05).
# Reopens a saved .blend (run with `blender --background <file.blend> --python validate_stage35.py -- ...`)
# and independently recomputes expected geometry from the stage35-visualization-v1 payload JSON,
# WITHOUT importing anything from import_stage35.py. Verifies:
#   - scene provenance properties (schema / process / payload_hash / source_hash / truth / display scale)
#   - frame range + timeline markers
#   - per-frame collections and object counts
#   - bed mesh vertex count + every vertex coordinate vs payload bed_elevation_m
#   - independent sand layer vertex count + every vertex z vs payload surface_elevation_m
#   - erosion / deposition quad geometry + cell counts + max/sum values vs payload channels
#   - profile vertices + curve spline points vs payload surface row j=H//2
#   - wind arrow props/direction, centroid marker props/center, ledger empty props vs payload ledger_snapshot
#   - per-frame visibility keyframes (each frame shows only its own collection)
#   - Cycles configuration recorded in the file (engine/samples/denoiser/resolution/view transform)
#   - render PNG files + sha256 if an import report is given
#
# Run:
#   blender --background outputs/wp05/stage35_stage32.blend --python validate_stage35.py -- \
#     --payload outputs/payloads/stage32_payload.json \
#     --import-report outputs/wp05/blender_import_report.json \
#     --report outputs/wp05/blender_validate_report.json
import bpy
import json
import math
import os
import sys
import hashlib
import argparse
import time

EXPECTED_SCHEMA = 'stage35-visualization-v1'
# Blender stores mesh vertex coordinates as float32 (single precision): at z~25 m the
# representation error is ~1e-6 m, so vertex comparison uses a 1e-5 m tolerance.
COORD_TOL = 1e-5


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--payload', required=True)
    p.add_argument('--report', required=True)
    p.add_argument('--import-report', default='')
    return p.parse_args(args)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def close(a, b, tol=1e-9):
    return abs(float(a) - float(b)) <= tol


def vec_close(a, b, tol=1e-9):
    return len(a) == len(b) and all(close(x, y, tol) for x, y in zip(a, b))


class Checks:
    def __init__(self):
        self.items = []
        self.failed = 0

    def add(self, cid, ok, detail):
        ok = bool(ok)
        if not ok:
            self.failed += 1
        self.items.append({'id': cid, 'status': 'PASS' if ok else 'FAIL', 'detail': detail})
        return ok

    def summary(self):
        return {
            'total': len(self.items),
            'passed': len(self.items) - self.failed,
            'failed': self.failed,
        }


def main():
    args = parse_args()
    payload_path = os.path.abspath(args.payload)
    with open(payload_path, 'r', encoding='utf-8') as f:
        payload = json.load(f)
    scene = bpy.context.scene
    ck = Checks()
    t0 = time.time()

    g = payload['geometry']
    W, H = int(g['width']), int(g['height'])
    dx, dy = float(g['dx_m']), float(g['dy_m'])
    ox, oy = float(g['origin']['x_m']), float(g['origin']['y_m'])
    xs = [ox + i * dx for i in range(W)]
    ys = [oy + j * dy for j in range(H)]
    frames = payload['frames']
    nframes = len(frames)
    profile_j = H // 2

    # ---- A. Scene provenance ----
    ck.add('V35-A01', payload.get('schema_version') == EXPECTED_SCHEMA, 'payload schema=%s' % payload.get('schema_version'))
    ck.add('V35-A02', scene.get('stage35_schema') == EXPECTED_SCHEMA, 'scene.stage35_schema=%s' % scene.get('stage35_schema'))
    ck.add('V35-A03', scene.get('stage35_process_id') == payload['process_id'], 'process_id=%s' % scene.get('stage35_process_id'))
    ck.add('V35-A04', scene.get('stage35_payload_hash') == payload['provenance']['payload_hash'], 'payload_hash=%s' % scene.get('stage35_payload_hash'))
    ck.add('V35-A05', scene.get('stage35_source_hash') == payload['source']['source_data_hash'], 'source_hash=%s' % scene.get('stage35_source_hash'))
    ck.add('V35-A06', scene.get('stage35_source_hash') == payload['provenance']['parent_hash'], 'source_hash==provenance.parent_hash')
    ck.add('V35-A07', scene.get('stage35_truth_label') == payload['authenticity']['truth_label'], 'truth_label=%s' % scene.get('stage35_truth_label'))
    ck.add('V35-A08', close(scene.get('stage35_display_scale', -1), 1.0, 1e-12), 'display_scale=%s' % scene.get('stage35_display_scale'))
    ck.add('V35-A09', close(scene.get('stage35_vertical_exaggeration', -1), g['vertical_exaggeration'], 1e-12), 'vertical_exaggeration=%s payload=%s' % (scene.get('stage35_vertical_exaggeration'), g['vertical_exaggeration']))
    ck.add('V35-A10', isinstance(scene.get('stage35_coordinate_mapping'), str) and 'X=x_m' in scene.get('stage35_coordinate_mapping'), 'coordinate_mapping=%s' % scene.get('stage35_coordinate_mapping'))
    ck.add('V35-A11', scene.unit_settings.system == 'METRIC' and close(scene.unit_settings.scale_length, 1.0, 1e-12), 'units=%s scale=%s' % (scene.unit_settings.system, scene.unit_settings.scale_length))

    # ---- B. Timeline ----
    ck.add('V35-B01', scene.frame_start == 0 and scene.frame_end == nframes - 1, 'range=%d..%d expected=0..%d' % (scene.frame_start, scene.frame_end, nframes - 1))
    markers = sorted((m.frame, m.name) for m in scene.timeline_markers)
    exp_markers = [(k, 'f%d' % k) for k in range(nframes)]
    ck.add('V35-B02', markers == exp_markers, 'markers=%s' % markers)

    # ---- C. Collections ----
    frame_colls = {}
    for c in scene.collection.children_recursive:
        if c.name.startswith('Frame_'):
            frame_colls[c.name] = c
    exp_names = ['Frame_%02d_step_%s' % (k, frames[k].get('source_step')) for k in range(nframes)]
    ck.add('V35-C01', sorted(frame_colls.keys()) == sorted(exp_names), 'collections=%s' % sorted(frame_colls.keys()))
    ck.add('V35-C02', all(len(frame_colls[n].objects) == 9 for n in exp_names if n in frame_colls), 'objects per frame=%s' % [len(frame_colls[n].objects) for n in exp_names if n in frame_colls])

    # ---- D. Per-frame geometry vs payload ----
    def get_obj(name):
        return bpy.data.objects.get(name)

    frame_results = []
    for k, f in enumerate(frames):
        ch = f['channels']
        bed = ch['bed_elevation_m']
        sand = ch['sand_thickness_m']
        surf = ch['surface_elevation_m']
        ero = ch['erosion_m']
        dep = ch['deposition_m']
        cname = exp_names[k]
        coll = frame_colls.get(cname)
        if coll is None:
            ck.add('V35-D%02d-00' % k, False, 'missing collection %s' % cname)
            continue

        # Bed mesh: exact vertex order j*W+i
        bed_obj = get_obj('Bed_%02d' % k)
        bed_ok, bed_max_diff = False, None
        if bed_obj is not None and bed_obj.type == 'MESH':
            vs = bed_obj.data.vertices
            max_diff = 0.0
            ok_n = len(vs) == W * H
            if ok_n:
                for j in range(H):
                    for i in range(W):
                        v = vs[j * W + i].co
                        e = (xs[i], ys[j], bed[j * W + i])
                        max_diff = max(max_diff, abs(v.x - e[0]), abs(v.y - e[1]), abs(v.z - e[2]))
                bed_ok = max_diff <= COORD_TOL and len(bed_obj.data.polygons) == (W - 1) * (H - 1)
                bed_max_diff = max_diff
        ck.add('V35-D%02d-01' % k, bed_ok, 'Bed_%02d verts=%s faces=%s max_coord_diff=%s' % (k, len(bed_obj.data.vertices) if bed_obj else None, len(bed_obj.data.polygons) if bed_obj else None, bed_max_diff))

        # Sand independent layer: vertices z == surface, faces only on positive-sand cells
        sand_obj = get_obj('Sand_%02d' % k)
        sand_ok, sand_max_diff = False, None
        if sand_obj is not None and sand_obj.type == 'MESH':
            vs = sand_obj.data.vertices
            max_diff = 0.0
            ok_n = len(vs) == W * H
            if ok_n:
                for j in range(H):
                    for i in range(W):
                        v = vs[j * W + i].co
                        e = (xs[i], ys[j], surf[j * W + i])
                        max_diff = max(max_diff, abs(v.x - e[0]), abs(v.y - e[1]), abs(v.z - e[2]))
            exp_sand_faces = 0
            for j in range(H - 1):
                for i in range(W - 1):
                    a = j * W + i
                    if min(sand[a], sand[a + 1], sand[a + W], sand[a + W + 1]) > 1e-12:
                        exp_sand_faces += 1
            sand_ok = ok_n and max_diff <= COORD_TOL and len(sand_obj.data.polygons) == exp_sand_faces and int(sand_obj.get('vertex_count_expected', -1)) == W * H
            sand_max_diff = max_diff
        ck.add('V35-D%02d-02' % k, sand_ok, 'Sand_%02d verts=%s faces=%s (expected faces=%s) max_coord_diff=%s' % (k, len(sand_obj.data.vertices) if sand_obj else None, len(sand_obj.data.polygons) if sand_obj else None, exp_sand_faces if sand_obj else None, sand_max_diff))
        ck.add('V35-D%02d-03' % k, sand_obj is not None and int(sand_obj.get('frame_index', -1)) == k and str(sand_obj.get('channel', '')).startswith('surface_elevation_m'), 'Sand_%02d channel=%s' % (k, sand_obj.get('channel') if sand_obj else None))

        # Erosion / deposition quads: per-cell XY position + cell index + height (element-wise).
        diff_element = {}
        for kind, vals, oname in (('erosion', ero, 'Erosion_%02d' % k), ('deposition', dep, 'Deposition_%02d' % k)):
            obj = get_obj(oname)
            exp_cells = sum(1 for v in vals if v > 0)
            ok = False
            detail = '%s missing' % oname
            # rebuild expected cell sequence in the exact order import_stage35.py wrote quads
            exp_seq = []
            for j in range(H):
                for i in range(W):
                    cidx = j * W + i
                    if vals[cidx] > 0:
                        exp_seq.append((cidx, xs[i], ys[j], surf[cidx] + 0.16, vals[cidx]))
            max_z_diff = 0.0
            max_xy_diff = 0.0
            cell_mismatch = 0
            first_bad = None
            if obj is not None and obj.type == 'MESH':
                vs = obj.data.vertices
                exp_v = exp_cells * 4
                ok_v = len(vs) == exp_v and len(obj.data.polygons) == exp_cells
                if ok_v:
                    for q, (cidx, ex, ey, cz, cval) in enumerate(exp_seq):
                        b = q * 4
                        cx = sum(vs[b + t].co.x for t in range(4)) / 4.0
                        cy = sum(vs[b + t].co.y for t in range(4)) / 4.0
                        dxy = max(abs(cx - ex), abs(cy - ey))
                        dz = max(abs(vs[b + t].co.z - cz) for t in range(4))
                        max_xy_diff = max(max_xy_diff, dxy)
                        max_z_diff = max(max_z_diff, dz)
                        if dxy > COORD_TOL or dz > COORD_TOL:
                            cell_mismatch += 1
                            if first_bad is None:
                                first_bad = {'quad': q, 'expected_cell': cidx, 'expected_xy': [ex, ey],
                                             'actual_xy': [cx, cy], 'expected_value_m': cval, 'diff_m': max(dxy, dz)}
                ok = ok_v and cell_mismatch == 0 and int(obj.get('cell_count', -1)) == exp_cells \
                    and close(obj.get('max_value_m', -1), max(vals), 1e-12) and close(obj.get('sum_value_m', -1), sum(vals), 1e-9)
                detail = '%s cells=%d/%d verts=%d/%d max_value=%s/%s sum=%s/%s xy_diff=%s z_diff=%s cell_mismatch=%d first_bad=%s' % (
                    oname, int(obj.get('cell_count', -1)), exp_cells, len(vs), exp_v,
                    obj.get('max_value_m'), max(vals), obj.get('sum_value_m'), sum(vals), max_xy_diff, max_z_diff,
                    cell_mismatch, json.dumps(first_bad, ensure_ascii=False) if first_bad else 'none')
            ck.add('V35-D%02d-%s' % (k, '04' if kind == 'erosion' else '05'), ok, detail)
            diff_element[kind] = {'cells': exp_cells, 'max_xy_diff_m': max_xy_diff, 'max_z_diff_m': max_z_diff,
                                  'cell_mismatch': cell_mismatch, 'first_bad': first_bad}

        # Profile mesh + curve
        prof_obj = get_obj('Profile_%02d' % k)
        prof_ok, prof_diff = False, None
        if prof_obj is not None and prof_obj.type == 'MESH':
            vs = prof_obj.data.vertices
            md = 0.0
            if len(vs) == W:
                for i in range(W):
                    e = (xs[i], ys[profile_j], surf[profile_j * W + i] + 0.45)
                    v = vs[i].co
                    md = max(md, abs(v.x - e[0]), abs(v.y - e[1]), abs(v.z - e[2]))
                prof_ok = md <= COORD_TOL and len(prof_obj.data.edges) == W - 1
                prof_diff = md
        ck.add('V35-D%02d-06' % k, prof_ok, 'Profile_%02d points=%s max_diff=%s y=%s' % (k, len(prof_obj.data.vertices) if prof_obj else None, prof_diff, prof_obj.data.vertices[0].co.y if prof_obj else None))
        curve_obj = get_obj('ProfileCurve_%02d' % k)
        curve_ok, curve_diff = False, None
        if curve_obj is not None and curve_obj.type == 'CURVE':
            sp = curve_obj.data.splines[0]
            pts = list(sp.points)
            md = 0.0
            if len(pts) == W:
                for i in range(W):
                    e = (xs[i], ys[profile_j], surf[profile_j * W + i] + 0.45)
                    co = pts[i].co
                    md = max(md, abs(co[0] - e[0]), abs(co[1] - e[1]), abs(co[2] - e[2]))
                curve_ok = md <= COORD_TOL
                curve_diff = md
        ck.add('V35-D%02d-07' % k, curve_ok, 'ProfileCurve_%02d points=%s max_diff=%s' % (k, len(curve_obj.data.splines[0].points) if curve_obj else None, curve_diff))

        # Wind arrow props
        wind_obj = get_obj('Wind_%02d' % k)
        toward = float(ch['wind_toward_deg'])
        rad = math.radians(toward)
        exp_dir = (math.sin(rad), math.cos(rad), 0.0)
        wind_ok = False
        if wind_obj is not None and wind_obj.type == 'MESH':
            wind_ok = close(wind_obj.get('wind_from_deg', -1), ch['wind_from_deg'], 1e-12) \
                and close(wind_obj.get('wind_toward_deg', -1), toward, 1e-12) \
                and vec_close((wind_obj.get('dir_x'), wind_obj.get('dir_y'), wind_obj.get('dir_z')), exp_dir, 1e-9) \
                and len(wind_obj.data.vertices) > 0
        ck.add('V35-D%02d-08' % k, wind_ok, 'Wind_%02d from=%s toward=%s dir=%s' % (k, wind_obj.get('wind_from_deg') if wind_obj else None, wind_obj.get('wind_toward_deg') if wind_obj else None, (wind_obj.get('dir_x'), wind_obj.get('dir_y'), wind_obj.get('dir_z')) if wind_obj else None))

        # Centroid marker: sphere centered at payload centroid, z = max_surf + 4
        cent_obj = get_obj('Centroid_%02d' % k)
        cent_ok = False
        cent_err = None
        if cent_obj is not None and cent_obj.type == 'MESH':
            cx_exp, cy_exp = float(ch['centroid_x_m']), float(ch['centroid_y_m'])
            cz_exp = max(surf) + 4.0
            vs = cent_obj.data.vertices
            n = len(vs)
            mean = [sum(v.co[a] for v in vs) / n for a in range(3)]
            radii = [math.dist((v.co.x, v.co.y, v.co.z), mean) for v in vs]
            cent_err = max(abs(mean[0] - cx_exp), abs(mean[1] - cy_exp), abs(mean[2] - cz_exp))
            cent_ok = cent_err <= 1e-4 and max(radii) - min(radii) <= 1e-3 and close(cent_obj.get('centroid_x_m', -1), cx_exp, 1e-9) and close(cent_obj.get('centroid_y_m', -1), cy_exp, 1e-9)
        ck.add('V35-D%02d-09' % k, cent_ok, 'Centroid_%02d center_err=%s props=(%s,%s)' % (k, cent_err, cent_obj.get('centroid_x_m') if cent_obj else None, cent_obj.get('centroid_y_m') if cent_obj else None))

        # Ledger empty
        led_obj = get_obj('Ledger_%02d' % k)
        led_ok = False
        led_detail = 'Ledger missing'
        if led_obj is not None and led_obj.type == 'EMPTY':
            snap = f.get('ledger_snapshot')
            try:
                parsed = json.loads(led_obj.get('ledger_json', 'null'))
            except Exception:
                parsed = None
            led_ok = close(led_obj.get('physical_time_s', -1), f['physical_time_s'], 1e-9) \
                and close(led_obj.get('animation_time_s', -1), f['animation_time_s'], 1e-9) \
                and int(led_obj.get('source_step', -1)) == int(f.get('source_step') or 0) \
                and bool(led_obj.get('interpolated', None)) == bool(f['interpolated']) \
                and led_obj.get('payload_hash') == payload['provenance']['payload_hash'] \
                and led_obj.get('source_hash') == payload['source']['source_data_hash'] \
                and led_obj.get('truth_label') == payload['authenticity']['truth_label'] \
                and parsed == snap
            led_detail = 'Ledger_%02d step=%s phys=%s anim=%s interp=%s snapshot_equal=%s' % (k, led_obj.get('source_step'), led_obj.get('physical_time_s'), led_obj.get('animation_time_s'), led_obj.get('interpolated'), parsed == snap)
        ck.add('V35-D%02d-10' % k, led_ok, led_detail)

        # Actual mesh extents read back from the saved file (float32 vertices).
        bed_zs = [v.co.z for v in bed_obj.data.vertices] if bed_obj else []
        surf_zs = [v.co.z for v in sand_obj.data.vertices] if sand_obj else []
        prof_vs = prof_obj.data.vertices if prof_obj else []
        frame_results.append({
            'frame_index': k,
            'source_step': f.get('source_step'),
            'physical_time_s': f['physical_time_s'],
            'animation_time_s': f['animation_time_s'],
            'interpolated': f['interpolated'],
            'bed_vertices': len(bed_obj.data.vertices) if bed_obj else None,
            'sand_vertices': len(sand_obj.data.vertices) if sand_obj else None,
            'sand_faces': len(sand_obj.data.polygons) if sand_obj else None,
            'bed_x_range': [min(v.co.x for v in bed_obj.data.vertices), max(v.co.x for v in bed_obj.data.vertices)] if bed_obj else None,
            'bed_y_range': [min(v.co.y for v in bed_obj.data.vertices), max(v.co.y for v in bed_obj.data.vertices)] if bed_obj else None,
            'surface_z_range': [min(surf_zs), max(surf_zs)] if surf_zs else None,
            'bed_z_range': [min(bed_zs), max(bed_zs)] if bed_zs else None,
            'erosion_cells': int(get_obj('Erosion_%02d' % k).get('cell_count', -1)) if get_obj('Erosion_%02d' % k) else None,
            'deposition_cells': int(get_obj('Deposition_%02d' % k).get('cell_count', -1)) if get_obj('Deposition_%02d' % k) else None,
            'profile_points': len(prof_obj.data.vertices) if prof_obj else None,
            'profile_first': [prof_vs[0].co.x, prof_vs[0].co.y, prof_vs[0].co.z] if len(prof_vs) else None,
            'profile_last': [prof_vs[-1].co.x, prof_vs[-1].co.y, prof_vs[-1].co.z] if len(prof_vs) else None,
            'centroid': [float(cent_obj.get('centroid_x_m')), float(cent_obj.get('centroid_y_m'))] if cent_obj else None,
            'wind_from_deg': float(wind_obj.get('wind_from_deg')) if wind_obj else None,
            'wind_toward_deg': float(wind_obj.get('wind_toward_deg')) if wind_obj else None,
            'wind_dir': [float(wind_obj.get('dir_x')), float(wind_obj.get('dir_y')), float(wind_obj.get('dir_z'))] if wind_obj else None,
            'ledger_snapshot': json.loads(led_obj.get('ledger_json', 'null')) if led_obj else None,
            'bed_max_coord_diff': bed_max_diff,
            'sand_max_coord_diff': sand_max_diff,
            'profile_max_coord_diff': prof_diff,
            'curve_max_coord_diff': curve_diff,
            'centroid_center_err': cent_err,
            'ledger_snapshot_equal': led_ok,
            'diff_elementwise': diff_element,
        })

    # ---- E. Per-frame visibility keyframes ----
    vis_results = []
    vis_all_ok = True
    for f in range(nframes):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        visible = []
        hidden = []
        for c in scene.collection.children_recursive:
            if not c.name.startswith('Frame_'):
                continue
            for o in c.objects:
                if (not o.hide_render) and (not o.hide_viewport):
                    visible.append(o.name)
                else:
                    hidden.append(o.name)
        exp_visible = sorted(o.name for o in frame_colls[exp_names[f]].objects) if exp_names[f] in frame_colls else []
        ok = sorted(visible) == exp_visible and len(visible) == 9 and len(hidden) == 9 * (nframes - 1)
        vis_all_ok = vis_all_ok and ok
        vis_results.append({'frame': f, 'visible_objects': sorted(visible), 'visible_count': len(visible), 'hidden_count': len(hidden), 'ok': ok})
        ck.add('V35-E%02d' % f, ok, 'frame=%d visible=%d hidden=%d objects=%s' % (f, len(visible), len(hidden), sorted(visible)))
    ck.add('V35-E99', vis_all_ok, 'visibility keyframes for all %d frames' % nframes)

    # ---- F. Cycles config stored in the .blend ----
    ck.add('V35-F01', scene.render.engine == 'CYCLES', 'engine=%s' % scene.render.engine)
    ck.add('V35-F02', int(scene.cycles.samples) == 48, 'samples=%s' % scene.cycles.samples)
    ck.add('V35-F03', bool(scene.cycles.use_denoising) is True and getattr(scene.cycles, 'denoiser', '') == 'OPENIMAGEDENOISE', 'denoising=%s denoiser=%s' % (scene.cycles.use_denoising, getattr(scene.cycles, 'denoiser', None)))
    ck.add('V35-F04', scene.render.resolution_x == 1280 and scene.render.resolution_y == 720, 'resolution=%dx%d' % (scene.render.resolution_x, scene.render.resolution_y))
    ck.add('V35-F05', scene.view_settings.view_transform == 'AgX', 'view_transform=%s look=%s' % (scene.view_settings.view_transform, scene.view_settings.look))
    ck.add('V35-F06', scene.camera is not None and scene.camera.name == 'Stage35_Camera', 'camera=%s' % (scene.camera.name if scene.camera else None))

    # ---- G. Import report cross-check (render PNG hashes, blend hash) ----
    import_report = None
    if args.import_report:
        with open(os.path.abspath(args.import_report), 'r', encoding='utf-8') as f:
            import_report = json.load(f)
        ck.add('V35-G01', import_report.get('payload_hash') == payload['provenance']['payload_hash'], 'import report payload_hash matches')
        ck.add('V35-G02', import_report.get('source_hash') == payload['source']['source_data_hash'], 'import report source_hash matches')
        for r in import_report.get('renders', []):
            png = r['png']
            exists = os.path.exists(png)
            actual = sha256_file(png) if exists else None
            ck.add('V35-G03-f%02d' % r['frame'], exists and actual == r['png_sha256'] and r['png_sha256'] is not None, 'render frame %s png=%s bytes=%s sha_match=%s' % (r['frame'], os.path.basename(png), r.get('png_bytes'), actual == r.get('png_sha256')))
        ck.add('V35-G04', import_report.get('cycles', {}).get('engine') == 'CYCLES' and import_report.get('cycles', {}).get('device_used') in ('GPU', 'CPU'), 'import report cycles engine=%s device=%s' % (import_report.get('cycles', {}).get('engine'), import_report.get('cycles', {}).get('device_used')))

    blend_path = bpy.data.filepath
    report = {
        'schema': 'stage35-blender-validate-report-v1',
        'generated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'blender_version': bpy.app.version_string,
        'blend_path': blend_path,
        'blend_sha256': sha256_file(blend_path) if os.path.exists(blend_path) else None,
        'payload_path': payload_path,
        'payload_file_sha256': sha256_file(payload_path),
        'payload_hash': payload['provenance']['payload_hash'],
        'source_hash': payload['source']['source_data_hash'],
        'process_id': payload['process_id'],
        'truth_label': payload['authenticity']['truth_label'],
        'independent_expected': {
            'width': W, 'height': H, 'dx_m': dx, 'dy_m': dy,
            'x_range': [xs[0], xs[-1]], 'y_range': [ys[0], ys[-1]],
            'surface_height_range': [min(min(f['channels']['surface_elevation_m']) for f in frames), max(max(f['channels']['surface_elevation_m']) for f in frames)],
            'profile_j': profile_j, 'profile_y_m': ys[profile_j],
            'frames': nframes,
        },
        'frames': frame_results,
        'visibility': vis_results,
        'summary': ck.summary(),
        'checks': ck.items,
        'elapsed_seconds': round(time.time() - t0, 3),
        'coordinate_tolerance_m': COORD_TOL,
        'note': 'Independent reopen validation: expected geometry recomputed directly from the stage35-visualization-v1 payload; nothing imported from import_stage35.py. Mesh vertex coordinates are stored by Blender as float32, so vertex comparisons use a 1e-5 m tolerance (observed max diff < 1e-6 m).',
    }
    with open(os.path.abspath(args.report), 'w', encoding='utf-8') as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
    print('STAGE35_BLENDER_VALIDATE', json.dumps({'total': report['summary']['total'], 'passed': report['summary']['passed'], 'failed': report['summary']['failed']}))
    if report['summary']['failed'] > 0:
        for it in ck.items:
            if it['status'] == 'FAIL':
                print('FAILED', it['id'], it['detail'])
        sys.exit(1)


if __name__ == '__main__':
    main()
