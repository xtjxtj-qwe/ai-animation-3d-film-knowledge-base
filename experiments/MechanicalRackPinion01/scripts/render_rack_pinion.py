"""Render all frames and key stills for MechanicalRackPinion01."""

import os
import bpy

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
FRAMES_DIR = os.path.join(BASE, "frames")
STILLS_DIR = os.path.join(BASE, "renders", "stills")
os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(STILLS_DIR, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, "blend", "MechanicalRackPinion01.blend"))
scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100

scene.render.filepath = os.path.join(FRAMES_DIR, "rack_")
bpy.ops.render.render(animation=True)

for frame in (1, 25, 49, 73, 96):
    scene.frame_set(frame)
    scene.render.filepath = os.path.join(STILLS_DIR, f"rack_f{frame:03d}.png")
    bpy.ops.render.render(write_still=True)

print("RACK_RENDER_DONE", scene.frame_start, scene.frame_end)
