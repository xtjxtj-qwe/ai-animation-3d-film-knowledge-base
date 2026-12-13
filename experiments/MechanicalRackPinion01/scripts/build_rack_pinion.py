"""Build and render the MechanicalRackPinion01 demonstrator.

Run head-less:
    "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" -b --python build_rack_pinion.py

The rack-and-pinion assembly uses a 20-tooth standard pinion at m=0.02 m and
a 1.2566 m rack (20 pitches).  The 4 s clip goes +90 deg, back to 0, -90 deg,
back to 0, so both directions are visible without running off the rack.
"""

from __future__ import annotations

import csv
import math
import os
import sys

import bpy
from mathutils import Vector

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
REUSABLE = os.path.join(BASE, "reusable")
sys.path.insert(0, REUSABLE)

import rack_geometry as rg  # noqa: E402
import rack_motion as rm  # noqa: E402

BLEND_PATH = os.path.join(BASE, "blend", "MechanicalRackPinion01.blend")
FRAMES_DIR = os.path.join(BASE, "frames")
STILLS_DIR = os.path.join(BASE, "renders", "stills")
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(STILLS_DIR, exist_ok=True)

FPS = 24
FRAME_START = 1
FRAME_END = 96
MODULE_M = 0.02
PINION_TEETH = 20
PRESSURE_ANGLE = 20.0
RACK_LENGTH = 1.25
PINION_THICK = 0.060
RACK_THICK = 0.080


def clean_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials,
                  bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def mat(name, color, metallic=0.0, roughness=0.45):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    return m


def emit_mat(name, color, strength=4.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for node in list(nt.nodes):
        if node.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(node)
    out = nt.nodes.get("Material Output")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return m


def link_obj(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_ngon_prism(name, points, thickness, material):
    """Extrude a closed outline using front/back n-gons (safe for a rack)."""
    pts = points[:-1] if points[0] == points[-1] else points
    n = len(pts)
    yf, yb = -thickness / 2.0, thickness / 2.0
    verts = [(x, yf, z) for x, z in pts] + [(x, yb, z) for x, z in pts]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj)
    obj.data.materials.append(material)
    return obj


def make_prism(name, points, thickness, material):
    pts = points[:-1] if points[0] == points[-1] else points
    n = len(pts)
    yf, yb = -thickness / 2.0, thickness / 2.0
    verts = [(x, yf, z) for x, z in pts] + [(x, yb, z) for x, z in pts]
    verts.extend([(0.0, yf, 0.0), (0.0, yb, 0.0)])
    cf, cb = 2 * n, 2 * n + 1
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((cf, j, i))
        faces.append((cb, n + i, n + j))
        faces.append((i, j, n + j, n + i))
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj)
    obj.data.materials.append(material)
    return obj


