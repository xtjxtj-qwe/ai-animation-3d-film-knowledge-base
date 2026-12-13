#!/usr/bin/env python3
"""Minimal standalone example for the reusable cam-follower modules.

Run from any directory:

    python experiments/MechanicalCamFollower01/reusable/examples/minimal_example.py

It needs only Python's standard library.  It does not open the original
Blender file, use Blender object names, or read any original experiment CSV.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

# Make the sibling reusable package importable without relying on a machine
# specific absolute path.
REUSABLE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REUSABLE_DIR))

from cam_motion import CamMotion  # noqa: E402
from cam_profile import CamProfile  # noqa: E402
from cam_validation import validate_contact  # noqa: E402


def main() -> int:
    base_radius_m = 1.5
    roller_radius_m = 0.25
    lift_m = 1.0
    omega_rad_s = math.pi  # 0.5 rev/s

    motion = CamMotion(law="345", lift_m=lift_m, omega_rad_s=omega_rad_s)
    profile = CamProfile(motion, base_radius_m, roller_radius_m)

    geometry = profile.statistics(count=1440)
    contact = validate_contact(
        profile,
        sample_count=720,
        profile_samples=1440,
        tolerance_m=0.001,
    )

    result = {
        "asset": "MechanicalCamFollower01 reusable minimal example",
        "law": "3-4-5 polynomial",
        "parameters": {
            "base_radius_m": base_radius_m,
            "roller_radius_m": roller_radius_m,
            "lift_m": lift_m,
            "omega_rad_s": omega_rad_s,
            "angles_deg": "0-90 rise / 90-150 high dwell / 150-270 return / 270-360 low dwell",
        },
        "geometry": geometry,
        "contact": contact.summary(),
        "expectation": {
            "profile_samples": 1440,
            "self_intersections": 0,
            "contact_tolerance_m": 0.001,
        },
    }
    print(json.dumps(result, indent=2, ensure_ascii=False))

    passed = (
        geometry["profile_samples"] == 1440
        and geometry["profile_self_intersections"] == 0
        and geometry["closure_error_m"] <= 1e-9
        and contact.passes_tolerance
    )
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
