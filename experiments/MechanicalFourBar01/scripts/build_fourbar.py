import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Vector

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalFourBar01"
sys.path.insert(0, os.path.join(BASE, "scripts"))
from fourbar_kinematics import (  # noqa: E402
    A,
    D,
    GROUND_AD,
    CRANK_AB,
    COUPLER_BC,
    ROCKER_CD,
    solve,
    unwrap_deg,
)

FRAME_START = 1
FRAME_END = 192
FPS = 24
REVOLUTIONS = 2
ANGLE_END = 360.0 * REVOLUTIONS
GROUND_Z = 1.90
Y0 = 0.0
GROUND_Y = 0.15


def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def mat(name, color, metallic=0.0, roughness=0.5, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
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
    """Rigid rectangular bar from local (0,0,0) to (length,0,0)."""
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
    obj.scale = (1.0, 1.0, 1.0)
    link_obj(obj)
    return obj


def make_cylinder_y(name, radius, depth, material, location=(0, 0, 0), parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=32,
        radius1=radius,
        radius2=radius,
        depth=depth,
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
    # Text local X-Y plane -> world X-Z plane, facing the camera at -Y.
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    if material:
        cu.materials.append(material)
    link_obj(obj)
    return obj


def make_curve(name, points, material, bevel=0.008, y=0.34):
    cu = bpy.data.curves.new(name + "_curve", type='CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = 1
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    spline = cu.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for p, (x, z) in zip(spline.points, points):
        p.co = (x, y, z, 1.0)
    obj = bpy.data.objects.new(name, cu)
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

world = bpy.data.worlds.new("World_FourBar")
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.018, 0.025, 0.035, 1.0)
bg.inputs["Strength"].default_value = 0.20
scene.world = world

# Materials
M_FLOOR = mat("M_Floor", (0.035, 0.042, 0.050), metallic=0.0, roughness=0.86)
M_WALL = mat("M_Wall", (0.020, 0.026, 0.034), metallic=0.0, roughness=0.74)
M_POST = mat("M_Post", (0.075, 0.085, 0.100), metallic=0.35, roughness=0.52)
M_GROUND = mat("M_Ground", (0.16, 0.18, 0.20), metallic=0.25, roughness=0.45)
M_CRANK = mat("M_Crank_Orange", (0.95, 0.30, 0.055), metallic=0.15, roughness=0.42)
M_COUPLER = mat("M_Coupler_Green", (0.05, 0.48, 0.22), metallic=0.20, roughness=0.38)
M_ROCKER = mat("M_Rocker_Blue", (0.04, 0.23, 0.80), metallic=0.20, roughness=0.38)
M_PIN = mat("M_Pin", (0.98, 0.78, 0.22), metallic=0.75, roughness=0.26, emission=(0.35, 0.20, 0.02), emission_strength=0.35)
M_PIN_BC = mat("M_Pin_BC", (0.95, 0.96, 0.90), metallic=0.55, roughness=0.24, emission=(0.22, 0.26, 0.28), emission_strength=0.4)
M_TRACE_B = mat("M_Trace_B", (0.45, 0.18, 0.05), metallic=0.0, roughness=0.8, emission=(0.20, 0.06, 0.01), emission_strength=0.25)
M_TRACE_C = mat("M_Trace_C", (0.08, 0.26, 0.15), metallic=0.0, roughness=0.8, emission=(0.02, 0.10, 0.05), emission_strength=0.25)
M_TEXT = emit_mat("M_Text", (0.82, 0.92, 1.0))

# Static set: floor, back wall, two fixed mounting posts, fixed ground link.
make_box_center("Floor", (2.0, 0.0, -0.10), (20.0, 20.0, 0.20), M_FLOOR)
make_box_center("BackWall", (2.0, 0.78, 2.80), (12.0, 0.12, 7.0), M_WALL)
make_box_center("MountPost_A", (0.0, 0.0, GROUND_Z / 2.0), (0.18, 0.18, GROUND_Z), M_POST)
make_box_center("MountPost_D", (GROUND_AD, 0.0, GROUND_Z / 2.0), (0.18, 0.18, GROUND_Z), M_POST)

ground = make_rod("Ground_AD", GROUND_AD, M_GROUND, width=0.18, depth=0.16)
ground.location = (A[0], GROUND_Y, GROUND_Z)

# Link objects.  Each mesh is rigid and starts at local (0,0,0).
crank = make_rod("Crank_AB", CRANK_AB, M_CRANK, width=0.16, depth=0.11)
crank.location = (A[0], Y0, GROUND_Z)

coupler = make_rod("Coupler_BC", COUPLER_BC, M_COUPLER, width=0.13, depth=0.10)
rocker = make_rod("Rocker_CD", ROCKER_CD, M_ROCKER, width=0.15, depth=0.10)
rocker.location = (D[0], Y0, GROUND_Z)

# Joint pins.  A and D are fixed; B is a child of the crank; C is a child of the coupler.
pin_a = make_cylinder_y("Joint_A", 0.105, 0.28, M_PIN, (A[0], Y0, GROUND_Z))
pin_d = make_cylinder_y("Joint_D", 0.105, 0.28, M_PIN, (D[0], Y0, GROUND_Z))
pin_b = make_cylinder_y("Joint_B", 0.095, 0.28, M_PIN_BC, (CRANK_AB, 0.0, 0.0), crank)
pin_c = make_cylinder_y("Joint_C", 0.095, 0.28, M_PIN_BC, (COUPLER_BC, 0.0, 0.0), coupler)

# Static and moving labels; B/C labels are keyed in world space to stay upright.
label_a = make_text("Label_A", "A", (A[0] - 0.02, -0.42, GROUND_Z - 0.38), 0.20, M_TEXT)
label_d = make_text("Label_D", "D", (D[0] + 0.02, -0.42, GROUND_Z - 0.38), 0.20, M_TEXT)
label_b = make_text("Label_B", "B", (0.0, -0.42, 0.0), 0.18, M_TEXT)
label_c = make_text("Label_C", "C", (0.0, -0.42, 0.0), 0.18, M_TEXT)

# Motion traces: one crank circle and the coupler point loop, placed behind the links.
b_path = []
for i in range(97):
    th = math.radians(i * 360.0 / 96.0)
    b_path.append((A[0] + CRANK_AB * math.cos(th), A[1] + CRANK_AB * math.sin(th)))
c_path = []
for i in range(129):
    p = solve(i * 360.0 / 128.0)
    c_path.append(p["C"])
make_curve("Trace_B", b_path, M_TRACE_B, bevel=0.006)
make_curve("Trace_C", c_path, M_TRACE_C, bevel=0.006)

# Camera: side-on orthographic view of the X-Z mechanism plane.
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 9.0
cam_data.lens = 50.0
cam = bpy.data.objects.new("Camera", cam_data)
link_obj(cam)
cam.location = (2.0, -12.0, 2.20)
look_at(cam, (2.0, 0.0, 2.20))
scene.camera = cam

# Simple technical lighting: key, fill and a soft back light.
def add_area(name, loc, energy, size, color=(1, 1, 1), target=(2, 0, 2.2)):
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

# Build animation from one closed-form solution per frame.
prev_coupler = None
prev_rocker = None
for f in range(FRAME_START, FRAME_END + 1):
    u = (f - FRAME_START) / float(FRAME_END - FRAME_START)
    theta = ANGLE_END * u
    p = solve(theta)
    coupler_angle = p["coupler_angle_deg"]
    rocker_angle = p["rocker_angle_deg"]
    if prev_coupler is not None:
        coupler_angle = unwrap_deg(prev_coupler, coupler_angle)
    if prev_rocker is not None:
        rocker_angle = unwrap_deg(prev_rocker, rocker_angle)
    prev_coupler = coupler_angle
    prev_rocker = rocker_angle

    B = p["B"]
    C = p["C"]

    crank.rotation_mode = 'XYZ'
    crank.rotation_euler = (0.0, -math.radians(theta), 0.0)
    crank.keyframe_insert(data_path="rotation_euler", frame=f)

    coupler.location = (B[0], Y0, GROUND_Z + B[1])
    coupler.rotation_euler = (0.0, -math.radians(coupler_angle), 0.0)
    coupler.keyframe_insert(data_path="location", frame=f)
    coupler.keyframe_insert(data_path="rotation_euler", frame=f)

    rocker.rotation_mode = 'XYZ'
    rocker.rotation_euler = (0.0, -math.radians(rocker_angle), 0.0)
    rocker.keyframe_insert(data_path="rotation_euler", frame=f)

    label_b.location = (B[0] + 0.15, -0.42, GROUND_Z + B[1] + 0.12)
    label_b.keyframe_insert(data_path="location", frame=f)
    label_c.location = (C[0] + 0.15, -0.42, GROUND_Z + C[1] + 0.12)
    label_c.keyframe_insert(data_path="location", frame=f)

    # Record solved world points in a custom property for quick inspection.
    if f == FRAME_START:
        scene["mechanism_note"] = "Four-bar crank-rocker: A(0,0), D(4,0), AB=1.5, BC=3.1, CD=2.6; C solved at circle intersection; branch +1."
    scene["last_B_x"] = B[0]
    scene["last_B_z"] = B[1]
    scene["last_C_x"] = C[0]
    scene["last_C_z"] = C[1]

# Linear interpolation because every frame is explicitly solved.
for ob in (crank, coupler, rocker, label_b, label_c):
    if ob.animation_data and ob.animation_data.action:
        for fc in ob.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

# Scene static pose at frame 1.
scene.frame_set(FRAME_START)
scene.render.filepath = os.path.join(BASE, "frames", "frame_")
scene["link_lengths"] = "AD=4.0; AB=1.5; BC=3.1; CD=2.6"
scene["branch"] = "+1 (upper branch at theta=0)"
scene["frame_range"] = "1-192 @ 24fps; theta=0..720 deg (2 revolutions)"
scene["camera"] = "ORTHO, (2,-12,2.20), scale 8.8, looking +Y"

out = os.path.join(BASE, "blend", "MechanicalFourBar01.blend")
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
print("OBJECTS", len(bpy.data.objects))
print("FRAMES", FRAME_START, FRAME_END)
print("FINAL_STATE", scene["last_B_x"], scene["last_B_z"], scene["last_C_x"], scene["last_C_z"])

