"""Export slider-crank frame states in the unified template format (Stage 12).

Motion source: experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py
               closed-form solve(theta_deg, r, rod_l)  -- loaded, never re-implemented.
The Stage 5 module is verified for r=1.0, L=3.0 (ratio 1:3). The scene uses a geometric
similarity (scale 1/20): r=0.05, L=0.15. solve() is called with the scaled values, so the
verified closed form is evaluated unchanged; only the length scale differs.

Derived poses (geometry, not kinematics): rod centre + rod direction come from the
solved joints B and C. No new motion law is introduced.

Mechanism frame: (x, y=thickness, z=in-plane). Rotation axis = -Y (Stage 5 convention).
Template basis mech_xz_axis_neg_y maps three = (x, -z, y).

Writes:
  scene/slider_data.js    window.SLIDER_DATA = {...}   (browser)
  validation/data/slider_frames.json                   (QA / audit)
"""
from __future__ import annotations

import importlib.util
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SLIDER = ROOT / "experiments" / "MechanicalSliderCrank01" / "scripts" / "slider_kinematics.py"

HERE = Path(__file__).resolve().parents[1]
JS_OUT = HERE / "scene" / "slider_data.js"
JSON_OUT = HERE / "validation" / "data" / "slider_frames.json"


def _load_kinematics():
    spec = importlib.util.spec_from_file_location("_stage12_slider_kinematics", SLIDER)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load {SLIDER}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


KIN = _load_kinematics()

GEOMETRY = {
    "crank_radius_m": 0.050,
    "rod_length_m": 0.150,
    "thickness_m": 0.030,
    "pin_radius_m": 0.006,
    "slider_len_m": 0.055,
    "slider_h_m": 0.040,
    "slider_depth_m": 0.042,
    "guide_x_range_m": [0.085, 0.215],
}

FPS = 24
TOTAL_FRAMES = 144
REVOLUTIONS = 2.0          # 2 crank revolutions in 6 s -> 0.333 rev/s (readable on screen)
AXIS_NEG_Y = [0.0, -1.0, 0.0]


