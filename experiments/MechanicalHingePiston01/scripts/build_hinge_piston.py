import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalHingePiston01"
BLEND_DIR = os.path.join(BASE, "blend")
os.makedirs(BLEND_DIR, exist_ok=True)

# ----------------------------------------------------------------------
# Scene units: 1 Blender unit = 1 meter. Door opening 1.6 x 2.2 m.
# Hinge axis: H = (-0.80, 0.00, 1.25). Door opens +Y around world Z.
# Cylinder base: B = (1.55, -0.95, 1.35). Door clevis: P = H + (0.50, -0.18, 0.15).
# ----------------------------------------------------------------------
H = Vector((-0.80, 0.00, 1.25))
B = Vector((1.55, -0.95, 1.35))
P_LOCAL = Vector((0.50, -0.18, 0.15))
BODY_LEN = 0.80

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 192
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.eevee.taa_render_samples = 24
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 15
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.25
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = 0.0

# World
world = bpy.data.worlds.new("World_Hinge")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.018, 0.023, 0.030, 1.0)
bg.inputs["Strength"].default_value = 0.35

# ----------------------------------------------------------------------
# Materials
# ----------------------------------------------------------------------
def mat(name, color, metallic, roughness, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission[0], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission[1]
    return m

MAT_DOOR = mat("M_Door_Orange", (0.42, 0.10, 0.025), 0.35, 0.42)
MAT_DARK = mat("M_Dark_Steel", (0.055, 0.065, 0.075), 0.75, 0.38)
MAT_STEEL = mat("M_Cylinder_Steel", (0.10, 0.11, 0.12), 0.85, 0.28)
MAT_CHROME = mat("M_Rod_Chrome", (0.65, 0.68, 0.70), 0.95, 0.15)
MAT_FLOOR = mat("M_Floor", (0.035, 0.040, 0.045), 0.25, 0.72)
MAT_WALL = mat("M_Wall", (0.030, 0.035, 0.042), 0.15, 0.62)
MAT_RED = mat("M_Base_Pin_Red", (0.55, 0.035, 0.020), 0.70, 0.30)
MAT_GREEN = mat("M_Clevis_Green", (0.03, 0.48, 0.10), 0.45, 0.32)
MAT_YELLOW = mat("M_Clevis_Plate", (0.55, 0.35, 0.04), 0.55, 0.35)

# ----------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------
def link_object(name, mesh, location, parent=None, material=None):
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    obj.location = location
    if material is not None:
        obj.data.materials.append(material)
    return obj

def box(name, center, size, material, parent=None, bevel=0.012):
    sx, sy, sz = size
    verts = [
        (-sx/2, -sy/2, -sz/2), (sx/2, -sy/2, -sz/2),
        (sx/2, sy/2, -sz/2), (-sx/2, sy/2, -sz/2),
        (-sx/2, -sy/2, sz/2), (sx/2, -sy/2, sz/2),
        (sx/2, sy/2, sz/2), (-sx/2, sy/2, sz/2),
    ]
    faces = [(0,1,2,3), (4,7,6,5), (0,4,5,1), (1,5,6,2), (2,6,7,3), (3,7,4,0)]
    me = bpy.data.meshes.new(name + "_mesh")
    me.from_pydata(verts, [], faces)
    me.update()
    obj = link_object(name, me, center, parent, material)
    if bevel:
        mod = obj.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
    return obj

def cyl(name, radius, depth, material, location, parent=None, axis='Z', segments=24, shift_to_start=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=radius, radius2=radius, depth=depth
    )
    if axis == 'Y':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0,0,0), matrix=Matrix.Rotation(math.radians(-90), 3, 'X'))
        if shift_to_start:
            bmesh.ops.translate(bm, verts=bm.verts, vec=(0, depth/2, 0))
    elif axis == 'X':
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0,0,0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    me = bpy.data.meshes.new(name + "_mesh")
    bm.to_mesh(me)
    bm.free()
    me.update()
    obj = link_object(name, me, location, parent, material)
    return obj

def empty(name, location, parent=None, size=0.08, kind='PLAIN_AXES'):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.empty_display_type = kind
    obj.empty_display_size = size
    if parent is not None:
        obj.parent = parent
    obj.location = location
    return obj

