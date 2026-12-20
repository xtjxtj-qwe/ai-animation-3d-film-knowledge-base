import bpy
import sys
import os
import json
import time

argv = sys.argv
args = argv[argv.index('--') + 1:] if '--' in argv else []
mode = 'cycles'
outdir = os.path.abspath('blender_out')
samples = 8
for i, a in enumerate(args):
    if a == '--mode' and i + 1 < len(args):
        mode = args[i + 1]
    if a == '--outdir' and i + 1 < len(args):
        outdir = os.path.abspath(args[i + 1])
    if a == '--samples' and i + 1 < len(args):
        samples = int(args[i + 1])
os.makedirs(outdir, exist_ok=True)

# Clean factory scene and build a tiny deterministic smoke scene.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 1))
cube = bpy.context.active_object
cube.name = 'SmokeCube'
mat = bpy.data.materials.new('SmokeMat')
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get('Principled BSDF')
if bsdf:
    bsdf.inputs['Base Color'].default_value = (0.2, 0.5, 0.8, 1.0)
cube.data.materials.append(mat)
bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, 0))
bpy.ops.object.light_add(type='SUN', location=(3, -3, 5))
bpy.context.active_object.data.energy = 3.0
bpy.ops.object.camera_add(location=(5, -5, 4), rotation=(1.05, 0, 0.78))
scene = bpy.context.scene
scene.camera = bpy.context.active_object
scene.render.resolution_x = 160
scene.render.resolution_y = 90
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.fps = 12
result = {
    'mode': mode,
    'blender_version': bpy.app.version_string,
    'python_version': sys.version.split()[0],
    'outdir': outdir,
}

if mode == 'eevee':
    engine_candidates = ['BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE', 'BLENDER_WORKBENCH']
    chosen = None
    for e in engine_candidates:
        try:
            scene.render.engine = e
            chosen = e
            break
        except Exception:
            pass
    result['requested_engine'] = 'EEVEE_NEXT (fallback candidates)'
    result['engine'] = chosen
    scene.render.filepath = os.path.join(outdir, 'eevee_static.png')
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    result['seconds'] = round(time.time() - t0, 3)
    result['output_exists'] = os.path.exists(scene.render.filepath)
    result['output_bytes'] = os.path.getsize(scene.render.filepath) if result['output_exists'] else 0
elif mode in ('cycles', 'sequence'):
    bpy.ops.preferences.addon_enable(module='cycles')
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    devices = []
    try:
        prefs.refresh_devices()
    except Exception:
        try:
            prefs.get_devices()
        except Exception:
            pass
    for d in prefs.devices:
        devices.append({'name': d.name, 'type': d.type, 'use': bool(getattr(d, 'use', False))})
    result['cycles_devices'] = devices
    result['compute_device_type'] = getattr(prefs, 'compute_device_type', None)
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    result['device'] = 'CPU'
    result['samples'] = samples
    result['resolution'] = '160x90'
    t0 = time.time()
    if mode == 'cycles':
        scene.frame_set(1)
        scene.render.filepath = os.path.join(outdir, 'cycles_static.png')
        bpy.ops.render.render(write_still=True)
        result['output_exists'] = os.path.exists(scene.render.filepath)
        result['output_bytes'] = os.path.getsize(scene.render.filepath) if result['output_exists'] else 0
        result['frames_rendered'] = 1
        result['seconds'] = round(time.time() - t0, 3)
    else:
        scene.frame_start = 1
        scene.frame_end = 3
        seqdir = os.path.join(outdir, 'cycles_sequence')
        os.makedirs(seqdir, exist_ok=True)
        scene.render.filepath = os.path.join(seqdir, 'frame_')
        bpy.ops.render.render(animation=True)
        frames = sorted([f for f in os.listdir(seqdir) if f.lower().endswith('.png')])
        result['fps'] = scene.render.fps
        result['frame_start'] = scene.frame_start
        result['frame_end'] = scene.frame_end
        result['frames_rendered'] = len(frames)
        result['frame_files'] = frames
        result['frame_bytes'] = [os.path.getsize(os.path.join(seqdir, f)) for f in frames]
        result['seconds'] = round(time.time() - t0, 3)

print('SMOKE_JSON=' + json.dumps(result, ensure_ascii=False))