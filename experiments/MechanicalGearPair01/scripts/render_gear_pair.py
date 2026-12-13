"""Render all frames and four key stills for MechanicalGearPair01."""

import os
import bpy

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
FRAMES_DIR = os.path.join(BASE, "frames")
STILLS_DIR = os.path.join(BASE, "renders", "stills")
os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(STILLS_DIR, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, "blend", "MechanicalGearPair01.blend"))
scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100

# Animation frames.
os.makedirs(FRAMES_DIR, exist_ok=True)
scene.render.filepath = os.path.join(FRAMES_DIR, "gear_")
bpy.ops.render.render(animation=True)

# Stills at driver angles 0, 90, 180, 270 degrees.
for frame in (1, 24, 48, 72):
    scene.frame_set(frame)
    scene.render.filepath = os.path.join(STILLS_DIR, f"gear_f{frame:03d}.png")
    bpy.ops.render.render(write_still=True)

print("GEAR_RENDER_DONE", scene.frame_start, scene.frame_end)
