# TASK-DOUBAO-WORK-02: Blender GLB import check for the Agent-generated flange model.
# Usage: blender --background --factory-startup --python check_flange_blender.py -- <glb_rel_path> <report_out_path>
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(argv) < 2:
    raise SystemExit('usage: check_flange_blender.py -- <glb_path> <report_out_path>')
glb_arg, report_arg = argv[0], argv[1]
glb_path = Path(glb_arg).resolve()
report_path = Path(report_arg).resolve()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb_path))

depsgraph = bpy.context.evaluated_depsgraph_get()
mesh_objects = [o for o in bpy.context.scene.objects if o.type == 'MESH']
objects = []
all_world_points = []
total_verts = 0
total_polys = 0
total_tris = 0
non_manifold_edges = 0
boundary_edges = 0
signed_volume = 0.0

for obj in mesh_objects:
    ev = obj.evaluated_get(depsgraph)
    mesh = ev.to_mesh()
    verts_world = [ev.matrix_world @ v.co for v in mesh.vertices]
    all_world_points.extend(verts_world)
    total_verts += len(mesh.vertices)
    total_polys += len(mesh.polygons)
    total_tris += sum(max(0, len(p.vertices) - 2) for p in mesh.polygons)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    raw_edges = len(bm.edges)
    # glTF separates vertices at hard edges / normal seams; merge coincident positions
    # before checking topological watertightness (1e-7 m = 0.0001 mm).
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bm.edges.ensure_lookup_table()
    nm = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    bd = sum(1 for e in bm.edges if len(e.link_faces) == 1)
    non_manifold_edges += nm
    boundary_edges += bd
    welded_vertices = len(bm.verts)
    welded_edges = len(bm.edges)
    try:
        signed_volume += bm.calc_volume(signed=True)
    except Exception:
        pass
    bm.free()
    xs = [p.x for p in verts_world]
    ys = [p.y for p in verts_world]
    zs = [p.z for p in verts_world]
    objects.append({
        'name': obj.name,
        'vertices': len(mesh.vertices),
        'triangles': sum(max(0, len(p.vertices) - 2) for p in mesh.polygons),
        'raw_edges': raw_edges,
        'welded_vertices': welded_vertices,
        'welded_edges': welded_edges,
        'welded_non_manifold_edges': nm,
        'welded_boundary_edges': bd,
        'dimensions_m': [round(float(v), 6) for v in obj.dimensions],
        'bbox_min_m': [round(min(xs), 6), round(min(ys), 6), round(min(zs), 6)],
        'bbox_max_m': [round(max(xs), 6), round(max(ys), 6), round(max(zs), 6)],
        'materials': [m.name for m in obj.data.materials if m],
    })
    ev.to_mesh_clear()

xs = [p.x for p in all_world_points]
ys = [p.y for p in all_world_points]
zs = [p.z for p in all_world_points]
size = [max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)]
sorted_size_mm = [round(v * 1000.0, 3) for v in sorted(size)]
expected_mm = [12.0, 100.0, 100.0]
dims_ok = all(abs(a - b) <= 0.05 for a, b in zip(sorted_size_mm, expected_mm))

result = {
    'check': 'blender_glb_import_check',
    'privacy_redaction': 'REDACTED_FOR_PRIVACY: glb_path is repository-relative; local absolute paths are not written.',
    'glb_path': glb_arg.replace('\\', '/'),
    'blender_version': bpy.app.version_string,
    'glb_bytes': glb_path.stat().st_size,
    'object_count': len(mesh_objects),
    'object_names': [o['name'] for o in objects],
    'objects': objects,
    'total_vertices': total_verts,
    'total_polygons': total_polys,
    'total_triangles': total_tris,
    'bbox_min_m': [round(min(xs), 6), round(min(ys), 6), round(min(zs), 6)],
    'bbox_max_m': [round(max(xs), 6), round(max(ys), 6), round(max(zs), 6)],
    'size_m': [round(v, 6) for v in size],
    'sorted_size_mm': sorted_size_mm,
    'expected_sorted_size_mm': expected_mm,
    'dimensions_match_100x100x12mm': dims_ok,
    'non_manifold_edges': non_manifold_edges,
    'boundary_edges': boundary_edges,
    'signed_volume_m3': round(float(signed_volume), 9),
    'signed_volume_mm3': round(float(signed_volume) * 1e9, 3),
    'ok': len(mesh_objects) >= 1 and dims_ok and non_manifold_edges == 0 and boundary_edges == 0,
    'note': 'Actual headless Blender import of the Agent-generated GLB; no geometry modification performed. Topology is checked after merging glTF-split coincident vertices (1e-7 m).',
}
report_path.parent.mkdir(parents=True, exist_ok=True)
report_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps(result, ensure_ascii=False))
sys.exit(0 if result['ok'] else 1)