import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
scene = bpy.context.scene
scene.render.resolution_percentage = 25
scene.eevee.taa_render_samples = 8
scene.render.image_settings.file_format = 'FFMPEG'
scene.render.ffmpeg.format = 'MPEG4'
scene.render.ffmpeg.codec = 'H264'
scene.render.ffmpeg.constant_rate_factor = 'MEDIUM'
scene.render.ffmpeg.ffmpeg_preset = 'GOOD'
scene.render.filepath = os.path.join(BASE, "renders", "preview_640.mp4")
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.45
bpy.ops.render.render(animation=True)
print("PREVIEW_DONE", scene.render.filepath)
