"""Deterministic mechanical animation frame interface (Stage 10).

Contract: evaluate_frame(frame_index, fps, animation_config) is a pure function.
No previous-frame state, no accumulated delta, no wall clock, no randomness.
Mechanism motion is computed by the already-verified Geneva module from Stage 6;
this file is an adapter, not a new kinematics implementation.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import math
import sys
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
GENEVA_REUSABLE = ROOT / "experiments" / "MechanicalGenevaDrive01" / "reusable"
_PKG = "_stage10_geneva_verified"

DEFAULT_CONFIG = {
    "mechanism_id": "geneva_external_4slot",
    "spec": {
        "slots": 4,
        "center_distance_m": 0.220,
        "pin_radius_m": 0.0065,
        "slot_half_width_rad": 0.105,
        "thickness_m": 0.022,
        "rim_margin_fraction": 0.060,
        "lock_clearance_fraction": 0.010,
        "wheel_center": [0.220, 0.0, 0.0],
    },
    "fps": 24,
    "total_frames": 144,
    "revolutions": 2.5,
    "theta_start_rad": None,  # None => -crank_half_angle_rad (start of index)
    "camera": {
        "enabled": False,
        "mode": "static_three_quarter",
        "position_m": [0.62, -0.72, 0.48],
        "look_at_m": [0.11, 0.0, 0.0],
        "fov_deg": 42.0,
        "orbit_radius_m": 0.92,
        "orbit_height_m": 0.52,
        "orbit_turns": 0.25,
    },
}


def _load_geneva():
    """Load the verified Geneva modules without touching sys.path package resolution."""
    if _PKG in sys.modules:
        return sys.modules[_PKG].GenevaDrive, sys.modules[_PKG].GenevaSpec
    pkg = types.ModuleType(_PKG)
    pkg.__path__ = [str(GENEVA_REUSABLE)]
    sys.modules[_PKG] = pkg
    for name, filename in (("geneva_geometry", "geneva_geometry.py"),
                           ("geneva_motion", "geneva_motion.py")):
        path = GENEVA_REUSABLE / filename
        spec = importlib.util.spec_from_file_location(f"{_PKG}.{name}", path)
        if spec is None or spec.loader is None:
            raise ImportError(f"cannot load {path}")
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
        setattr(pkg, name, module)
    pkg.GenevaDrive = pkg.geneva_motion.GenevaDrive
    pkg.GenevaSpec = pkg.geneva_geometry.GenevaSpec
    return pkg.GenevaDrive, pkg.GenevaSpec


def make_spec(config: dict):
    """Build GenevaSpec from config. wheel_center list -> tuple."""
    _Drive, Spec = _load_geneva()
    raw = dict(config["spec"])
    raw["wheel_center"] = tuple(raw.get("wheel_center", (0.220, 0.0, 0.0)))
    return Spec(**raw)


def _vec(values) -> list[float]:
    return [round(float(v), 12) for v in values]


def _hash_state(mechanism: dict) -> str:
    core = {
        "input_angle_rad": mechanism["input_state"]["input_angle_rad"],
        "parts": mechanism["parts"],
        "motion_parameters": mechanism["motion_parameters"],
        "phase": mechanism["phase"],
    }
    payload = json.dumps(core, sort_keys=True, separators=(",", ":"), ensure_ascii=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def evaluate_frame(frame_index: int, fps: float, animation_config: dict | None = None) -> dict:
    """Return the complete mechanical + camera state at an absolute frame index."""
    if not isinstance(frame_index, int) or isinstance(frame_index, bool) or frame_index < 0:
        raise ValueError("frame_index must be a non-negative integer")
    if fps <= 0:
        raise ValueError("fps must be positive")

    config = json.loads(json.dumps({**DEFAULT_CONFIG, **(animation_config or {})}))
    spec = make_spec(config)
    Drive, _Spec = _load_geneva()
    drive = Drive(spec)

    time_s = frame_index / float(fps)
    theta0 = config.get("theta_start_rad")
    if theta0 is None:
        theta0 = -spec.crank_half_angle_rad
    omega_in = 2.0 * math.pi * float(config["revolutions"]) / (float(config["total_frames"]) / float(fps))
    theta = float(theta0) + omega_in * time_s
    state = drive.sample(theta)

    r = spec.pin_orbit_radius_m
    d = spec.center_distance_m
    pin_x, pin_y = r * math.cos(theta), r * math.sin(theta)
    wheel_c = spec.wheel_center

    parts = {
        "base_frame": {
            "role": "static",
            "position_m": [0.0, 0.0, 0.0],
            "rotation_rad": [0.0, 0.0, 0.0],
            "evidence_level": "APPROXIMATION",
            "note": "fixture reference; not a driven part",
        },
        "drive_axis": {
            "role": "static",
            "position_m": [0.0, 0.0, 0.0],
            "rotation_rad": [0.0, 0.0, 0.0],
            "evidence_level": "APPROXIMATION",
            "note": "fixed input axis",
        },
        "drive_crank": {
            "role": "moving",
            "position_m": [0.0, 0.0, 0.0],
            "rotation_rad": _vec([0.0, 0.0, theta]),
            "evidence_level": "VERIFIED",
            "note": "input member; angle from verified Geneva module",
        },
        "drive_pin": {
            "role": "moving",
            "position_m": _vec([pin_x, pin_y, spec.thickness_m / 2.0]),
            "rotation_rad": _vec([0.0, 0.0, theta]),
            "evidence_level": "VERIFIED",
            "note": "crank pin; Cartesian position derived from theta",
        },
        "geneva_wheel": {
            "role": "moving",
            "position_m": _vec(wheel_c),
            "rotation_rad": _vec([0.0, 0.0, state.wheel_angle_rad]),
            "evidence_level": "VERIFIED",
            "note": "output member; exact external Geneva indexing law",
        },
        "wheel_axis": {
            "role": "static",
            "position_m": _vec(wheel_c),
            "rotation_rad": [0.0, 0.0, 0.0],
            "evidence_level": "APPROXIMATION",
            "note": "fixed output axis at center distance d",
        },
    }

    mechanism = {
        "mechanism_id": config["mechanism_id"],
        "input_state": {
            "input_angle_rad": round(float(theta), 12),
            "input_omega_rad_s": round(float(omega_in), 12),
        },
        "parts": parts,
        "motion_parameters": {
            "index_fraction": round(float(state.index_fraction), 12),
            "output_omega_ratio": round(float(state.output_omega_ratio), 12),
            "output_omega_rad_s": round(float(drive.output_omega(theta, omega_in)), 12),
            "cycle_index": int(state.cycle_index),
            "index_angle_rad": round(float(spec.index_angle_rad), 12),
            "alpha_rad": round(float(spec.alpha_rad), 12),
            "center_distance_m": round(float(d), 12),
            "pin_orbit_radius_m": round(float(r), 12),
        },
        "phase": state.phase,
        "evidence_level": "VERIFIED",
        "evidence_source": "experiments/MechanicalGenevaDrive01/validation/VALIDATION_REPORT.md (100 PASS)",
    }
    mechanism["state_hash"] = _hash_state(mechanism)

    cam_cfg = config["camera"]
    if cam_cfg.get("enabled"):
        turns = float(cam_cfg.get("orbit_turns", 0.25))
        a = 2.0 * math.pi * turns * (frame_index / float(config["total_frames"]))
        radius = float(cam_cfg["orbit_radius_m"])
        camera = {
            "enabled": True,
            "position_m": _vec([radius * math.cos(a), radius * math.sin(a),
                                float(cam_cfg["orbit_height_m"])]),
            "look_at_m": _vec(cam_cfg["look_at_m"]),
            "fov_deg": float(cam_cfg["fov_deg"]),
            "mode": "orbit_independent",
        }
    else:
        camera = {
            "enabled": False,
            "position_m": _vec(cam_cfg["position_m"]),
            "look_at_m": _vec(cam_cfg["look_at_m"]),
            "fov_deg": float(cam_cfg["fov_deg"]),
            "mode": cam_cfg.get("mode", "static_three_quarter"),
        }

    return {
        "frame_index": frame_index,
        "time_s": round(time_s, 12),
        "mechanism": mechanism,
        "camera": camera,
        "determinism": {
            "history_free": True,
            "random_free": True,
            "wall_clock_free": True,
            "method": "absolute theta from frame_index; verified pure sample(theta)",
        },
    }


def evaluate_frames(frame_indices: list[int], fps: float, config: dict | None = None) -> list[dict]:
    """Batch helper. Order of the input list never changes individual results."""
    return [evaluate_frame(i, fps, config) for i in frame_indices]


if __name__ == "__main__":
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    cfg["camera"]["enabled"] = False
    s = evaluate_frame(96, cfg["fps"], cfg)
    print(json.dumps({"frame": s["frame_index"], "phase": s["mechanism"]["phase"],
                      "theta": s["mechanism"]["input_state"]["input_angle_rad"],
                      "wheel_rot": s["mechanism"]["parts"]["geneva_wheel"]["rotation_rad"],
                      "hash": s["mechanism"]["state_hash"]}, ensure_ascii=False))
