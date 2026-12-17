"""Shared Blender 4.5 Python helpers for TASK-SCULTA-02 reference models.
All dimensions inside scripts are meters (mm * 0.001), Z-up; GLB exporter converts to Y-up.
"""
import bpy
import bmesh
import math
import os

MM = 0.001


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name="steel", color=(0.55, 0.68, 0.85, 1.0), metallic=0.9, roughness=0.25):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def assign_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def apply_transform(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)


def add_box(name, size, loc=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    apply_transform(obj)
    return obj


def add_cylinder(name, radius, depth, loc=(0, 0, 0), axis='Z', vertices=64):
    rot = (0, 0, 0)
    if axis == 'X':
        rot = (0, math.pi / 2, 0)
    elif axis == 'Y':
        rot = (math.pi / 2, 0, 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    apply_transform(obj)
    return obj


def boolean(target, tool, operation):
    mod = target.modifiers.new(name=f"{operation}_{tool.name}", type='BOOLEAN')
    mod.operation = operation
    mod.solver = 'EXACT'
    mod.object = tool
    bpy.context.view_layer.objects.active = target
    bpy.context.view_layer.objects.active.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(tool, do_unlink=True)
    bpy.context.view_layer.objects.active = target
    return target


def recalc_normals(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)


def bevel_edges(obj, predicate, offset, segments=1):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bm = bmesh.from_edit_mesh(obj.data)
    edges = [e for e in bm.edges if predicate(e, bm)]
    result = bmesh.ops.bevel(bm, geom=edges, offset=offset, offset_type='OFFSET',
                             segments=segments, affect='EDGES', clamp_overlap=True)
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
    return len(edges)


def export_outputs(objects, out_dir, prefix):
    os.makedirs(out_dir, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    glb_path = os.path.join(out_dir, prefix + '.glb')
    stl_path = os.path.join(out_dir, prefix + '.stl')
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB', use_selection=True, export_apply=True)
    if hasattr(bpy.ops.wm, 'stl_export'):
        bpy.ops.wm.stl_export(filepath=stl_path, export_selected_objects=True, apply_modifiers=True)
    else:
        bpy.ops.export_mesh.stl(filepath=stl_path, use_selection=True)
    return glb_path, stl_path


def parse_out_dir():
    import argparse
    import sys
    argv = sys.argv
    argv = argv[argv.index('--') + 1:] if '--' in argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument('--out-dir', required=True)
    parser.add_argument('--prefix', required=True)
    args = parser.parse_args(argv)
    return args.out_dir, args.prefix


def report_object(obj):
    mesh = obj.data
    xs = [(obj.matrix_world @ v.co).x for v in mesh.vertices]
    ys = [(obj.matrix_world @ v.co).y for v in mesh.vertices]
    zs = [(obj.matrix_world @ v.co).z for v in mesh.vertices]
    print(f"[BLENDER_MODEL] {obj.name} verts={len(mesh.vertices)} polys={len(mesh.polygons)} "
          f"bbox_m=({min(xs):.6f},{min(ys):.6f},{min(zs):.6f})..({max(xs):.6f},{max(ys):.6f},{max(zs):.6f})")