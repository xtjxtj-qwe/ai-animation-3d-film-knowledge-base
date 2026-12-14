"""API compatibility guard tests for the transmission modules.

Run from any working directory:
    python experiments/MechanicalTransmissionAPI/validation/run_api_guard_tests.py
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[3]
GEAR_REUSABLE = ROOT / "experiments" / "MechanicalGearPair01" / "reusable"
RACK_REUSABLE = ROOT / "experiments" / "MechanicalRackPinion01" / "reusable"
sys.path.insert(0, str(GEAR_REUSABLE))
sys.path.insert(0, str(RACK_REUSABLE))

from gear_geometry import SpurGear  # noqa: E402
from gear_motion import ExternalGearPair, standard_external_pair  # noqa: E402
from gear_validation import validate_pair as validate_gear_pair  # noqa: E402
from rack_geometry import PinionGear, Rack  # noqa: E402
from rack_motion import RackPinionPair, standard_rack_pinion  # noqa: E402
from rack_validation import validate_pair as validate_rack_pair  # noqa: E402

RESULTS = []
FAILS = []


def check(name: str, condition: bool, detail: str = "") -> None:
    RESULTS.append({"name": name, "pass": bool(condition), "detail": detail})
    if not condition:
        FAILS.append(name)
        print(f"[FAIL] {name} {detail}")
    else:
        print(f"[PASS] {name} {detail}")


def expect_value_error(name: str, fn, needle: str) -> None:
    try:
        fn()
    except ValueError as exc:
        check(name, needle in str(exc), f"ValueError: {exc}")
    except Exception as exc:  # noqa: BLE001
        check(name, False, f"unexpected {type(exc).__name__}: {exc}")
    else:
        check(name, False, "no ValueError raised")


def gear_pair_with(
    pressure_driver: float = 20.0,
    pressure_driven: float = 20.0,
    add_driver: float = 1.0,
    add_driven: float = 1.0,
    ded_driver: float = 1.25,
    ded_driven: float = 1.25,
    module_driven: float = 0.02,
) -> ExternalGearPair:
    return ExternalGearPair(
        driver=SpurGear(0.02, 20, pressure_driver, add_driver, ded_driver, 0.0),
        driven=SpurGear(
            module_driven,
            30,
            pressure_driven,
            add_driven,
            ded_driven,
            180.0 / 30,
        ),
    )


def rack_pair_with(
    pressure_pinion: float = 20.0,
    pressure_rack: float = 20.0,
    add_pinion: float = 1.0,
    add_rack: float = 1.0,
    ded_pinion: float = 1.25,
    ded_rack: float = 1.25,
    module_rack: float = 0.02,
) -> RackPinionPair:
    return RackPinionPair(
        pinion=PinionGear(0.02, 20, pressure_pinion, -90.0, add_pinion, ded_pinion),
        rack=Rack(
            module_rack,
            1.25,
            pressure_rack,
            add_rack,
            ded_rack,
        ),
    )


def main() -> int:
    print("MechanicalTransmissionAPI interface guard tests")
    print(f"run_at_local={datetime.now().astimezone().isoformat(timespec='seconds')}")
    print(f"python={sys.version.split()[0]}")

    # ------------------------------------------------------------------
    # Existing A/B/C pairs still work.
    # ------------------------------------------------------------------
    gear_cases = [
        (0.020, 20, 30),
        (0.030, 18, 24),
        (0.025, 20, 30),
    ]
    for idx, (m, z1, z2) in enumerate(gear_cases, start=1):
        pair = standard_external_pair(m, z1, z2)
        result = validate_gear_pair(pair, interference_steps=36)
        check(
            f"gear_ABC_{idx}_matches",
            result["passes"],
            f"m={m}, z={z1}/{z2}, a={pair.center_distance_m:.6f}, "
            f"ratio={pair.ratio_abs:.6f}",
        )

    rack_cases = [
        (0.020, 20, 1.25),
        (0.030, 18, 1.2),
        (0.025, 24, 1.4),
    ]
    for idx, (m, z, length) in enumerate(rack_cases, start=1):
        pair = standard_rack_pinion(m, z, length)
        result = validate_rack_pair(pair, interference_steps=36)
        check(
            f"rack_ABC_{idx}_matches",
            result["passes"],
            f"m={m}, z={z}, len={pair.rack.length_m:.6f}, "
            f"p={pair.pitch_m:.9f}",
        )

    # ------------------------------------------------------------------
    # Gear pair compatibility.
    # ------------------------------------------------------------------
    expect_value_error(
        "gear_pressure_angle_mismatch",
        lambda: gear_pair_with(20.0, 25.0),
        "pressure_angle_deg",
    )
    expect_value_error(
        "gear_addendum_mismatch",
        lambda: gear_pair_with(add_driven=0.8),
        "addendum_coeff",
    )
    expect_value_error(
        "gear_dedendum_mismatch",
        lambda: gear_pair_with(ded_driven=1.0),
        "dedendum_coeff",
    )
    expect_value_error(
        "gear_module_mismatch",
        lambda: gear_pair_with(module_driven=0.025),
        "module",
    )
    expect_value_error(
        "gear_phase_mismatch",
        lambda: ExternalGearPair(
            SpurGear(0.02, 20, 20.0, 1.0, 1.25, 0.0),
            SpurGear(0.02, 30, 20.0, 1.0, 1.25, 0.0),
        ),
        "phase",
    )

    # ------------------------------------------------------------------
    # Rack-pinion compatibility.
    # ------------------------------------------------------------------
    expect_value_error(
        "rack_pressure_angle_mismatch",
        lambda: rack_pair_with(20.0, 25.0),
        "pressure_angle_deg",
    )
    expect_value_error(
        "rack_addendum_mismatch",
        lambda: rack_pair_with(add_rack=0.8),
        "addendum_coeff",
    )
    expect_value_error(
        "rack_dedendum_mismatch",
        lambda: rack_pair_with(ded_rack=1.0),
        "dedendum_coeff",
    )
    expect_value_error(
        "rack_module_mismatch",
        lambda: rack_pair_with(module_rack=0.025),
        "module",
    )
    expect_value_error(
        "rack_phase_mismatch",
        lambda: RackPinionPair(
            PinionGear(0.02, 20, 20.0, 0.0, 1.0, 1.25),
            Rack(0.02, 1.25, 20.0, 1.0, 1.25),
        ),
        "phase",
    )

    # ------------------------------------------------------------------
    # Direction-field semantics.
    # ------------------------------------------------------------------
    pair = standard_rack_pinion(0.02, 20, 1.25)
    half_pi = math.pi / 2.0
    forward = pair.sample(half_pi, half_pi)
    back_while_at_positive_x = pair.sample(half_pi, -half_pi)
    forward_while_at_negative_x = pair.sample(-half_pi, half_pi)
    zero = pair.sample(0.0, 0.0)
    at_zero_moving_negative = pair.sample(0.0, -half_pi)

    check(
        "direction_forward",
        forward["displacement_positive_x"] is True
        and forward["velocity_positive_x"] is True,
        f"x={forward['rack_x_m']}, v={forward['rack_v_m_s']}",
    )
    check(
        "direction_positive_x_negative_velocity",
        back_while_at_positive_x["displacement_positive_x"] is True
        and back_while_at_positive_x["velocity_positive_x"] is False,
        f"x={back_while_at_positive_x['rack_x_m']}, "
        f"v={back_while_at_positive_x['rack_v_m_s']}",
    )
    check(
        "direction_negative_x_positive_velocity",
        forward_while_at_negative_x["displacement_positive_x"] is False
        and forward_while_at_negative_x["velocity_positive_x"] is True,
        f"x={forward_while_at_negative_x['rack_x_m']}, "
        f"v={forward_while_at_negative_x['rack_v_m_s']}",
    )
    check(
        "direction_zero_zero",
        zero["displacement_positive_x"] is False
        and zero["velocity_positive_x"] is False,
        f"x={zero['rack_x_m']}, v={zero['rack_v_m_s']}",
    )
    check(
        "direction_zero_moving_negative",
        at_zero_moving_negative["displacement_positive_x"] is False
        and at_zero_moving_negative["velocity_positive_x"] is False,
        f"v={at_zero_moving_negative['rack_v_m_s']}",
    )
    check(
        "direction_old_field_removed",
        "direction_positive_x" not in forward,
        f"keys={sorted(forward)}",
    )

    # ------------------------------------------------------------------
    # Final summary and machine-readable result.
    # ------------------------------------------------------------------
    out = {
        "task": "MechanicalTransmissionAPI",
        "run_at_local": datetime.now().astimezone().isoformat(timespec="seconds"),
        "python": sys.version.split()[0],
        "tests": RESULTS,
        "fails": FAILS,
        "passes": len(RESULTS) - len(FAILS),
        "summary": f"{len(RESULTS) - len(FAILS)} PASS, {len(FAILS)} FAIL",
    }
    out_path = HERE.parent / "api_guard_results.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SUMMARY: {out['summary']}")
    print(f"wrote {out_path}")
    return 0 if not FAILS else 1


if __name__ == "__main__":
    raise SystemExit(main())
