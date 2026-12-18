# TASK-SCULTA-03-GEOMETRY-02 - real Blender 4.5.10 GLB import check.
# Run: blender --background --python scripts/import_blender.py -- <output_json_path>
# REAL bpy import only; never reconstructs geometry.
# FIX-02: version gate delegates to version_policy.py (same function unit-tested
#         by test_version_policy.py). Mismatch => status=FAIL, non-zero exit,
#         with required_version and actual version recorded.
# Exit codes: 0 = import succeeded with >=1 mesh; 1 = exception;
#             2 = GLB missing; 3 = no mesh after import; 4 = version mismatch.

import bpy
import sys
import os
import json
import traceback

argv = sys.argv
sep = argv.index('--') if '--' in argv else -1
out_rel = argv[sep + 1] if sep >= 0 and sep + 1 < len(argv) else 'evidence/blender_import.json'

TASK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(TASK, 'evidence', 'raw', 'sculta', 'bearing_housing.glb')
OUT = os.path.join(TASK, out_rel)

# FIX-02-A: import the shared, unit-tested policy (not an inline copy).
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)
from version_policy import REQUIRED_BLENDER, blender_version_matches  # noqa: E402

result = {
    'task': 'TASK-SCULTA-03-GEOMETRY-02',
    'tool': 'import_blender.py',
    'fix': 'FIX-02',
    'glb_path': 'evidence/raw/sculta/bearing_housing.glb',
    'required_version': REQUIRED_BLENDER,
    'version_policy': 'version_policy.py:blender_version_matches',
    'blender_version': None,
    'version_ok': False,
    'status': 'RUNNING',
}
exit_code = 0


def do_import():
    global result
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    # REAL GLB import
    bpy.ops.import_scene.gltf(filepath=GLB)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    result['object_count'] = len(meshes)
    mesh_stats = []
    all_coords = []
    for o in meshes:
        me = o.data
        vs = [o.matrix_world @ v.co for v in me.vertices]
        all_coords.extend([(v.x, v.y, v.z) for v in vs])
        mesh_stats.append({
            'name': o.name,
            'vertices': len(me.vertices),
            'edges': len(me.edges),
            'polygons': len(me.polygons),
        })
    result['mesh_stats'] = mesh_stats
    if all_coords:
        xs = [c[0] for c in all_coords]
        ys = [c[1] for c in all_coords]
        zs = [c[2] for c in all_coords]
        # glTF import into Blender: units are meters, Z-up.
        result['bbox_min_m'] = [min(xs), min(ys), min(zs)]
        result['bbox_max_m'] = [max(xs), max(ys), max(zs)]
        result['size_m'] = [max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)]
        # Correct mm conversion (flange-01 had a mislabelled size_mm field).
        result['size_mm'] = [v * 1000.0 for v in result['size_m']]
    if not meshes:
        result['status'] = 'FAIL'
        result['error'] = 'no mesh after import'
        return 3
    result['status'] = 'PASS'
    result['FINISH'] = True
    return 0


try:
    if not os.path.isfile(GLB):
        result['status'] = 'BLOCKED'
        result['error'] = 'GLB not found: ' + GLB
        exit_code = 2
    else:
        result['blender_version'] = bpy.app.version_string
        # FIX-02: production call to the exact function under unit test.
        result['version_ok'] = blender_version_matches(bpy.app.version_string)
        result['glb_bytes'] = os.path.getsize(GLB)
        if not result['version_ok']:
            # Version error aborts BEFORE import; never overwrite FAIL with PASS.
            result['status'] = 'FAIL'
            result['error'] = ('Blender version mismatch: required %s, got %s'
                               % (REQUIRED_BLENDER, bpy.app.version_string))
            exit_code = 4
        else:
            exit_code = do_import()
except Exception as e:
    result['status'] = 'FAIL'
    result['exception'] = str(e)
    result['traceback'] = traceback.format_exc()
    exit_code = 1

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(result, f, ensure_ascii=False, indent=2)
print('BLENDER_IMPORT_STATUS=' + result['status'])
sys.exit(exit_code)