# ----------------------------------------------------------------------
# Static set: floor, frame, back wall, base bracket
# ----------------------------------------------------------------------
box("Floor", (0.0, 0.0, -0.08), (6.0, 5.0, 0.16), MAT_FLOOR, bevel=0.0)
box("BackWall", (0.0, 1.78, 1.45), (4.8, 0.12, 3.0), MAT_WALL, bevel=0.0)
box("FramePost_L", (-0.95, -0.06, 1.25), (0.16, 0.24, 2.50), MAT_DARK)
box("FramePost_R", (0.95, -0.06, 1.25), (0.16, 0.24, 2.50), MAT_DARK)
box("FrameTop", (0.0, -0.06, 2.43), (2.10, 0.24, 0.18), MAT_DARK)
box("BaseBracket", (1.55, -0.95, 1.10), (0.52, 0.42, 0.50), MAT_DARK)
box("BaseBracketMast", (1.55, -0.95, 0.58), (0.18, 0.18, 1.08), MAT_DARK)
box("BaseBracketFoot", (1.55, -0.95, 0.10), (0.62, 0.54, 0.20), MAT_DARK)

# ----------------------------------------------------------------------
# Hinge: fixed pivot, fixed axis pin, door and hinge barrels
# ----------------------------------------------------------------------
hinge = empty("HingePivot", H, None, 0.16)
hinge.rotation_mode = 'XYZ'

hinge_pin = cyl("HingeAxisPin", 0.055, 2.55, MAT_STEEL, (0,0,0), None, axis='Z', segments=20)
hinge_pin.location = H + Vector((0, 0, 0.0))
cyl("HingeAxisCapTop", 0.105, 0.10, MAT_STEEL, H + Vector((0, 0, 1.30)), None, axis='Z', segments=20)
cyl("HingeAxisCapBottom", 0.105, 0.10, MAT_STEEL, H + Vector((0, 0, -1.30)), None, axis='Z', segments=20)

# Door object origin is at the hinge, so local X is the door leaf direction.
door = box("DoorLeaf", (0.84, 0.0, 0.0), (1.60, 0.16, 2.20), MAT_DOOR, hinge, bevel=0.018)
door["role"] = "door body; origin at hinge"

# Recessed inner plate + ribs, all parented to the hinge
box("DoorInnerPlate", (0.84, 0.105, 0.0), (1.42, 0.035, 1.92), MAT_DARK, hinge, bevel=0.008)
for i, x in enumerate((0.32, 0.84, 1.36)):
    box(f"DoorRib_V{i}", (x, -0.115, 0.0), (0.055, 0.035, 1.98), MAT_DARK, hinge, bevel=0.006)
box("DoorRib_Top", (0.84, -0.12, 1.02), (1.50, 0.040, 0.060), MAT_DARK, hinge, bevel=0.006)
box("DoorRib_Bottom", (0.84, -0.12, -1.02), (1.50, 0.040, 0.060), MAT_DARK, hinge, bevel=0.006)

for i, z in enumerate((-0.82, 0.82)):
    cyl(f"HingeBarrel_{i}", 0.085, 0.34, MAT_DARK, (0.0, 0.0, z), hinge, axis='Z', segments=20)

# Door clevis: a visible bracket + green pin, parented to the door.
clevis = empty("DoorClevis", P_LOCAL, hinge, 0.12)
box("ClevisPlate", (0.0, 0.0, 0.0), (0.28, 0.10, 0.30), MAT_YELLOW, clevis, bevel=0.010)
box("ClevisNeck", (0.0, 0.10, 0.0), (0.16, 0.20, 0.16), MAT_DARK, clevis, bevel=0.008)
cyl("ClevisPin", 0.070, 0.18, MAT_GREEN, (0,0,0), clevis, axis='Z', segments=20)

# ----------------------------------------------------------------------
# Cylinder base + aim + body
# ----------------------------------------------------------------------
base = empty("CylinderBase", B, None, 0.12)
base_pin = cyl("BasePin_Red", 0.075, 0.20, MAT_RED, (0,0,0), None, axis='X', segments=20)
base_pin.location = B

aim = empty("CylinderAim", B, None, 0.12)
con = aim.constraints.new('TRACK_TO')
con.name = "AimAtDoorClevis"
con.target = clevis
con.track_axis = 'TRACK_Y'
con.up_axis = 'UP_Z'
con.use_target_z = False

body = cyl("CylinderBody", 0.095, BODY_LEN, MAT_STEEL, (0,0,0), aim, axis='Y', segments=24, shift_to_start=True)
# small end caps / collar for visual reading, still part of the cylinder body
cyl("CylinderRearCollar", 0.125, 0.10, MAT_DARK, (0,0.05,0), aim, axis='Y', segments=20)
cyl("CylinderFrontCollar", 0.115, 0.06, MAT_DARK, (0,BODY_LEN-0.03,0), aim, axis='Y', segments=20)

