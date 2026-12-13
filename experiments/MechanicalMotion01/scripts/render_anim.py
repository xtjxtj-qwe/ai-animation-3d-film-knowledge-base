import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
FRAMES = os.path.join(BASE, "frames")
os.makedirs(FRAMES, exist_ok=True)

scene = bpy.context.scene
scene.frame_start = 1
scene.frame_end = 240
scene.render.fps = 24
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.eevee.taa_render_samples = 16
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.render.image_settings.compression = 15
scene.render.filepath = os.path.join(FRAMES, "frame_")
scene.render.use_file_extension = True
if hasattr(scene.render, "use_motion_blur"):
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.45
bpy.ops.render.render(animation=True)
print("ANIM_RENDER_DONE", scene.render.filepath)
