import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
BLEND = os.path.join(BASE, "blend", "MechanicalCamFollower01.blend")

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
print("BLEND", BLEND)
print("FILE_SIZE", os.path.getsize(BLEND))
print("FRAME_RANGE", scene.frame_start, scene.frame_end)
print("FPS", scene.render.fps)
print("RESOLUTION", scene.render.resolution_x, scene.render.resolution_y)
print("OBJECT_COUNT", len(bpy.data.objects))
print("OBJECTS", sorted(o.name for o in bpy.data.objects))
for name in ("Cam", "Roller", "FollowerRod"):
    ob = bpy.data.objects[name]
    print(name, "fcurves", len(ob.animation_data.action.fcurves) if ob.animation_data and ob.animation_data.action else 0)
    if ob.animation_data and ob.animation_data.action:
        print(name, "keyframes", len(ob.animation_data.action.fcurves[0].keyframe_points))
print("CAM_PROFILE_VERTS", len(bpy.data.objects["Cam"].data.vertices))
print("PASS", "TRUE" if len(bpy.data.objects) >= 10 and scene.frame_start == 1 and scene.frame_end == 192 and scene.render.fps == 24 else "FALSE")
