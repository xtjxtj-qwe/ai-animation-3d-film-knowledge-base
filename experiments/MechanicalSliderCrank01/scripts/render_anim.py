import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalSliderCrank01"
scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.filepath = os.path.join(BASE, "frames", "frame_")
scene.render.use_file_extension = True
os.makedirs(os.path.join(BASE, "frames"), exist_ok=True)
bpy.ops.render.render(animation=True)
print("ANIMATION_DONE", scene.frame_start, scene.frame_end)
