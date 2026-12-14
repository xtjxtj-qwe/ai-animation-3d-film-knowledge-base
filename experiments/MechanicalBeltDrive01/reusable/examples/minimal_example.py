"""Minimal belt-drive example: open and crossed paths, ratios, validation.

Run:
    python experiments/MechanicalBeltDrive01/reusable/examples/minimal_example.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve()
REUSABLE = HERE.parents[1]
sys.path.insert(0, str(REUSABLE))

from belt_geometry import make_belt_path  # noqa: E402
from belt_motion import BeltDrive  # noqa: E402
from belt_validation import validate_belt_pair  # noqa: E402


def main() -> int:
    params = {"A": (0.10, 0.20, 0.50), "B": (0.15, 0.25, 0.65)}
    payload = {}
    for name, (r1, r2, c) in params.items():
        payload[name] = {}
        for mode in ("open", "crossed"):
            path = make_belt_path(r1, r2, c, mode)
            drive = BeltDrive(path, 2.0 * 3.141592653589793)
            result = validate_belt_pair(r1, r2, c)[mode]
            payload[name][mode] = {
                "path_length_m": path.length_m,
                "wrap_a_deg": result["wrap_a_deg"],
                "wrap_b_deg": result["wrap_b_deg"],
                "closure_error_m": path.closure_error_m(),
                "ratio_signed": drive.state().ratio_signed,
                "omega_b_rad_s": drive.state().omega_b_rad_s,
                "passes": result["passes"],
                "failed_checks": [k for k, v in result["checks"].items() if not v],
            }
            print(name, mode, "length", round(path.length_m, 9),
                  "wrap", round(result["wrap_a_deg"], 4), round(result["wrap_b_deg"], 4),
                  "ratio", round(drive.state().ratio_signed, 9), "passes", result["passes"])

    out = HERE.parent / "minimal_example_result.json"
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print("wrote", out)
    print("MINIMAL_EXAMPLE_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
