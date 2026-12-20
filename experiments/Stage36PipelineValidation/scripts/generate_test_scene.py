"""Generate the Stage36 pipeline-validation minimal test scene in Blender.

Run:
  blender --background --factory-startup --python scripts/generate_test_scene.py -- \
      --assets-dir <delivery>/assets --evidence <delivery>/evidence/blender_export.json

This script intentionally does NOT contain any bridge model or Stage36 course asset.
The test scene is a small deterministic group of boxes/cylinder/marker + camera + lights.
"""

import bpy
import bmesh
import sys
import os
import json
import math
import time
import hashlib
import struct
from datetime import datetime, timezone
from mathutils import Vector, Euler, Quaternion


# ---------- args / paths ----------
argv = sys.argv
args = argv[argv.index('--') + 1:] if '--' in argv else []
script_dir = os.path.dirname(os.path.abspath(__file__))
delivery_dir = os.path.dirname(script_dir)
assets_dir = os.path.join(delivery_dir, 'assets')
evidence_path = os.path.join(delivery_dir, 'evidence', 'blender_export.json')
for i, a in enumerate(args):
    if a == '--assets-dir' and i + 1 < len(args):
        assets_dir = os.path.abspath(args[i + 1])
    if a == '--evidence' and i + 1 < len(args):
        evidence_path = os.path.abspath(args[i + 1])
os.makedirs(assets_dir, exist_ok=True)
os.makedirs(os.path.dirname(evidence_path), exist_ok=True)

blend_path = os.path.join(assets_dir, 'test_scene.blend')
glb_path = os.path.join(assets_dir, 'test_scene.glb')
started_utc = datetime.now(timezone.utc).isoformat()
t_start = time.time()

# ---------- clean factory startup ----------
# --factory-startup already starts with default cube/camera/light. Remove all objects.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for datablocks in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
    for block in list(datablocks):
        if block.users == 0:
            datablocks.remove(block)

scene = bpy.context.scene
scene.name = 'Stage36_Pipeline_Validation_Scene'
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene.unit_settings.length_unit = 'METERS'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.fps = 30
scene.render.fps_base = 1.0
scene.frame_start = 1
scene.frame_end = 1
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
scene.world = bpy.data.worlds.new('World_Test_Stage')
scene.world.use_nodes = True
world_bg = scene.world.node_tree.nodes.get('Background')
world_bg.inputs['Color'].default_value = (0.035, 0.045, 0.06, 1.0)
world_bg.inputs['Strength'].default_value = 0.6
# Avoid .blend1 backups in assets dir.
bpy.context.preferences.filepaths.save_version = 0


# ---------- geometry helpers ----------
def box_geometry(bounds, offset=0):
    """Return (verts, triangles) for an axis-aligned box in local coords."""
    xmin, xmax, ymin, ymax, zmin, zmax = bounds
    verts = [
        (xmin, ymin, zmin), (xmax, ymin, zmin), (xmax, ymax, zmin), (xmin, ymax, zmin),
        (xmin, ymin, zmax), (xmax, ymin, zmax), (xmax, ymax, zmax), (xmin, ymax, zmax),
    ]
    faces = [
        (0, 2, 1), (0, 3, 2),   # bottom (-Z)
        (4, 5, 6), (4, 6, 7),   # top (+Z)
        (0, 1, 5), (0, 5, 4),   # front (-Y)
        (3, 7, 6), (3, 6, 2),   # back (+Y)
        (0, 4, 7), (0, 7, 3),   # left (-X)
        (1, 2, 6), (1, 6, 5),   # right (+X)
    ]
    faces = [tuple(offset + i for i in f) for f in faces]
    return verts, faces


