"""Plan -> layout -> validate -> detect -> resolve -> re-plan loop.

Iteration never converts a missing capability into a successful plan.
"""
from __future__ import annotations

from conflict_resolver import (classify_status, detect_conflicts,
                               resolve_conflict)
from layout_constraints import LayoutConfig
from layout_solver import solve_layout
from layout_validation import validate_layout
from mechanism_planner import load_asset_registry, plan

ITERATION_VERSION = "1.0.0"


def iterate(requirement: dict, registry=None, max_iterations: int = 3) -> dict:
    registry = registry or load_asset_registry()
    trace = []
    config = LayoutConfig()
    final = None

    for idx in range(1, max_iterations + 1):
        current_plan = plan(requirement, registry=registry)
        layout = solve_layout(current_plan, requirement, config)
        validation = validate_layout(layout)
        conflicts = detect_conflicts(requirement, current_plan, layout, validation)
        resolutions = [resolve_conflict(c, {"layout": layout}) for c in conflicts]
        status = classify_status(conflicts, resolutions,
                                 current_plan["status"], validation["verdict"])
        record = {
            "iteration": idx,
            "config": {"gap_m": config.gap_m, "compact_gap_m": config.compact_gap_m,
                       "layer_depth_m": config.layer_depth_m},
            "plan_status": current_plan["status"],
            "layout_conflicts": len(layout["unresolved_conflicts"]),
            "validation_verdict": validation["verdict"],
            "conflicts": [c.as_dict() for c in conflicts],
            "resolutions": resolutions,
            "status": status,
        }
        trace.append(record)
        final = {"plan": current_plan, "layout": layout, "validation": validation,
                 "status": status, "conflicts": conflicts, "resolutions": resolutions}

        codes = {c.code for c in conflicts}
        if "ASSET_MISSING" in codes:
            record["stop_reason"] = "missing capability cannot be resolved by iteration"
            break
        if "REQUIREMENT_CONFLICT" in codes or "INSUFFICIENT_CONSTRAINTS" in codes:
            record["stop_reason"] = "user input required"
            break
        if status in ("FEASIBLE", "FEASIBLE_WITH_WARNINGS") and not any(r["remaining"] for r in resolutions):
            record["stop_reason"] = "no unresolved conflicts"
            break
        if idx < max_iterations:
            # Apply the automatic strategies that change solver configuration.
            if "SPATIAL_OVERLAP" in codes:
                config = LayoutConfig(gap_m=config.compact_gap_m,
                                      compact_gap_m=max(0.005, config.compact_gap_m / 2))
                record["next_action"] = "recompute layout with smaller gap"
            elif "MOTION_ENVELOPE_CONFLICT" in codes:
                config = LayoutConfig(layer_depth_m=config.layer_depth_m + 0.12)
                record["next_action"] = "increase layer depth and re-validate"

    return {
        "iteration_version": ITERATION_VERSION,
        "requirement_id": requirement.get("requirement_id", ""),
        "iterations": len(trace),
        "final_status": final["status"] if final else "UNVERIFIED",
        "trace": trace,
        "final_plan": final["plan"] if final else None,
        "final_layout": final["layout"] if final else None,
        "final_validation": final["validation"] if final else None,
        "unresolved_conflicts": [c.as_dict() for c in final["conflicts"]
                                 if not next((r for r in final["resolutions"] if r["conflict"]["code"] == c.code),
                                             {}).get("auto_resolved", False)] if final else [],
        "note": "INFEASIBLE from missing assets is preserved; iteration only changes solver configuration.",
    }
