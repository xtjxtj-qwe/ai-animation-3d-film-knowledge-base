"""Lightweight Blender Python capability probe (API presence + minimal operations).

Usage:
  blender -b --factory-startup --python scripts/probe_blender_capabilities.py -- <out_json>
"""
import json
import sys

import bmesh
import bpy

out_json = sys.argv[sys.argv.index("--") + 1]
r = {"blender_version": bpy.app.version_string, "api_presence": {}, "sample_checks": {}}

ops = {
    "primitive_cube": "mesh.primitive_cube_add",
    "primitive_cylinder": "mesh.primitive_cylinder_add",
    "primitive_cone": "mesh.primitive_cone_add",
    "primitive_uv_sphere": "mesh.primitive_uv_sphere_add",
    "primitive_ico_sphere": "mesh.primitive_ico_sphere_add",
    "primitive_torus": "mesh.primitive_torus_add",
    "primitive_circle": "mesh.primitive_circle_add",
    "primitive_text": "object.text_add",
    "primitive_curve": "curve.primitive_bezier_curve_add",
    "primitive_nurbs": "curve.primitive_nurbs_path_add",
    "modifier_boolean": "object.modifier_add",
    "modifier_bevel": "object.modifier_add",
    "modifier_solidify": "object.modifier_add",
    "modifier_screw": "object.modifier_add",
    "modifier_array": "object.modifier_add",
    "modifier_mirror": "object.modifier_add",
    "modifier_subsurf": "object.modifier_add",
    "gltf_import": "import_scene.gltf",
    "gltf_export": "export_scene.gltf",
    "stl_export": "wm.stl_export",
    "obj_export": "wm.obj_export",
    "rig_armature_add": "object.armature_add",
    "anim_keyframe_insert": "anim.keyframe_insert",
    "render_render": "render.render",
}


def has_op(path):
    obj = bpy.ops
    for part in path.split("."):
        obj = getattr(obj, part, None)
        if obj is None:
            return False
    return True


for k, v in ops.items():
    r["api_presence"][k] = has_op(v)

# Modifier types available in this build
r["api_presence"]["modifier_types"] = sorted(t.identifier for t in bpy.types.Modifier.bl_rna.properties["type"].enum_items)
r["api_presence"]["render_engines"] = sorted(e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items)

# Minimal model: cube + boolean cut cylinder + bevel modifier, then evaluate.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=10)
cube = bpy.context.active_object
bpy.ops.mesh.primitive_cylinder_add(radius=3, depth=30)
tool = bpy.context.active_object
mod = cube.modifiers.new("cut", "BOOLEAN")
mod.operation = "DIFFERENCE"
mod.object = tool
bpy.context.view_layer.objects.active = cube
bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.data.objects.remove(tool, do_unlink=True)
bev = cube.modifiers.new("bev", "BEVEL")
bev.width = 0.5
bev.segments = 2
bpy.context.view_layer.objects.active = cube
bpy.ops.object.modifier_apply(modifier=bev.name)
bm = bmesh.new()
bm.from_mesh(cube.data)
r["sample_checks"]["boolean_cut_plus_bevel"] = {
    "verts": len(bm.verts), "faces": len(bm.faces),
    "boundary_edges": sum(1 for e in bm.edges if e.is_boundary),
    "non_manifold_edges": sum(1 for e in bm.edges if not e.is_manifold),
    "dimensions": [round(v, 3) for v in cube.dimensions],
}
bm.free()

# Material / camera / light / armature / keyframe object creation smoke.
mat = bpy.data.materials.new("probe_mat")
mat.use_nodes = True
r["sample_checks"]["material_nodes"] = {"use_nodes": mat.use_nodes, "has_principled_bsdf": any(n.type == "BSDF_PRINCIPLED" for n in mat.node_tree.nodes)}
cam = bpy.data.cameras.new("probe_cam"); cam_obj = bpy.data.objects.new("probe_cam", cam); bpy.context.collection.objects.link(cam_obj)
light = bpy.data.lights.new("probe_light", "AREA"); light_obj = bpy.data.objects.new("probe_light", light); bpy.context.collection.objects.link(light_obj)
arm = bpy.data.armatures.new("probe_arm"); arm_obj = bpy.data.objects.new("probe_arm", arm); bpy.context.collection.objects.link(arm_obj)
arm_obj.location = (20, 0, 0)
cube.keyframe_insert(data_path="location", frame=1); cube.location.x += 1; cube.keyframe_insert(data_path="location", frame=10)
r["sample_checks"]["scene_objects"] = {
    "has_camera": cam_obj.type == "CAMERA", "has_light": light_obj.type == "LIGHT",
    "has_armature": arm_obj.type == "ARMATURE", "has_animation_action": cube.animation_data is not None and cube.animation_data.action is not None,
    "fcurves": len(cube.animation_data.action.fcurves) if cube.animation_data and cube.animation_data.action else 0,
}

with open(out_json, "w", encoding="utf-8") as fh:
    json.dump(r, fh, indent=2)
print("BLENDER_CAPABILITY_PROBE_DONE", out_json)