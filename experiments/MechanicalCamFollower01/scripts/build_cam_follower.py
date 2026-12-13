import bpy
import bmesh
import math
import os
import sys

from mathutils import Vector

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
sys.path.insert(0, os.path.join(BASE, "scripts"))
import cam_kinematics as ck  # noqa: E402

FRAME_START = 1
FRAME_END = 192
FPS = 24
ANGLE_PER_FRAME = 360.0 / (2.0 * FPS)  # 0.5 rev/s at 24 fps = 7.5 deg/frame
CAM_Z = 2.00
Y0 = 0.0
CAM_THICK = 0.30
ROD_LEN = 1.40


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


def make_cylinder_y(name, radius, depth, material, location=(0, 0, 0), parent=None, segments=40):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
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


def make_cam_plate(name, points, thickness, material):
    n = len(points) - 1
    verts = []
    for y in (-thickness / 2.0, thickness / 2.0):
        for x, z in points[:-1]:
            verts.append((x, y, z))
    faces = []
    # front/back n-gons, then side quads
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple(range(n, 2 * n)))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    link_obj(obj)
    return obj


def make_rod(name, length, width, depth, material):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        v.co.x = v.co.x * width
        v.co.y = v.co.y * depth
        v.co.z = (v.co.z + 0.5) * length
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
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

world = bpy.data.worlds.new("World_CamFollower")
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.018, 0.025, 0.035, 1.0)
bg.inputs["Strength"].default_value = 0.20
scene.world = world

M_FLOOR = mat("M_Floor", (0.035, 0.042, 0.050), roughness=0.86)
M_WALL = mat("M_Wall", (0.020, 0.026, 0.034), roughness=0.74)
M_POST = mat("M_Post", (0.075, 0.085, 0.100), metallic=0.35, roughness=0.52)
M_CAM = mat("M_Cam_Orange", (0.95, 0.30, 0.055), metallic=0.18, roughness=0.40)
M_HUB = mat("M_Hub", (0.20, 0.22, 0.26), metallic=0.55, roughness=0.30)
M_SHAFT = mat("M_Shaft", (0.55, 0.58, 0.62), metallic=0.70, roughness=0.26)
M_ROLLER = mat("M_Roller_Blue", (0.04, 0.23, 0.80), metallic=0.25, roughness=0.36)
M_ROD = mat("M_Rod_Green", (0.05, 0.48, 0.22), metallic=0.20, roughness=0.40)
M_GUIDE = mat("M_Guide", (0.16, 0.18, 0.21), metallic=0.35, roughness=0.44)
M_TEXT = emit_mat("M_Text", (0.82, 0.92, 1.0))

# Fixed backplate / stand.
make_box_center("BackWall", (0.0, 0.62, 3.00), (15.4, 0.10, 8.0), M_WALL)
make_box_center("BackPlate", (0.0, 0.42, 3.05), (7.0, 0.08, 6.0), M_POST)
make_box_center("BaseBeam", (0.0, 0.18, 0.22), (7.2, 0.30, 0.12), M_POST)

# Fixed cam shaft.
make_cylinder_y("CamShaft", 0.14, 0.92, M_SHAFT, (0.0, Y0, CAM_Z))

# Cam profile from the motion law.
points = ck.profile_points(1440)
cam = make_cam_plate("Cam", points, CAM_THICK, M_CAM)
cam.location = (0.0, Y0, CAM_Z)
cam.rotation_mode = 'XYZ'
cam["profile"] = "RB=1.5, RR=0.25, H=1.0; 3-4-5 polynomial; actual inward normal-offset profile"
# cam already linked by make_cam_plate

hub = make_cylinder_y("CamHub", 0.22, 0.58, M_HUB, (0.0, 0.0, 0.0), parent=cam)
# A small marker on the cam makes rotation legible without relying on the follower.
marker = make_box_center("CamMarker", (0.0, 0.0, 0.0), (0.10, 0.06, 0.16), M_TEXT)
marker.parent = cam
marker.location = (0.0, -0.19, 0.0)
cam_index = make_box_center("CamIndex", (0.0, 0.0, 0.0), (0.055, 0.035, 0.90), M_TEXT)
cam_index.parent = cam
cam_index.location = (0.0, -0.19, 0.95)

