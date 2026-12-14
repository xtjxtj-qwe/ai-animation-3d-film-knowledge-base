"""Render a built MechanicalBeltDrive01 mode to PNG frames and key stills.

Run:
    blender -b blend/MechanicalBeltDrive01_open.blend --python scripts/render_belt_drive.py
"""

from __future__ import annotations

import os

import bpy

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
MODE = str(bpy.context.scene.get("mode", "open"))
FRAMES_DIR = os.path.join(BASE, "frames", MODE)
STILLS_DIR = os.path.join(BASE, "renders", "stills")
os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(STILLS_DIR, exist_ok=True)

scene = bpy.context.scene
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.eevee.taa_render_samples = 16

scene.render.filepath = os.path.join(FRAMES_DIR, "belt_")
bpy.ops.render.render(animation=True)

for frame in (1, 25, 49, 73, 96):
    scene.frame_set(frame)
    scene.render.filepath = os.path.join(STILLS_DIR, f"belt_{MODE}_f{frame:03d}.png")
    bpy.ops.render.render(write_still=True)

print("RENDER_DONE", MODE, len(range(scene.frame_start, scene.frame_end + 1)))
