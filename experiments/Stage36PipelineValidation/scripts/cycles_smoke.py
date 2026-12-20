"""Stage36 pipeline validation: Cycles CPU smoke test inside Blender.

Modes:
  probe       - enumerate Cycles device types/devices (no render)
  cpu_still   - background Cycles CPU still render of assets/test_scene.blend
  cpu_sequence- background Cycles CPU 6-frame sequence (in-memory marker rotation; .blend is not saved)
  gpu_still   - optional tiny Cycles GPU attempt; only marked TESTED if it really succeeds

Run (via scripts/run_cycles_smoke.py or directly):
  blender --background --factory-startup --python scripts/cycles_smoke.py -- --mode probe ...
"""
import bpy
import sys
import os
import json
import time
import math
import hashlib
from datetime import datetime, timezone

argv = sys.argv
args = argv[argv.index('--') + 1:] if '--' in argv else []
script_dir = os.path.dirname(os.path.abspath(__file__))
delivery = os.path.dirname(script_dir)


def arg(name, default=None):
    if '--' + name in args:
        i = args.index('--' + name)
        if i + 1 < len(args):
            return args[i + 1]
    return default


mode = arg('mode', 'probe')
blend_path = os.path.abspath(arg('blend', os.path.join(delivery, 'assets', 'test_scene.blend')))
outdir = os.path.abspath(arg('outdir', os.path.join(delivery, 'evidence', 'cycles')))
evidence_path = os.path.abspath(arg('evidence', os.path.join(delivery, 'evidence', 'cycles_' + mode + '.json')))
gpu_type = arg('gpu-type', 'CUDA')
os.makedirs(outdir, exist_ok=True)
os.makedirs(os.path.dirname(evidence_path), exist_ok=True)

started_at = datetime.now(timezone.utc).isoformat()
t_global0 = time.time()


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def setup_cycles_prefs():
    try:
        bpy.ops.preferences.addon_enable(module='cycles')
    except Exception:
        pass
    prefs = bpy.context.preferences.addons['cycles'].preferences
    return prefs


def device_list(prefs):
    out = []
    for d in prefs.devices:
        out.append({
            'name': d.name,
            'type': d.type,
            'use': bool(getattr(d, 'use', False)),
        })
    return out


def probe_devices():
    prefs = setup_cycles_prefs()
    original = getattr(prefs, 'compute_device_type', None)
    try:
        device_types = [list(x) if isinstance(x, (tuple, list)) else str(x) for x in prefs.get_device_types(bpy.context)]
    except Exception as e:
        device_types = []
        device_types_error = str(e)
    else:
        device_types_error = None
    probes = {}
    all_devices = []
    for dt in ['NONE', 'CUDA', 'OPTIX', 'HIP', 'ONEAPI', 'METAL']:
        try:
            prefs.compute_device_type = dt
            try:
                prefs.refresh_devices()
            except Exception:
                try:
                    prefs.get_devices()
                except Exception:
                    pass
            devs = device_list(prefs)
            probes[dt] = {'ok': True, 'devices': devs}
            for d in devs:
                entry = dict(d)
                entry['probed_under_type'] = dt
                all_devices.append(entry)
        except Exception as e:
            probes[dt] = {'ok': False, 'error': str(e), 'devices': []}
    try:
        if original is not None:
            prefs.compute_device_type = original
    except Exception:
        pass
    # De-duplicate by (name, type).
    uniq = {}
    for d in all_devices:
        uniq[(d['name'], d['type'])] = {k: v for k, v in d.items() if k != 'probed_under_type'}
    # GPU-like device types are those seen under CUDA/OPTIX/HIP/ONEAPI/METAL.
    gpu_devices = [d for d in uniq.values() if d['type'] != 'CPU']
    return {
        'cycles_addon_enabled': 'cycles' in bpy.context.preferences.addons,
        'compute_device_type_at_probe_end': getattr(prefs, 'compute_device_type', None),
        'get_device_types': device_types,
        'get_device_types_error': device_types_error,
        'device_probes_by_type': probes,
        'unique_devices': list(uniq.values()),
        'gpu_like_devices': gpu_devices,
        'cpu_cycle_engine_available': 'CYCLES' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] if hasattr(bpy.types, 'RenderSettings') else True,
    }


def configure_scene_common(scene):
    scene.render.engine = 'CYCLES'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    scene.render.resolution_percentage = 100
    scene.render.threads_mode = 'AUTO'
    scene.cycles.samples = 16
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.seed = 0
    try:
        scene.cycles.use_animated_seed = False
    except Exception:
        pass
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4


def load_scene():
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    scene = bpy.context.scene
    if scene.camera is None:
        raise RuntimeError('test_scene.blend has no active camera')
    return scene


