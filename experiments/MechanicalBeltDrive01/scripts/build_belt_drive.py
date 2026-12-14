"""Build one MechanicalBeltDrive01 mode (open or crossed).

Run head-less:
    $env:BELT_MODE='open'; blender -b --python scripts/build_belt_drive.py
    $env:BELT_MODE='crossed'; blender -b --python scripts/build_belt_drive.py

The 4-second clip shows two pulley rotations and 20 belt markers travelling
around the closed path.  It is a rigid centreline visualisation, not a flexible
belt or contact simulation.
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

import belt_geometry as bg  # noqa: E402
import belt_motion as bm  # noqa: E402

MODE = os.environ.get("BELT_MODE", "open").strip().lower()
if MODE not in ("open", "crossed"):
    raise SystemExit("BELT_MODE must be open or crossed")

FPS = 24
FRAME_START = 1
FRAME_END = 96
R_A = 0.10
R_B = 0.20
CENTER = 0.50
OMEGA_A = 2.0 * math.pi  # two A revolutions in four seconds

NAME = f"MechanicalBeltDrive01_{MODE}"
BLEND_PATH = os.path.join(BASE, "blend", f"{NAME}.blend")
os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)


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


def make_cylinder_y(name, radius, length, material, location, segments=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments, radius=radius, depth=length, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_mesh"
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    obj.data.materials.append(material)
    return obj


def make_box(name, location, scale, material, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material)
    if parent:
        obj.parent = parent
        obj.location = location
    return obj


def make_sphere(name, radius, material, location, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=radius, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_mesh"
    obj.data.materials.append(material)
    if parent:
        obj.parent = parent
        obj.location = location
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


def make_belt_strip(name, path, width_m, thickness_m, material, samples=480):
    pts = path.sample(samples)
    n = len(pts)
    half_w = width_m / 2.0
    yf, yb = -thickness_m / 2.0, thickness_m / 2.0
    # left/right edges, front/back
    verts = []
    for y in (yf, yb):
        for side in (1.0, -1.0):
            for i, p in enumerate(pts):
                t = path.tangent_at(path.length_m * i / samples)
                nvec = (-t[1], t[0])
                verts.append((p[0] + side * half_w * nvec[0], y, p[1] + side * half_w * nvec[1]))
    # indices: 0 front L, n front R, 2n back L, 3n back R
    FL, FR, BL, BR = 0, n, 2 * n, 3 * n
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((FL + i, FL + j, FR + j, FR + i))       # front band
        faces.append((BR + i, BR + j, BL + j, BL + i))       # back band
        faces.append((FL + j, FL + i, BL + i, BL + j))       # left edge
        faces.append((FR + i, FR + j, BR + j, BR + i))       # right edge
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj)
    obj.data.materials.append(material)
    obj["belt_width_m"] = width_m
    obj["belt_thickness_m"] = thickness_m
    return obj


def make_pulley(name, center, radius, material, marker_mat):
    pivot = bpy.data.objects.new(name + "_Pivot", None)
    link_obj(pivot)
    pivot.rotation_mode = 'XYZ'
    pivot.location = (center[0], 0.0, center[1])
    cyl = make_cylinder_y(name + "_Disc", radius, 0.035, material, (center[0], 0.0, center[1]))
    cyl.parent = pivot
    cyl.location = (0.0, 0.0, 0.0)
    hub = make_cylinder_y(name + "_Hub", max(0.018, radius * 0.22), 0.10, marker_mat,
                          (center[0], -0.045, center[1]))
    hub.parent = pivot
    hub.location = (0.0, -0.045, 0.0)
    # A radial bar makes the pulley rotation readable; a disc alone is symmetric.
    bar = make_box(name + "_Bar", (center[0] + radius * 0.5, -0.055, center[1]),
                   (radius * 0.95, 0.012, 0.014), marker_mat, parent=pivot)
    bar.location = (radius * 0.5, -0.055, 0.0)
    bar.rotation_euler = (0.0, 0.0, 0.0)
    return pivot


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

world = bpy.data.worlds.new(f"World_{NAME}")
world.use_nodes = True
wbg = world.node_tree.nodes.get("Background")
wbg.inputs["Color"].default_value = (0.010, 0.014, 0.022, 1.0)
wbg.inputs["Strength"].default_value = 0.16
scene.world = world

M_BACK = mat("M_Back", (0.006, 0.008, 0.012), roughness=0.90)
M_PULLEY_A = mat("M_Pulley_A_Orange", (0.85, 0.30, 0.04), metallic=0.25, roughness=0.30)
M_PULLEY_B = mat("M_Pulley_B_Blue", (0.04, 0.20, 0.66), metallic=0.25, roughness=0.30)
M_BELT = mat("M_Belt_Teal", (0.02, 0.38, 0.36), metallic=0.10, roughness=0.55)
M_MARK = mat("M_Marker", (1.0, 0.64, 0.12), metallic=0.05, roughness=0.28)
M_MARK2 = mat("M_Marker2", (0.92, 0.96, 1.0), metallic=0.05, roughness=0.28)
M_TEXT = emit_mat("M_Text", (0.82, 0.94, 1.0), 4.0)
M_LABEL = emit_mat("M_Label", (1.0, 0.75, 0.30), 3.0)

path = bg.make_belt_path(R_A, R_B, CENTER, MODE)
drive = bm.BeltDrive(path, OMEGA_A)

# A dark plate gives the thin belt some contrast without hiding the path.
make_box("Back_Plate", (CENTER * 0.5, 0.18, 0.0), (1.20, 0.03, 1.20), M_BACK)

belt = make_belt_strip(f"Belt_{MODE}", path, 0.018, 0.055, M_BELT)

pulley_a = make_pulley("Pulley_A", (0.0, 0.0), R_A, M_PULLEY_A, M_MARK2)
pulley_b = make_pulley("Pulley_B", (CENTER, 0.0), R_B, M_PULLEY_B, M_MARK2)

# Fixed shafts/centres
for cx, r in ((0.0, R_A), (CENTER, R_B)):
    make_cylinder_y(f"Shaft_x{cx:.2f}", 0.012, 0.32, M_MARK2, (cx, -0.06, 0.0))

# Belt markers: these are attached visually to the belt, not separate particles.
marker_objs = []
for i in range(20):
    mat_i = M_MARK if i % 2 == 0 else M_MARK2
    obj = make_sphere(f"Belt_Marker_{i:02d}", 0.0075, mat_i, (0.0, -0.065, 0.0))
    marker_objs.append(obj)

# Labels
make_text("Label_Mode", f"{MODE.upper()} BELT", (CENTER * 0.5, -0.17, 0.47), 0.030, M_LABEL)
make_text("Label_Ratio", "wB/wA = R_A/R_B" if MODE == "open" else "wB/wA = -R_A/R_B",
          (CENTER * 0.5, -0.17, 0.38), 0.024, M_TEXT)
make_text("Label_Dims", f"R_A={R_A:.2f}  R_B={R_B:.2f}  C={CENTER:.2f} m",
          (CENTER * 0.5, -0.17, -0.44), 0.024, M_TEXT)
make_text("Label_Path", f"L={path.length_m:.4f} m  wrap={math.degrees(path.wrap_a_rad):.1f}/{math.degrees(path.wrap_b_rad):.1f} deg",
          (CENTER * 0.5, -0.17, -0.52), 0.022, M_LABEL)

cam_data = bpy.data.cameras.new(f"Camera_{MODE}")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 1.15 if MODE == "open" else 1.25
cam_obj = bpy.data.objects.new(f"Camera_{MODE}", cam_data)
link_obj(cam_obj)
cam_obj.location = (CENTER * 0.5, -5.0, 0.0)
look_at(cam_obj, (CENTER * 0.5, 0.0, 0.0))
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


add_area("Key", (-1.6, -2.2, 1.6), 420.0, 2.2, (1.0, 0.92, 0.80), (CENTER * 0.5, 0, 0))
add_area("Fill", (CENTER + 1.5, -2.0, -0.8), 260.0, 2.0, (0.62, 0.74, 1.0), (CENTER * 0.5, 0, 0))
add_area("Rim", (CENTER * 0.5, 1.2, 1.8), 300.0, 1.6, (0.72, 0.83, 1.0), (CENTER * 0.5, 0, 0))

rows = []
for f in range(FRAME_START, FRAME_END + 1):
    t = (f - FRAME_START) / FPS
    angle_a = OMEGA_A * t
    angle_b = drive.omega_b() * t
    offset = drive.belt_offset_m(t)

    pulley_a.rotation_euler = (0.0, -angle_a, 0.0)
    pulley_b.rotation_euler = (0.0, -angle_b, 0.0)
    pulley_a.keyframe_insert(data_path="rotation_euler", frame=f)
    pulley_b.keyframe_insert(data_path="rotation_euler", frame=f)

    for i, obj in enumerate(marker_objs):
        p = path.point_at(offset + path.length_m * i / len(marker_objs))
        obj.location = (p[0], -0.065, p[1])
        obj.keyframe_insert(data_path="location", frame=f)

    scene.frame_set(f)
    rows.append({
        "frame": f,
        "time_s": t,
        "mode": MODE,
        "pulley_a_angle_nominal_deg": math.degrees(angle_a),
        "pulley_a_angle_measured_deg": math.degrees(-pulley_a.rotation_euler.y),
        "pulley_b_angle_nominal_deg": math.degrees(angle_b),
        "pulley_b_angle_measured_deg": math.degrees(-pulley_b.rotation_euler.y),
        "belt_offset_nominal_m": offset,
        "belt_offset_wrapped_m": offset % path.length_m,
    })

for obj in (pulley_a, pulley_b, *marker_objs):
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

with open(os.path.join(BASE, "validation", f"blender_motion_{MODE}.csv"), "w", newline="", encoding="utf-8") as fp:
    w = csv.DictWriter(fp, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)

scene["mode"] = MODE
scene["radius_a_m"] = R_A
scene["radius_b_m"] = R_B
scene["center_distance_m"] = CENTER
scene["belt_length_m"] = path.length_m
scene["wrap_a_deg"] = math.degrees(path.wrap_a_rad)
scene["wrap_b_deg"] = math.degrees(path.wrap_b_rad)
scene["note"] = "rigid no-slip centreline; markers show belt travel; no contact/flex"

scene.frame_set(FRAME_START)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("BUILD_DONE", MODE, BLEND_PATH, "length", path.length_m)
