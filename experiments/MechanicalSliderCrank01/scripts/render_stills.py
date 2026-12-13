import bpy
import os

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalSliderCrank01"
scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100

for frame in (1, 7, 13, 19, 25, 49):
    scene.frame_set(frame)
    scene.render.filepath = os.path.join(BASE, "renders", "stills", "still_%03d.png" % frame)
    bpy.ops.render.render(write_still=True)
    print("STILL", frame, scene.render.filepath)
