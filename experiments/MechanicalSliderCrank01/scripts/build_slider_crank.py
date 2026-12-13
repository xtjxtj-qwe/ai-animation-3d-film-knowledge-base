import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalSliderCrank01"
sys.path.insert(0, os.path.join(BASE, "scripts"))
from slider_kinematics import CRANK_R, ROD_L, solve, unwrap_deg  # noqa: E402

FRAME_START = 1
FRAME_END = 192
FPS = 24
# 24 frames per revolution at 1 rev/s.  Frame 192 samples 2865 deg;
# the loop back to frame 1 supplies the final 15 deg, i.e. 8 revs in 8 s.
ANGLE_PER_FRAME = 360.0 / FPS
GUIDE_Z = 2.40
Y0 = 0.0
ROD_Y = -0.0001  # render-order bias only; keeps planar joint error below 0.001 m
PIN_DEPTH = 0.90


def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def mat(name, color, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return m


def emit_mat(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = 2.0
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def link_obj(obj):
    bpy.context.scene.collection.objects.link(obj)


def make_box_center(name, center, dims, material):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        v.co.x = v.co.x * dims[0] + center[0]
        v.co.y = v.co.y * dims[1] + center[1]
        v.co.z = v.co.z * dims[2] + center[2]
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    link_obj(obj)
    return obj


def make_rod(name, length, material, width=0.14, depth=0.11):
    """Rigid bar from local (0,0,0) to (length,0,0)."""
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        v.co.x = (v.co.x + 0.5) * length
        v.co.y = v.co.y * depth
        v.co.z = v.co.z * width
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    link_obj(obj)
    return obj


def make_cylinder_y(name, radius, depth, material, location=(0, 0, 0), parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=32,
        radius1=radius, radius2=radius, depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    obj.location = location
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    if parent is not None:
        obj.parent = parent
    link_obj(obj)
    return obj


def make_text(name, body, location, size=0.18, material=None):
    cu = bpy.data.curves.new(name + "_curve", type='FONT')
    cu.body = body
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.size = size
    cu.extrude = 0.010
    cu.bevel_depth = 0.002
    obj = bpy.data.objects.new(name, cu)
    obj.location = location
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    if material:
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
scene.eevee.taa_render_samples = 32
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.0

world = bpy.data.worlds.new("World_SliderCrank")
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.018, 0.025, 0.035, 1.0)
bg.inputs["Strength"].default_value = 0.20
scene.world = world

M_FLOOR = mat("M_Floor", (0.035, 0.042, 0.050), metallic=0.0, roughness=0.86)
M_WALL = mat("M_Wall", (0.020, 0.026, 0.034), metallic=0.0, roughness=0.74)
M_POST = mat("M_Post", (0.075, 0.085, 0.100), metallic=0.35, roughness=0.52)
M_GUIDE = mat("M_Guide", (0.16, 0.18, 0.21), metallic=0.35, roughness=0.42)
M_CRANK = mat("M_Crank_Orange", (0.95, 0.30, 0.055), metallic=0.15, roughness=0.42)
M_ROD = mat("M_Rod_Green", (0.05, 0.48, 0.22), metallic=0.20, roughness=0.38)
M_SLIDER = mat("M_Slider_Blue", (0.04, 0.23, 0.80), metallic=0.20, roughness=0.38)
M_PIN_A = mat("M_Pin_A", (0.98, 0.78, 0.22), metallic=0.75, roughness=0.26, emission=(0.35, 0.20, 0.02), emission_strength=0.35)
M_PIN_BC = mat("M_Pin_BC", (0.95, 0.96, 0.90), metallic=0.55, roughness=0.24, emission=(0.22, 0.26, 0.28), emission_strength=0.4)
M_TEXT = emit_mat("M_Text", (0.82, 0.92, 1.0))

# Floor, wall and fixed guide/frame.
make_box_center("Floor", (2.0, 0.0, -0.10), (20.0, 20.0, 0.20), M_FLOOR)
make_box_center("BackWall", (2.0, 0.88, 2.40), (12.0, 0.12, 7.0), M_WALL)
make_box_center("CrankPost_A", (0.0, 0.0, GUIDE_Z / 2.0), (0.20, 0.20, GUIDE_Z), M_POST)
make_box_center("GuidePost_L", (0.80, 0.45, GUIDE_Z / 2.0), (0.16, 0.16, GUIDE_Z - 0.30), M_POST)
make_box_center("GuidePost_R", (4.80, 0.45, GUIDE_Z / 2.0), (0.16, 0.16, GUIDE_Z - 0.30), M_POST)

# Horizontal guide rails, fixed. They are placed behind the linkage for legibility.
make_box_center("Guide_Top", (2.80, 0.45, GUIDE_Z + 0.45), (4.60, 0.28, 0.12), M_GUIDE)
make_box_center("Guide_Bottom", (2.80, 0.45, GUIDE_Z - 0.45), (4.60, 0.28, 0.12), M_GUIDE)

# Rigid links.
crank = make_rod("Crank_AB", CRANK_R, M_CRANK, width=0.17, depth=0.06)
crank.location = (0.0, Y0, GUIDE_Z)

rod = make_rod("ConnectingRod_BC", ROD_L, M_ROD, width=0.14, depth=0.10)

slider = make_box_center("Slider_C", (0.0, 0.0, 0.0), (0.82, 0.55, 0.56), M_SLIDER)
slider.location = (0.0, Y0, GUIDE_Z)
slider.rotation_mode = 'XYZ'
slider.rotation_euler = (0.0, 0.0, 0.0)
slider["role"] = "slider block; only X translation, no rotation"

# Joints.
pin_a = make_cylinder_y("Joint_A", 0.105, 0.30, M_PIN_A, (0.0, Y0, GUIDE_Z))
pin_b = make_cylinder_y("Joint_B", 0.095, PIN_DEPTH, M_PIN_BC, (CRANK_R, 0.0, 0.0), crank)
pin_c = make_cylinder_y("Joint_C", 0.095, PIN_DEPTH, M_PIN_BC, (0.0, 0.0, 0.0), slider)

# Labels.
label_a = make_text("Label_A", "A", (-0.02, -0.46, GUIDE_Z - 0.32), 0.20, M_TEXT)
label_b = make_text("Label_B", "B", (0.0, -0.46, 0.0), 0.18, M_TEXT)
label_c = make_text("Label_C", "C", (0.0, -0.46, 0.0), 0.18, M_TEXT)

# Camera: fixed side-on orthographic view of the X-Z plane.
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 8.6
cam = bpy.data.objects.new("Camera", cam_data)
link_obj(cam)
cam.location = (2.0, -12.0, 2.40)
look_at(cam, (2.0, 0.0, 2.40))
scene.camera = cam


def add_area(name, loc, energy, size, color=(1, 1, 1), target=(2, 0, 2.4)):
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


add_area("Key", (-2.8, -5.5, 7.0), 950, 5.0, (1.0, 0.93, 0.84))
add_area("Fill", (7.5, -5.0, 3.2), 520, 6.0, (0.65, 0.80, 1.0))
add_area("Back", (2.0, 3.8, 8.0), 700, 4.0, (0.70, 0.82, 1.0))

prev_rod = None
for f in range(FRAME_START, FRAME_END + 1):
    theta = ANGLE_PER_FRAME * (f - FRAME_START)
    p = solve(theta)
    B = p["B"]
    C = p["C"]
    rod_angle = p["rod_angle_deg"]
    if prev_rod is not None:
        rod_angle = unwrap_deg(prev_rod, rod_angle)
    prev_rod = rod_angle

    crank.rotation_mode = 'XYZ'
    crank.rotation_euler = (0.0, -math.radians(theta), 0.0)
    crank.keyframe_insert(data_path="rotation_euler", frame=f)

    rod.location = (B[0], ROD_Y, GUIDE_Z + B[1])
    rod.rotation_euler = (0.0, -math.radians(rod_angle), 0.0)
    rod.keyframe_insert(data_path="location", frame=f)
    rod.keyframe_insert(data_path="rotation_euler", frame=f)

    slider.location = (C[0], Y0, GUIDE_Z + C[1])
    slider.keyframe_insert(data_path="location", frame=f)

    label_b.location = (B[0] + 0.15, -0.46, GUIDE_Z + B[1] + 0.18)
    label_b.keyframe_insert(data_path="location", frame=f)
    label_c.location = (C[0] + 0.02, -0.46, GUIDE_Z + 0.38)
    label_c.keyframe_insert(data_path="location", frame=f)

    if f == FRAME_START:
        scene["mechanism_note"] = "Slider-crank: A=(0,0), r=1.0, L=3.0; C=(x,0) with x=r*cos(theta)+sqrt(L^2-r^2*sin^2(theta)); fixed +sqrt branch."
    scene["last_B_x"] = B[0]
    scene["last_B_z"] = B[1]
    scene["last_C_x"] = C[0]

for ob in (crank, rod, slider, label_b, label_c):
    if ob.animation_data and ob.animation_data.action:
        for fc in ob.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

scene.frame_set(FRAME_START)
scene.render.filepath = os.path.join(BASE, "frames", "frame_")
scene["link_lengths"] = "r=1.0; L=3.0"
scene["guide"] = "horizontal X rails at z=2.40; slider only X translation, no rotation"
scene["frame_range"] = "1-192 @ 24fps; theta=0..2865 deg (7.958 sampled revs; loop completes 8 revs)"
scene["camera"] = "ORTHO, (2,-12,2.40), scale 8.6, looking +Y"

out = os.path.join(BASE, "blend", "MechanicalSliderCrank01.blend")
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
print("OBJECTS", len(bpy.data.objects))
print("FINAL_STATE", scene["last_B_x"], scene["last_B_z"], scene["last_C_x"])
