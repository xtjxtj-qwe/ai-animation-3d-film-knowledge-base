import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, "blend", "MechanicalCamFollower01.blend"))
scene = bpy.context.scene
for f in (1, 13, 19):
    scene.frame_set(f)
    for name in ("Roller", "FollowerRod", "Cam"):
        ob = bpy.data.objects[name]
        mw = ob.matrix_world
        coords = [mw @ v.co for v in ob.data.vertices]
        print(f, name, "min", tuple(round(min(c[i] for c in coords), 4) for i in range(3)), "max", tuple(round(max(c[i] for c in coords), 4) for i in range(3)))
    cam = scene.camera
    print("cam", cam.location[:], "ortho", cam.data.ortho_scale, "target?")
