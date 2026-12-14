"""Validate open/crossed belt drive geometry and no-slip kinematics.

Run:
    python experiments/MechanicalBeltDrive01/validation/run_belt_tests.py
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[3]
REUSABLE = ROOT / "experiments" / "MechanicalBeltDrive01" / "reusable"
sys.path.insert(0, str(REUSABLE))

from belt_geometry import make_belt_path  # noqa: E402
from belt_motion import BeltDrive, ideal_ratio  # noqa: E402
from belt_validation import (  # noqa: E402
    line_length_errors,
    line_tangency_errors,
    tangent_join_errors,
    tangent_point_errors,
    validate_belt_pair,
)

RESULTS = []
FAILS = []


def check(name: str, condition: bool, detail: str = "") -> None:
    RESULTS.append({"name": name, "pass": bool(condition), "detail": detail})
    if not condition:
        FAILS.append(name)
        print(f"[FAIL] {name} {detail}")
    else:
        print(f"[PASS] {name} {detail}")


def heading(text: str) -> None:
    print("\n" + text)


def main() -> int:
    print("MechanicalBeltDrive01 tests")
    print(f"run_at_local={datetime.now().astimezone().isoformat(timespec='seconds')}")
    print(f"python={sys.version.split()[0]}")

    groups = {"A": (0.10, 0.20, 0.50), "B": (0.15, 0.25, 0.65)}
    for name, (r1, r2, c) in groups.items():
        heading(f"group {name}")
        pair = validate_belt_pair(r1, r2, c)
        for mode in ("open", "crossed"):
            r = pair[mode]
            check(f"{name}_{mode}_passes", r["passes"],
                  f"failed={[k for k, v in r['checks'].items() if not v]}")
            check(f"{name}_{mode}_closure", r["closure_error_m"] < 1e-9,
                  f"{r['closure_error_m']}")
            check(f"{name}_{mode}_tangent_join", r["max_tangent_join_error"] < 1e-9,
                  f"{r['max_tangent_join_error']}")
            check(f"{name}_{mode}_tangent_points", r["max_tangent_point_error_m"] < 1e-9,
                  f"{r['max_tangent_point_error_m']}")
            check(f"{name}_{mode}_line_perpendicular", r["max_line_tangency_error"] < 1e-9,
                  f"{r['max_line_tangency_error']}")
            check(f"{name}_{mode}_line_length", r["max_line_length_error_m"] < 1e-9,
                  f"{r['max_line_length_error_m']}")
            check(f"{name}_{mode}_clearance_nonnegative", r["min_clearance_m"] >= -1e-8,
                  f"{r['min_clearance_m']}")
            check(f"{name}_{mode}_speed_no_slip", r["checks"]["speed_no_slip"],
                  f"{r['state']['belt_speed_m_s']}")

            path = make_belt_path(r1, r2, c, mode)
            alpha = math.asin(((r2 - r1) if mode == "open" else (r1 + r2)) / c)
            expected_a = math.pi - 2 * alpha if mode == "open" else math.pi + 2 * alpha
            expected_b = math.pi + 2 * alpha
            check(f"{name}_{mode}_wrap_formula",
                  abs(path.wrap_a_rad - expected_a) < 1e-12
                  and abs(path.wrap_b_rad - expected_b) < 1e-12,
                  f"{path.wrap_a_rad}/{path.wrap_b_rad} vs {expected_a}/{expected_b}")
            check(f"{name}_{mode}_wrap_sum",
                  abs((path.wrap_a_rad + path.wrap_b_rad) - (2 * math.pi if mode == "open" else 2 * (math.pi + 2 * alpha))) < 1e-12,
                  f"{path.wrap_a_rad + path.wrap_b_rad}")

            if mode == "open":
                check(f"{name}_open_approx_length",
                      r["approx_relative_error"] < 0.01,
                      f"{r['approx_relative_error']}")
            else:
                check(f"{name}_crossed_length_formula",
                      abs(path.length_m - (
                          (r1 + r2) * (math.pi + 2 * alpha)
                          + 2 * math.sqrt(c ** 2 - (r1 + r2) ** 2)
                      )) < 1e-12,
                      f"{path.length_m}")

            drive = BeltDrive(path, 2 * math.pi)
            check(f"{name}_{mode}_ratio",
                  abs(drive.state().ratio_signed - ideal_ratio(r1, r2, mode)) < 1e-15,
                  f"{drive.state().ratio_signed}")
            check(f"{name}_{mode}_direction",
                  drive.state().direction == ("same" if mode == "open" else "opposite"),
                  drive.state().direction)
            check(f"{name}_{mode}_periodic_point",
                  math.hypot(
                      path.point_at(0.0)[0] - path.point_at(path.length_m)[0],
                      path.point_at(0.0)[1] - path.point_at(path.length_m)[1],
                  ) < 1e-12,
                  "point_at(0)==point_at(L)")
            check(f"{name}_{mode}_tangent_unit",
                  all(abs(math.hypot(*path.tangent_at(path.length_m * i / 16)) - 1.0) < 1e-12
                      for i in range(16)),
                  "16 samples")
            check(f"{name}_{mode}_markers",
                  len(drive.marker_positions(0.0, 24)) == 24,
                  "24 markers")

    heading("invalid layouts")
    for mode, r1, r2, c, needle in (
        ("open", 0.2, 0.1, 0.05, "C > |R2-R1|"),
        ("crossed", 0.2, 0.1, 0.25, "C > R1+R2"),
    ):
        try:
            make_belt_path(r1, r2, c, mode)
        except ValueError as exc:
            check(f"invalid_{mode}", needle in str(exc), str(exc))
        except Exception as exc:  # noqa: BLE001
            check(f"invalid_{mode}", False, f"unexpected {type(exc).__name__}: {exc}")
        else:
            check(f"invalid_{mode}", False, "no ValueError")

    out = {
        "task": "MechanicalBeltDrive01",
        "run_at_local": datetime.now().astimezone().isoformat(timespec="seconds"),
        "python": sys.version.split()[0],
        "groups": {
            name: validate_belt_pair(*params) for name, params in groups.items()
        },
        "tests": RESULTS,
        "fails": FAILS,
        "summary": f"{len(RESULTS) - len(FAILS)} PASS, {len(FAILS)} FAIL",
    }
    out_path = HERE.parent / "belt_validation_results.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSUMMARY: {out['summary']}")
    print(f"wrote {out_path}")
    return 0 if not FAILS else 1


if __name__ == "__main__":
    raise SystemExit(main())
