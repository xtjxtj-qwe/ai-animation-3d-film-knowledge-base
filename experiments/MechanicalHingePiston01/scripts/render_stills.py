import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalHingePiston01"
STILLS = os.path.join(BASE, "renders", "stills")
os.makedirs(STILLS, exist_ok=True)

scene = bpy.context.scene
scene.render.resolution_percentage = 75
scene.eevee.taa_render_samples = 16
scene.render.image_settings.file_format = 'PNG'

for f in (1, 60, 96, 144, 168, 192):
    scene.frame_set(f)
    scene.render.filepath = os.path.join(STILLS, f"still_{f:03d}.png")
    bpy.ops.render.render(write_still=True)
    print("STILL_OK", f, scene.render.filepath)
