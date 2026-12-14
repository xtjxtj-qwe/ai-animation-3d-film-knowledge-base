"""Read belt-marker positions from a built blend and compare to the path.

Run:
    blender -b blend/MechanicalBeltDrive01_open.blend --python validation/measure_belt_markers.py
"""

from __future__ import annotations

import json
import math
import os
import sys

import bpy

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
REUSABLE = os.path.join(BASE, "reusable")
sys.path.insert(0, REUSABLE)

import belt_geometry as bg  # noqa: E402

MODE = str(bpy.context.scene.get("mode", "open"))
R_A = float(bpy.context.scene.get("radius_a_m", 0.10))
R_B = float(bpy.context.scene.get("radius_b_m", 0.20))
C = float(bpy.context.scene.get("center_distance_m", 0.50))
OMEGA_A = 2.0 * math.pi

path = bg.make_belt_path(R_A, R_B, C, MODE)
scene = bpy.context.scene
markers = [bpy.data.objects.get(f"Belt_Marker_{i:02d}") for i in range(20)]
assert all(m is not None for m in markers), "missing belt marker object"

rows = []
max_error = 0.0
for f in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(f)
    t = (f - scene.frame_start) / float(scene.render.fps)
    offset = OMEGA_A * R_A * t
    p = path.point_at(offset)
    q = markers[0].location
    err = math.hypot(q.x - p[0], q.z - p[1])
    max_error = max(max_error, err)
    rows.append({
        "frame": f,
        "time_s": t,
        "offset_m": offset,
        "marker0_x_m": q.x,
        "marker0_z_m": q.z,
        "expected_x_m": p[0],
        "expected_z_m": p[1],
        "error_m": err,
    })

out = os.path.join(BASE, "validation", f"blender_markers_{MODE}.json")
with open(out, "w", encoding="utf-8") as fp:
    json.dump({
        "mode": MODE,
        "marker_count": len(markers),
        "frames": len(rows),
        "max_marker_error_m": max_error,
        "rows": rows,
    }, fp, ensure_ascii=False, indent=2)
print("MARKER_MEASURE_DONE", MODE, "max_error", max_error)
