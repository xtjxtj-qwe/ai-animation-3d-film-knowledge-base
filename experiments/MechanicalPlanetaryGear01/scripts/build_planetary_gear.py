"""Build the MechanicalPlanetaryGear01 demonstrator.

State A: ring fixed, sun input (2 rev in 4 s), carrier output at Zs/(Zs+Zr)
of sun speed, planets orbit and spin.

Run head-less:
    blender -b --python scripts/build_planetary_gear.py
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

import planetary_geometry as pg  # noqa: E402
import planetary_kinematics as pk  # noqa: E402

BLEND_PATH = os.path.join(BASE, "blend", "MechanicalPlanetaryGear01.blend")
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)

FPS = 24
FRAME_START = 1
FRAME_END = 96
MODULE_M = 0.020
SUN_TEETH = 20
PLANET_TEETH = 20
RING_TEETH = 60
PLANET_COUNT = 3
PLANET_ANGLES = (0.0, 126.0, 234.0)
PRESSURE_ANGLE = 20.0
SUN_THICK = 0.060
PLANET_THICK = 0.055
RING_THICK = 0.070
CARRIER_Y = -0.045  # in front of the gear plane so the carrier remains visible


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


def make_prism(name, points, thickness, material, center=(0.0, 0.0)):
    pts = points[:-1] if points[0] == points[-1] else points
    n = len(pts)
    yf, yb = -thickness / 2.0, thickness / 2.0
    cx, cz = center
    verts = [(cx + x, yf, cz + z) for x, z in pts] + [(cx + x, yb, cz + z) for x, z in pts]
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


def make_ring_band(name, inner, outer, thickness, material):
    inner = inner[:-1] if inner[0] == inner[-1] else inner
    outer = outer[:len(inner)]
    n = len(inner)
    yf, yb = -thickness / 2.0, thickness / 2.0
    # front inner, front outer, back inner, back outer
    verts = (
        [(x, yf, z) for x, z in inner]
        + [(x, yf, z) for x, z in outer]
        + [(x, yb, z) for x, z in inner]
        + [(x, yb, z) for x, z in outer]
    )
    fi, fo, bi, bo = 0, n, 2 * n, 3 * n
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((fi + i, fo + i, fo + j, fi + j))       # front annulus
        faces.append((bi + j, bo + j, bo + i, bi + i))       # back annulus
        faces.append((fi + i, fi + j, bi + j, bi + i))       # inner wall
        faces.append((fo + j, fo + i, bo + i, bo + j))       # outer wall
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
scene.render.resolution_x = 1080
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.eevee.taa_render_samples = 24
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

world = bpy.data.worlds.new("World_Planetary")
world.use_nodes = True
wbg = world.node_tree.nodes.get("Background")
wbg.inputs["Color"].default_value = (0.010, 0.014, 0.022, 1.0)
wbg.inputs["Strength"].default_value = 0.16
scene.world = world

M_BACK = mat("M_Back", (0.006, 0.008, 0.012), roughness=0.90)
M_SUN = mat("M_Sun_Orange", (0.88, 0.30, 0.035), metallic=0.18, roughness=0.30)
M_PLANET = mat("M_Planet_Blue", (0.04, 0.22, 0.78), metallic=0.22, roughness=0.30)
M_RING = mat("M_Ring_Steel", (0.45, 0.50, 0.58), metallic=0.65, roughness=0.26)
M_CARRIER = mat("M_Carrier_Teal", (0.04, 0.62, 0.52), metallic=0.35, roughness=0.28)
M_SHAFT = mat("M_Shaft", (0.62, 0.65, 0.70), metallic=0.75, roughness=0.20)
M_MARK = mat("M_Marker", (0.98, 0.98, 0.92), metallic=0.05, roughness=0.28)
M_TEXT = emit_mat("M_Text", (0.82, 0.94, 1.0), 4.0)
M_LABEL = emit_mat("M_Label", (1.0, 0.72, 0.28), 3.0)
M_MATH = emit_mat("M_Math", (0.80, 0.88, 1.0), 2.8)

gears = pg.PlanetaryGearSet(
    MODULE_M, SUN_TEETH, PLANET_TEETH, RING_TEETH,
    PLANET_COUNT, PLANET_ANGLES, PRESSURE_ANGLE,
)
kin = pk.PlanetaryKinematics(gears)
# Two sun revolutions in four seconds.
state = kin.ring_fixed(math.pi)

# Back plate / shadow catcher
make_box("Back_Plate", (0.0, 0.20, -0.02), (1.70, 0.03, 1.70), M_BACK)

sun = make_prism("Sun_z20", gears.sun.profile_points(), SUN_THICK, M_SUN)
sun.location = (0.0, -0.010, 0.0)
sun.rotation_mode = 'XYZ'

ring = make_ring_band(
    "Ring_z60_Fixed",
    gears.ring_profile_points(),
    gears.ring_outer_points(),
    RING_THICK,
    M_RING,
)
ring.location = (0.0, 0.0, 0.0)

planets = []
for i, (planet, placement) in enumerate(zip(gears.planets, gears.planet_placements)):
    obj = make_prism(f"Planet_{i}_z20", planet.profile_points(), PLANET_THICK, M_PLANET)
    obj.location = (0.0, -0.008, 0.0)
    obj.rotation_mode = 'XYZ'
    obj["role"] = "planet"
    obj["initial_angle_deg"] = placement.angle_deg
    planets.append(obj)
    make_cylinder_y(f"Planet_Shaft_{i}", 0.025, 0.34, M_SHAFT, (0.0, 0.0, 0.0))
    # Parent shaft to the planet after creating it.
    bpy.data.objects[f"Planet_Shaft_{i}"].parent = obj
    bpy.data.objects[f"Planet_Shaft_{i}"].location = (0.0, 0.0, 0.0)

# Sun shaft and hub
make_cylinder_y("Sun_Shaft", 0.050, 0.42, M_SHAFT, (0.0, 0.0, 0.0))
make_cylinder_y("Sun_Hub", 0.080, 0.10, M_SHAFT, (0.0, -0.05, 0.0))

# Carrier: empty + hub + three arms behind the planet plane.
carrier = bpy.data.objects.new("Carrier_Output", None)
link_obj(carrier)
carrier.rotation_mode = 'XYZ'
hub = make_cylinder_y("Carrier_Hub", 0.112, 0.018, M_CARRIER, (0.0, CARRIER_Y, 0.0))
hub.parent = carrier
hub.location = (0.0, CARRIER_Y, 0.0)
for i, placement in enumerate(gears.planet_placements):
    angle = math.radians(placement.angle_deg)
    arm = make_box(
        f"Carrier_Arm_{i}",
        (0.5 * gears.center_distance_m * math.cos(angle), CARRIER_Y,
         0.5 * gears.center_distance_m * math.sin(angle)),
        (gears.center_distance_m, 0.014, 0.014),
        M_CARRIER,
    )
    arm.rotation_euler = (0.0, -angle, 0.0)
    arm.parent = carrier
    arm.location = (0.5 * gears.center_distance_m * math.cos(angle), CARRIER_Y,
                    0.5 * gears.center_distance_m * math.sin(angle))
# A bright orbit marker makes carrier rotation readable even at a glance.
make_sphere("Carrier_Marker", 0.018, M_LABEL, (0.55, CARRIER_Y - 0.012, 0.0), parent=carrier)

# Rotation markers
make_sphere("Sun_Marker", 0.014, M_MARK, (0.11, -0.060, 0.0), parent=sun)
for i, obj in enumerate(planets):
    make_sphere(f"Planet_Marker_{i}", 0.011, M_MARK, (0.10, -0.050, 0.0), parent=obj)

# Labels
make_text("Label_Sun", "SUN z20  INPUT", (-0.62, -0.18, 0.60), 0.026, M_TEXT)
make_text("Label_Ring", "RING z60  FIXED", (0.62, -0.18, 0.60), 0.026, M_TEXT)
make_text("Label_Planets", "3 PLANETS z20   CARRIER OUTPUT", (0.0, -0.18, -0.68), 0.024, M_LABEL)
make_text("Label_Ratio", "Zs(ws-wc)+Zr(wr-wc)=0", (0.0, -0.18, 0.68), 0.026, M_MATH)
make_text("Label_State", "A: ring fixed | ws=2 rev | wc=0.25 ws", (0.0, -0.18, -0.76), 0.022, M_TEXT)

cam_data = bpy.data.cameras.new("Camera_Planetary")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 1.62
cam_obj = bpy.data.objects.new("Camera_Planetary", cam_data)
link_obj(cam_obj)
cam_obj.location = (0.0, -5.0, 0.0)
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


add_area("Key", (-1.8, -2.4, 1.8), 430.0, 2.4, (1.0, 0.92, 0.80))
add_area("Fill", (2.1, -2.2, -0.7), 250.0, 2.0, (0.62, 0.74, 1.0))
add_area("Rim", (0.0, 1.2, 2.0), 300.0, 1.6, (0.72, 0.83, 1.0))

rows = []
for f in range(FRAME_START, FRAME_END + 1):
    t = (f - FRAME_START) / FPS
    sample = kin.sample(state, t)
    carrier_angle = sample["carrier_angle_rad"]
    sun_angle = sample["sun_angle_rad"]

    sun.rotation_euler = (0.0, -sun_angle, 0.0)
    sun.keyframe_insert(data_path="rotation_euler", frame=f)

    carrier.rotation_euler = (0.0, -carrier_angle, 0.0)
    carrier.keyframe_insert(data_path="rotation_euler", frame=f)

    for i, obj in enumerate(planets):
        placement = gears.planet_placements[i]
        angle = carrier_angle + math.radians(placement.angle_deg)
        obj.location = (gears.center_distance_m * math.cos(angle), -0.008,
                        gears.center_distance_m * math.sin(angle))
        obj.rotation_euler = (0.0, -(math.radians(placement.phase_deg) + sample["omega_planet_rad_s"] * t), 0.0)
        obj.keyframe_insert(data_path="location", frame=f)
        obj.keyframe_insert(data_path="rotation_euler", frame=f)

    scene.frame_set(f)
    measured_sun = math.degrees(-sun.rotation_euler.y)
    measured_carrier = math.degrees(-carrier.rotation_euler.y)
    planet0 = planets[0]
    measured_planet0 = math.degrees(-planet0.rotation_euler.y)
    rows.append({
        "frame": f,
        "time_s": t,
        "sun_angle_nominal_deg": math.degrees(sun_angle),
        "sun_angle_measured_deg": measured_sun,
        "carrier_angle_nominal_deg": math.degrees(carrier_angle),
        "carrier_angle_measured_deg": measured_carrier,
        "planet0_center_x_m": planet0.location.x,
        "planet0_center_z_m": planet0.location.z,
        "planet0_spin_nominal_deg": math.degrees(math.radians(0.0) + sample["omega_planet_rad_s"] * t),
        "planet0_spin_measured_deg": measured_planet0,
        "ring_angle_measured_deg": 0.0,
    })

for obj in (sun, carrier, *planets):
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

with open(os.path.join(BASE, "validation", "blender_motion.csv"), "w", newline="", encoding="utf-8") as fp:
    w = csv.DictWriter(fp, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

scene["module_m"] = MODULE_M
scene["sun_teeth"] = SUN_TEETH
scene["planet_teeth"] = PLANET_TEETH
scene["ring_teeth"] = RING_TEETH
scene["planet_count"] = PLANET_COUNT
scene["planet_angles_deg"] = PLANET_ANGLES
scene["state"] = "ring_fixed"
scene["note"] = "rigid Willis kinematics; no tooth-contact/load solver"

scene.frame_set(FRAME_START)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("BUILD_DONE", BLEND_PATH, "a", gears.center_distance_m, "ratio", kin.ratio_carrier_to_sun_ring_fixed())
