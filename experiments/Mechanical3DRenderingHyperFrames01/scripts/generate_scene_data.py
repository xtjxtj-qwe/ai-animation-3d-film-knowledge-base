"""Export deterministic frame states + Geneva geometry spec for the Three.js scene.

Source of motion: Stage 10 frame_interface.evaluate_frame() (which delegates to the
Stage 6 verified Geneva module). This file contains NO kinematics.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
STAGE10 = ROOT / "experiments" / "MechanicalAnimationTimeline01" / "reusable"
sys.path.insert(0, str(STAGE10))

from frame_interface import DEFAULT_CONFIG, evaluate_frame, make_spec  # noqa: E402

HERE = Path(__file__).resolve().parents[1]
OUT = HERE / "scene" / "geneva_data.js"


def main() -> None:
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    cfg["camera"]["enabled"] = False  # camera state still exported; rendering uses static by default
    spec = make_spec(cfg)
    fps = int(cfg["fps"])
    total = int(cfg["total_frames"])

    frames = []
    for i in range(total):
        s = evaluate_frame(i, fps, cfg)
        m = s["mechanism"]
        frames.append({
            "frame_index": i,
            "time_s": s["time_s"],
            "mechanism": {
                "mechanism_id": m["mechanism_id"],
                "input_state": m["input_state"],
                "parts": {k: {"role": v["role"], "position_m": v["position_m"],
                              "rotation_rad": v["rotation_rad"]}
                          for k, v in m["parts"].items()},
                "motion_parameters": {k: m["motion_parameters"][k] for k in
                       ("index_fraction", "output_omega_ratio", "output_omega_rad_s", "cycle_index")},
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
        "source": "experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py",
        "mechanism_id": cfg["mechanism_id"],
        "fps": fps,
        "total_frames": total,
        "geometry": geometry,
        "frames": frames,
    }
    js = "window.GENEVA_DATA = " + json.dumps(payload, separators=(",", ":"), ensure_ascii=True) + ";\n"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(js, encoding="utf-8")

    print(json.dumps({
        "status": "OK", "out": str(OUT.relative_to(ROOT)), "frames": total,
        "bytes": OUT.stat().st_size, "geometry_keys": sorted(geometry),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
