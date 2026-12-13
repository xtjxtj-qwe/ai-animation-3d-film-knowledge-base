"""Build and render the MechanicalGearPair01 demonstrator.

Run head-less:
    "C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe" -b --python build_gear_pair.py

The script imports the pure-Python reusable modules from ../reusable, builds two
standard involute spur gears at the correct centre distance, keyframes opposite
rotations at z1/z2 angular-speed ratio, saves the .blend and renders a 4 s
side-on orthographic shot.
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

import gear_geometry as gg  # noqa: E402
import gear_motion as gm  # noqa: E402

BLEND_PATH = os.path.join(BASE, "blend", "MechanicalGearPair01.blend")
FRAMES_DIR = os.path.join(BASE, "frames")
STILLS_DIR = os.path.join(BASE, "renders", "stills")
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(STILLS_DIR, exist_ok=True)

FPS = 24
FRAME_START = 1
FRAME_END = 96
DURATION_S = (FRAME_END - FRAME_START + 1) / FPS
MODULE_M = 0.02
DRIVER_TEETH = 20
DRIVEN_TEETH = 30
PRESSURE_ANGLE = 20.0
OMEGA_DRIVER = 2.0 * math.pi / DURATION_S  # one driver revolution in 4 s
THICKNESS = 0.075
Y0 = 0.0


def clean_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials,
                  bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def mat(name: str, color: tuple[float, float, float], metallic=0.0, roughness=0.45):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return m


def emit_mat(name: str, color: tuple[float, float, float], strength=2.0):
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


def make_gear_mesh(name: str, points: list[tuple[float, float]], thickness: float,
                   material) -> bpy.types.Object:
    """Extrude a closed 2-D X-Z outline along Y, triangulated from hubs."""
    pts = points[:-1] if points[0] == points[-1] else points
    n = len(pts)
    yf, yb = -thickness / 2.0, thickness / 2.0
    verts = [(x, yf, z) for x, z in pts] + [(x, yb, z) for x, z in pts]
    verts.append((0.0, yf, 0.0))
    verts.append((0.0, yb, 0.0))
    cf, cb = 2 * n, 2 * n + 1

    faces = []
    for i in range(n):
        j = (i + 1) % n
        # front fan (toward -Y), back fan (toward +Y), side wall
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


def make_cylinder_y(name: str, radius: float, length: float, material,
                    location=(0, 0, 0), parent=None, segments: int = 48):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments, radius=radius, depth=length,
                                        location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_mesh"
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    obj.data.materials.append(material)
    if parent is not None:
        obj.parent = parent
    return obj


def make_sphere(name: str, radius: float, material, location, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=radius, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_mesh"
    obj.data.materials.append(material)
    if parent is not None:
        obj.parent = parent
    return obj


def make_box(name: str, location, scale, material):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material)
    return obj


def make_text(name: str, body: str, location, size: float, material):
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
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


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

world = bpy.data.worlds.new("World_GearPair")
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.012, 0.018, 0.028, 1.0)
bg.inputs["Strength"].default_value = 0.18
scene.world = world

M_BACK = mat("M_Back", (0.012, 0.015, 0.021), roughness=0.88)
M_PLATE = mat("M_Plate", (0.045, 0.052, 0.065), metallic=0.30, roughness=0.55)
M_DRIVER = mat("M_Driver_Orange", (0.72, 0.16, 0.02), metallic=0.22, roughness=0.32)
M_DRIVEN = mat("M_Driven_Blue", (0.015, 0.10, 0.50), metallic=0.25, roughness=0.30)
M_SHAFT = mat("M_Shaft", (0.52, 0.55, 0.60), metallic=0.72, roughness=0.24)
M_MARK = mat("M_Marker_White", (0.98, 0.98, 0.92), metallic=0.05, roughness=0.30)
M_TEXT = emit_mat("M_Text", (0.80, 0.94, 1.0), 4.0)
M_RED = emit_mat("M_Red", (1.0, 0.12, 0.05), 2.0)

# Backplate and base.
make_box("BackWall", (0.0, 0.28, 0.0), (1.62, 0.04, 0.92), M_BACK)
make_box("MountPlate", (0.0, 0.18, 0.0), (1.34, 0.035, 0.80), M_PLATE)

pair = gm.standard_external_pair(MODULE_M, DRIVER_TEETH, DRIVEN_TEETH, PRESSURE_ANGLE)
a = pair.center_distance_m
c1, c2 = gm.center_positions(pair)

driver = make_gear_mesh("Driver_Gear_z20", pair.driver.profile_points(), THICKNESS, M_DRIVER)
driver.location = (c1[0], Y0, c1[1])
driver.rotation_mode = 'XYZ'
driver["module_m"] = MODULE_M
driver["teeth"] = DRIVER_TEETH
driver["role"] = "driver"

driven = make_gear_mesh("Driven_Gear_z30", pair.driven.profile_points(), THICKNESS, M_DRIVEN)
driven.location = (c2[0], Y0, c2[1])
driven.rotation_mode = 'XYZ'
driven["module_m"] = MODULE_M
driven["teeth"] = DRIVEN_TEETH
driven["role"] = "driven"

# Shafts and hubs.
make_cylinder_y("Driver_Shaft", 0.055, 0.42, M_SHAFT, (c1[0], 0.0, c1[1]))
make_cylinder_y("Driven_Shaft", 0.065, 0.46, M_SHAFT, (c2[0], 0.0, c2[1]))
make_cylinder_y("Driver_Hub", 0.085, 0.12, M_SHAFT, (c1[0], -0.08, c1[1]))
make_cylinder_y("Driven_Hub", 0.095, 0.12, M_SHAFT, (c2[0], -0.08, c2[1]))

# Rotating markers: one white dot on each gear shows direction and relative speed.
make_sphere("Driver_Marker", 0.018, M_MARK, (0.135, -0.055, 0.0), parent=driver)
make_sphere("Driven_Marker", 0.018, M_MARK, (0.175, -0.055, 0.0), parent=driven)

# Direction arrow (fixed) and labels.
make_text("Label_Driver", "DRIVER  z20\nCCW", (-0.40, -0.20, 0.33), 0.032, M_TEXT)
make_text("Label_Driven", "DRIVEN  z30\nCW  (2/3 speed)", (0.40, -0.20, 0.33), 0.029, M_TEXT)
make_text("Label_Ratio", "i = 30 / 20 = 1.5", (0.0, -0.20, -0.31), 0.030, M_TEXT)

# Cameras.
cam_data = bpy.data.cameras.new("Camera_GearPair")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 1.36
cam_obj = bpy.data.objects.new("Camera_GearPair", cam_data)
link_obj(cam_obj)
cam_obj.location = (0.0, -4.0, 0.0)
look_at(cam_obj, (0.0, 0.0, 0.0))
scene.camera = cam_obj

def add_area(name, loc, energy, size, color=(1, 1, 1), target=(0, 0, 0)):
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

add_area("Key", (-1.7, -2.2, 1.8), 400.0, 2.0, (1.0, 0.93, 0.82))
add_area("Fill", (2.2, -2.0, -0.9), 260.0, 1.8, (0.62, 0.74, 1.0))
add_area("Rim", (0.0, 1.2, 2.2), 320.0, 1.5, (0.72, 0.83, 1.0))

# Keyframes: one full driver revolution, driven at -z1/z2.
for f in range(FRAME_START, FRAME_END + 1):
    t = (f - FRAME_START) / (FRAME_END - FRAME_START)
    theta1 = 2.0 * math.pi * t
    theta2 = pair.driven_angle(theta1)
    driver.rotation_euler = (0.0, -theta1, 0.0)
    driven.rotation_euler = (0.0, -theta2, 0.0)
    driver.keyframe_insert(data_path="rotation_euler", frame=f)
    driven.keyframe_insert(data_path="rotation_euler", frame=f)

# Make interpolation robust for 24 fps: linear is the convention used in this
# experiment, with the intended per-frame angle already sampled above.
if driver.animation_data and driver.animation_data.action:
    for fc in driver.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'
if driven.animation_data and driven.animation_data.action:
    for fc in driven.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'

scene["module_m"] = MODULE_M
scene["driver_teeth"] = DRIVER_TEETH
scene["driven_teeth"] = DRIVEN_TEETH
scene["center_distance_m"] = a
scene["ratio_abs"] = pair.ratio_abs
scene["omega_driver_rad_s"] = OMEGA_DRIVER
scene["note"] = "rigid kinematics only; no tooth contact solver"

# Export measured object rotations for validation.  Rotations are local Y.
rows = []
for f in range(FRAME_START, FRAME_END + 1):
    scene.frame_set(f)
    a1 = -math.degrees(driver.rotation_euler.y) % 360.0
    a2 = -math.degrees(driven.rotation_euler.y) % 360.0
    rows.append({
        "frame": f,
        "time_s": (f - FRAME_START) / FPS,
        "driver_angle_measured_deg": a1,
        "driven_angle_measured_deg": a2,
        "driver_angle_nominal_deg": math.degrees(2.0 * math.pi * (f - FRAME_START) / (FRAME_END - FRAME_START)),
        "driven_angle_nominal_deg": math.degrees(pair.driven_angle(2.0 * math.pi * (f - FRAME_START) / (FRAME_END - FRAME_START))),
    })

with open(os.path.join(BASE, "validation", "blender_motion.csv"), "w", newline="", encoding="utf-8") as fp:
    w = csv.DictWriter(fp, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

scene.frame_set(FRAME_START)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("BUILD_DONE", BLEND_PATH, "center_distance_m", a, "ratio_abs", pair.ratio_abs)
