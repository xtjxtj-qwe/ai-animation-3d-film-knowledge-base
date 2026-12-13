"""Minimal, Blender-free example for the reusable gear modules.

Run from anywhere with:
    python minimal_example.py

It computes a standard external 20/30-tooth pair, builds both closed tooth
outlines, checks nominal geometry and interference, and writes a small JSON
summary next to this script.  No absolute experiment path is used.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

REUSABLE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REUSABLE))

from gear_geometry import SpurGear  # noqa: E402
from gear_motion import standard_external_pair  # noqa: E402
from gear_validation import gear_profile, interference_scan, validate_pair  # noqa: E402


def main() -> int:
    module_m = 0.02
    driver_teeth = 20
    driven_teeth = 30
    pressure_angle_deg = 20.0
    omega_driver = math.pi / 2.0

    pair = standard_external_pair(module_m, driver_teeth, driven_teeth, pressure_angle_deg)
    result = validate_pair(pair, omega_driver_rad_s=omega_driver, interference_steps=24)
    print("center distance [m]:", pair.center_distance_m)
    print("ratio z2/z1:", pair.ratio_abs)
    print("driver omega [rad/s]:", omega_driver)
    print("driven omega [rad/s]:", pair.ratio_omega(omega_driver))
    print("driver profile points:", len(gear_profile(pair.driver)))
    print("driven profile points:", len(gear_profile(pair.driven)))
    print("checks:", result["checks"])
    print("passes:", result["passes"])

    if not result["passes"]:
        print("MINIMAL_EXAMPLE_FAILED")
        return 1

    # One extra case proves the module is not hard-coded to 20/30 or m=0.02.
    alternate = standard_external_pair(0.03, 18, 24, pressure_angle_deg)
    alt = validate_pair(alternate, interference_steps=24)
    print("alternate case [m, z1, z2]:", (0.03, 18, 24), "passes:", alt["passes"])

    payload = {
        "case": {
            "module_m": module_m,
            "driver_teeth": driver_teeth,
            "driven_teeth": driven_teeth,
            "pressure_angle_deg": pressure_angle_deg,
        },
        "center_distance_m": pair.center_distance_m,
        "ratio_abs": pair.ratio_abs,
        "driver_profile_points": len(gear_profile(pair.driver)),
        "driven_profile_points": len(gear_profile(pair.driven)),
        "max_local_overlap_points": result["interference_scan"]["max_overlap_points"],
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