def make_mesh_object(name, verts, faces, location, rotation_euler, material):
    mesh = bpy.data.meshes.new(name + '_Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for f in bm.faces:
        f.smooth = False
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = Vector(location)
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler = Euler(rotation_euler, 'XYZ')
    obj.scale = (1.0, 1.0, 1.0)
    mesh.materials.append(material)
    return obj


def make_material(name, base_color_linear, roughness, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*base_color_linear, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    mat.diffuse_color = (*base_color_linear, 1.0)
    return mat


# ---------- materials ----------
mats = {
    'MAT_Test_Beam_Orange': make_material('MAT_Test_Beam_Orange', (0.85, 0.22, 0.05), 0.45),
    'MAT_Test_Post_Blue': make_material('MAT_Test_Post_Blue', (0.05, 0.35, 0.85), 0.35),
    'MAT_Test_Marker_Yellow': make_material('MAT_Test_Marker_Yellow', (0.95, 0.75, 0.05), 0.60),
    'MAT_Test_Floor_Gray': make_material('MAT_Test_Floor_Gray', (0.18, 0.20, 0.22), 0.85),
}

# ---------- objects ----------
# 1) Beam: 2.8 m x 1.0 m x 0.6 m, origin at its geometric center.
beam_verts, beam_faces = box_geometry((-1.4, 1.4, -0.5, 0.5, -0.3, 0.3))
beam = make_mesh_object(
    'Test_Base_RectangularBeam', beam_verts, beam_faces,
    location=(0.0, 0.0, 0.30), rotation_euler=(0.0, 0.0, 0.0),
    material=mats['MAT_Test_Beam_Orange'],
)

# 2) Cylinder: radius 0.35 m, height 1.8 m, 48 segments, origin at center.
bm = bmesh.new()
bmesh.ops.create_cone(
    bm, cap_ends=True, cap_tris=True, segments=48,
    radius1=0.35, radius2=0.35, depth=1.80,
)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
for f in bm.faces:
    f.smooth = False
cyl_mesh = bpy.data.meshes.new('Test_Cylinder_Post_Mesh')
bm.to_mesh(cyl_mesh)
bm.free()
cylind = bpy.data.objects.new('Test_Cylinder_Post', cyl_mesh)
scene.collection.objects.link(cylind)
cylind.location = Vector((1.85, 0.10, 0.90))
cylind.rotation_mode = 'XYZ'
cylind.rotation_euler = Euler((0.0, 0.0, 0.0), 'XYZ')
cylind.scale = (1.0, 1.0, 1.0)
cyl_mesh.materials.append(mats['MAT_Test_Post_Blue'])

# 3) Asymmetric marker: 3 joined boxes, pointing +X, fin on +Y and tooth on +Y,
#    rotated 10 deg about X and 35 deg about Z. Detects axis flips and Euler errors.
marker_parts = [
    (-0.55, 0.55, -0.08, 0.08, -0.06, 0.06),   # main shaft along +X
    (-0.55, -0.20, 0.08, 0.38, -0.06, 0.06),   # tail fin on +Y only
    (0.40, 0.55, 0.08, 0.22, -0.06, 0.06),     # head tooth on +Y only
]
mv, mf = [], []
for part in marker_parts:
    v, f = box_geometry(part, offset=len(mv))
    mv.extend(v)
    mf.extend(f)
marker_rot = (math.radians(10.0), 0.0, math.radians(35.0))
marker = make_mesh_object(
    'Test_Asymmetric_Marker', mv, mf,
    location=(-0.90, 0.05, 0.95), rotation_euler=marker_rot,
    material=mats['MAT_Test_Marker_Yellow'],
)

# 4) Floor reference slab: 7.0 x 7.0 x 0.1 m, top surface at Z=0.
floor_verts, floor_faces = box_geometry((-3.1, 3.9, -3.5, 3.5, -0.1, 0.0))
floor = make_mesh_object(
    'Test_Floor_Reference', floor_verts, floor_faces,
    location=(0.40, 0.0, 0.0), rotation_euler=(0.0, 0.0, 0.0),
    material=mats['MAT_Test_Floor_Gray'],
)

mesh_objects = [beam, cylind, marker, floor]

# ---------- fixed camera ----------
cam_loc = Vector((5.80, -6.60, 4.40))
cam_target = Vector((0.35, 0.00, 0.80))
cam_look_dir = (cam_target - cam_loc).normalized()
cam_quat = cam_look_dir.to_track_quat('-Z', 'Y')
cam_rot = cam_quat.to_euler('XYZ')
cam_data = bpy.data.cameras.new('Camera_Test_Fixed_Data')
cam_data.type = 'PERSP'
cam_data.lens = 50.0
cam_data.sensor_width = 36.0
cam_data.sensor_fit = 'HORIZONTAL'
cam_data.clip_start = 0.1
cam_data.clip_end = 100.0
cam_obj = bpy.data.objects.new('Camera_Test_Fixed', cam_data)
scene.collection.objects.link(cam_obj)
cam_obj.location = cam_loc
cam_obj.rotation_mode = 'XYZ'
cam_obj.rotation_euler = cam_rot
cam_obj.scale = (1.0, 1.0, 1.0)
scene.camera = cam_obj

# ---------- reproducible lights ----------
def add_sun(name, location, target, energy, color):
    data = bpy.data.lights.new(name + '_Data', type='SUN')
    data.energy = energy
    data.color = color
    data.angle = math.radians(4.0)
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = Vector(location)
    obj.rotation_mode = 'XYZ'
    direction = (Vector(target) - Vector(location)).normalized()
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler('XYZ')
    return obj


def add_point(name, location, energy, color, radius):
    data = bpy.data.lights.new(name + '_Data', type='POINT')
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = Vector(location)
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler = Euler((0.0, 0.0, 0.0), 'XYZ')
    return obj


lights = [
    add_sun('Light_Key_Sun', (3.0, -4.0, 5.0), (0.0, 0.0, 0.5), 3.2, (1.0, 0.96, 0.90)),
    add_point('Light_Fill_Point', (-2.6, -3.0, 3.4), 450.0, (0.80, 0.90, 1.0), 0.5),
    add_point('Light_Rim_Point', (2.4, 2.8, 3.2), 250.0, (1.0, 0.85, 0.70), 0.4),
]

# ---------- measurement helpers ----------
def vec_list(v):
    return [round(float(v.x), 9), round(float(v.y), 9), round(float(v.z), 9)]


def world_aabb(obj):
    # Tight world-space AABB from actual mesh vertices (not rotated local bound_box
    # corners, which would overestimate rotated objects such as the marker).
    if obj.type == 'MESH' and len(obj.data.vertices) > 0:
        corners = [obj.matrix_world @ v.co for v in obj.data.vertices]
    else:
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [c.x for c in corners]
    ys = [c.y for c in corners]
    zs = [c.z for c in corners]
    return {
        'min': [float(min(xs)), float(min(ys)), float(min(zs))],
        'max': [float(max(xs)), float(max(ys)), float(max(zs))],
        'dimensions': [float(max(xs) - min(xs)), float(max(ys) - min(ys)), float(max(zs) - min(zs))],
    }


def local_aabb(obj):
    if obj.type == 'MESH' and len(obj.data.vertices) > 0:
        bb = [v.co for v in obj.data.vertices]
    else:
        bb = [Vector(c) for c in obj.bound_box]
    xs = [c.x for c in bb]
    ys = [c.y for c in bb]
    zs = [c.z for c in bb]
    return {
        'min': [float(min(xs)), float(min(ys)), float(min(zs))],
        'max': [float(max(xs)), float(max(ys)), float(max(zs))],
        'dimensions': [float(max(xs) - min(xs)), float(max(ys) - min(ys)), float(max(zs) - min(zs))],
    }


bpy.context.view_layer.update()

objects_spec = []
for obj in mesh_objects:
    mesh = obj.data
    q = obj.matrix_world.to_quaternion()
    mat = mesh.materials[0]
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    base = bsdf.inputs['Base Color'].default_value
    objects_spec.append({
        'name': obj.name,
        'type': obj.type,
        'origin_world': vec_list(obj.matrix_world.translation),
        'location': vec_list(obj.location),
        'rotation_euler_xyz_rad': [float(a) for a in obj.rotation_euler],
        'rotation_euler_xyz_deg': [math.degrees(float(a)) for a in obj.rotation_euler],
        'scale': [float(x) for x in obj.scale],
        'rotation_mode': obj.rotation_mode,
        'rotation_world_quaternion_wxyz': [float(q.w), float(q.x), float(q.y), float(q.z)],
        'rotation_world_euler_xyz_deg': [math.degrees(float(a)) for a in q.to_euler('XYZ')],
        'local_aabb': local_aabb(obj),
        'world_aabb': world_aabb(obj),
        'local_dimensions': [float(x) for x in obj.dimensions],
        'materials': [m.name for m in mesh.materials],
        'material_properties_linear_rgba': [float(x) for x in base],
        'material_roughness': float(bsdf.inputs['Roughness'].default_value),
        'material_metallic': float(bsdf.inputs['Metallic'].default_value),
        'vertices_source': len(mesh.vertices),
        'edges_source': len(mesh.edges),
        'triangles_source': len(mesh.polygons),
        'has_custom_normals': bool(mesh.has_custom_normals),
    })

# horizontal/vertical fields of view for fixed camera (sensor_fit HORIZONTAL).
cam_world_q = cam_obj.matrix_world.to_quaternion()
hfov = 2.0 * math.atan((cam_data.sensor_width / 2.0) / cam_data.lens)
sensor_height_effective = cam_data.sensor_width * (scene.render.resolution_y / scene.render.resolution_x)
vfov = 2.0 * math.atan((sensor_height_effective / 2.0) / cam_data.lens)
camera_spec = {
    'name': cam_obj.name,
    'type': cam_data.type,
    'location_world': vec_list(cam_obj.location),
    'target_world': vec_list(cam_target),
    'rotation_mode': cam_obj.rotation_mode,
    'rotation_euler_xyz_rad': [float(a) for a in cam_obj.rotation_euler],
    'rotation_euler_xyz_deg': [math.degrees(float(a)) for a in cam_obj.rotation_euler],
    'rotation_quaternion_wxyz': [float(cam_world_q.w), float(cam_world_q.x), float(cam_world_q.y), float(cam_world_q.z)],
    'look_direction_local_minus_z_world': vec_list(cam_look_dir),
    'lens_mm': float(cam_data.lens),
    'sensor_width_mm': float(cam_data.sensor_width),
    'sensor_fit': cam_data.sensor_fit,
    'clip_start': float(cam_data.clip_start),
    'clip_end': float(cam_data.clip_end),
    'resolution': [scene.render.resolution_x, scene.render.resolution_y],
    'fps': scene.render.fps,
    'horizontal_fov_deg': math.degrees(hfov),
    'vertical_fov_deg': math.degrees(vfov),
    'aspect': scene.render.resolution_x / scene.render.resolution_y,
}

lights_spec = []
for l in lights:
    d = l.data
    lights_spec.append({
        'name': l.name,
        'type': d.type,
        'location_world': vec_list(l.location),
        'rotation_euler_xyz_deg': [math.degrees(float(a)) for a in l.rotation_euler],
        'energy': float(d.energy),
        'color': [float(c) for c in d.color],
        'angle_deg': math.degrees(float(d.angle)) if d.type == 'SUN' else None,
        'shadow_soft_size': float(d.shadow_soft_size) if d.type == 'POINT' else None,
    })

scene_spec = {
    'name': scene.name,
    'unit_system': scene.unit_settings.system,
    'scale_length': scene.unit_settings.scale_length,
    'length_unit': scene.unit_settings.length_unit,
    'up_axis': '+Z',
    'world_origin': [0.0, 0.0, 0.0],
    'resolution': [scene.render.resolution_x, scene.render.resolution_y],
    'resolution_percentage': scene.render.resolution_percentage,
    'fps': scene.render.fps,
    'frame_range_before_roundtrip': [1, 1],
    'world_background_color_linear': [0.035, 0.045, 0.06, 1.0],
    'world_background_strength': 0.6,
    'view_transform': scene.view_settings.view_transform,
    'look': scene.view_settings.look,
    'mesh_object_count': len(objects_spec),
}
materials_spec = [{
    'name': mat.name,
    'base_color_linear_rgba': [float(x) for x in mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value],
    'roughness': float(mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value),
    'metallic': float(mat.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value),
} for mat in mats.values()]


# ---------- save .blend BEFORE export ----------
bpy.ops.wm.save_as_mainfile(filepath=blend_path, check_existing=False, compress=False)

# ---------- export GLB (selected mesh objects only) ----------
bpy.ops.object.select_all(action='DESELECT')
for obj in mesh_objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = beam

export_props = {
    'filepath': glb_path,
    'export_format': 'GLB',
    'use_selection': True,
    'export_yup': True,
    'export_apply': False,
    'export_cameras': False,
    'export_lights': False,
    'export_materials': 'EXPORT',
    'export_texcoords': False,
    'export_normals': True,
    'export_tangents': False,
    'export_animations': False,
    'export_skins': False,
    'export_morph': False,
    'export_extras': True,
}
t_export_0 = time.time()
export_result = bpy.ops.export_scene.gltf(**export_props)
export_seconds = time.time() - t_export_0
if 'FINISHED' not in export_result:
    raise RuntimeError('glTF export did not finish: %r' % (export_result,))


# ---------- parse exported GLB (expected glTF-side structure) ----------
def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def parse_glb(path):
    raw = open(path, 'rb').read()
    magic, version, total_len = struct.unpack_from('<4sII', raw, 0)
    if magic != b'glTF' or version != 2:
        raise RuntimeError('unexpected GLB header')
    off = 12
    gltf = None
    bin_len = 0
    while off < total_len:
        chunk_len, chunk_type = struct.unpack_from('<II', raw, off)
        off += 8
        chunk = raw[off:off + chunk_len]
        off += chunk_len
        if chunk_type == 0x4E4F534A:  # JSON
            gltf = json.loads(chunk.decode('utf-8').rstrip('\x00 '))
        elif chunk_type == 0x004E4942:  # BIN
            bin_len = len(chunk)
    if gltf is None:
        raise RuntimeError('GLB has no JSON chunk')
    accessors = gltf.get('accessors', [])
    meshes = gltf.get('meshes', [])
    mats = gltf.get('materials', [])
    nodes = gltf.get('nodes', [])
    expected_nodes = []
    for node in nodes:
        entry = {
            'name': node.get('name'),
            'mesh_name': meshes[node['mesh']].get('name') if 'mesh' in node else None,
            'translation': node.get('translation', [0.0, 0.0, 0.0]),
            'rotation_quat_xyzw': node.get('rotation', [0.0, 0.0, 0.0, 1.0]),
            'scale': node.get('scale', [1.0, 1.0, 1.0]),
            'matrix': node.get('matrix'),
            'has_children': bool(node.get('children')),
            'primitives': [],
        }
        if 'mesh' in node:
            mesh = meshes[node['mesh']]
            for prim in mesh.get('primitives', []):
                pos_accessor_idx = prim.get('attributes', {}).get('POSITION')
                pos_acc = accessors[pos_accessor_idx] if pos_accessor_idx is not None else None
                idx_acc = accessors[prim['indices']] if 'indices' in prim else None
                mat_idx = prim.get('material')
                mat = mats[mat_idx] if mat_idx is not None else None
                entry['primitives'].append({
                    'position_accessor_count': int(pos_acc['count']) if pos_acc else None,
                    'indices_count': int(idx_acc['count']) if idx_acc else None,
                    'triangles': int((idx_acc['count'] if idx_acc else (pos_acc['count'] if pos_acc else 0)) // 3),
                    'position_accessor_min': pos_acc.get('min') if pos_acc else None,
                    'position_accessor_max': pos_acc.get('max') if pos_acc else None,
                    'material_index': mat_idx,
                    'material_name': mat.get('name') if mat else None,
                    'attributes': sorted(list(prim.get('attributes', {}).keys())),
                })
        expected_nodes.append(entry)
    materials_out = []
    for m in mats:
        pbr = m.get('pbrMetallicRoughness', {})
        materials_out.append({
            'name': m.get('name'),
            'baseColorFactor': pbr.get('baseColorFactor', [1.0, 1.0, 1.0, 1.0]),
            'metallicFactor': pbr.get('metallicFactor', 1.0),
            'roughnessFactor': pbr.get('roughnessFactor', 1.0),
            'doubleSided': bool(m.get('doubleSided', False)),
            'extensions': sorted(list(m.get('extensions', {}).keys())),
        })
    return {
        'asset': gltf.get('asset', {}),
        'scene': gltf.get('scene'),
        'scenes': gltf.get('scenes', []),
        'node_count': len(nodes),
        'mesh_count': len(meshes),
        'material_count': len(mats),
        'bin_bytes': bin_len,
        'extensions_used': gltf.get('extensionsUsed', []),
        'extensions_required': gltf.get('extensionsRequired', []),
        'nodes': expected_nodes,
        'materials': materials_out,
    }


glb_info = parse_glb(glb_path)

# ---------- re-import GLB into a clean Blender scene and verify round-trip ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb_path)
bpy.context.view_layer.update()


def angle_between_quats_rad(q1, q2):
    # q1/q2 mathutils.Quaternion; handle double cover q ~ -q.
    dot = abs(q1.w * q2.w + q1.x * q2.x + q1.y * q2.y + q1.z * q2.z)
    dot = max(-1.0, min(1.0, dot))
    return 2.0 * math.acos(dot)


reimport_objects = []
reimport_by_name = {}
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH':
        continue
    q = obj.matrix_world.to_quaternion()
    entry = {
        'name': obj.name,
        'origin_world': vec_list(obj.matrix_world.translation),
        'rotation_world_quaternion_wxyz': [float(q.w), float(q.x), float(q.y), float(q.z)],
        'world_aabb': world_aabb(obj),
        'local_dimensions': [float(x) for x in obj.dimensions],
        'materials': [m.name for m in obj.data.materials],
        'vertices_after_import': len(obj.data.vertices),
        'triangles_after_import': len(obj.data.polygons),
    }
    reimport_objects.append(entry)
    reimport_by_name[obj.name] = entry

tol_pos = 1e-4
tol_rot = 1e-4
reimport_checks = []
for src in objects_spec:
    rr = reimport_by_name.get(src['name'])
    if rr is None:
        reimport_checks.append({'name': src['name'], 'present': False, 'pass': False})
        continue
    pos_err = max(abs(a - b) for a, b in zip(src['origin_world'], rr['origin_world']))
    dim_err = max(abs(a - b) for a, b in zip(src['world_aabb']['dimensions'], rr['world_aabb']['dimensions']))
    bb_min_err = max(abs(a - b) for a, b in zip(src['world_aabb']['min'], rr['world_aabb']['min']))
    bb_max_err = max(abs(a - b) for a, b in zip(src['world_aabb']['max'], rr['world_aabb']['max']))
    q1 = Quaternion(src['rotation_world_quaternion_wxyz'])
    q2 = Quaternion(rr['rotation_world_quaternion_wxyz'])
    rot_err = angle_between_quats_rad(q1, q2)
    mat_match = src['materials'] == rr['materials']
    ok = (pos_err <= tol_pos and dim_err <= tol_pos and bb_min_err <= tol_pos and bb_max_err <= tol_pos
          and rot_err <= tol_rot and mat_match)
    reimport_checks.append({
        'name': src['name'],
        'present': True,
        'origin_max_abs_error_m': pos_err,
        'world_aabb_dimensions_max_abs_error_m': dim_err,
        'world_aabb_min_max_abs_error_m': [bb_min_err, bb_max_err],
        'rotation_angle_error_rad': rot_err,
        'materials_match': mat_match,
        'source_vertices': src['vertices_source'],
        'reimported_vertices': rr['vertices_after_import'],
        'tolerance_m': tol_pos,
        'tolerance_rotation_rad': tol_rot,
        'pass': bool(ok),
    })

reimport_pass = len(reimport_checks) == len(objects_spec) and all(c['pass'] for c in reimport_checks)

# ---------- coordinate rule / export info ----------
axis_rule = {
    'blender_up_axis': '+Z',
    'gltf_up_axis': '+Y',
    'blender_to_three_mapping': '(x_b, y_b, z_b) -> (x_t, y_t, z_t) = (x_b, z_b, -y_b)',
    'blender_to_three_matrix_3x3_row_major': [[1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, -1.0, 0.0]],
    'interpretation': 'C = Rx(-90 deg). p_three = C @ p_blender; R_three = C @ R_blender @ C^T; q_three = q_C * q_blender * q_C^-1.',
    'inverse_mapping_three_to_blender': '(x_t, y_t, z_t) -> (x_t, -z_t, y_t)',
    'units': 'METRIC, scale_length=1.0, 1 Blender unit = 1 meter = 1 glTF/Three.js unit',
    'origin_rule': 'Each mesh keeps its Blender object origin at its local mesh origin; glTF nodes carry translation + rotation, scale=(1,1,1).',
    'notes': 'The reasonable axis swap/rotation is an exporter convention, not asset corruption. Re-import check confirms the inverse mapping restores Blender Z-up coordinates.',
}

outputs = {}
for key, path in [('blend', blend_path), ('glb', glb_path)]:
    outputs[key] = {
        'path': os.path.relpath(path, delivery_dir).replace('\\', '/'),
        'bytes': os.path.getsize(path),
        'sha256': sha256_file(path),
    }

evidence = {
    'schema': 'stage36.pipeline_validation.blender_export.v1',
    'generated_at_utc': started_utc,
    'purpose': 'Minimal technical validation asset for Blender -> GLB -> Three.js -> Remotion pipeline. NOT a bridge model or Stage36 course asset.',
    'command': 'blender --background --factory-startup --python scripts/generate_test_scene.py -- --assets-dir assets --evidence evidence/blender_export.json',
    'blender': {
        'version': bpy.app.version_string,
        'version_tuple': list(bpy.app.version),
        'build_hash': bpy.app.build_hash.decode('utf-8') if isinstance(bpy.app.build_hash, bytes) else str(bpy.app.build_hash),
        'build_date': bpy.app.build_date.decode('utf-8') if isinstance(bpy.app.build_date, bytes) else str(bpy.app.build_date),
        'python_version': sys.version.split()[0],
        'executable': bpy.app.binary_path,
    },
    'scene': scene_spec,
    'objects': objects_spec,
    'materials': materials_spec,
    'camera': camera_spec,
    'lights': lights_spec,
    'export_settings': {
        'format': 'GLB',
        'operator': 'bpy.ops.export_scene.gltf',
        'result': list(export_result),
        'seconds': round(export_seconds, 4),
        'properties': export_props,
        'rationale': 'Only mesh objects are exported to GLB; fixed camera and lights remain in .blend and are represented numerically in this JSON. The validation pages use these recorded camera parameters and deterministic Three.js lighting.',
    },
    'coordinate_conversion_rule': axis_rule,
    'glb_expected': glb_info,
    'reimport_check': {
        'method': 'After export: read_factory_settings(use_empty=True) then bpy.ops.import_scene.gltf(test_scene.glb).',
        'tolerance_m': tol_pos,
        'tolerance_rotation_rad': tol_rot,
        'objects': reimport_checks,
        'pass': bool(reimport_pass),
    },
    'outputs': outputs,
    'total_seconds': round(time.time() - t_start, 3),
    'log_note': 'Blender console output captured separately to evidence/logs/blender_generate.log by the reproduction script.',
}

with open(evidence_path, 'w', encoding='utf-8') as f:
    json.dump(evidence, f, indent=2, ensure_ascii=False)
    f.write('\n')

print('BLENDER_TEST_SCENE_OK=' + json.dumps({
    'blend': outputs['blend'],
    'glb': outputs['glb'],
    'mesh_object_count': len(objects_spec),
    'reimport_check_pass': reimport_pass,
    'glb_material_count': glb_info['material_count'],
}, ensure_ascii=False))