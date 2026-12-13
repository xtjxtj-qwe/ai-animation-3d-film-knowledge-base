import bpy
import json
import math
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
DOCS = os.path.join(BASE, "docs")
os.makedirs(DOCS, exist_ok=True)
scene = bpy.context.scene
door = bpy.data.objects["DoorPivot"]
rotor = bpy.data.objects["LockRotor"]
cam = bpy.data.objects["Camera"]
target = bpy.data.objects["CameraTarget"]
spokes = [f"Spoke_{i}" for i in range(4)]

samples = []
for f in range(1, 241, 2):
    scene.frame_set(f)
    bpy.context.view_layer.update()
    rec = {
        "f": f,
        "door": round(math.degrees(door.rotation_euler.z), 3),
        "hub": round(math.degrees(rotor.rotation_euler.y), 3),
        "cam": [round(v, 3) for v in cam.matrix_world.translation],
        "target": [round(v, 3) for v in target.matrix_world.translation],
        "beacon": round(float(bpy.data.objects["B_Beacon"].data.energy), 2),
        "status": round(float(bpy.data.objects["B_StatusGreen"].data.energy), 2),
        "inner": round(float(bpy.data.objects["Inner_Cool"].data.energy), 2),
        "red": round(float(bpy.data.materials["C_RedLamp"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value), 2),
        "green": round(float(bpy.data.materials["C_GreenLamp"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value), 2),
        "spoke_scale": [round(bpy.data.objects[s].scale.z, 3) for s in spokes],
        "spoke_radial": [round((bpy.data.objects[s].matrix_world.translation - rotor.matrix_world.translation).length, 3) for s in spokes],
    }
    samples.append(rec)

with open(os.path.join(DOCS, "motion_curves_data.json"), "w", encoding="utf-8") as fh:
    json.dump({"fps": 24, "frames": [1, 240], "samples": samples}, fh, ensure_ascii=False, indent=2)

# raw F-curve keyframes for the three primary animated controls
fcurve_records = {}
for obj_name in ["DoorPivot", "LockRotor", "CameraRig", "CameraTarget"]:
    obj = bpy.data.objects[obj_name]
    if not obj.animation_data or not obj.animation_data.action:
        continue
    for fc in obj.animation_data.action.fcurves:
        path = fc.data_path
        if path not in ("location", "rotation_euler", "scale"):
            continue
        key = f"{obj_name}:{path}[{fc.array_index}]"
        fcurve_records[key] = {
            "keyframes": [
                {"frame": round(k.co.x, 2), "value": round(k.co.y, 4),
                 "interpolation": k.interpolation,
                 "handle_left_type": k.handle_left_type,
                 "handle_right_type": k.handle_right_type}
                for k in fc.keyframe_points
            ]
        }

with open(os.path.join(DOCS, "fcurves.json"), "w", encoding="utf-8") as fh:
    json.dump(fcurve_records, fh, ensure_ascii=False, indent=2)

print("MOTION_EXPORTED", len(samples), "FCURVES", len(fcurve_records))
