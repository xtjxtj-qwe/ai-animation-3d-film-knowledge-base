import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalHingePiston01"
FRAMES = os.path.join(BASE, "frames")
os.makedirs(FRAMES, exist_ok=True)

scene = bpy.context.scene
scene.render.resolution_percentage = 100
scene.eevee.taa_render_samples = 24
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.25
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = os.path.join(FRAMES, "frame_")

bpy.ops.render.render(animation=True)
print("ANIM_RENDER_DONE", FRAMES)
