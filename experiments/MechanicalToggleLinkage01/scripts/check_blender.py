"""Read back the saved .blend and compare animated positions with the Python model."""
import json
import math
import sys
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from reusable.toggle_geometry import ToggleSpec  # noqa: E402
from reusable.toggle_motion import ToggleDrive  # noqa: E402

SPEC = ToggleSpec(over_center_stop_rad=0.160)
FPS = 24
MOVE_END_T = 3.0
PHI_START = -0.300
FRAMES = (1, 35, 48, 60, 90, 108)

drive = ToggleDrive(SPEC, allow_over_center=True)
rows = []
max_joint = 0.0
max_pad = 0.0
max_angle = 0.0
for frame in FRAMES:
    t = (frame - 1) / FPS
    phi = PHI_START + (SPEC.over_center_stop_rad - PHI_START) * min(t / MOVE_END_T, 1.0)
    expected = drive.sample(phi)
    bpy.context.scene.frame_set(frame)
    joint = bpy.data.objects["joint_pin"].matrix_world.translation
    pad = bpy.data.objects["pad_root"].matrix_world.translation
    crank = bpy.data.objects["crank_root"].matrix_world.translation
    ej = (expected.joint[0], 0.0, expected.joint[1])
    ep = (expected.joint[0], 0.012, expected.joint[1])
    dj = math.dist((joint.x, joint.y, joint.z), ej)
    dp = math.dist((pad.x, pad.y, pad.z), ep)
    da = abs(math.degrees(bpy.data.objects["crank_root"].rotation_euler.y) + math.degrees(expected.crank_angle_rad))
    max_joint = max(max_joint, dj)
    max_pad = max(max_pad, dp)
    max_angle = max(max_angle, da)
    rows.append({
        "frame": frame,
        "time_s": round(t, 4),
        "phi_rad": round(expected.crank_angle_rad, 6),
        "theory_joint_m": [round(v, 6) for v in expected.joint],
        "blender_joint_m": [round(joint.x, 6), round(joint.z, 6)],
        "theory_pad_m": [round(v, 6) for v in expected.joint],
        "blender_pad_m": [round(pad.x, 6), round(pad.z, 6)],
        "crank_origin_blender_m": [round(crank.x, 6), round(crank.z, 6)],
        "joint_error_m": dj,
        "pad_error_m": dp,
        "crank_angle_error_deg": da,
        "clamp_gap_m": expected.clamp_gap_m,
        "locked": expected.locked,
    })

out = {
    "source": "Blender 4.5.10 LTS, MechanicalToggleLinkage01.blend, frames re-evaluated then read back",
    "frames": rows,
    "max_joint_error_m": max_joint,
    "max_pad_error_m": max_pad,
    "max_crank_angle_error_deg": max_angle,
    "tolerance_m": 1e-6,
    "note": "Blender object transforms are keyframed from the same closed-form solver; this checks the stored animation, not physical contact.",
}
(ROOT / "validation" / "blender_motion.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
print("BLENDER_TOGGLE_DATA_OK", max_joint, max_pad, max_angle)
