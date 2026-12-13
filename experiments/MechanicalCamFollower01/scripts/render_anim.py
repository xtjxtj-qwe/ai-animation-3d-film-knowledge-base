import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
BLEND = os.path.join(BASE, "blend", "MechanicalCamFollower01.blend")
FRAMES_DIR = os.path.join(BASE, "frames")

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
os.makedirs(FRAMES_DIR, exist_ok=True)
scene.render.filepath = os.path.join(FRAMES_DIR, "frame_")

bpy.ops.render.render(animation=True)
print("RENDER_DONE", scene.frame_start, scene.frame_end)