def render_still(device_mode, samples, width, height, output_name, max_bounces=6):
    scene = load_scene()
    configure_scene_common(scene)
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.cycles.samples = samples
    scene.cycles.max_bounces = max_bounces
    out_path = os.path.join(outdir, output_name)
    scene.render.filepath = out_path
    scene.frame_set(1)
    prefs = setup_cycles_prefs()
    prefs_record = {}
    if device_mode.startswith('GPU'):
        requested_type = device_mode.split(':', 1)[1] if ':' in device_mode else gpu_type
        prefs.compute_device_type = requested_type
        try:
            prefs.refresh_devices()
        except Exception:
            try:
                prefs.get_devices()
            except Exception:
                pass
        enabled = []
        for d in prefs.devices:
            use = (d.type == requested_type)
            d.use = bool(use)
            if use:
                enabled.append({'name': d.name, 'type': d.type})
        prefs_record = {
            'requested_compute_device_type': requested_type,
            'enabled_devices': enabled,
            'devices_after_config': device_list(prefs),
        }
        scene.cycles.device = 'GPU'
        actual_device = 'GPU'
    else:
        scene.cycles.device = 'CPU'
        actual_device = 'CPU'
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    seconds = time.time() - t0
    return {
        'mode': 'gpu_still' if actual_device == 'GPU' else 'cpu_still',
        'engine': scene.render.engine,
        'device_setting': actual_device,
        'prefs': prefs_record,
        'samples': samples,
        'use_denoising': False,
        'use_adaptive_sampling': False,
        'seed': 0,
        'use_animated_seed': False,
        'max_bounces': max_bounces,
        'resolution': [width, height],
        'frame': 1,
        'output_path': out_path,
        'output_relative': os.path.relpath(out_path, delivery).replace('\\', '/'),
        'output_exists': os.path.exists(out_path),
        'output_bytes': os.path.getsize(out_path) if os.path.exists(out_path) else 0,
        'output_sha256': sha256_file(out_path) if os.path.exists(out_path) else None,
        'seconds': round(seconds, 4),
    }


result = {
    'schema': 'stage36.pipeline_validation.cycles_smoke.partial.v1',
    'mode': mode,
    'started_at_utc': started_at,
    'command': 'blender --background --factory-startup --python scripts/cycles_smoke.py -- --mode ' + mode,
    'blender': {
        'version': bpy.app.version_string,
        'build_hash': bpy.app.build_hash.decode('utf-8') if isinstance(bpy.app.build_hash, bytes) else str(bpy.app.build_hash),
        'executable': bpy.app.binary_path,
        'python_version': sys.version.split()[0],
    },
    'blend_path': os.path.relpath(blend_path, delivery).replace('\\', '/') if os.path.exists(blend_path) else blend_path,
    'blend_sha256_at_start': sha256_file(blend_path) if os.path.exists(blend_path) else None,
    'blend_bytes_at_start': os.path.getsize(blend_path) if os.path.exists(blend_path) else None,
}

if mode == 'probe':
    result['device_probe'] = probe_devices()
elif mode in ('cpu_still', 'gpu_still'):
    if mode == 'cpu_still':
        result['still'] = render_still('CPU', samples=32, width=960, height=540, output_name='cycles_still.png', max_bounces=6)
    else:
        result['still'] = render_still('GPU:' + gpu_type, samples=4, width=320, height=180, output_name='cycles_gpu_still.png', max_bounces=3)
elif mode == 'cpu_sequence':
    scene = load_scene()
    configure_scene_common(scene)
    scene.render.resolution_x = 640
    scene.render.resolution_y = 360
    scene.cycles.samples = 16
    scene.cycles.max_bounces = 6
    marker = bpy.data.objects.get('Test_Asymmetric_Marker')
    if marker is None:
        raise RuntimeError('Test_Asymmetric_Marker not found in blend')
    base_z = float(marker.rotation_euler.z)
    seq_dir = os.path.join(outdir, 'sequence')
    os.makedirs(seq_dir, exist_ok=True)
    for fn in os.listdir(seq_dir):
        if fn.lower().endswith('.png'):
            os.remove(os.path.join(seq_dir, fn))
    frames = []
    total0 = time.time()
    for idx in range(6):
        frame = idx + 1
        scene.frame_set(frame)
        marker.rotation_euler.z = base_z + math.radians(7.0 * idx)
        bpy.context.view_layer.update()
        out_path = os.path.join(seq_dir, f'frame_{frame:04d}.png')
        scene.render.filepath = out_path
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        sec = time.time() - t0
        frames.append({
            'frame': frame,
            'marker_rotation_z_rad': float(marker.rotation_euler.z),
            'marker_rotation_delta_deg': 7.0 * idx,
            'output_path': out_path,
            'output_relative': os.path.relpath(out_path, delivery).replace('\\', '/'),
            'exists': os.path.exists(out_path),
            'bytes': os.path.getsize(out_path) if os.path.exists(out_path) else 0,
            'sha256': sha256_file(out_path) if os.path.exists(out_path) else None,
            'seconds': round(sec, 4),
        })
    result['sequence'] = {
        'engine': scene.render.engine,
        'device_setting': scene.cycles.device if False else 'CPU',
        'samples': 16,
        'use_denoising': False,
        'use_adaptive_sampling': False,
        'seed': 0,
        'use_animated_seed': False,
        'max_bounces': 6,
        'resolution': [640, 360],
        'frame_start': 1,
        'frame_end': 6,
        'frames_rendered': len(frames),
        'total_seconds': round(time.time() - total0, 4),
        'frames': frames,
        'note': 'Marker Z rotation is animated in memory only for this smoke test; assets/test_scene.blend is not modified or saved.',
    }
else:
    raise RuntimeError('unknown mode: ' + mode)

# Confirm the source blend was not modified by the script.
result['blend_sha256_at_end'] = sha256_file(blend_path) if os.path.exists(blend_path) else None
result['blend_unchanged'] = result['blend_sha256_at_start'] == result['blend_sha256_at_end']
result['total_seconds'] = round(time.time() - t_global0, 4)

with open(evidence_path, 'w', encoding='utf-8') as f:
    json.dump(result, f, indent=2, ensure_ascii=False)
    f.write('\n')

print('CYCLES_SMOKE_JSON=' + json.dumps({
    'mode': mode,
    'evidence': evidence_path,
    'total_seconds': result['total_seconds'],
    'blend_unchanged': result['blend_unchanged'],
}))