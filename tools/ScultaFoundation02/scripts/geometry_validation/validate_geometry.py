"""Geometry/topology/dimension validation for TASK-SCULTA-02 GLB models (run inside Blender).
Usage: blender -b --factory-startup --python validate_geometry.py -- <models_root> <out_json>
Reads <models_root>/sculta/<name>.glb and <models_root>/blender/<name>.glb.
Dimensions reported in mm unless suffix _m; volumes in mm^3.
"""
import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv
argv = argv[argv.index('--') + 1:] if '--' in argv else []
models_root = argv[0]
out_json = argv[1]


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path):
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def welded_bm(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.transform(obj.matrix_world)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    return bm


def component_count(bm):
    if not bm.verts:
        return 0
    adj = {v.index: [] for v in bm.verts}
    for e in bm.edges:
        a, b = e.verts[0].index, e.verts[1].index
        adj[a].append(b); adj[b].append(a)
    seen = set(); comps = 0
    for v in bm.verts:
        i = v.index
        if i in seen:
            continue
        comps += 1
        stack = [i]; seen.add(i)
        while stack:
            u = stack.pop()
            for w in adj[u]:
                if w not in seen:
                    seen.add(w); stack.append(w)
    return comps


def count_self_intersections(bm):
    # Non-adjacent triangle pair intersection count via BVH overlap.
    tmp = bm.copy()
    bmesh.ops.triangulate(tmp, faces=tmp.faces[:])
    tmp.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(tmp, epsilon=0.0)
    pairs = tree.overlap(tree)
    tri_verts = [set(v.index for v in f.verts) for f in tmp.faces]
    hits = 0
    for a, b in pairs:
        if a >= b:
            continue
        if tri_verts[a] & tri_verts[b]:
            continue
        hits += 1
    tmp.free()
    return hits


def obj_metrics(obj):
    bm = welded_bm(obj)
    xs = [v.co.x * 1000 for v in bm.verts]
    ys = [v.co.y * 1000 for v in bm.verts]
    zs = [v.co.z * 1000 for v in bm.verts]
    boundary = sum(1 for e in bm.edges if len(e.link_faces) == 1)
    non_manifold = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    degenerate = sum(1 for f in bm.faces if f.calc_area() < 1e-12)
    comps = component_count(bm)
    volume = abs(bm.calc_volume(signed=True)) * 1e9
    self_ix = count_self_intersections(bm)
    mats = [m.name for m in obj.data.materials if m is not None]
    result = {
        'name': obj.name,
        'vertices': len(bm.verts),
        'faces': len(bm.faces),
        'bbox_min_mm': [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4)],
        'bbox_max_mm': [round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)],
        'size_mm': [round(max(xs) - min(xs), 4), round(max(ys) - min(ys), 4), round(max(zs) - min(zs), 4)],
        'center_mm': [round((max(xs) + min(xs)) / 2, 4), round((max(ys) + min(ys)) / 2, 4), round((max(zs) + min(zs)) / 2, 4)],
        'volume_mm3': round(volume, 3),
        'boundary_edges_welded': boundary,
        'non_manifold_edges_welded': non_manifold,
        'degenerate_faces': degenerate,
        'connected_components': comps,
        'self_intersections_nonadjacent': self_ix,
        'watertight_manifold': boundary == 0 and non_manifold == 0 and degenerate == 0 and comps >= 1 and volume > 0,
        'materials': mats,
    }
    bm.free()
    return result


def make_bvh(obj):
    bm = welded_bm(obj)
    tree = BVHTree.FromBMesh(bm, epsilon=0.0)
    return bm, tree


def ray_dist_mm(tree, origin_mm, direction, max_dist=0.5):
    o = Vector(origin_mm) / 1000.0
    d = Vector(direction).normalized()
    loc, normal, idx, dist = tree.ray_cast(o, d, max_dist)
    if loc is None:
        return None
    return round(dist * 1000.0, 4)


def ray_hit_point_mm(tree, origin_mm, direction, max_dist=0.5):
    o = Vector(origin_mm) / 1000.0
    d = Vector(direction).normalized()
    loc, normal, idx, dist = tree.ray_cast(o, d, max_dist)
    if loc is None:
        return None
    return [round(loc.x * 1000, 4), round(loc.y * 1000, 4), round(loc.z * 1000, 4)]


