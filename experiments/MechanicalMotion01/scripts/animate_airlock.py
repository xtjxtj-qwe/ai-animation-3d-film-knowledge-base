import bpy
import math
import json
import os
from mathutils import Vector

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
BLEND_OUT = os.path.join(BASE, "blend", "airlock_C_mechanical_animated.blend")
DOCS = os.path.join(BASE, "docs")
FRAMES = os.path.join(BASE, "frames")
os.makedirs(DOCS, exist_ok=True)
os.makedirs(FRAMES, exist_ok=True)

scene = bpy.context.scene
scene.frame_start = 1
scene.frame_end = 240
scene.render.fps = 24
scene.render.fps_base = 1.0

# ---------------------------------------------------------------- helpers
def update():
    bpy.context.view_layer.update()

def make_empty(name, loc=(0, 0, 0), collection=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = loc
    (collection or scene.collection).objects.link(obj)
    update()
    return obj

def parent_keep_world(child, parent):
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw
    update()

def key_loc(obj, frame, xyz):
    obj.location = xyz
    obj.keyframe_insert(data_path="location", frame=frame)

def key_rot(obj, frame, xyz):
    obj.rotation_euler = xyz
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)

def key_scale(obj, frame, xyz):
    obj.scale = xyz
    obj.keyframe_insert(data_path="scale", frame=frame)

def all_bezier(obj):
    if not obj.animation_data or not obj.animation_data.action:
        return
    for fc in obj.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'

