import bpy, os, time, sys

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
blend = os.path.join(ROOT, "blend", "airlock_C_pbr.blend")
bpy.ops.wm.open_mainfile(filepath=blend)
scene = bpy.context.scene
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 360
scene.frame_step = 1
scene.eevee.taa_render_samples = 16
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_depth = '8'
os.makedirs(os.path.join(ROOT, "frames"), exist_ok=True)
scene.render.filepath = os.path.join(ROOT, "frames", "frame_")
t = time.time()
bpy.ops.render.render(animation=True)
print("ANIMATION_SECONDS", round(time.time() - t, 2))
