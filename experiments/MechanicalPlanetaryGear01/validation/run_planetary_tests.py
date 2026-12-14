"""Planetary gear validation tests (pure Python).

Run:
    python experiments/MechanicalPlanetaryGear01/validation/run_planetary_tests.py
"""

from __future__ import annotations

import json
import math
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[3]
REUSABLE = ROOT / "experiments" / "MechanicalPlanetaryGear01" / "reusable"
sys.path.insert(0, str(REUSABLE))

from planetary_geometry import PlanetaryGearSet  # noqa: E402
from planetary_kinematics import PlanetaryKinematics  # noqa: E402
from planetary_validation import segment_intersection_count, validate_planetary  # noqa: E402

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
        check(name, needle in str(exc), str(exc))
    except Exception as exc:  # noqa: BLE001
        check(name, False, f"unexpected {type(exc).__name__}: {exc}")
    else:
        check(name, False, "no ValueError")


def states_for(kin: PlanetaryKinematics) -> dict:
    return {
        "ring_fixed": kin.ring_fixed(1.0),
        "sun_fixed": kin.sun_fixed(1.0),
        "carrier_fixed": kin.carrier_fixed(1.0),
    }


def main() -> int:
    print("MechanicalPlanetaryGear01 tests")
    print(f"run_at_local={datetime.now().astimezone().isoformat(timespec='seconds')}")
    print(f"python={sys.version.split()[0]}")

    # A group: 80/3 is not an integer, so use explicit non-equal angles.
    a = PlanetaryGearSet(0.02, 20, 20, 60, 3, (0.0, 126.0, 234.0))
    b = PlanetaryGearSet(0.025, 24, 18, 60, 3)

    check("A_tooth_relation", a.ring_teeth == a.sun_teeth + 2 * a.planet_teeth,
          f"{a.ring_teeth} = {a.sun_teeth}+2*{a.planet_teeth}")
    check("A_center_distance", abs(a.center_distance_m - 0.4) < 1e-12, f"{a.center_distance_m}")
    check("A_three_planets", a.planet_count == 3, str(a.planet_count))
    check("A_equal_spacing_condition_false", a.is_equal_spacing is False and a.assembly_integer_condition is False,
          f"angles={a.planet_angles_deg}, integer={a.assembly_integer_condition}")

    result_a = validate_planetary(a, interference_steps=24, allow_non_equal_spacing=True)
    check("A_validation_passes_with_documented_non_equal", result_a["passes"],
          f"false={[k for k, v in result_a['checks'].items() if not v]}")
    check("A_phase_errors_zero", all(
        max(r["sun_gap_error_deg"], r["ring_gap_error_deg"]) < 1e-9
        for r in result_a["phase_errors"]
    ))
    check("A_interference_zero",
          result_a["interference_scan"]["max_sun_overlap"] == 0
          and result_a["interference_scan"]["max_ring_overlap"] == 0,
          f"{result_a['interference_scan']['max_sun_overlap']}/{result_a['interference_scan']['max_ring_overlap']}")
    check("A_self_intersections_zero",
          result_a["details"]["sun_self_intersections"] == 0
          and result_a["details"]["ring_self_intersections"] == 0
          and all(v == 0 for v in result_a["details"]["planet_self_intersections"]),
          "sun/ring/planets")

    # B group: 84/3 = 28, equal spacing is valid.
    check("B_tooth_relation", b.ring_teeth == b.sun_teeth + 2 * b.planet_teeth,
          f"{b.ring_teeth} = {b.sun_teeth}+2*{b.planet_teeth}")
    check("B_center_distance", abs(b.center_distance_m - 0.525) < 1e-12, f"{b.center_distance_m}")
    check("B_equal_spacing_condition_true", b.is_equal_spacing and b.assembly_integer_condition,
          f"angles={b.planet_angles_deg}, integer={b.assembly_integer_condition}")
    check("B_three_planets", b.planet_count == 3, str(b.planet_count))
    result_b = validate_planetary(b, interference_steps=24)
    check("B_validation_passes", result_b["passes"],
          f"false={[k for k, v in result_b['checks'].items() if not v]}")
    check("B_interference_zero",
          result_b["interference_scan"]["max_sun_overlap"] == 0
          and result_b["interference_scan"]["max_ring_overlap"] == 0,
          f"{result_b['interference_scan']['max_sun_overlap']}/{result_b['interference_scan']['max_ring_overlap']}")

    # Willis and audited ratios.
    kin_a = PlanetaryKinematics(a)
    kin_b = PlanetaryKinematics(b)
    for label, kin, result in (("A", kin_a, result_a), ("B", kin_b, result_b)):
        states = states_for(kin)
        for name, st in states.items():
            check(f"{label}_willis_{name}", abs(kin.willis_residual(st)) < 1e-12,
                  f"residual={kin.willis_residual(st)}")
        check(f"{label}_ratio_A", abs(states["ring_fixed"].omega_carrier_rad_s
              - kin.ratio_carrier_to_sun_ring_fixed()) < 1e-12,
              f"{states['ring_fixed'].omega_carrier_rad_s}")
        check(f"{label}_ratio_B", abs(states["sun_fixed"].omega_carrier_rad_s
              - kin.ratio_carrier_to_ring_sun_fixed()) < 1e-12,
              f"{states['sun_fixed'].omega_carrier_rad_s}")
        check(f"{label}_ratio_C", abs(states["carrier_fixed"].omega_ring_rad_s
              - kin.ratio_ring_to_sun_carrier_fixed()) < 1e-12,
              f"{states['carrier_fixed'].omega_ring_rad_s}")
        check(f"{label}_A_planet_opposite_sun",
              states["ring_fixed"].omega_planet_rad_s * states["ring_fixed"].omega_sun_rad_s < 0,
              f"{states['ring_fixed'].omega_planet_rad_s}")
        check(f"{label}_C_ring_opposite_sun",
              states["carrier_fixed"].omega_ring_rad_s * states["carrier_fixed"].omega_sun_rad_s < 0,
              f"{states['carrier_fixed'].omega_ring_rad_s}")

    # Construction errors for an invalid ring tooth count.
    expect_value_error(
        "invalid_ring_relation",
        lambda: PlanetaryGearSet(0.02, 20, 20, 61, 3, (0, 120, 240)),
        "Zr = Zs + 2Zp",
    )

    # Initial pose: geometry phase is already embedded; sampled rigid angles
    # are zero at t=0.
    sample = kin_a.sample(kin_a.ring_fixed(1.0), 0.0)
    check("initial_sun_rotation_zero", abs(sample["sun_angle_rad"]) < 1e-15, str(sample["sun_angle_rad"]))
    check("initial_ring_rotation_zero", abs(sample["ring_angle_rad"]) < 1e-15, str(sample["ring_angle_rad"]))
    check("planet_centers_radius", all(
        abs(math.hypot(x, z) - a.center_distance_m) < 1e-12
        for x, z in sample["planet_centres"]
    ), str(sample["planet_centres"]))

    out = {
        "task": "MechanicalPlanetaryGear01",
        "run_at_local": datetime.now().astimezone().isoformat(timespec="seconds"),
        "python": sys.version.split()[0],
        "summary_A": a.summary(),
        "summary_B": b.summary(),
        "validation_A": result_a,
        "validation_B": result_b,
        "tests": RESULTS,
        "fails": FAILS,
        "summary": f"{len(RESULTS) - len(FAILS)} PASS, {len(FAILS)} FAIL",
    }
    out_path = HERE.parent / "planetary_validation_results.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SUMMARY: {out['summary']}")
    print(f"wrote {out_path}")
    return 0 if not FAILS else 1


if __name__ == "__main__":
    raise SystemExit(main())
