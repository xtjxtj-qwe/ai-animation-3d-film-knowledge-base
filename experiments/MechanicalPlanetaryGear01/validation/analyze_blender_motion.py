"""Analyze the Blender-measured planetary motion CSV (no Blender needed)."""

from __future__ import annotations

import csv
import json
import math
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
CSV = BASE / "validation" / "blender_motion.csv"
OUT = BASE / "validation" / "blender_metrics.json"

rows = list(csv.DictReader(CSV.open(encoding="utf-8")))
assert rows, "empty motion CSV"


def f(row: dict, key: str) -> float:
    return float(row[key])


def angle_err(a: float, b: float) -> float:
    return abs((a - b + 180.0) % 360.0 - 180.0)


sun_err = max(angle_err(f(r, "sun_angle_measured_deg"), f(r, "sun_angle_nominal_deg")) for r in rows)
carrier_err = max(angle_err(f(r, "carrier_angle_measured_deg"), f(r, "carrier_angle_nominal_deg")) for r in rows)
planet_spin_err = max(angle_err(f(r, "planet0_spin_measured_deg"), f(r, "planet0_spin_nominal_deg")) for r in rows)
radius = [math.hypot(f(r, "planet0_center_x_m"), f(r, "planet0_center_z_m")) for r in rows]
radius_err = max(abs(v - 0.4) for v in radius)
ring_err = max(abs(f(r, "ring_angle_measured_deg")) for r in rows)

payload = {
    "source": str(CSV.relative_to(BASE)),
    "frame_count": len(rows),
    "clip_duration_s": len(rows) / 24.0,
    "sample_span_s": f(rows[-1], "time_s") - f(rows[0], "time_s"),
    "max_sun_angle_error_deg": sun_err,
    "max_carrier_angle_error_deg": carrier_err,
    "max_planet0_spin_error_deg": planet_spin_err,
    "max_planet0_center_radius_error_m": radius_err,
    "max_ring_angle_error_deg": ring_err,
    "planet0_center_radius_range_m": [min(radius), max(radius)],
    "final_sun_angle_measured_deg": f(rows[-1], "sun_angle_measured_deg"),
    "final_carrier_angle_measured_deg": f(rows[-1], "carrier_angle_measured_deg"),
    "final_planet0_spin_measured_deg": f(rows[-1], "planet0_spin_measured_deg"),
}
OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(payload, ensure_ascii=False, indent=2))
