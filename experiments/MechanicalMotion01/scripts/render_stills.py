import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
OUT = os.path.join(BASE, "renders", "stills")
os.makedirs(OUT, exist_ok=True)

scene = bpy.context.scene
scene.render.resolution_percentage = 50
scene.eevee.taa_render_samples = 32
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.45
scene.render.image_settings.file_format = 'PNG'

for f in [1, 60, 90, 140, 180, 220]:
    scene.frame_set(f)
    scene.render.filepath = os.path.join(OUT, f"still_{f:03d}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", f, scene.render.filepath)
