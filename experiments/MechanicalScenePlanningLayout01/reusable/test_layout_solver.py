"""Automatic layout regression over the 10 planning cases."""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

from layout_constraints import LayoutConfig  # noqa: E402
from layout_solver import solve_layout  # noqa: E402
from layout_validation import validate_layout  # noqa: E402
from mechanism_planner import load_asset_registry, plan  # noqa: E402

OUT = ROOT / "validation" / "layout_test_results.json"


def run() -> dict:
    requirements = json.loads((ROOT / "validation" / "requirement_test_results.json").read_text(encoding="utf-8"))["requirements"]
    registry = load_asset_registry()
    checks, layouts, validations = [], {}, {}
    all_ok = True

    def check(rid: str, name: str, cond: bool, detail: str = "") -> None:
        nonlocal all_ok
        ok = bool(cond)
        all_ok = all_ok and ok
        checks.append({"case_id": rid, "check": name, "status": "PASS" if ok else "FAIL", "detail": detail})

    for req in requirements:
        rid = req["requirement_id"]
        p = plan(req, registry=registry)
        layout = solve_layout(p, req)
        val = validate_layout(layout)
        layouts[rid] = layout
        validations[rid] = val

        for key in ("layout_id", "unit", "datums", "placements", "device_envelope",
                    "computed_envelope", "spatial_relations", "unresolved_conflicts",
                    "algorithm", "evidence_level", "known_limitations"):
            check(rid, f"has:{key}", key in layout)
        for datum in ("device_origin", "frame_mount", "input_axis", "output_axis",
                      "worktable", "workpiece", "maintenance_zone"):
            check(rid, f"datum:{datum}", datum in layout["datums"])
        check(rid, "all_positions_computed",
              all(pl["position_source"] == "computed" for pl in layout["placements"]))
        check(rid, "validation_scope_declared", "coarse" in val["scope"].lower())
        check(rid, "stage8_limitations_preserved",
              any("discrete" in s.lower() for s in val["known_limitations"]) and
              any("non-convex" in s.lower() for s in val["known_limitations"]))
        check(rid, "deterministic",
              solve_layout(p, req)["placements"] == layout["placements"])

        # A real algorithm must react to its gap parameter.
        if len(layout["placements"]) >= 2:
            tight = solve_layout(p, req, LayoutConfig(compact_gap_m=0.01, gap_m=0.01))
            base_x = [pl["position"][0] for pl in layout["placements"]]
            tight_x = [pl["position"][0] for pl in tight["placements"]]
            check(rid, "gap_parameter_changes_positions", base_x != tight_x,
                  f"base={base_x} tight={tight_x}")
        else:
            check(rid, "gap_parameter_changes_positions", True, "single/no mechanism - not applicable")

    # Space-limited case must expose envelope checking in its algorithm trace.
    l7 = layouts["REQ-007"]
    check("REQ-007", "space_limit_passed_to_solver",
          l7["algorithm"]["inputs"]["space_limit"] is not None,
          str(l7["algorithm"]["inputs"]["space_limit"]))
    check("REQ-007", "envelope_check_step_present",
          any("envelope" in s.lower() for s in l7["algorithm"]["steps"]))

    # Multi-mechanism case must produce distinct computed locations in the same XZ plane.
    multi = [rid for rid, l in layouts.items() if len(l["placements"]) >= 2]
    check("GLOBAL", "at_least_one_multi_mechanism_layout", bool(multi), str(multi))
    if multi:
        l = layouts[multi[0]]
        xs = [pl["position"][0] for pl in l["placements"]]
        check("GLOBAL", "positions_are_not_all_zero", any(abs(x) > 1e-6 for x in xs), str(xs))

    report = {
        "test": "layout_solver",
        "case_count": len(requirements),
        "total_checks": len(checks),
        "pass": sum(1 for c in checks if c["status"] == "PASS"),
        "fail": sum(1 for c in checks if c["status"] == "FAIL"),
        "all_ok": all_ok,
        "checks": checks,
        "layouts": layouts,
        "validations": validations,
    }
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = run()
    print(json.dumps({k: rep[k] for k in ("case_count", "total_checks", "pass", "fail", "all_ok")},
                     indent=2, ensure_ascii=False))
    for c in rep["checks"]:
        if c["status"] == "FAIL":
            print("FAIL", c["case_id"], c["check"], c["detail"][:200])
    sys.exit(0 if rep["all_ok"] else 1)
