"""Analyze pulley angle CSV and marker JSON for both belt modes."""

from __future__ import annotations

import csv
import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]


def angle_error(a: float, b: float) -> float:
    return abs((a - b + 180.0) % 360.0 - 180.0)


def analyze(mode: str) -> dict:
    rows = list(csv.DictReader((BASE / "validation" / f"blender_motion_{mode}.csv").open(encoding="utf-8")))
    markers = json.loads((BASE / "validation" / f"blender_markers_{mode}.json").read_text(encoding="utf-8"))
    e_a = max(angle_error(float(r["pulley_a_angle_measured_deg"]), float(r["pulley_a_angle_nominal_deg"])) for r in rows)
    e_b = max(angle_error(float(r["pulley_b_angle_measured_deg"]), float(r["pulley_b_angle_nominal_deg"])) for r in rows)
    return {
        "mode": mode,
        "frames": len(rows),
        "clip_duration_s": len(rows) / 24.0,
        "sample_span_s": float(rows[-1]["time_s"]) - float(rows[0]["time_s"]),
        "max_pulley_a_angle_error_deg": e_a,
        "max_pulley_b_angle_error_deg": e_b,
        "final_pulley_a_angle_deg": float(rows[-1]["pulley_a_angle_measured_deg"]),
        "final_pulley_b_angle_deg": float(rows[-1]["pulley_b_angle_measured_deg"]),
        "final_offset_m": float(rows[-1]["belt_offset_nominal_m"]),
        "marker_count": markers["marker_count"],
        "max_marker_error_m": markers["max_marker_error_m"],
    }


payload = {"open": analyze("open"), "crossed": analyze("crossed")}
out = BASE / "validation" / "blender_metrics.json"
out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(payload, ensure_ascii=False, indent=2))
