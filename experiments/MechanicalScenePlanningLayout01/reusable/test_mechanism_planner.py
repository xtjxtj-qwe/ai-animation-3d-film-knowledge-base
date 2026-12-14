"""10-case automatic mechanism planning regression."""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

from mechanism_planner import load_asset_registry, plan  # noqa: E402

REQ_RESULTS = ROOT / "validation" / "requirement_test_results.json"
OUT = ROOT / "validation" / "planning_test_results.json"


def run() -> dict:
    requirements = json.loads(REQ_RESULTS.read_text(encoding="utf-8"))["requirements"]
    registry = load_asset_registry()
    checks = []
    plans = {}
    all_ok = True

    def check(rid: str, name: str, cond: bool, detail: str = "") -> None:
        nonlocal all_ok
        ok = bool(cond)
        all_ok = all_ok and ok
        checks.append({"case_id": rid, "check": name, "status": "PASS" if ok else "FAIL", "detail": detail})

    for req in requirements:
        rid = req["requirement_id"]
        result = plan(req, registry=registry)
        plans[rid] = result

        for key in ("status", "recommended", "alternatives", "rejected",
                    "unmet_requirements", "needs_user_input", "confidence",
                    "candidates_by_capability", "derived_capabilities"):
            check(rid, f"has:{key}", key in result)

        # No mechanism name may appear in the requirement text; selection must be autonomous.
        chosen = [m for m in (result["recommended"]["mechanisms"] if result["recommended"] else [])]
        check(rid, "mechanism_names_not_in_raw_text",
              all(m not in req["raw_text"] for m in chosen), str(chosen))

        # Clamp must never be presented as a locating solution.
        cats = {f["category"] for f in req["functions"]}
        if "clamping" not in cats:
            check(rid, "no_clamp_without_clamping_requirement",
                  not any(m == "MECH-TGL-001" for m in chosen), str(chosen))

    p2 = plans["REQ-002"]
    cands = p2["candidates_by_capability"].get("rotation_to_translation", [])
    ids = {c["asset_id"] for c in cands}
    check("REQ-002", "candidate_count>=4", len(cands) >= 4, str(sorted(ids)))
    check("REQ-002", "compares_slider_crank_whitworth_rack_screw",
          {"MECH-SLC-001", "MECH-WQR-001", "MECH-RKP-001", "MECH-SCR-001"} <= ids, str(sorted(ids)))
    check("REQ-002", "recommended_from_candidates",
          p2["recommended"]["mechanisms"][0] in ids, str(p2["recommended"]["mechanisms"]))

    p4 = plans["REQ-004"]
    chosen4 = p4["recommended"]["mechanisms"] if p4["recommended"] else []
    check("REQ-004", "indexer_selected", bool(set(chosen4) & {"MECH-GNV-001", "MECH-RAT-001"}), str(chosen4))

    p5 = plans["REQ-005"]
    unmet5 = {u["capability"] for u in p5["unmet_requirements"]}
    check("REQ-005", "locating_unmet", "workpiece_locating" in unmet5, str(unmet5))
    check("REQ-005", "status_infeasible", p5["status"] == "INFEASIBLE", p5["status"])
    chosen5 = p5["recommended"]["mechanisms"] if p5["recommended"] else []
    check("REQ-005", "clamp_not_relabelled_locator",
          all(m != "workpiece_locating" for m in chosen5), str(chosen5))

    p10 = plans["REQ-010"]
    unmet10 = {u["capability"] for u in p10["unmet_requirements"]}
    check("REQ-010", "locating_and_processing_unmet",
          {"workpiece_locating", "workpiece_processing"} <= unmet10, str(unmet10))

    check("REQ-008", "incomplete_requirement_needs_input",
          plans["REQ-008"]["status"] in ("NEEDS_INPUT", "INFEASIBLE"), plans["REQ-008"]["status"])
    check("REQ-009", "conflicting_requirement_never_feasible",
          plans["REQ-009"]["status"] != "FEASIBLE", plans["REQ-009"]["status"])
    check("REQ-001", "simple_rotation_no_translation_needed",
          "rotation_to_translation" not in plans["REQ-001"]["derived_capabilities"]["wanted"],
          str(plans["REQ-001"]["derived_capabilities"]["wanted"]))

    # Reuse of stage-6 discovery must remain callable.
    discovered = load_asset_registry(use_discovery=True)
    check("GLOBAL", "discover_assets_reuse", len(discovered) >= 20, f"assets={len(discovered)}")

    report = {
        "test": "mechanism_planner",
        "case_count": len(requirements),
        "registry_asset_count": len(registry),
        "discovered_asset_count": len(discovered),
        "total_checks": len(checks),
        "pass": sum(1 for c in checks if c["status"] == "PASS"),
        "fail": sum(1 for c in checks if c["status"] == "FAIL"),
        "all_ok": all_ok,
        "checks": checks,
        "plans": plans,
    }
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = run()
    print(json.dumps({k: rep[k] for k in ("case_count", "registry_asset_count",
                                          "discovered_asset_count", "total_checks",
                                          "pass", "fail", "all_ok")}, indent=2, ensure_ascii=False))
    for c in rep["checks"]:
        if c["status"] == "FAIL":
            print("FAIL", c["case_id"], c["check"], c["detail"])
    sys.exit(0 if rep["all_ok"] else 1)