def check(checks, name, value, expected, tol, unit='mm'):
    ok = value is not None and abs(value - expected) <= tol
    checks.append({'name': name, 'measured': value, 'expected': expected, 'tolerance': tol, 'unit': unit, 'pass': bool(ok)})


def probe_flange(obj):
    bm, tree = make_bvh(obj)
    checks = []; detail = {}
    # outer radius at midplane across 36 angles
    radii = []
    for k in range(36):
        a = math.radians(k * 10.0)
        hit = ray_hit_point_mm(tree, (math.cos(a) * 60, math.sin(a) * 60, 0), (-math.cos(a), -math.sin(a), 0))
        if hit:
            radii.append(math.hypot(hit[0], hit[1]))
    detail['outer_radius_samples_mm'] = {'min': round(min(radii), 4), 'max': round(max(radii), 4), 'ideal': 50.0}
    check(checks, 'outer_diameter_min_sample', round(min(radii) * 2, 4), 100.0, 0.1)
    check(checks, 'outer_diameter_max_sample', round(max(radii) * 2, 4), 100.0, 0.1)
    # thickness at solid point r=45, angle 30 deg (away from bolt holes)
    px, py = 45 * math.cos(math.radians(30)), 45 * math.sin(math.radians(30))
    up = ray_hit_point_mm(tree, (px, py, 0), (0, 0, 1))
    dn = ray_hit_point_mm(tree, (px, py, 0), (0, 0, -1))
    if up and dn:
        detail['thickness_probe_mm'] = round(up[2] - dn[2], 4)
        check(checks, 'flange_thickness', round(up[2] - dn[2], 4), 12.0, 0.1)
    # center bore D30 and through
    hxp = ray_hit_point_mm(tree, (0, 0, 0), (1, 0, 0))
    hxm = ray_hit_point_mm(tree, (0, 0, 0), (-1, 0, 0))
    if hxp and hxm:
        detail['center_bore_diameter_mm'] = round(hxp[0] - hxm[0], 4)
        check(checks, 'center_bore_diameter', round(hxp[0] - hxm[0], 4), 30.0, 0.1)
    through_center = ray_hit_point_mm(tree, (0, 0, -10), (0, 0, 1))
    detail['center_bore_through'] = through_center is None
    checks.append({'name': 'center_bore_through', 'measured': through_center is None, 'expected': True, 'pass': through_center is None})
    # bolt holes: scan points along PCD r=36 at z=0 for void (ray +Z from z=-10 no hit)
    step = 0.1
    n = int(round(360 / step))

    def is_void_deg(a_deg):
        a = math.radians(a_deg)
        x, y = 36 * math.cos(a), 36 * math.sin(a)
        return ray_hit_point_mm(tree, (x, y, -10), (0, 0, 1)) is None

    flags = [is_void_deg(k * step) for k in range(n)]
    # choose a start index outside a hole to avoid circular wrap duplication
    start_idx = next((i for i, v in enumerate(flags) if not v), None)
    raw_runs = []
    in_run = False; run_start = None
    if start_idx is not None:
        for t in range(n):
            k = (start_idx + t) % n
            if flags[k] and not in_run:
                in_run = True; run_start = k
            elif (not flags[k]) and in_run:
                in_run = False
                end_k = (k - 1) % n
                span_steps = ((end_k - run_start) % n) + 1
                raw_runs.append((run_start * step + span_steps * step / 2.0) % 360)
        if in_run:
            # the last run wraps past the start index back to the initial solid sample
            end_k = (start_idx - 1) % n
            span_steps = ((end_k - run_start) % n) + 1
            raw_runs.append((run_start * step + span_steps * step / 2.0) % 360)
    uniq = []
    for rough_center in raw_runs:
        # binary-search exact void interval boundaries around rough center
        half_search = 12.0
        # left boundary between center(void) and center-half_search(solid)
        lo = rough_center; hi = rough_center - half_search
        # normalize helper: test angle may be negative; cos/sin handles it
        if is_void_deg(hi):
            continue
        for _ in range(25):
            mid = (lo + hi) / 2.0
            if is_void_deg(mid):
                lo = mid
            else:
                hi = mid
        left = lo
        lo2 = rough_center; hi2 = rough_center + half_search
        if is_void_deg(hi2):
            continue
        for _ in range(25):
            mid = (lo2 + hi2) / 2.0
            if is_void_deg(mid):
                lo2 = mid
            else:
                hi2 = mid
        right = lo2
        center = ((left + right) / 2.0) % 360.0
        width = right - left
        uniq.append({'center_deg': round(center, 4), 'width_deg': round(width, 4)})
    uniq.sort(key=lambda x: x['center_deg'])
    detail['bolthole_intervals'] = uniq
    checks.append({'name': 'bolt_hole_count', 'measured': len(uniq), 'expected': 6, 'pass': len(uniq) == 6})
    # verify centers at multiples of 60 and diameter via radial rays from hole center
    angle_errors = []; dia_list = []
    for i, h in enumerate(uniq):
        target = (i * 60.0) % 360
        err = abs(((h['center_deg'] - target + 180) % 360) - 180)
        angle_errors.append(round(err, 4))
        a = math.radians(h['center_deg'])
        cx, cy = 36 * math.cos(a), 36 * math.sin(a)
        rad = (math.cos(a), math.sin(a), 0)
        out_hit = ray_hit_point_mm(tree, (cx, cy, 0), rad)
        in_hit = ray_hit_point_mm(tree, (cx, cy, 0), (-rad[0], -rad[1], 0))
        if out_hit and in_hit:
            d = ray_dist_mm(tree, (cx, cy, 0), rad) + ray_dist_mm(tree, (cx, cy, 0), (-rad[0], -rad[1], 0))
            dia_list.append(round(d, 4))
    detail['bolt_hole_center_angle_errors_deg'] = angle_errors
    detail['bolt_hole_diameters_mm'] = dia_list
    checks.append({'name': 'bolt_hole_angles_max_error_deg', 'measured': max(angle_errors) if angle_errors else None, 'expected': 0.0, 'tolerance': 0.1, 'unit': 'deg', 'pass': bool(angle_errors and max(angle_errors) <= 0.1)})
    if dia_list:
        check(checks, 'bolt_hole_diameter_min', min(dia_list), 10.0, 0.1)
        check(checks, 'bolt_hole_diameter_max', max(dia_list), 10.0, 0.1)
    else:
        checks.append({'name': 'bolt_hole_diameter', 'pass': False, 'reason': 'no hole centers detected'})
    # outer rim chamfer probe: outer radius near top face at z=5.5 mm (nominal chamfer => ~49.5)
    chamfer_pts = []
    for z in (5.5, 5.0, 4.5):
        hit = ray_hit_point_mm(tree, (60, 0, z), (-1, 0, 0))
        if hit:
            chamfer_pts.append({'z_mm': z, 'outer_r_mm': round(hit[0], 4)})
    detail['chamfer_probe_top'] = chamfer_pts
    r55 = next((p['outer_r_mm'] for p in chamfer_pts if p['z_mm'] == 5.5), None)
    chamfer_ok = r55 is not None and 49.2 <= r55 <= 49.8
    checks.append({'name': 'outer_rim_chamfer_1mm_present', 'measured': r55, 'expected': 49.5, 'tolerance': 0.3, 'unit': 'mm', 'pass': bool(chamfer_ok)})
    bm.free()
    return {'checks': checks, 'detail': detail}