# Roller and follower are separate rigid objects; the roller centre is on the follower axis.
roller = make_cylinder_y("Roller", ck.RR, 0.40, M_ROLLER, (0.0, Y0, CAM_Z), segments=48)
roller_axle = make_cylinder_y("RollerAxle", 0.10, 0.52, M_SHAFT, (0.0, 0.0, 0.0), parent=roller)

follower = make_rod("FollowerRod", ROD_LEN, 0.16, 0.12, M_ROD)
follower.location = (0.0, Y0, CAM_Z)
follower.rotation_mode = 'XYZ'
follower.rotation_euler = (0.0, 0.0, 0.0)

# Fixed guide blocks at the top of the follower stroke.
make_box_center("Guide_L", (-0.22, Y0, 5.20), (0.14, 0.34, 0.16), M_GUIDE)
make_box_center("Guide_R", (0.22, Y0, 5.20), (0.14, 0.34, 0.16), M_GUIDE)
make_box_center("Guide_Cross", (0.0, 0.35, 5.20), (0.58, 0.08, 0.16), M_POST)

# Labels.
make_text("Label_Cam", "CAM", (0.0, -0.55, 0.78), 0.18, M_TEXT)
make_text("Label_Roller", "ROLLER", (0.0, -0.55, 4.30), 0.16, M_TEXT)
make_text("Label_Follower", "FOLLOWER", (0.45, -0.55, 5.40), 0.16, M_TEXT)

# Camera: fixed side-on orthographic view of the X-Z plane.
cam_data = bpy.data.cameras.new("Camera")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 13.6
cam_obj = bpy.data.objects.new("Camera", cam_data)
link_obj(cam_obj)
cam_obj.location = (0.0, -14.0, 3.10)
look_at(cam_obj, (0.0, 0.0, 3.10))
scene.camera = cam_obj


def add_area(name, loc, energy, size, color=(1, 1, 1), target=(0, 0, 3.3)):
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


add_area("Key", (-3.4, -6.0, 7.5), 1100, 5.0, (1.0, 0.93, 0.84))
add_area("Fill", (5.0, -5.0, 3.0), 650, 5.0, (0.65, 0.80, 1.0))
add_area("Back", (0.0, 4.5, 8.0), 800, 4.0, (0.70, 0.82, 1.0))

for f in range(FRAME_START, FRAME_END + 1):
    theta = ANGLE_PER_FRAME * (f - FRAME_START)
    p = ck.state(theta)
    s = p["s"]
    R = ck.RB + ck.RR + s

    cam.rotation_euler = (0.0, -math.radians(theta), 0.0)
    cam.keyframe_insert(data_path="rotation_euler", frame=f)

    roller.location = (0.0, Y0, CAM_Z + R)
    roller.keyframe_insert(data_path="location", frame=f)

    follower.location = (0.0, Y0, CAM_Z + R)
    follower.keyframe_insert(data_path="location", frame=f)

    if f == FRAME_START:
        scene["mechanism_note"] = (
            "Radial cam, translating roller follower. s(theta) is 3-4-5 polynomial: "
            "rise 0-90, dwell 90-150, return 150-270, dwell 270-360. "
            "Working profile is the inward normal offset of the pitch curve by Rr."
        )
        scene["theta_step"] = "7.5 deg/frame; 192 frames = 8.000 s at 24 fps; 0.5 rev/s"
        scene["theta_end"] = "1432.5 deg sampled; loop adds 7.5 deg to complete 4 revs"

for ob in (cam, roller, follower):
    if ob.animation_data and ob.animation_data.action:
        for fc in ob.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

scene.frame_set(FRAME_START)
scene.render.filepath = os.path.join(BASE, "frames", "frame_")
scene["camera"] = "ORTHO (0,-14,3.10), scale 13.6, looking +Y"
scene["profile_sample_count"] = "1440"
scene["roller_radius"] = ck.RR

out = os.path.join(BASE, "blend", "MechanicalCamFollower01.blend")
bpy.ops.wm.save_as_mainfile(filepath=out)
print("SAVED", out)
print("OBJECTS", len(bpy.data.objects))
print("PROFILE_POINTS", len(points))
print("CAM_RANGE", min(p[0] for p in points), max(p[0] for p in points), min(p[1] for p in points), max(p[1] for p in points))
