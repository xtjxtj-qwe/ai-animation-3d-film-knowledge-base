"""Export Geneva frame states in the unified template format (Stage 12).

Motion source: stage-10 evaluate_frame() -> verified Stage-6 Geneva module.
This file contains NO kinematics; it only re-shapes the returned state into the
v2 part-pose contract (position_m + rotation_axis + angle_rad) used by the template.

Writes:
  scene/geneva_data.js   window.GENEVA_DATA = {...}      (browser)
  validation/data/geneva_frames.json                     (QA / audit)
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
STAGE10 = ROOT / "experiments" / "MechanicalAnimationTimeline01" / "reusable"
sys.path.insert(0, str(STAGE10))

from frame_interface import DEFAULT_CONFIG, evaluate_frame, make_spec  # noqa: E402

HERE = Path(__file__).resolve().parents[1]
JS_OUT = HERE / "scene" / "geneva_data.js"
JSON_OUT = HERE / "validation" / "data" / "geneva_frames.json"

AXIS_Z = [0.0, 0.0, 1.0]


def main() -> None:
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    # Independent camera motion for the sample: the mechanism stays fully driven by
    # frame data; camera position is a separate pure function of frame index.
    cfg["camera"]["enabled"] = True
    cfg["camera"]["orbit_turns"] = 0.25
    spec = make_spec(cfg)
    fps = int(cfg["fps"])
    total = int(cfg["total_frames"])

    frames = []
    for i in range(total):
        s = evaluate_frame(i, fps, cfg)
        m = s["mechanism"]
        parts = {}
        for pid, p in m["parts"].items():
            angle = p["rotation_rad"][2]
            parts[pid] = {
                "role": p["role"],
                "position_m": p["position_m"],
                "rotation_axis": AXIS_Z,
                "angle_rad": angle,
                "evidence_level": p["evidence_level"],
            }
        frames.append({
            "frame_index": i,
            "time_s": s["time_s"],
            "mechanism": {
                "mechanism_id": m["mechanism_id"],
                "parts": parts,
                "input_state": m["input_state"],
                "motion_parameters": {
                    "phase": m["phase"],
                    "index_fraction": m["motion_parameters"]["index_fraction"],
                    "output_omega_rad_s": m["motion_parameters"]["output_omega_rad_s"],
                    "cycle_index": m["motion_parameters"]["cycle_index"],
                },
                "phase": m["phase"],
                "state_hash": m["state_hash"],
            },
            "camera": s["camera"],
        })

    geometry = {
        "slots": spec.slots,
        "center_distance_m": spec.center_distance_m,
        "pin_radius_m": spec.pin_radius_m,
        "slot_half_width_rad": spec.slot_half_width_rad,
        "thickness_m": spec.thickness_m,
        "pin_orbit_radius_m": spec.pin_orbit_radius_m,
        "wheel_radius_m": spec.wheel_radius_m,
        "slot_inner_radius_m": spec.slot_inner_radius_m,
        "lock_radius_m": spec.lock_radius_m,
        "index_angle_rad": spec.index_angle_rad,
        "alpha_rad": spec.alpha_rad,
        "slot_angles_rad": spec.slot_angles_rad(),
        "wheel_center_m": list(spec.wheel_center),
    }

    payload = {
        "schema": "mechanical_animation_frame_v2",
        "mechanism_id": cfg["mechanism_id"],
        "mechanism_label": "外日内瓦槽轮（4 槽）",
        "fps": fps,
        "total_frames": total,
        "camera_enabled": True,
        "source": "experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py",
        "geometry": geometry,
        "frames": frames,
    }

    JS_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    JS_OUT.write_text("window.GENEVA_DATA = " + json.dumps(payload, separators=(",", ":")) + ";\n",
                      encoding="utf-8")
    JSON_OUT.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    angles = [f["mechanism"]["parts"]["geneva_wheel"]["angle_rad"] for f in frames]
    phases = {}
    for f in frames:
        phases[f["mechanism"]["phase"]] = phases.get(f["mechanism"]["phase"], 0) + 1
    print(json.dumps({
        "status": "OK",
        "mechanism": cfg["mechanism_id"],
        "frames": total,
        "js_bytes": JS_OUT.stat().st_size,
        "phases": phases,
        "wheel_angle_min": round(min(angles), 9),
        "wheel_angle_max": round(max(angles), 9),
        "camera_positions_unique": len({tuple(round(v, 9) for v in f["camera"]["position_m"]) for f in frames}),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