def box(name, loc, dims, mat, collection, bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)
    if bevel > 0:
        mod = obj.modifiers.new("EdgeBevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
    return obj

def cyl(name, loc, radius, depth, mat, collection, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)
    return obj

def area_light(name, loc, target, sx, sy, energy, color, collection, shadow=True):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size = sx
    ld.size_y = sy
    ld.energy = energy
    ld.color = color
    ld.use_shadow = shadow
    obj = bpy.data.objects.new(name, ld)
    obj.location = loc
    collection.objects.link(obj)
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return obj

def key_emission(mat, frame, value):
    b = mat.node_tree.nodes.get("Principled BSDF")
    if b and b.inputs.get("Emission Strength") is not None:
        b.inputs["Emission Strength"].default_value = value
        mat.node_tree.keyframe_insert(
            data_path='nodes["Principled BSDF"].inputs["Emission Strength"].default_value',
            frame=frame,
        )

# ---------------------------------------------------------------- collections
COL_MECH = bpy.data.collections.new("MECH_Controls")
scene.collection.children.link(COL_MECH)
COL_INNER = bpy.data.collections.new("INNER_ROOM")
scene.collection.children.link(COL_INNER)

# ---------------------------------------------------------------- controls
door_pivot = make_empty("DoorPivot", (1.68, -0.42, 1.98), COL_MECH)
door_pivot.rotation_mode = 'XYZ'
rotor = make_empty("LockRotor", (0.0, -0.62, 1.98), COL_MECH)
rotor.rotation_mode = 'XYZ'
parent_keep_world(rotor, door_pivot)

ctrl_beacon = make_empty("CTRL_Beacon", (0, 0, 0), COL_MECH)
ctrl_beacon["level"] = 4.0
ctrl_status = make_empty("CTRL_Status", (0, 0, 0), COL_MECH)
ctrl_status["level"] = 1.5

# ---------------------------------------------------------------- parent door
plate_names = ["Plate_TL", "Plate_TR", "Plate_ML", "Plate_MR", "Plate_B"]
window_names = ["WindowRing", "WindowRingInner", "WindowGlass", "WindowWarm"] + [f"WindowBolt_{i}" for i in range(8)]
bar_names = ["Bar_L", "Bar_R", "Bar_B"]
bar_housing_names = [f"BarHousing_{i}" for i in range(3)]

door_only = ["DoorBody", "Rib_H1", "Rib_H2", "DoorWarning"] + plate_names + window_names + bar_names + bar_housing_names
hub_names = ["Hub_Outer", "Hub_Inner", "Hub_Center"]
spoke_names = [f"Spoke_{i}" for i in range(4)]

for name in door_only:
    obj = bpy.data.objects.get(name)
    if obj:
        parent_keep_world(obj, door_pivot)

for name in hub_names + spoke_names:
    obj = bpy.data.objects.get(name)
    if obj:
        parent_keep_world(obj, rotor)

# door must only rotate around Z at hinge
con = door_pivot.constraints.new('LIMIT_ROTATION')
con.name = "HingeLimit"
con.owner_space = 'LOCAL'
con.use_limit_x = False
con.use_limit_y = False
con.use_limit_z = True
con.min_z = math.radians(-92.0)
con.max_z = 0.0

# ---------------------------------------------------------------- camera rig
cam = bpy.data.objects["Camera"]
target = bpy.data.objects["CameraTarget"]
cam.animation_data_clear()
target.animation_data_clear()
cam_rig = make_empty("CameraRig", (0, 0, 0), COL_MECH)
parent_keep_world(cam, cam_rig)
# Track To already exists and still targets CameraTarget
cam.data.dof.focus_object = target

# ---------------------------------------------------------------- inner room
mat_concrete = bpy.data.materials["C_Concrete"]
mat_dark = bpy.data.materials["C_DarkMetal"]
mat_cool = bpy.data.materials["C_EmissiveCool"]

box("Inner_Floor", (0, 3.0, -0.12), (5.0, 5.8, 0.24), mat_concrete, COL_INNER)
box("Inner_Ceiling", (0, 3.0, 4.12), (5.0, 5.8, 0.24), mat_concrete, COL_INNER)
box("Inner_BackWall", (0, 5.85, 2.0), (5.0, 0.24, 4.0), mat_concrete, COL_INNER)
box("Inner_Side_L", (-2.50, 3.0, 2.0), (0.24, 5.8, 4.0), mat_concrete, COL_INNER)
box("Inner_Side_R", (2.50, 3.0, 2.0), (0.24, 5.8, 4.0), mat_concrete, COL_INNER)
box("Inner_Threshold", (0, 0.10, 0.04), (3.4, 0.34, 0.08), mat_dark, COL_INNER)
cyl("Inner_Pipe_L", (-1.95, 4.8, 2.35), 0.075, 3.5, mat_dark, COL_INNER, rot=(0, 0, 0))
cyl("Inner_Pipe_R", (1.95, 4.8, 2.35), 0.075, 3.5, mat_dark, COL_INNER, rot=(0, 0, 0))
box("Inner_LightStrip", (0, 4.02, 2.5), (1.8, 0.06, 0.07), mat_cool, COL_INNER, bevel=0.005)
inner_light = area_light("Inner_Cool", (0, 3.0, 3.0), (0, 0.8, 2.0), 1.4, 1.4, 0.0, (0.55, 0.78, 1.0), COL_INNER, shadow=True)

# ---------------------------------------------------------------- timing
F_IDLE = 24
F_WARN_END = 48
F_PIN_START = [52, 58, 64, 70]
F_SPOKE_START = [76, 84, 92, 100]
F_DOOR_START = 122
F_DOOR_END = 196
F_STOP = 206

# door angle: slow breakaway, acceleration, deceleration, overshoot, settle
door_keys = [
    (1, 0.0),
    (F_DOOR_START, 0.0),
    (130, -3.0),
    (140, -18.0),
    (155, -45.0),
    (170, -72.0),
    (182, -86.0),
    (192, -90.5),
    (198, -91.5),
    (206, -90.0),
    (240, -90.0),
]
for f, deg in door_keys:
    key_rot(door_pivot, f, (0.0, 0.0, math.radians(deg)))
all_bezier(door_pivot)

# hub rotates 75 degrees; spokes rotate visibly before they retract
hub_keys = [(1, 0.0), (F_WARN_END, 0.0), (60, 22.0), (75, 52.0), (90, 70.0), (112, 75.0), (240, 75.0)]
for f, deg in hub_keys:
    key_rot(rotor, f, (0.0, math.radians(deg), 0.0))
all_bezier(rotor)

# locking pins: staggered retract into the frame, with a small snap-back
pin_axis = {
    "LockPin_0": ("x", -1.0),
    "LockPin_1": ("x", 1.0),
    "LockPin_2": ("z", 1.0),
    "LockPin_3": ("z", -1.0),
}
for i, name in enumerate(["LockPin_0", "LockPin_1", "LockPin_2", "LockPin_3"]):
    obj = bpy.data.objects[name]
    start = F_PIN_START[i]
    base = obj.location.copy()
    axis, sign = pin_axis[name]
    delta = Vector((0, 0, 0))
    setattr(delta, axis, sign * 0.22)
    key_loc(obj, 1, base)
    key_loc(obj, start, base)
    key_loc(obj, start + 12, base + delta)
    key_loc(obj, start + 16, base + delta * 0.92)
    key_loc(obj, start + 20, base + delta)
    all_bezier(obj)

# spokes: rotor-local radial retraction; scale along the spoke's long axis
for i, name in enumerate(spoke_names):
    obj = bpy.data.objects[name]
    # local radial direction from rotor centre
    world_delta = obj.matrix_world.translation - rotor.matrix_world.translation
    radial_local = rotor.matrix_world.inverted().to_3x3() @ world_delta
    radial = Vector((radial_local.x, 0.0, radial_local.z))
    if radial.length < 1e-5:
        radial = Vector((1, 0, 0))
    radial.normalize()
    start = F_SPOKE_START[i]
    base_loc = obj.location.copy()
    base_scale = obj.scale.copy()
    key_loc(obj, 1, base_loc)
    key_loc(obj, start, base_loc)
    key_loc(obj, start + 16, base_loc - radial * 0.28)
    key_loc(obj, start + 20, base_loc - radial * 0.31)
    key_loc(obj, start + 24, base_loc - radial * 0.28)
    key_scale(obj, 1, base_scale)
    key_scale(obj, start, base_scale)
    key_scale(obj, start + 16, (1.0, 1.0, 0.45))
    key_scale(obj, start + 20, (1.0, 1.0, 0.42))
    key_scale(obj, start + 24, (1.0, 1.0, 0.45))
    all_bezier(obj)

# hydraulic bars shorten slightly before the door moves
for name in bar_names:
    obj = bpy.data.objects[name]
    base = obj.scale.copy()
    key_scale(obj, 1, base)
    key_scale(obj, 82, base)
    key_scale(obj, 104, (base.x, base.y, 0.62))
    key_scale(obj, 112, (base.x, base.y, 0.58))
    key_scale(obj, 120, (base.x, base.y, 0.62))
    all_bezier(obj)

# camera: actual truck + dolly, not zoom
cam_rig_keys = [
    (1, (0.0, 0.0, 0.0)),
    (55, (-0.15, 0.35, 0.0)),
    (120, (-0.75, 1.00, 0.0)),
    (190, (-1.55, 1.60, 0.0)),
    (225, (-1.85, 1.80, -0.03)),
    (240, (-1.90, 1.85, -0.05)),
]
for f, xyz in cam_rig_keys:
    key_loc(cam_rig, f, xyz)
all_bezier(cam_rig)

target_keys = [
    (1, (0.55, -0.15, 1.98)),
    (55, (0.52, -0.15, 1.98)),
    (120, (0.42, -0.15, 1.98)),
    (190, (0.30, -0.15, 1.98)),
    (225, (0.24, -0.15, 1.98)),
    (240, (0.20, -0.15, 1.98)),
]
for f, xyz in target_keys:
    key_loc(target, f, xyz)
all_bezier(target)

# ---------------------------------------------------------------- lights / materials
# beacon: driver from a keyframed control property
beacon_driver = bpy.data.objects["B_Beacon"].data.driver_add("energy")
beacon_driver.driver.type = 'SCRIPTED'
beacon_var = beacon_driver.driver.variables.new()
beacon_var.name = "level"
beacon_var.type = 'SINGLE_PROP'
beacon_var.targets[0].id = ctrl_beacon
beacon_var.targets[0].data_path = '["level"]'
beacon_driver.driver.expression = "level"

beacon_keys = [
    (1, 4.0), (18, 4.0), (24, 18.0), (28, 4.0), (32, 18.0),
    (36, 4.0), (40, 18.0), (44, 4.0), (48, 0.0),
    (198, 0.0), (202, 12.0), (208, 0.0), (240, 0.0),
]
for f, level in beacon_keys:
    ctrl_beacon["level"] = level
    ctrl_beacon.keyframe_insert(data_path='["level"]', frame=f)
all_bezier(ctrl_beacon)

# status panel: driver from control property
status_driver = bpy.data.objects["B_StatusGreen"].data.driver_add("energy")
status_driver.driver.type = 'SCRIPTED'
status_var = status_driver.driver.variables.new()
status_var.name = "level"
status_var.type = 'SINGLE_PROP'
status_var.targets[0].id = ctrl_status
status_var.targets[0].data_path = '["level"]'
status_driver.driver.expression = "level"

status_keys = [(1, 1.5), (24, 0.0), (200, 0.0), (210, 4.0), (240, 4.0)]
for f, level in status_keys:
    ctrl_status["level"] = level
    ctrl_status.keyframe_insert(data_path='["level"]', frame=f)
all_bezier(ctrl_status)

# material emissions: red beacon, green status, orange seam
for f, value in [(1, 12.0), (18, 12.0), (24, 20.0), (28, 4.0), (32, 20.0),
                 (36, 4.0), (40, 20.0), (44, 4.0), (48, 0.0),
                 (198, 0.0), (202, 12.0), (208, 0.0), (240, 0.0)]:
    key_emission(bpy.data.materials["C_RedLamp"], f, value)
for f, value in [(1, 2.0), (20, 2.0), (24, 0.0), (200, 0.0), (210, 8.0), (220, 7.0), (240, 7.0)]:
    key_emission(bpy.data.materials["C_GreenLamp"], f, value)
for f, value in [(1, 1.1), (122, 1.1), (150, 0.2), (196, 0.0), (240, 0.0)]:
    key_emission(bpy.data.materials["C_SeamGlow"], f, value)

# direct light intensity fades
def key_energy(name, keys):
    obj = bpy.data.objects[name]
    for f, value in keys:
        obj.data.energy = value
        obj.data.keyframe_insert(data_path="energy", frame=f)
    all_bezier(obj)

key_energy("B_WindowWarm", [(1, 45.0), (100, 45.0), (130, 8.0), (150, 0.0), (240, 0.0)])
key_energy("B_WindowInner", [(1, 2.5), (120, 2.5), (145, 0.0), (240, 0.0)])
key_energy("B_DoorBounce", [(1, 2.0), (120, 2.0), (150, 0.0), (240, 0.0)])
key_energy("Inner_Cool", [(1, 0.0), (170, 0.0), (190, 180.0), (200, 280.0), (240, 240.0)])

# ---------------------------------------------------------------- render settings
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.render.image_settings.compression = 15
scene.render.filepath = os.path.join(FRAMES, "frame_")
scene.render.fps = 24
scene.render.use_file_extension = True
if hasattr(scene.eevee, "taa_render_samples"):
    scene.eevee.taa_render_samples = 16
if hasattr(scene.render, "use_motion_blur"):
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.45

# ---------------------------------------------------------------- save + motion data
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

sample_frames = [1, 24, 48, 56, 62, 72, 80, 90, 100, 112, 122, 140, 160, 180, 196, 206, 220, 240]
records = []
for f in sample_frames:
    scene.frame_set(f)
    update()
    cam_world = cam.matrix_world.translation
    target_world = target.matrix_world.translation
    rec = {
        "frame": f,
        "time_s": round((f - 1) / 24.0, 3),
        "door_angle_deg": round(math.degrees(door_pivot.rotation_euler.z), 2),
        "hub_angle_deg": round(math.degrees(rotor.rotation_euler.y), 2),
        "camera_world": [round(v, 3) for v in cam_world],
        "target_world": [round(v, 3) for v in target_world],
        "beacon_level": round(float(bpy.data.objects["B_Beacon"].data.energy), 2),
        "status_level": round(float(bpy.data.objects["B_StatusGreen"].data.energy), 2),
        "inner_light": round(float(bpy.data.objects["Inner_Cool"].data.energy), 2),
        "red_emission": round(float(bpy.data.materials["C_RedLamp"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value), 2),
        "green_emission": round(float(bpy.data.materials["C_GreenLamp"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value), 2),
        "spokes": {},
    }
    for name in spoke_names:
        o = bpy.data.objects[name]
        rec["spokes"][name] = {
            "scale_z": round(o.scale.z, 3),
            "radial_m": round((o.matrix_world.translation - rotor.matrix_world.translation).length, 3),
        }
    records.append(rec)

with open(os.path.join(DOCS, "motion_data.json"), "w", encoding="utf-8") as f:
    json.dump({
        "fps": 24,
        "frame_range": [1, 240],
        "duration_s": 10.0,
        "notes": "Driver-evaluated values sampled from the animated .blend; camera is world space.",
        "samples": records,
    }, f, ensure_ascii=False, indent=2)

print("ANIMATION_SAVED", BLEND_OUT)
print("FRAME_END", scene.frame_end, "MOTION_SAMPLES", len(records))
