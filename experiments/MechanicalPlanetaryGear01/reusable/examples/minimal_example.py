"""Minimal planetary example: geometry -> Willis states -> phase/interference.

Run with either:
    python experiments/MechanicalPlanetaryGear01/reusable/examples/minimal_example.py

No Blender and no original-scene objects are required.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve()
REUSABLE = HERE.parents[1]
sys.path.insert(0, str(REUSABLE))

from planetary_geometry import PlanetaryGearSet  # noqa: E402
from planetary_kinematics import PlanetaryKinematics  # noqa: E402
from planetary_validation import validate_planetary  # noqa: E402


def main() -> int:
    # A group needs explicit non-equal angles: (20+60)/3 is not an integer.
    a = PlanetaryGearSet(0.02, 20, 20, 60, 3, (0.0, 126.0, 234.0))
    kin_a = PlanetaryKinematics(a)
    result_a = validate_planetary(a, interference_steps=12, allow_non_equal_spacing=True)

    # B group satisfies the equal-spacing assembly condition.
    b = PlanetaryGearSet(0.025, 24, 18, 60, 3)
    kin_b = PlanetaryKinematics(b)
    result_b = validate_planetary(b, interference_steps=12)

    payload = {
        "A": {
            "summary": a.summary(),
            "states": result_a["states"],
            "phase_errors": result_a["phase_errors"],
            "passes": result_a["passes"],
            "checks": result_a["checks"],
            "interference": {
                "sun": result_a["interference_scan"]["max_sun_overlap"],
                "ring": result_a["interference_scan"]["max_ring_overlap"],
            },
        },
        "B": {
            "summary": b.summary(),
            "states": result_b["states"],
            "phase_errors": result_b["phase_errors"],
            "passes": result_b["passes"],
            "checks": result_b["checks"],
            "interference": {
                "sun": result_b["interference_scan"]["max_sun_overlap"],
                "ring": result_b["interference_scan"]["max_ring_overlap"],
            },
        },
        "willis_formula": "Zs(ws-wc) + Zr(wr-wc) = 0",
        "A_ratio_carrier_over_sun": kin_a.ratio_carrier_to_sun_ring_fixed(),
        "B_ratio_carrier_over_ring": kin_b.ratio_carrier_to_ring_sun_fixed(),
    }
    out = HERE.parent / "minimal_example_result.json"
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print("A:", a.summary())
    print("A states:", result_a["states"])
    print("A phase:", result_a["phase_errors"])
    print("A passes:", result_a["passes"], "checks_false:", [k for k, v in result_a["checks"].items() if not v])
    print("B:", b.summary())
    print("B states:", result_b["states"])
    print("B passes:", result_b["passes"])
    print("wrote", out)
    print("MINIMAL_EXAMPLE_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
