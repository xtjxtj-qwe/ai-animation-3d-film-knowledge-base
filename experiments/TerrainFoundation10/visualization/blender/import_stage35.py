# Stage35 Blender importer (WP-05).
# Reads the unified stage35-visualization-v1 payload (same file consumed by Three.js viewer),
# builds true-scale geometry (bed + independent sand layer + erosion/deposition + profile +
# wind + centroid), keyframes per-frame visibility, renders with Cycles and saves a .blend.
#
# Run:
#   blender --background --factory-startup --python import_stage35.py -- \
#     --payload <payload.json> --blend <out.blend> --report <report.json> \
#     --render-dir <dir> --frame 6 --samples 48 --device GPU
import bpy
import bmesh
import json
import math
import os
import sys
import time
import hashlib
import argparse
from mathutils import Vector

EXPECTED_SCHEMA = 'stage35-visualization-v1'


def parse_args():
    argv = sys.argv
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--payload', required=True)
    p.add_argument('--blend', required=True)
    p.add_argument('--report', required=True)
    p.add_argument('--render-dir', default='')
    p.add_argument('--frame', type=int, default=-1)
    p.add_argument('--samples', type=int, default=48)
    p.add_argument('--res-x', type=int, default=1280)
    p.add_argument('--res-y', type=int, default=720)
    p.add_argument('--device', default='AUTO', choices=['AUTO', 'CPU', 'GPU'])
    p.add_argument('--no-render', action='store_true')
    return p.parse_args(args)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def make_material(name, color, roughness=0.85, metallic=0.0, emission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
        out = nt.nodes.get('Material Output') or nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(bsdf.outputs[0], out.inputs[0])
    bsdf.inputs['Base Color'].default_value = (color[0], color[1], color[2], 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if emission > 0:
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (color[0], color[1], color[2], 1.0)
            bsdf.inputs['Emission Strength'].default_value = emission
    return mat


def new_collection(name, parent):
    coll = bpy.data.collections.new(name)
    parent.children.link(coll)
    return coll


def create_mesh_obj(name, coll, verts, faces=None, mat=None, props=None, edges=None):
    mesh = bpy.data.meshes.new(name + '_mesh')
    mesh.from_pydata(verts, edges or [], faces or [])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    if props:
        for k, v in props.items():
            obj[k] = v
    return obj


def create_arrow_obj(name, coll, origin, direction, length, mat, props=None):
    bm = bmesh.new()
    shaft_len = length * 0.68
    head_len = length * 0.32
    shaft = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12, radius1=0.9, radius2=0.9, depth=shaft_len)
    for v in shaft['verts']:
        v.co.z += shaft_len / 2.0
    head = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=3.2, radius2=0.0, depth=head_len)
    for v in head['verts']:
        v.co.z += shaft_len + head_len / 2.0
    d = Vector(direction).normalized()
    rot = d.to_track_quat('Z', 'Y')
    o = Vector(origin)
    for v in bm.verts:
        v.co = o + rot @ v.co
    mesh = bpy.data.meshes.new(name + '_mesh')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    obj.data.materials.append(mat)
    if props:
        for k, v in props.items():
            obj[k] = v
    return obj


def create_sphere_obj(name, coll, center, radius, mat, props=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=radius)
    c = Vector(center)
    for v in bm.verts:
        v.co += c
    mesh = bpy.data.meshes.new(name + '_mesh')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    obj.data.materials.append(mat)
    if props:
        for k, v in props.items():
            obj[k] = v
    return obj