# Piston rod: origin at cylinder front (local Y=0.80), local length 1.0; Y scale driven by span.
rod = cyl("PistonRod", 0.050, 1.0, MAT_CHROME, (0, BODY_LEN, 0), aim, axis='Y', segments=20, shift_to_start=True)
rod.scale[1] = 1.0

tip = empty("RodTip", (0, 1.0, 0), rod, 0.10)
rod_end = cyl("RodEndPin", 0.068, 0.16, MAT_GREEN, (0,0,0), tip, axis='Z', segments=20)

# Driver: rod Y scale = distance(CylinderAim, DoorClevis) - BODY_LEN.
fc = rod.driver_add("scale", 1)
drv = fc.driver
drv.type = 'SCRIPTED'
var = drv.variables.new()
var.name = "span"
var.type = 'LOC_DIFF'
var.targets[0].id = aim
var.targets[1].id = clevis
var.targets[0].transform_space = 'WORLD_SPACE'
var.targets[1].transform_space = 'WORLD_SPACE'
drv.expression = "span - 0.80"

# Limit hinge travel; actual motion is the F-Curve, the limit only prevents invalid pose.
lim = hinge.constraints.new('LIMIT_ROTATION')
lim.name = "HingeTravel_0_95"
lim.owner_space = 'LOCAL'
lim.use_limit_x = False
lim.use_limit_y = False
lim.use_limit_z = True
lim.min_z = 0.0
lim.max_z = math.radians(95.0)

# Door animation: 1.0 s-6.0 s open, 6-8 s hold. Non-linear spacing.
door_keys = [
    (1, 0.0), (24, 0.0), (36, 2.0), (60, 18.0),
    (90, 44.0), (120, 76.0), (138, 91.0), (144, 95.0), (192, 95.0),
]
for f, deg in door_keys:
    hinge.rotation_euler[2] = math.radians(deg)
    hinge.keyframe_insert(data_path="rotation_euler", index=2, frame=f)
if hinge.animation_data and hinge.animation_data.action:
    for fc in hinge.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'

# ----------------------------------------------------------------------
# Lights and camera: fixed side 3/4 view, no camera movement.
# ----------------------------------------------------------------------
def area_light(name, location, energy, size, color, target=None):
    data = bpy.data.lights.new(name, type='AREA')
    data.energy = energy
    data.shape = 'DISK'
    data.size = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    if target is not None:
        c = obj.constraints.new('TRACK_TO')
        c.target = target
        c.track_axis = 'TRACK_NEGATIVE_Z'
        c.up_axis = 'UP_Y'
    return obj

target = empty("CameraTarget", (-0.05, 0.10, 1.30), None, 0.10)
key = area_light("Key_Area", (-2.6, -2.8, 4.8), 700, 4.0, (1.0, 0.93, 0.84), target)
fill = area_light("Fill_Area", (3.5, -1.6, 2.6), 260, 3.0, (0.72, 0.84, 1.0), target)
rim = area_light("Rim_Area", (1.8, 1.3, 3.8), 300, 2.5, (0.80, 0.90, 1.0), target)

cam_data = bpy.data.cameras.new("Camera")
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
cam.location = (-2.00, -6.00, 2.70)
cam_data.lens = 48
cam_data.sensor_width = 36
cam_data.clip_start = 0.05
cam_data.clip_end = 100
cam_data.dof.use_dof = True
cam_data.dof.focus_object = target
cam_data.dof.aperture_fstop = 8.0
c = cam.constraints.new('TRACK_TO')
c.target = target
c.track_axis = 'TRACK_NEGATIVE_Z'
c.up_axis = 'UP_Y'
scene.camera = cam

# Metadata for reproducibility
scene["hinge_world"] = list(H)
scene["cylinder_base_world"] = list(B)
scene["clevis_local_on_door"] = list(P_LOCAL)
scene["cylinder_body_len"] = BODY_LEN
scene["door_open_deg"] = 95.0
scene["mechanism_note"] = "Door angle is input; rod length is driven by world distance between CylinderAim and DoorClevis."

# Save
out = os.path.join(BLEND_DIR, "MechanicalHingePiston01.blend")
bpy.ops.wm.save_as_mainfile(filepath=out)
print("BUILD_OK", out)
print("OBJECTS", len(bpy.data.objects))
print("HINGE", tuple(hinge.matrix_world.translation))
print("BASE", tuple(aim.matrix_world.translation))
print("CLEVIS", tuple(clevis.matrix_world.translation))
print("DRIVER", drv.expression, "VARS", [v.name for v in drv.variables])