def main() -> None:
    r = GEOMETRY["crank_radius_m"]
    L = GEOMETRY["rod_length_m"]
    t = GEOMETRY["thickness_m"]
    omega_rad_s = 2.0 * math.pi * REVOLUTIONS / (TOTAL_FRAMES / FPS)

    frames = []
    max_closure = 0.0
    for i in range(TOTAL_FRAMES):
        theta_deg = 360.0 * REVOLUTIONS * i / TOTAL_FRAMES
        st = KIN.solve(theta_deg, r=r, rod_l=L)          # verified closed form
        bx, bz = st["B"]
        cx, cz = st["C"]
        theta_rad = math.radians(theta_deg)

        # rod direction in the mechanism (x,z) plane
        rod_angle = math.atan2(cz - bz, cx - bx)
        mid = ((bx + cx) / 2.0, t / 2.0, (bz + cz) / 2.0)

        # |dx/dtheta| from the module's own analytic derivative at nominal omega:
        #   solve() returns v = OMEGA_RAD_S * dx_dtheta, so dx_dtheta = v / OMEGA_RAD_S
        dx_dtheta = st["v"] / KIN.OMEGA_RAD_S

        parts = {
            "base_frame": {"role": "static", "position_m": [0.0, 0.0, 0.0],
                           "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
            "drive_axis": {"role": "static", "position_m": [0.0, 0.0, 0.0],
                           "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
            "axis_reference": {"role": "static", "position_m": [0.0, 0.0, 0.0],
                               "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
            "drive_crank": {"role": "moving", "position_m": [0.0, 0.0, 0.0],
                            "rotation_axis": AXIS_NEG_Y, "angle_rad": theta_rad},
            "drive_pin": {"role": "moving", "position_m": [bx, t / 2.0, bz],
                          "rotation_axis": AXIS_NEG_Y, "angle_rad": theta_rad},
            "connecting_rod": {"role": "moving", "position_m": [mid[0], mid[1], mid[2]],
                               "rotation_axis": AXIS_NEG_Y, "angle_rad": rod_angle},
            "slider": {"role": "moving", "position_m": [cx, t / 2.0, cz],
                       "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
        }
        for p in parts.values():
            p["position_m"] = [round(v, 12) for v in p["position_m"]]
            p["angle_rad"] = round(p["angle_rad"], 12)

        max_closure = max(max_closure, float(st["closure_error_m"]))
        frames.append({
            "frame_index": i,
            "time_s": round(i / FPS, 12),
            "mechanism": {
                "mechanism_id": "slider_crank_inline",
                "parts": parts,
                "input_state": {"input_angle_rad": round(theta_rad, 12),
                                "input_omega_rad_s": round(omega_rad_s, 12)},
                "motion_parameters": {
                    "theta_deg": round(theta_deg, 9),
                    "slider_x_m": round(cx, 12),
                    "slider_stroke_m": round(2.0 * r, 9),
                    "dx_dtheta_m_per_rad": round(dx_dtheta, 12),
                    "slider_v_m_s": round(dx_dtheta * omega_rad_s, 12),
                    "rod_angle_deg": round(math.degrees(rod_angle), 9),
                    "closure_error_m": float(st["closure_error_m"]),
                    "branch_sign": int(st["branch_sign"]),
                },
                "phase": "rotary",
                "state_hash": _state_hash(i, theta_rad, [bx, bz], cx, rod_angle),
            },
            "camera": _camera_pose(i, total=TOTAL_FRAMES, fps=FPS),
        })

    payload = {
        "schema": "mechanical_animation_frame_v2",
        "mechanism_id": "slider_crank_inline",
        "mechanism_label": "曲柄滑块（对心inline）",
        "fps": FPS,
        "total_frames": TOTAL_FRAMES,
        "camera_enabled": True,
        "revolutions": REVOLUTIONS,
        "source": "experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py::solve",
        "spec_note": ("verified configuration r=1.0 m / L=3.0 m (ratio 1:3) evaluated at "
                      "r=0.050 m / L=0.150 m - geometric similarity, no formula change"),
        "geometry": GEOMETRY,
        "frames": frames,
    }

    JS_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    JS_OUT.write_text("window.SLIDER_DATA = " + json.dumps(payload, separators=(",", ":")) + ";\n",
                      encoding="utf-8")
    JSON_OUT.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    xs = [f["mechanism"]["motion_parameters"]["slider_x_m"] for f in frames]
    print(json.dumps({
        "status": "OK",
        "mechanism": "slider_crank_inline",
        "frames": TOTAL_FRAMES,
        "js_bytes": JS_OUT.stat().st_size,
        "x_min_m": round(min(xs), 9),
        "x_max_m": round(max(xs), 9),
        "stroke_m": round(max(xs) - min(xs), 9),
        "max_closure_error_m": max_closure,
        "revolutions": REVOLUTIONS,
        "omega_rad_s": round(omega_rad_s, 9),
    }, ensure_ascii=False))


def _state_hash(i: int, theta: float, b, cx: float, rod_angle: float) -> str:
    import hashlib
    payload = {"i": i, "theta": round(theta, 12), "bx": round(b[0], 12), "bz": round(b[1], 12),
               "cx": round(cx, 12), "rod": round(rod_angle, 12)}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()[:16]


def _camera_pose(i: int, total: int, fps: int) -> dict:
    """Independent orbit camera for the sample clip.

    Framing note: the assembly spans ~0.30 m along X, so the orbit radius is chosen to keep
    crank + rod + slider + guide inside the 42 deg FOV instead of filling the frame.
    Elevation ~29 deg keeps the connecting rod from hiding the slider behind it.
    """
    turns = 0.12
    radius = 0.335
    height = 0.190
    look = [0.085, 0.0, 0.0]
    a = -1.92 + 2.0 * math.pi * turns * (i / float(total))
    return {
        "enabled": True,
        "mode": "orbit_independent",
        "position_m": [round(look[0] + radius * math.cos(a), 12), round(-radius * math.sin(a), 12),
                       round(height, 12)],
        "look_at_m": look,
        "fov_deg": 42.0,
    }


if __name__ == "__main__":
    main()
