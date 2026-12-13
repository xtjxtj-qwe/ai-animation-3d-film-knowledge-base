"""Minimal, Blender-free rack-and-pinion example.

Run from anywhere:
    python minimal_example.py
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

REUSABLE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REUSABLE))

from rack_geometry import PinionGear, Rack  # noqa: E402
from rack_motion import standard_rack_pinion  # noqa: E402
from rack_validation import rack_profile, validate_pair  # noqa: E402


def main() -> int:
    module_m = 0.02
    pinion_teeth = 20
    rack_length_m = 1.25
    pressure_angle_deg = 20.0
    omega = math.pi / 2.0

    pair = standard_rack_pinion(module_m, pinion_teeth, rack_length_m, pressure_angle_deg)
    result = validate_pair(pair, omega_rad_s=omega, interference_steps=36)
    print("module_m:", module_m)
    print("pinion teeth:", pinion_teeth)
    print("pinion pitch radius [m]:", pair.pinion.pitch_radius_m)
    print("rack pitch [m]:", pair.pitch_m)
    print("rack length [m]:", pair.rack.length_m)
    print("rack tooth count:", len(pair.rack.tooth_centers))
    print("checks:", result["checks"])
    print("passes:", result["passes"])
    if not result["passes"]:
        print("MINIMAL_EXAMPLE_FAILED")
        return 1

    alternate = standard_rack_pinion(0.03, 18, 1.2, pressure_angle_deg)
    alt = validate_pair(alternate, interference_steps=36)
    print("alternate [m, z, length]:", (0.03, 18, 1.2), "passes:", alt["passes"])

    payload = {
        "case": {"module_m": module_m, "pinion_teeth": pinion_teeth, "rack_length_m": rack_length_m},
        "pitch_m": pair.pitch_m,
        "pitch_radius_m": pair.pinion.pitch_radius_m,
        "rack_tooth_count": len(pair.rack.tooth_centers),
        "checks": result["checks"],
        "passes": result["passes"],
        "alternate_case_passes": alt["passes"],
    }
    out = Path(__file__).with_name("minimal_example_result.json")
    out.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print("wrote", out)
    print("MINIMAL_EXAMPLE_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