def make_cylinder_y(name, radius, length, material, location, segments=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments, radius=radius, depth=length, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_mesh"
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    obj.data.materials.append(material)
    return obj


def make_sphere(name, radius, material, location, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=radius, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_mesh"
    obj.data.materials.append(material)
    if parent:
        obj.parent = parent
    return obj


def make_box(name, location, scale, material):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material)
    return obj


def make_text(name, body, location, size, material):
    cu = bpy.data.curves.new(name + "_curve", type='FONT')
    cu.body = body
    cu.size = size
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.extrude = 0.001
    cu.bevel_depth = 0.001
    obj = bpy.data.objects.new(name, cu)
    obj.location = location
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    cu.materials.append(material)
    link_obj(obj)
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


clean_scene()
scene = bpy.context.scene
scene.frame_start = FRAME_START
scene.frame_end = FRAME_END
scene.render.fps = FPS
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.eevee.taa_render_samples = 24
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

world = bpy.data.worlds.new("World_RackPinion")
world.use_nodes = True
wbg = world.node_tree.nodes.get("Background")
wbg.inputs["Color"].default_value = (0.010, 0.014, 0.022, 1.0)
wbg.inputs["Strength"].default_value = 0.16
scene.world = world

M_BACK = mat("M_Back", (0.006, 0.008, 0.012), roughness=0.90)
M_PLATE = mat("M_Plate", (0.012, 0.015, 0.021), metallic=0.25, roughness=0.58)
M_PINION = mat("M_Pinion_Orange", (0.82, 0.22, 0.03), metallic=0.22, roughness=0.32)
M_RACK = mat("M_Rack_Blue", (0.02, 0.12, 0.55), metallic=0.25, roughness=0.32)
M_SHAFT = mat("M_Shaft", (0.52, 0.55, 0.60), metallic=0.70, roughness=0.25)
M_MARK = mat("M_Marker", (0.98, 0.98, 0.92), metallic=0.05, roughness=0.28)
M_TEXT = emit_mat("M_Text", (0.82, 0.94, 1.0), 4.0)
M_ARROW = emit_mat("M_Arrow", (1.0, 0.55, 0.12), 2.5)

pair = rm.standard_rack_pinion(MODULE_M, PINION_TEETH, RACK_LENGTH, PRESSURE_ANGLE)
r = pair.center_height_m


pinion = make_prism("Pinion_z20", pair.pinion.profile_points(), PINION_THICK, M_PINION)
pinion.location = (0.0, 0.0, r)
pinion.rotation_mode = 'XYZ'
pinion["module_m"] = MODULE_M
pinion["teeth"] = PINION_TEETH
pinion["role"] = "pinion"

rack = make_ngon_prism("Rack_m002", pair.rack.profile_points(), RACK_THICK, M_RACK)
rack.location = (0.0, 0.0, 0.0)
rack.rotation_mode = 'XYZ'
rack["module_m"] = MODULE_M
rack["pitch_m"] = pair.pitch_m
rack["role"] = "rack"

make_cylinder_y("Pinion_Shaft", 0.045, 0.36, M_SHAFT, (0.0, 0.0, r))
make_cylinder_y("Pinion_Hub", 0.075, 0.10, M_SHAFT, (0.0, -0.06, r))

# Markers: pinion rotation and rack translation.
make_sphere("Pinion_Marker", 0.015, M_MARK, (0.10, -0.045, 0.0), parent=pinion)
make_sphere("Rack_Marker", 0.014, M_MARK, (-0.25, -0.055, 0.0), parent=rack)

# Fixed labels and a direction legend.
make_text("Label_Pinion", "PINION z20", (-0.52, -0.20, 0.32), 0.026, M_TEXT)
make_text("Label_Rack", "RACK m0.02", (0.52, -0.20, 0.32), 0.026, M_TEXT)
make_text("Label_Equation", "x = r * theta    v = r * omega", (0.0, -0.20, -0.25), 0.026, M_TEXT)
make_text("Label_Direction", "CCW -> +X    |    CW -> -X", (0.0, -0.20, -0.35), 0.028, M_ARROW)

cam_data = bpy.data.cameras.new("Camera_RackPinion")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 1.95
cam_obj = bpy.data.objects.new("Camera_RackPinion", cam_data)
link_obj(cam_obj)
cam_obj.location = (0.0, -4.0, 0.05)
look_at(cam_obj, (0.0, 0.0, 0.05))
scene.camera = cam_obj

def add_area(name, loc, energy, size, color=(1, 1, 1), target=(0, 0, 0.05)):
    ld = bpy.data.lights.new(name, type='AREA')
    ld.energy = energy
    ld.shape = 'DISK'
    ld.size = size
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    link_obj(ob)
    ob.location = loc
    look_at(ob, target)
    return ob

add_area("Key", (-1.6, -2.2, 1.6), 350.0, 2.2, (1.0, 0.92, 0.80))
add_area("Fill", (2.0, -2.0, -0.6), 230.0, 1.8, (0.62, 0.74, 1.0))
add_area("Rim", (0.0, 1.0, 1.8), 260.0, 1.5, (0.72, 0.83, 1.0))


def theta_at_frame(f: int) -> float:
    """Forward 0..90, return, reverse 0..-90, return."""
    if f <= 25:
        return math.radians(90.0) * (f - 1) / 24.0
    if f <= 49:
        return math.radians(90.0) * (1.0 - (f - 25) / 24.0)
    if f <= 73:
        return math.radians(-90.0) * ((f - 49) / 24.0)
    return math.radians(-90.0) * (1.0 - (f - 73) / 23.0)


for f in range(FRAME_START, FRAME_END + 1):
    theta = theta_at_frame(f)
    pinion.rotation_euler = (0.0, -theta, 0.0)
    rack.location = (r * theta, 0.0, 0.0)
    pinion.keyframe_insert(data_path="rotation_euler", frame=f)
    rack.keyframe_insert(data_path="location", frame=f)

for obj in (pinion, rack):
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

scene["module_m"] = MODULE_M
scene["pinion_teeth"] = PINION_TEETH
scene["rack_length_m"] = pair.rack.length_m
scene["pitch_m"] = pair.pitch_m
scene["pinion_center_z_m"] = r
scene["note"] = "rigid kinematics only; no contact solver"

rows = []
for f in range(FRAME_START, FRAME_END + 1):
    scene.frame_set(f)
    theta = theta_at_frame(f)
    measured_angle = -math.degrees(pinion.rotation_euler.y) % 360.0
    rows.append({
        "frame": f,
        "time_s": (f - FRAME_START) / FPS,
        "theta_nominal_deg": math.degrees(theta),
        "pinion_angle_measured_deg": measured_angle,
        "rack_x_measured_m": rack.location.x,
        "rack_x_nominal_m": r * theta,
    })

with open(os.path.join(BASE, "validation", "blender_motion.csv"), "w", newline="", encoding="utf-8") as fp:
    w = csv.DictWriter(fp, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

scene.frame_set(FRAME_START)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("BUILD_DONE", BLEND_PATH, "rack_length_m", pair.rack.length_m, "pitch_m", pair.pitch_m)
