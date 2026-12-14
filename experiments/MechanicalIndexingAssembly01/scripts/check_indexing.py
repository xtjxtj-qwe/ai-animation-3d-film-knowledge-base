"""Read back the saved assembly .blend and compare with the Python model."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(REPO))

from reusable.indexing_assembly_motion import IndexingAssemblyDrive  # noqa: E402

DRIVE = IndexingAssemblyDrive()
FRAMES = (1, 10, 19, 36, 44, 60, 73, 109, 180)
rows = []
max_table = max_pusher = max_block = 0.0
for frame in FRAMES:
    t = (frame - 1) / 24.0
    st = DRIVE.sample(t)
    bpy.context.scene.frame_set(frame)
    table = bpy.data.objects["table_root"].rotation_euler.y
    head = bpy.data.objects["pusher_head"].matrix_world.translation
    wp = st.workpieces[0].x_m, st.workpieces[0].z_m
    block = bpy.data.objects["workpiece"].matrix_world.translation
    dt = abs(math.degrees(table) + math.degrees(st.table_angle_rad))
    dp = abs(head.x - st.pusher_x_m)
    db = math.dist((block.x, block.z), wp)
    max_table = max(max_table, dt)
    max_pusher = max(max_pusher, dp)
    max_block = max(max_block, db)
    rows.append({
        "frame": frame, "time_s": round(t, 4), "phase": st.phase,
        "theory_table_deg": round(math.degrees(st.table_angle_rad), 6),
        "blender_table_deg": round(math.degrees(table), 6),
        "theory_pusher_x_m": round(st.pusher_x_m, 6),
        "blender_pusher_x_m": round(head.x, 6),
        "theory_block": [round(wp[0], 6), round(wp[1], 6)],
        "blender_block": [round(block.x, 6), round(block.z, 6)],
        "table_error_deg": dt, "pusher_error_m": dp, "block_error_m": db,
        "released": st.workpieces[0].released,
    })

out = {
    "source": "Blender 4.5.10 LTS, MechanicalIndexingAssembly01.blend, frame_set then read back",
    "frames": rows,
    "max_table_error_deg": max_table,
    "max_pusher_error_m": max_pusher,
    "max_block_error_m": max_block,
    "note": "Checks stored keyframes against the same closed-form phase model; no contact solve.",
}
(ROOT / "validation" / "blender_readback.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
print("INDEXING_BLENDER_READBACK_OK", max_table, max_pusher, max_block)
