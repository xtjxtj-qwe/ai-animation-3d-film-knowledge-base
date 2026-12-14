"""Export the feeder (slider-crank) frame states used by the multi-mechanism scene.

Why a new export instead of reusing Stage 12's `slider_data.js`:

  Stage 12 exports 2 crank revolutions in 6 s (120 deg/s) because it only had to look
  good on its own.  The Stage 13 station drives the indexer and the feeder from ONE
  input shaft: the Geneva crank runs 150 deg/s (measured from the Stage 10/12 data:
  90 deg of index + 270 deg of dwell per station = 360 deg per 2.4 s).  A 1:1 shaft
  therefore needs 150 deg/s on the feeder too, i.e. 2.483 rev in 6 s.  That is a
  *sampling / time-mapping* decision, not a kinematics change.

What is reused (never re-implemented):
  experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py :: solve()
  The closed form is loaded and called with the same r=0.050 m / L=0.150 m.

What is new here:
  * the crank angle schedule `theta_i = 6.25 deg * (i - 16)`  (6.25 deg/frame = 150 deg/s)
  * a 200-frame buffer (theta -100 deg .. +1143.75 deg) so the master timeline can place
    the feeder with a positive frame offset; master frames 0..143 read data 38..181.
  * a cross-check against Stage 12's exported data at identical crank angles, so the
    reuse claim is measured, not asserted.

Outputs
  scene/feeder_data.js              window.FEEDER_DATA = {...}
  validation/data/feeder_frames.json
  validation/feeder_export_crosscheck.json
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SLIDER_KIN = ROOT / "experiments" / "MechanicalSliderCrank01" / "scripts" / "slider_kinematics.py"
STAGE12_JSON = (ROOT / "experiments" / "MechanicalAnimationGeneralization01"
                / "validation" / "data" / "slider_frames.json")

HERE = Path(__file__).resolve().parents[1]
JS_OUT = HERE / "scene" / "feeder_data.js"
JSON_OUT = HERE / "validation" / "data" / "feeder_frames.json"
CROSS_OUT = HERE / "validation" / "feeder_export_crosscheck.json"

FPS = 24
TOTAL_FRAMES = 200          # buffer: enough data frames for any master offset up to 56
FRAME_OFFSET = 16           # data frame 16 == crank TDC (theta = 0)
DEG_PER_FRAME = 6.25        # 150 deg/s at 24 fps == Geneva crank speed (1:1 shaft)
AXIS_NEG_Y = [0.0, -1.0, 0.0]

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


def _load_kinematics():
    spec = importlib.util.spec_from_file_location("_stage13_slider_kinematics", SLIDER_KIN)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load {SLIDER_KIN}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


KIN = _load_kinematics()


def pose_at(theta_deg: float) -> dict:
    """Assemble one frame's part poses. Poses are geometry derived from solve(); no
    motion law lives here - B and C come straight out of the verified closed form."""
    r = GEOMETRY["crank_radius_m"]
    L = GEOMETRY["rod_length_m"]
    t = GEOMETRY["thickness_m"]
    st = KIN.solve(theta_deg, r=r, rod_l=L)
    bx, bz = st["B"]
    cx, cz = st["C"]
    rod_angle = math.atan2(cz - bz, cx - bx)
    mid = ((bx + cx) / 2.0, t / 2.0, (bz + cz) / 2.0)
    parts = {
        "base_frame": {"role": "static", "position_m": [0.0, 0.0, 0.0],
                       "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
        "drive_axis": {"role": "static", "position_m": [0.0, 0.0, 0.0],
                       "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
        "axis_reference": {"role": "static", "position_m": [0.0, 0.0, 0.0],
                           "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
        "drive_crank": {"role": "moving", "position_m": [0.0, 0.0, 0.0],
                        "rotation_axis": AXIS_NEG_Y, "angle_rad": math.radians(theta_deg)},
        "drive_pin": {"role": "moving", "position_m": [bx, t / 2.0, bz],
                      "rotation_axis": AXIS_NEG_Y, "angle_rad": math.radians(theta_deg)},
        "connecting_rod": {"role": "moving", "position_m": [mid[0], mid[1], mid[2]],
                           "rotation_axis": AXIS_NEG_Y, "angle_rad": rod_angle},
        "slider": {"role": "moving", "position_m": [cx, t / 2.0, cz],
                   "rotation_axis": AXIS_NEG_Y, "angle_rad": 0.0},
    }
    for p in parts.values():
        p["position_m"] = [round(v, 12) for v in p["position_m"]]
        p["angle_rad"] = round(p["angle_rad"], 12)
    return {"parts": parts, "theta_deg": theta_deg, "slider_x_m": cx, "slider_z_m": cz,
            "rod_angle_rad": rod_angle, "closure_error_m": float(st["closure_error_m"]),
            "branch_sign": int(st["branch_sign"])}


def build() -> dict:
    omega_rad_s = math.radians(DEG_PER_FRAME) * FPS
    frames = []
    max_closure = 0.0
    for i in range(TOTAL_FRAMES):
        theta = DEG_PER_FRAME * (i - FRAME_OFFSET)
        pose = pose_at(theta)
        max_closure = max(max_closure, pose["closure_error_m"])
        frames.append({
            "frame_index": i,
            "time_s": round(i / FPS, 12),
            "mechanism": {
                "mechanism_id": "slider_crank_inline",
                "parts": pose["parts"],
                "input_state": {"input_angle_rad": round(math.radians(theta), 12),
                                "input_omega_rad_s": round(omega_rad_s, 12)},
                "motion_parameters": {
                    "theta_deg": round(theta, 9),
                    "slider_x_m": round(pose["slider_x_m"], 12),
                    "slider_stroke_m": round(2.0 * GEOMETRY["crank_radius_m"], 9),
                    "slider_v_m_s": 0.0,   # filled below from the analytic derivative
                    "rod_angle_deg": round(math.degrees(pose["rod_angle_rad"]), 9),
                    "closure_error_m": pose["closure_error_m"],
                    "branch_sign": pose["branch_sign"],
                },
                "phase": "rotary",
                "state_hash": _state_hash(i, theta, pose),
            },
            # the multi-mechanism scene owns the camera; per-mechanism camera blocks are
            # kept only so the data file stays schema-compatible with Stage 12.
            "camera": {"enabled": False, "mode": "scene_managed"},
        })

    # analytic slider velocity at the *scene* crank speed (dx/dtheta from solve())
    for f in frames:
        theta = f["mechanism"]["motion_parameters"]["theta_deg"]
        st = KIN.solve(theta, r=GEOMETRY["crank_radius_m"], rod_l=GEOMETRY["rod_length_m"])
        dx_dtheta = st["v"] / KIN.OMEGA_RAD_S
        f["mechanism"]["motion_parameters"]["dx_dtheta_m_per_rad"] = round(dx_dtheta, 12)
        f["mechanism"]["motion_parameters"]["slider_v_m_s"] = round(dx_dtheta * omega_rad_s, 12)

    payload = {
        "schema": "mechanical_animation_frame_v2",
        "mechanism_id": "slider_crank_inline",
        "mechanism_label": "曲柄滑块（对心inline）· 送料工位",
        "fps": FPS,
        "total_frames": TOTAL_FRAMES,
        "camera_enabled": False,
        "revolutions": round(DEG_PER_FRAME * (TOTAL_FRAMES - 1) / 360.0, 6),
        "source": "experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py::solve",
        "time_mapping": {
            "deg_per_frame": DEG_PER_FRAME,
            "crank_deg_per_s": DEG_PER_FRAME * FPS,
            "tdc_frame": FRAME_OFFSET,
            "note": ("same 1:1 input shaft as the Geneva crank (150 deg/s); data frame 16 is "
                     "crank TDC (theta=0). The master->data frame offset is a scene "
                     "decision and lives in config/scene_config.js (time_map.offset_frames), "
                     "not in this export."),
        },
        "spec_note": ("verified configuration r=1.0 m / L=3.0 m (ratio 1:3) evaluated at "
                      "r=0.050 m / L=0.150 m - geometric similarity, no formula change"),
        "geometry": GEOMETRY,
        "frames": frames,
    }
    return payload


def crosscheck(payload: dict) -> dict:
    """At crank angles that exist in BOTH exports (theta = 25 deg * j) the part poses must
    be identical. This measures 'same kinematics module, same geometry' instead of trusting
    a comment."""
    old = json.loads(STAGE12_JSON.read_text(encoding="utf-8"))
    old_by_theta = {round(f["mechanism"]["motion_parameters"]["theta_deg"], 9): f
                    for f in old["frames"]}
    compared, max_pos, max_ang, mismatches = 0, 0.0, 0.0, []
    for f in payload["frames"]:
        th = round(f["mechanism"]["motion_parameters"]["theta_deg"], 9)
        if th not in old_by_theta:
            continue
        compared += 1
        o = old_by_theta[th]["mechanism"]["parts"]
        n = f["mechanism"]["parts"]
        for pid in n:
            dp = max(abs(a - b) for a, b in zip(n[pid]["position_m"], o[pid]["position_m"]))
            da = abs(n[pid]["angle_rad"] - o[pid]["angle_rad"])
            max_pos = max(max_pos, dp)
            max_ang = max(max_ang, da)
            if dp > 1e-9 or da > 1e-9:
                mismatches.append({"theta_deg": th, "part": pid, "dpos": dp, "dang": da})
    return {
        "stage12_source": str(STAGE12_JSON.relative_to(ROOT)),
        "stage13_source": str(JSON_OUT.relative_to(ROOT)),
        "angles_compared": compared,
        "tolerance": 1e-9,
        "max_position_delta_m": max_pos,
        "max_angle_delta_rad": max_ang,
        "mismatches": mismatches,
        "verdict": "PASS" if compared > 0 and not mismatches else "FAIL",
        "note": ("Both exports call the same slider_kinematics.solve(); only the crank-angle "
                 "schedule differs (120 deg/s vs 150 deg/s)."),
    }


def _state_hash(i: int, theta: float, pose: dict) -> str:
    payload = {"i": i, "theta": round(theta, 12),
               "slider_x": round(pose["slider_x_m"], 12),
               "rod": round(pose["rod_angle_rad"], 12)}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()[:16]


def main() -> None:
    payload = build()
    JS_OUT.parent.mkdir(parents=True, exist_ok=True)
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    JS_OUT.write_text("window.FEEDER_DATA = " + json.dumps(payload, separators=(",", ":")) + ";\n",
                      encoding="utf-8")
    JSON_OUT.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    cc = crosscheck(payload)
    CROSS_OUT.write_text(json.dumps(cc, ensure_ascii=False, indent=2), encoding="utf-8")

    xs = [f["mechanism"]["motion_parameters"]["slider_x_m"] for f in payload["frames"]]
    print(json.dumps({
        "status": "OK",
        "frames": TOTAL_FRAMES,
        "js_bytes": JS_OUT.stat().st_size,
        "theta_range_deg": [payload["frames"][0]["mechanism"]["motion_parameters"]["theta_deg"],
                            payload["frames"][-1]["mechanism"]["motion_parameters"]["theta_deg"]],
        "x_min_m": round(min(xs), 9),
        "x_max_m": round(max(xs), 9),
        "crosscheck": {"compared": cc["angles_compared"], "verdict": cc["verdict"],
                       "max_dpos": cc["max_position_delta_m"],
                       "max_dang": cc["max_angle_delta_rad"]},
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
