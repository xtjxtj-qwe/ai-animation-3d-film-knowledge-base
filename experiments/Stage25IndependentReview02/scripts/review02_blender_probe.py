# Stage 25 第二轮独立审核：读取已提交 blend（只读，不保存），独立核对 collection / 对象 / 名称 / 包围盒与 dump 对应关系。
# 运行：blender -b <blend> --factory-startup --python review02_blender_probe.py -- <dump.json> <out.json>
import bpy, json, sys, os
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
dump_path, out_path = argv[0], argv[1]
with open(dump_path, 'r', encoding='utf-8') as f:
    dump = json.load(f)
scenes = dump['scenes']
component_ids = set()
for sid, s in scenes.items():
    for c in s.get('components', []):
        component_ids.add(c['id'])
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
empties = [o for o in bpy.data.objects if o.type == 'EMPTY']
obj_names = set(o.name for o in bpy.data.objects)
mesh_names = set(o.name for o in meshes)
missing_in_blend = sorted(component_ids - mesh_names)
extra_meshes = sorted(mesh_names - component_ids)
collections = {c.name: len(c.objects) for c in bpy.data.collections}
# 按对象名映射 dump bbox 并比较世界包围盒
bbox_by_id = {}
for sid, s in scenes.items():
    for c in s.get('components', []):
        bbox_by_id[c['id']] = c.get('bbox')
max_err = 0.0
bbox_mismatch = []
checked = 0
for o in meshes:
    bb = bbox_by_id.get(o.name)
    if not bb:
        continue
    corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = [min(p[i] for p in corners) * 1000.0 for i in range(3)]
    mx = [max(p[i] for p in corners) * 1000.0 for i in range(3)]
    err = max(max(abs(mn[i] - bb['min'][i]), abs(mx[i] - bb['max'][i])) for i in range(3))
    max_err = max(max_err, err)
    checked += 1
    if err > 2.0:
        bbox_mismatch.append({'id': o.name, 'err_mm': round(err, 4), 'blend_min': mn, 'blend_max': mx, 'dump_bbox': bb})
result = {
    'blend_file': bpy.data.filepath,
    'blender_version': bpy.app.version_string,
    'collections': collections,
    'collection_count': len(bpy.data.collections),
    'mesh_objects': len(meshes),
    'empty_objects': len(empties),
    'empty_names': sorted(o.name for o in empties),
    'total_objects': len(bpy.data.objects),
    'dump_component_ids': len(component_ids),
    'missing_in_blend': missing_in_blend[:20],
    'missing_count': len(missing_in_blend),
    'extra_meshes_count': len(extra_meshes),
    'extra_meshes': extra_meshes[:20],
    'bbox_checked': checked,
    'bbox_mismatch_over_2mm_count': len(bbox_mismatch),
    'bbox_mismatch_samples': bbox_mismatch[:5],
    'bbox_max_err_mm': round(max_err, 6),
    'materials': len(bpy.data.materials),
    'mesh_total_vertices': sum(len(o.data.vertices) for o in meshes),
    'mesh_total_polygons': sum(len(o.data.polygons) for o in meshes),
}
with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(result, f, ensure_ascii=False, indent=2)
print('REVIEW02_BLENDER_PROBE', json.dumps({k: result[k] for k in ['collection_count','mesh_objects','empty_objects','total_objects','dump_component_ids','missing_count','extra_meshes_count','bbox_checked','bbox_mismatch_over_2mm_count','bbox_max_err_mm']}, ensure_ascii=False))