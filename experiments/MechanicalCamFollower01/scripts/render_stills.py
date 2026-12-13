import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
FRAMES = [1, 7, 13, 19, 25, 37]
BLEND = os.path.join(BASE, "blend", "MechanicalCamFollower01.blend")

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.resolution_percentage = 100

for f in FRAMES:
    scene.frame_set(f)
    scene.render.filepath = os.path.join(BASE, "renders", "stills", f"still_{f:03d}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", f, scene.render.filepath)