def create_curve_obj(name, coll, points, mat, bevel=0.35, props=None):
    cu = bpy.data.curves.new(name + '_curve', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    sp = cu.splines.new('POLY')
    sp.points.add(len(points) - 1)
    for pt, co in zip(sp.points, points):
        pt.co = (co[0], co[1], co[2], 1.0)
    obj = bpy.data.objects.new(name, cu)
    coll.objects.link(obj)
    obj.data.materials.append(mat)
    if props:
        for k, v in props.items():
            obj[k] = v
    return obj


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def build_grid_faces(W, H):
    faces = []
    for j in range(H - 1):
        for i in range(W - 1):
            a = j * W + i
            faces.append((a, a + 1, a + W + 1, a + W))
    return faces


def build_stage32(payload, scene, root_coll, mats):
    g = payload['geometry']
    W, H = g['width'], g['height']
    dx, dy = g['dx_m'], g['dy_m']
    ox, oy = g['origin']['x_m'], g['origin']['y_m']
    xs = [ox + i * dx for i in range(W)]
    ys = [oy + j * dy for j in range(H)]
    faces = build_grid_faces(W, H)
    frames = payload['frames']
    nframes = len(frames)
    profile_j = H // 2
    all_frame_colls = []
    frame_info = []
    max_surf_all = -1e30
    min_surf_all = 1e30

    for k, f in enumerate(frames):
        ch = f['channels']
        bed = ch['bed_elevation_m']
        sand = ch['sand_thickness_m']
        surf = ch['surface_elevation_m']
        ero = ch['erosion_m']
        dep = ch['deposition_m']
        max_surf = max(surf)
        min_surf = min(surf)
        max_surf_all = max(max_surf_all, max_surf)
        min_surf_all = min(min_surf_all, min_surf)
        coll = new_collection('Frame_%02d_step_%s' % (k, f.get('source_step')), root_coll)
        all_frame_colls.append(coll)

        bed_verts = [(xs[i], ys[j], bed[j * W + i]) for j in range(H) for i in range(W)]
        bed_obj = create_mesh_obj('Bed_%02d' % k, coll, bed_verts, faces, mats['bed'], {
            'frame_index': k, 'source_step': int(f.get('source_step') or 0), 'channel': 'bed_elevation_m',
            'vertex_count_expected': W * H, 'truth': 'PHYSICS',
        })

        sand_verts = [(xs[i], ys[j], surf[j * W + i]) for j in range(H) for i in range(W)]
        # Sand layer is independent geometry: only cells with positive sand thickness get faces, so
        # zero-thickness cells do not z-fight with the bed mesh (all 400 vertices are still present).
        sand_faces = []
        for j in range(H - 1):
            for i in range(W - 1):
                a = j * W + i
                if min(sand[a], sand[a + 1], sand[a + W], sand[a + W + 1]) > 1e-12:
                    sand_faces.append((a, a + 1, a + W + 1, a + W))
        sand_obj = create_mesh_obj('Sand_%02d' % k, coll, sand_verts, sand_faces, mats['sand'], {
            'frame_index': k, 'source_step': int(f.get('source_step') or 0), 'channel': 'surface_elevation_m = bed + sand',
            'vertex_count_expected': W * H, 'sand_face_count': len(sand_faces), 'truth': 'PHYSICS(sand)+DERIVED(surface)', 'max_sand_thickness_m': max(sand),
        })

        # Erosion / deposition: one quad per nonzero cell at the true surface elevation + small offset.
        def make_diff_obj(vals, obj_name, mat, kind):
            verts, quads = [], []
            sx, sy = dx * 0.45 / 2.0, dy * 0.45 / 2.0
            count = 0
            for j in range(H):
                for i in range(W):
                    idx = j * W + i
                    if vals[idx] > 0:
                        cx, cy, cz = xs[i], ys[j], surf[idx] + 0.16
                        b = len(verts)
                        verts.extend([
                            (cx - sx, cy - sy, cz), (cx + sx, cy - sy, cz),
                            (cx + sx, cy + sy, cz), (cx - sx, cy + sy, cz),
                        ])
                        quads.append((b, b + 1, b + 2, b + 3))
                        count += 1
            obj = create_mesh_obj(obj_name, coll, verts, quads, mat, {
                'frame_index': k, 'channel': kind, 'cell_count': count,
                'max_value_m': max(vals) if vals else 0.0, 'sum_value_m': sum(vals),
                'vertex_count_expected': count * 4,
            })
            return obj, count, max(vals) if vals else 0.0, sum(vals)

        ero_obj, ero_count, ero_max, ero_sum = make_diff_obj(ero, 'Erosion_%02d' % k, mats['erosion'], 'erosion_m')
        dep_obj, dep_count, dep_max, dep_sum = make_diff_obj(dep, 'Deposition_%02d' % k, mats['deposition'], 'deposition_m')

        # Profile along j = H//2 from real surface_elevation_m (mesh vertices + renderable curve).
        prof_verts = [(xs[i], ys[profile_j], surf[profile_j * W + i] + 0.45) for i in range(W)]
        prof_obj = create_mesh_obj('Profile_%02d' % k, coll, prof_verts, None, mats['profile'], {
            'frame_index': k, 'profile_j': profile_j, 'profile_y_m': ys[profile_j], 'channel': 'surface_elevation_m',
            'point_count': W,
        }, edges=[(i, i + 1) for i in range(W - 1)])
        prof_curve = create_curve_obj('ProfileCurve_%02d' % k, coll, prof_verts, mats['profile'], 0.35)

        # Wind arrow from real wind_toward_deg (Blender XY plane, Z up).
        toward = float(ch['wind_toward_deg'])
        rad = math.radians(toward)
        wind_dir = (math.sin(rad), math.cos(rad), 0.0)
        wind_origin = (xs[0] + 0.06 * (xs[-1] - xs[0]), ys[0] + 0.08 * (ys[-1] - ys[0]), max_surf + 14.0)
        wind_obj = create_arrow_obj('Wind_%02d' % k, coll, wind_origin, wind_dir, 60.0, mats['wind'], {
            'frame_index': k, 'wind_from_deg': float(ch['wind_from_deg']), 'wind_toward_deg': toward,
            'dir_x': wind_dir[0], 'dir_y': wind_dir[1], 'dir_z': wind_dir[2],
        })

        # Centroid marker.
        cx, cy = float(ch['centroid_x_m']), float(ch['centroid_y_m'])
        cent_obj = create_sphere_obj('Centroid_%02d' % k, coll, (cx, cy, max_surf + 4.0), 3.5, mats['centroid'], {
            'frame_index': k, 'centroid_x_m': cx, 'centroid_y_m': cy,
        })

        # Ledger empty with provenance and per-frame ledger snapshot.
        ledger = f.get('ledger_snapshot')
        led_obj = bpy.data.objects.new('Ledger_%02d' % k, None)
        coll.objects.link(led_obj)
        led_obj['frame_index'] = k
        led_obj['physical_time_s'] = float(f['physical_time_s'])
        led_obj['animation_time_s'] = float(f['animation_time_s'])
        led_obj['source_step'] = int(f.get('source_step') or 0)
        led_obj['interpolated'] = bool(f['interpolated'])
        led_obj['payload_hash'] = payload['provenance']['payload_hash']
        led_obj['source_hash'] = payload['source']['source_data_hash']
        led_obj['truth_label'] = payload['authenticity']['truth_label']
        led_obj['ledger_json'] = json.dumps(ledger, sort_keys=True)

        frame_info.append({
            'frame_index': k,
            'source_step': f.get('source_step'),
            'physical_time_s': f['physical_time_s'],
            'animation_time_s': f['animation_time_s'],
            'interpolated': f['interpolated'],
            'collection': coll.name,
            'objects': sorted(o.name for o in coll.objects),
            'bed_vertices': len(bed_obj.data.vertices),
            'sand_vertices': len(sand_obj.data.vertices),
            'bed_faces': len(bed_obj.data.polygons),
            'sand_faces': len(sand_obj.data.polygons),
            'sand_face_count': len(sand_faces),
            'erosion_cells': ero_count,
            'erosion_vertices': len(ero_obj.data.vertices),
            'erosion_max_m': ero_max,
            'erosion_sum_m': ero_sum,
            'deposition_cells': dep_count,
            'deposition_vertices': len(dep_obj.data.vertices),
            'deposition_max_m': dep_max,
            'deposition_sum_m': dep_sum,
            'profile_points': len(prof_obj.data.vertices),
            'profile_first': list(prof_verts[0]),
            'profile_last': list(prof_verts[-1]),
            'wind_from_deg': float(ch['wind_from_deg']),
            'wind_toward_deg': toward,
            'wind_dir': list(wind_dir),
            'centroid': [cx, cy],
            'max_sand_thickness_m': max(sand),
            'max_surface_m': max_surf,
            'min_surface_m': min_surf,
            'ledger_snapshot': ledger,
        })

    return {
        'layout': 'cell_centered_stage32',
        'width': W, 'height': H, 'dx_m': dx, 'dy_m': dy,
        'x_range': [xs[0], xs[-1]], 'y_range': [ys[0], ys[-1]],
        'height_range': [min_surf_all, max_surf_all],
        'frames': frame_info,
        'frame_collections': [c.name for c in all_frame_colls],
        'profile_j': profile_j,
        'profile_y_m': ys[profile_j],
        'stage_bounds': {'x': [xs[0], xs[-1]], 'y': [ys[0], ys[-1]], 'z': [min_surf_all, max_surf_all]},
    }


def build_generic(payload, scene, root_coll, mats):
    """Minimal importer for Stage29/31/33/34 payloads (single/first frame)."""
    g = payload['geometry']
    layout = g['grid_layout']
    frames = payload['frames']
    info = {'layout': layout, 'frames': []}
    if payload['status'] == 'research_only' or not frames:
        info['note'] = 'research_only payload: no geometry created'
        return info
    # Create one collection per frame with a single surface object (kept simple; WP-05 primary case is stage32).
    for k, f in enumerate(frames):
        coll = new_collection('Frame_%02d' % k, root_coll)
        ch = f['channels']
        if layout in ('cell_centered', 'grid_nodes'):
            W, H = g['width'], g['height']
            xs = g.get('x_coordinates_m') or [g['origin']['x_m'] + i * g['dx_m'] for i in range(W)]
            ys = g.get('y_coordinates_m') or [g['origin']['y_m'] + j * g['dy_m'] for j in range(H)]
            if 'surface_elevation_m' in ch:
                hts = ch['surface_elevation_m']
            elif 'elevation_after_m' in ch:
                hts = ch['elevation_after_m']
            elif 'elevation_m' in ch:
                hts = ch['elevation_m']
            else:
                hts = None
            if hts is None:
                continue
            verts = [(xs[i], ys[j], hts[j * W + i]) for j in range(H) for i in range(W)]
            obj = create_mesh_obj('Surface_%02d' % k, coll, verts, build_grid_faces(W, H), mats['sand'], {
                'frame_index': k, 'channel': 'elevation', 'payload_hash': payload['provenance']['payload_hash'],
            })
            info['frames'].append({'frame_index': k, 'object': obj.name, 'vertices': len(obj.data.vertices)})
        elif layout == '1d_profile':
            n = g['width']
            xs = [g['origin']['x_m'] + i * g['dx_m'] for i in range(n)]
            zb = ch['z_b']; s = ch['s']
            verts = []
            for i in range(n):
                verts.append((xs[i], 0.0, zb[i]))
                verts.append((xs[i], 0.0, s[i]))
            faces = [(i * 2, i * 2 + 1, (i + 1) * 2 + 1, (i + 1) * 2) for i in range(n - 1)]
            obj = create_mesh_obj('ProfileCurtain_%02d' % k, coll, verts, faces, mats['sand'], {
                'frame_index': k, 'channel': 'z_b/s', 'payload_hash': payload['provenance']['payload_hash'],
            })
            info['frames'].append({'frame_index': k, 'object': obj.name, 'vertices': len(obj.data.vertices)})
        elif layout == '1d_shoreline':
            n = g['width']; dy = g['dx_m']; y0 = g['origin']['x_m']
            xs = ch['shoreline_xs_m']
            verts = [(-xs[i], y0 + i * dy, 0.0) for i in range(n)]
            obj = create_mesh_obj('Shoreline_%02d' % k, coll, verts, None, mats['profile'], {
                'frame_index': k, 'channel': 'shoreline_xs_m', 'payload_hash': payload['provenance']['payload_hash'],
            }, edges=[(i, i + 1) for i in range(n - 1)])
            info['frames'].append({'frame_index': k, 'object': obj.name, 'vertices': len(obj.data.vertices)})
    return info


def keyframe_visibility(scene, root_coll, nframes):
    # Each frame collection is visible only at its matching timeline frame (0..nframes-1).
    for k in range(nframes):
        coll = None
        for c in root_coll.children:
            if c.name.startswith('Frame_%02d' % k):
                coll = c
                break
        if coll is None:
            continue
        for obj in coll.objects:
            for f in range(nframes):
                hidden = (f != k)
                obj.hide_render = hidden
                obj.hide_viewport = hidden
                obj.keyframe_insert(data_path='hide_render', frame=f)
                obj.keyframe_insert(data_path='hide_viewport', frame=f)
    # Timeline markers.
    for k in range(nframes):
        marker = scene.timeline_markers.new('f%d' % k, frame=k)
        marker.name = 'f%d' % k


def configure_cycles(scene, args, render_dir):
    info = {}
    try:
        bpy.ops.preferences.addon_enable(module='cycles')
    except Exception as e:
        info['addon_enable_note'] = str(e)
    scene.render.engine = 'CYCLES'
    info['engine'] = scene.render.engine
    prefs = bpy.context.preferences.addons['cycles'].preferences
    device_mode = args.device
    chosen = 'CPU'
    device_names = []
    if device_mode in ('AUTO', 'GPU'):
        try:
            prefs.compute_device_type = 'CUDA'
            prefs.get_devices()
            gpu_devices = [d for d in prefs.devices if d.type == 'CUDA']
            if gpu_devices:
                for d in prefs.devices:
                    d.use = (d.type == 'CUDA')
                scene.cycles.device = 'GPU'
                chosen = 'GPU'
                device_names = [d.name for d in gpu_devices]
        except Exception as e:
            info['gpu_probe_error'] = str(e)
    if chosen == 'CPU' or device_mode == 'CPU':
        scene.cycles.device = 'CPU'
        chosen = 'CPU'
        try:
            prefs.get_devices()
            device_names = [d.name for d in prefs.devices if d.type == 'CPU']
        except Exception:
            pass
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e:
        info['denoiser_note'] = str(e)
    try:
        scene.cycles.max_bounces = 6
        scene.cycles.diffuse_bounces = 3
        scene.cycles.glossy_bounces = 2
        scene.cycles.transmission_bounces = 2
    except Exception:
        pass
    scene.render.resolution_x = args.res_x
    scene.render.resolution_y = args.res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        try:
            scene.view_settings.view_transform = 'Filmic'
        except Exception:
            pass
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    info.update({
        'device_mode_requested': device_mode,
        'device_used': chosen,
        'device_names': device_names,
        'compute_device_type': getattr(prefs, 'compute_device_type', None),
        'samples': scene.cycles.samples,
        'denoising': scene.cycles.use_denoising,
        'denoiser': getattr(scene.cycles, 'denoiser', None),
        'resolution': [args.res_x, args.res_y],
        'view_transform': scene.view_settings.view_transform,
        'look': scene.view_settings.look,
        'exposure': scene.view_settings.exposure,
        'gamma': scene.view_settings.gamma,
        'cycles_addon_version': getattr(bpy.context.preferences.addons['cycles'].module, 'bl_info', {}).get('version') if hasattr(bpy.context.preferences.addons['cycles'].module, 'bl_info') else None,
    })
    return info


def setup_scene_lighting_camera(scene, bounds, centroid, profile_y):
    # World
    world = bpy.data.worlds.new('Stage35World') if not scene.world else scene.world
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0.02, 0.04, 0.07, 1.0)
        bg.inputs[1].default_value = 0.5

    # Lights
    cx = (bounds['x'][0] + bounds['x'][1]) / 2
    cy = (bounds['y'][0] + bounds['y'][1]) / 2
    sun_data = bpy.data.lights.new('Sun_Key', 'SUN')
    sun_data.energy = 4.0
    sun_data.angle = math.radians(3.0)
    sun = bpy.data.objects.new('Sun_Key', sun_data)
    scene.collection.objects.link(sun)
    sun.location = (300, -200, 500)
    look_at(sun, (cx, cy, bounds['z'][0]))

    area_data = bpy.data.lights.new('Area_Fill', 'AREA')
    area_data.energy = 80000.0
    area_data.size = 300.0
    area = bpy.data.objects.new('Area_Fill', area_data)
    scene.collection.objects.link(area)
    area.location = (cx - 160, cy - 80, bounds['z'][1] + 260)
    look_at(area, (cx, cy, bounds['z'][0]))

    # Camera
    cam_data = bpy.data.cameras.new('Stage35_Camera')
    cam_data.lens = 35.0
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.5
    cam_data.clip_end = 100000.0
    cam_data.dof.use_dof = True
    cam_data.dof.aperture_fstop = 5.6
    cam = bpy.data.objects.new('Stage35_Camera', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (cx + 300.0, bounds['y'][0] - 190.0, bounds['z'][1] + 250.0)
    look_at(cam, (cx, cy, (bounds['z'][0] + bounds['z'][1]) / 2))
    # DOF focus on centroid marker distance
    cam_data.dof.focus_distance = (Vector((centroid[0], centroid[1], bounds['z'][1])) - cam.location).length
    scene.camera = cam

    # Ground-less dark plane far below for shadow catching? Keep true geometry only (no fake terrain).
    return cam


def main():
    args = parse_args()
    payload_path = os.path.abspath(args.payload)
    with open(payload_path, 'r', encoding='utf-8') as f:
        payload = json.load(f)
    assert payload.get('schema_version') == EXPECTED_SCHEMA, 'payload schema_version mismatch'
    assert payload.get('status') in ('available', 'research_only'), 'payload status invalid'
    os.makedirs(os.path.dirname(os.path.abspath(args.blend)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(args.report)), exist_ok=True)
    render_dir = os.path.abspath(args.render_dir) if args.render_dir else os.path.dirname(os.path.abspath(args.blend))
    os.makedirs(render_dir, exist_ok=True)

    t0 = time.time()
    # Clear default scene objects.
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for coll in list(bpy.data.collections):
        bpy.data.collections.remove(coll)
    scene = bpy.context.scene
    scene.name = 'Stage35_Scene'
    try:
        bpy.context.preferences.edit.keyframe_new_interpolation_type = 'CONSTANT'
    except Exception:
        pass
    scene.frame_start = 0
    nframes = max(1, len(payload['frames']))
    scene.frame_end = nframes - 1
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    root_coll = new_collection('Stage35_Payload', scene.collection)
    mats = {
        'bed': make_material('Mat_Bed', (0.44, 0.35, 0.26), 0.95),
        'sand': make_material('Mat_Sand', (0.78, 0.62, 0.36), 0.82),
        'erosion': make_material('Mat_Erosion', (0.85, 0.18, 0.12), 0.7, emission=0.4),
        'deposition': make_material('Mat_Deposition', (0.16, 0.65, 0.42), 0.7, emission=0.4),
        'profile': make_material('Mat_Profile', (1.0, 0.78, 0.25), 0.5, emission=1.2),
        'wind': make_material('Mat_Wind', (0.35, 0.75, 0.95), 0.5, emission=0.8),
        'centroid': make_material('Mat_Centroid', (1.0, 0.82, 0.25), 0.4, emission=1.5),
    }

    if payload['process_id'] == 'stage32' and payload['status'] == 'available':
        geom_info = build_stage32(payload, scene, root_coll, mats)
        bounds = geom_info['stage_bounds']
        last_frame = payload['frames'][-1]
        centroid = [float(last_frame['channels']['centroid_x_m']), float(last_frame['channels']['centroid_y_m'])]
        profile_y = geom_info['profile_y_m']
    else:
        geom_info = build_generic(payload, scene, root_coll, mats)
        g = payload['geometry']
        ex = g['horizontal_extent_m']['x']; ey = g['horizontal_extent_m']['y']
        zmin = g['vertical_extent_m']['min']; zmax = g['vertical_extent_m']['max']
        bounds = {'x': [g['origin']['x_m'], g['origin']['x_m'] + ex], 'y': [g['origin']['y_m'], g['origin']['y_m'] + ey], 'z': [zmin, zmax]}
        centroid = [bounds['x'][0] + ex / 2, bounds['y'][0] + ey / 2]
        profile_y = bounds['y'][0] + ey / 2

    keyframe_visibility(scene, root_coll, nframes)
    cam = setup_scene_lighting_camera(scene, bounds, centroid, profile_y)
    cycles_info = configure_cycles(scene, args, render_dir)

    # Scene-level provenance properties.
    scene['stage35_schema'] = payload['schema_version']
    scene['stage35_process_id'] = payload['process_id']
    scene['stage35_payload_hash'] = payload['provenance']['payload_hash']
    scene['stage35_source_hash'] = payload['source']['source_data_hash']
    scene['stage35_truth_label'] = payload['authenticity']['truth_label']
    scene['stage35_display_scale'] = 1.0
    scene['stage35_vertical_exaggeration'] = float(payload['geometry']['vertical_exaggeration'])
    scene['stage35_coordinate_mapping'] = 'Blender (X,Y,Z) = Three.js (x, z, y): X=x_m, Y=y_m, Z=elevation_m'

    # Determine render frames: requested frame + first frame (for visibility / batch evidence).
    render_frames = []
    if not args.no_render:
        if args.frame >= 0:
            render_frames = [args.frame]
        else:
            render_frames = [nframes - 1]
        if nframes > 1 and 0 not in render_frames:
            render_frames.append(0)
    renders = []
    for rf in render_frames:
        scene.frame_set(rf)
        bpy.context.view_layer.update()
        out_png = os.path.join(render_dir, 'cycles_%s_frame%02d.png' % (payload['process_id'], rf))
        scene.render.filepath = out_png
        t_render = time.time()
        bpy.ops.render.render(write_still=True)
        elapsed = time.time() - t_render
        renders.append({
            'frame': rf,
            'png': out_png,
            'png_sha256': sha256_file(out_png) if os.path.exists(out_png) else None,
            'png_bytes': os.path.getsize(out_png) if os.path.exists(out_png) else 0,
            'render_seconds': round(elapsed, 3),
        })

    # Set active frame to requested/last frame and save .blend.
    active_frame = args.frame if args.frame >= 0 else nframes - 1
    scene.frame_set(active_frame)
    bpy.context.view_layer.update()
    blend_path = os.path.abspath(args.blend)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    # Per-frame visibility evaluation after save/reopen-like state.
    visibility = []
    for f in range(nframes):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        visible = []
        for coll in root_coll.children:
            for obj in coll.objects:
                if not obj.hide_render and not obj.hide_viewport:
                    visible.append(obj.name)
        visibility.append({'frame': f, 'visible_objects': sorted(visible), 'visible_count': len(visible)})

    report = {
        'schema': 'stage35-blender-import-report-v1',
        'generated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'blender_version': bpy.app.version_string,
        'blender_build': bpy.app.build_commit_timestamp and str(bpy.app.build_commit_timestamp) or None,
        'payload_path': payload_path,
        'payload_file_sha256': sha256_file(payload_path),
        'payload_hash': payload['provenance']['payload_hash'],
        'source_hash': payload['source']['source_data_hash'],
        'process_id': payload['process_id'],
        'status': payload['status'],
        'truth_label': payload['authenticity']['truth_label'],
        'coordinate_mapping': 'Blender (X,Y,Z) = Three.js (x, z, y): X=x_m, Y=y_m, Z=elevation_m; Z-up in Blender',
        'display_scale': 1.0,
        'vertical_exaggeration': payload['geometry']['vertical_exaggeration'],
        'scene': {
            'name': scene.name,
            'frame_start': scene.frame_start,
            'frame_end': scene.frame_end,
            'active_frame': active_frame,
            'timeline_markers': [{'name': m.name, 'frame': m.frame} for m in scene.timeline_markers],
            'unit_system': scene.unit_settings.system,
            'scale_length': scene.unit_settings.scale_length,
            'camera': {'name': cam.name, 'lens_mm': cam.data.lens, 'location': list(cam.location), 'dof_use': cam.data.dof.use_dof, 'focus_distance': cam.data.dof.focus_distance, 'aperture_fstop': cam.data.dof.aperture_fstop},
            'materials': sorted(m.name for m in bpy.data.materials),
        },
        'cycles': cycles_info,
        'renders': renders,
        'geometry': geom_info,
        'visibility': visibility,
        'blend_path': blend_path,
        'blend_sha256': sha256_file(blend_path) if os.path.exists(blend_path) else None,
        'blend_bytes': os.path.getsize(blend_path) if os.path.exists(blend_path) else 0,
        'elapsed_seconds': round(time.time() - t0, 3),
        'note': 'Read-only import from stage35-visualization-v1 payload. No solver run. Geometry at true SI scale (vertical_exaggeration from payload, 1 for stage32).',
    }
    with open(args.report, 'w', encoding='utf-8') as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
    print('STAGE35_BLENDER_IMPORT_OK', json.dumps({'blend': blend_path, 'renders': len(renders), 'frames': nframes, 'device': cycles_info.get('device_used'), 'samples': cycles_info.get('samples')}))


if __name__ == '__main__':
    main()