def probe_gearshaft(objs):
    by_name = {o.name: o for o in objs}
    checks = []; detail = {}
    trees = {}
    for name in ('shaft', 'gear', 'ring'):
        if name not in by_name:
            checks.append({'name': f'object_{name}_present', 'measured': False, 'expected': True, 'pass': False})
            continue
        bm, tree = make_bvh(by_name[name])
        trees[name] = (bm, tree)
    # shaft radial checks
    if 'shaft' in trees:
        tree = trees['shaft'][1]
        radii = {}
        for x, expected in [(-52.5, 7.5), (-30.0, 10.0), (0.0, 12.0), (30.0, 10.0), (52.5, 7.5)]:
            vals = []
            for d in ((0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
                rd = ray_dist_mm(tree, (x, 0, 0), d)
                if rd is not None:
                    vals.append(rd)
            r = round(sum(vals) / len(vals), 4) if vals else None
            radii[str(x)] = {'measured_r': r, 'expected_r': expected}
            check(checks, f'shaft_radius_at_x={x}', r, expected, 0.1)
        detail['shaft_radii'] = radii
        # shaft length via ray from outer along X at r=7.4 near axis? use bbox
        # x extents verified via mesh metrics separately
    # gear tooth profile: sample outer radius from outside
    if 'gear' in trees:
        tree = trees['gear'][1]
        radii = []
        step = 0.25
        n = int(360 / step)
        for k in range(n):
            a = math.radians(k * step)
            # cast from outside r=40 at x=12mm toward center in YZ plane
            ox = 12.0; oy = 40.0 * math.cos(a); oz = 40.0 * math.sin(a)
            hit = ray_hit_point_mm(tree, (ox, oy, oz), (0, -math.cos(a), -math.sin(a)))
            if hit:
                radii.append(math.hypot(hit[1], hit[2]))
            else:
                radii.append(0.0)
        r_min = min(radii); r_max = max(radii)
        # count contiguous teeth where r > threshold 29.75
        thr = 29.75
        flags = [r > thr for r in radii]
        # circular interval count
        intervals = 0
        for k in range(n):
            if flags[k] and not flags[(k - 1) % n]:
                intervals += 1
        detail['gear_profile'] = {'sample_step_deg': step, 'r_min_mm': round(r_min, 4), 'r_max_mm': round(r_max, 4), 'teeth_detected': intervals}
        check(checks, 'gear_teeth', intervals, 30, 0.001, unit='count')
        check(checks, 'gear_tip_radius', round(r_max, 4), 32.0, 0.1)
        check(checks, 'gear_root_radius', round(r_min, 4), 27.5, 0.15)
        # module inferred & pitch diameter
        m_inf = (r_max - r_min) / 2.25
        detail['gear_inferred_module_mm'] = round(m_inf, 4)
        check(checks, 'gear_inferred_module', round(m_inf, 4), 2.0, 0.1)
        detail['gear_pitch_diameter_formula_mm'] = round(2 * ((r_min + 1.25 * 2.0)), 4)
        # bore D20 from center outward
        h = ray_hit_point_mm(tree, (12, 0, 0), (0, 1, 0))
        if h:
            detail['gear_bore_radius_mm'] = round(math.hypot(h[1], h[2]), 4)
            check(checks, 'gear_bore_diameter', round(math.hypot(h[1], h[2]) * 2, 4), 20.0, 0.1)
    # ring checks
    if 'ring' in trees:
        tree = trees['ring'][1]
        h = ray_hit_point_mm(tree, (58, 0, 0), (0, 1, 0))
        if h:
            detail['ring_inner_radius_mm'] = round(math.hypot(h[1], h[2]), 4)
            check(checks, 'ring_inner_diameter', round(math.hypot(h[1], h[2]) * 2, 4), 15.0, 0.1)
    # positions from metrics handled in top-level assembly checks
    for bm, _ in trees.values():
        bm.free()
    return {'checks': checks, 'detail': detail}


def probe_bearing_housing(obj):
    bm, tree = make_bvh(obj)
    checks = []; detail = {}
    # bore D42 around axis X at z=38
    h = ray_hit_point_mm(tree, (0, 0, 38), (0, 1, 0))
    if h:
        detail['bearing_bore_radius_mm'] = round(abs(h[1]), 4)
        check(checks, 'bearing_bore_diameter', round(abs(h[1]) * 2, 4), 42.0, 0.1)
    through = ray_hit_point_mm(tree, (-50, 0, 38), (1, 0, 0))
    detail['bore_axis_clear_along_X'] = through is None
    checks.append({'name': 'bearing_bore_through_clear', 'measured': through is None, 'expected': True, 'pass': through is None})
    # base mounting holes 4 x D10
    hole_dias = {}; hole_through = {}
    for x, y in [(-38, -18), (38, -18), (38, 18), (-38, 18)]:
        key = f'({x},{y})'
        thru = ray_hit_point_mm(tree, (x, y, -10), (0, 0, 1))
        hole_through[key] = thru is None
        hx1 = ray_hit_point_mm(tree, (x, y, 6), (1, 0, 0))
        hx2 = ray_hit_point_mm(tree, (x, y, 6), (-1, 0, 0))
        if hx1 and hx2:
            hole_dias[key] = round(hx1[0] - hx2[0], 4)
        else:
            hole_dias[key] = None
    detail['base_hole_through'] = hole_through
    detail['base_hole_diameters_mm'] = hole_dias
    checks.append({'name': 'base_hole_through_count', 'measured': sum(1 for v in hole_through.values() if v), 'expected': 4, 'pass': sum(1 for v in hole_through.values() if v) == 4})
    for k, d in hole_dias.items():
        check(checks, f'base_hole_diameter_{k}', d, 10.0, 0.1)
    # base thickness at solid point x=45,y=0
    up = ray_hit_point_mm(tree, (45, 0, 6), (0, 0, 1))
    dn = ray_hit_point_mm(tree, (45, 0, 6), (0, 0, -1))
    if up and dn:
        detail['base_thickness_mm'] = round(up[2] - dn[2], 4)
        detail['base_bottom_z_mm'] = round(dn[2], 4)
        check(checks, 'base_thickness', round(up[2] - dn[2], 4), 12.0, 0.1)
        check(checks, 'base_bottom_z', round(dn[2], 4), 0.0, 0.1)
    # ribs present at x=31,z=30: rays from y=0 hit inner rib faces around +/-23
    rib_pos = ray_hit_point_mm(tree, (31, 0, 30), (0, 1, 0))
    rib_neg = ray_hit_point_mm(tree, (31, 0, 30), (0, -1, 0))
    detail['rib_probe_y+'] = rib_pos
    detail['rib_probe_y-'] = rib_neg
    rib_ok = bool(rib_pos and rib_neg and 22.5 <= rib_pos[1] <= 23.5 and -23.5 <= rib_neg[1] <= -22.5)
    checks.append({'name': 'ribs_present_at_x31_z30', 'measured': [rib_pos[1] if rib_pos else None, rib_neg[1] if rib_neg else None], 'expected': [23.0, -23.0], 'tolerance': 0.5, 'unit': 'mm', 'pass': rib_ok})
    # base outer vertical edge chamfer: nearest distance from sharp corner (50,30,z) to surface
    corner_dists = []
    for sx in (1, -1):
        for sy in (1, -1):
            p = Vector((sx * 50.0, sy * 30.0, 6.0)) / 1000.0
            loc, n, idx, d = tree.find_nearest(p)
            corner_dists.append(round(d * 1000.0, 4) if loc is not None else None)
    detail['base_corner_distance_to_surface_mm'] = corner_dists
    corner_ok = all(d is not None and 0.55 <= d <= 0.85 for d in corner_dists)
    checks.append({'name': 'base_outer_vertical_chamfer_1mm', 'measured': corner_dists, 'expected': 0.707, 'tolerance': 0.15, 'unit': 'mm', 'pass': corner_ok})
    bm.free()
    return {'checks': checks, 'detail': detail}


def validate_model(engine, key, glb_path):
    objs = import_glb(glb_path)
    metrics = [obj_metrics(o) for o in objs]
    checks = []
    entry = {'engine': engine, 'model': key, 'glb': os.path.relpath(glb_path, os.path.dirname(out_json)), 'object_count': len(objs), 'objects': metrics}
    if key == 'flange':
        checks.append({'name': 'single_part_count', 'measured': len(objs), 'expected': 1, 'pass': len(objs) == 1})
        if len(objs) == 1:
            m = metrics[0]
            check(checks, 'bbox_x', m['size_mm'][0], 100.0, 0.1)
            check(checks, 'bbox_y', m['size_mm'][1], 100.0, 0.1)
            check(checks, 'bbox_z', m['size_mm'][2], 12.0, 0.1)
            check(checks, 'center_x', m['center_mm'][0], 0.0, 0.1)
            check(checks, 'center_y', m['center_mm'][1], 0.0, 0.1)
            check(checks, 'center_z', m['center_mm'][2], 0.0, 0.1)
            probe = probe_flange(objs[0])
        else:
            probe = {'checks': [], 'detail': {}}
        entry['probe'] = probe
    elif key == 'gearshaft':
        checks.append({'name': 'part_count', 'measured': len(objs), 'expected': 3, 'pass': len(objs) == 3})
        names = sorted(o.name for o in objs)
        checks.append({'name': 'part_names', 'measured': names, 'expected': ['gear', 'ring', 'shaft'], 'pass': names == ['gear', 'ring', 'shaft']})
        by = {o.name: metrics[i] for i, o in enumerate(objs)}
        if all(n in by for n in ('shaft', 'gear', 'ring')):
            sm = by['shaft']; gm = by['gear']; rm = by['ring']
            check(checks, 'shaft_length_x', sm['size_mm'][0], 120.0, 0.1)
            check(checks, 'shaft_center_x', sm['center_mm'][0], 0.0, 0.1)
            check(checks, 'gear_width_x', gm['size_mm'][0], 12.0, 0.1)
            check(checks, 'gear_center_x', gm['center_mm'][0], 12.0, 0.1)
            check(checks, 'gear_center_y', gm['center_mm'][1], 0.0, 0.1)
            check(checks, 'gear_center_z', gm['center_mm'][2], 0.0, 0.1)
            check(checks, 'ring_width_x', rm['size_mm'][0], 4.0, 0.1)
            check(checks, 'ring_center_x', rm['center_mm'][0], 58.0, 0.1)
            check(checks, 'ring_outer_y', rm['size_mm'][1], 30.0, 0.1)
            check(checks, 'ring_outer_z', rm['size_mm'][2], 30.0, 0.1)
        probe = probe_gearshaft(objs)
        entry['probe'] = probe
    elif key == 'bearing_housing':
        checks.append({'name': 'single_part_count', 'measured': len(objs), 'expected': 1, 'pass': len(objs) == 1})
        if len(objs) == 1:
            m = metrics[0]
            check(checks, 'bbox_x', m['size_mm'][0], 100.0, 0.1)
            check(checks, 'bbox_y', m['size_mm'][1], 60.0, 0.1)
            check(checks, 'bbox_z_total_height', m['size_mm'][2], 65.0, 0.1)
            check(checks, 'bbox_z_min', m['bbox_min_mm'][2], 0.0, 0.1)
            check(checks, 'center_x', m['center_mm'][0], 0.0, 0.1)
            check(checks, 'center_y', m['center_mm'][1], 0.0, 0.1)
            probe = probe_bearing_housing(objs[0])
        else:
            probe = {'checks': [], 'detail': {}}
        entry['probe'] = probe
    else:
        probe = {'checks': [], 'detail': {}}
    entry['assembly_checks'] = checks
    entry['checks'] = checks + probe['checks']
    entry['passed'] = all(c.get('pass', False) for c in entry['checks'])
    entry['checks_total'] = len(entry['checks'])
    entry['checks_passed'] = sum(1 for c in entry['checks'] if c.get('pass', False))
    return entry


results = {'models_root': os.path.abspath(models_root), 'models': {}}
for key in ('flange', 'gearshaft', 'bearing_housing'):
    for engine in ('sculta', 'blender'):
        glb = os.path.join(models_root, engine, key + '.glb')
        if not os.path.exists(glb):
            results['models'][f'{engine}:{key}'] = {'error': 'missing glb', 'glb': glb, 'passed': False}
            continue
        try:
            results['models'][f'{engine}:{key}'] = validate_model(engine, key, glb)
        except Exception as e:
            import traceback
            results['models'][f'{engine}:{key}'] = {'error': str(e), 'traceback': traceback.format_exc(), 'passed': False}

os.makedirs(os.path.dirname(out_json), exist_ok=True)
with open(out_json, 'w', encoding='utf-8') as f:
    json.dump(results, f, indent=2)
print('GEOMETRY_VALIDATION_DONE', out_json)
for k, v in results['models'].items():
    print(f"{k}: passed={v.get('passed')} checks={v.get('checks_passed')}/{v.get('checks_total')} error={v.get('error', '')}")
