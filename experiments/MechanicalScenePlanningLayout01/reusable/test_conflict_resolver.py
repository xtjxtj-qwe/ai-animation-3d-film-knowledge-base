"""Conflict handling regression: 9 conflict scenarios + real iteration cases."""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

from conflict_resolver import (AUTO_RESOLVABLE, classify_status, detect_conflicts,
                               resolve_conflict)  # noqa: E402
from planning_iteration import iterate  # noqa: E402
from mechanism_planner import load_asset_registry  # noqa: E402

OUT = ROOT / "validation" / "conflict_test_results.json"


def scenario_plan(**kw):
    base = {"status": "FEASIBLE", "recommended": {"chain": []}, "rejected": [],
            "unmet_requirements": [], "candidates_by_capability": {}}
    base.update(kw)
    return base


def scenario_layout(items):
    return {"unresolved_conflicts": items, "retry": None}


def chain(asset_ids):
    return [{"asset_id": a, "capability_view": {"inputs": [], "outputs": []}} for a in asset_ids]


def run() -> dict:
    checks, cases = [], []
    all_ok = True

    def check(cid: str, name: str, cond: bool, detail: str = "") -> None:
        nonlocal all_ok
        ok = bool(cond)
        all_ok = all_ok and ok
        checks.append({"case_id": cid, "check": name, "status": "PASS" if ok else "FAIL", "detail": detail})

    scenarios = [
        {
            "id": "CON-01", "label": "功能冲突-独占输入轴", "expect": "FUNCTION_AXIS_CONTENTION",
            "req": None,
            "plan": scenario_plan(recommended={"chain": chain(["MECH-GNV-001", "MECH-GPR-001"])}),
            "layout": None, "val": None, "auto": True,
        },
        {
            "id": "CON-02", "label": "参数冲突-行程不兼容", "expect": "PARAMETER_INCOMPATIBLE",
            "req": None,
            "plan": scenario_plan(candidates_by_capability={"rotation_to_translation": [
                {"asset_id": "MECH-CAM-001", "dimensions": {"parameter_compat": {"score": 0.10}}}]}),
            "layout": None, "val": None, "auto": True,
        },
        {
            "id": "CON-03", "label": "空间冲突-包络超限", "expect": "SPATIAL_OVERLAP",
            "req": None, "plan": scenario_plan(),
            "layout": scenario_layout([{"type": "envelope_exceeds_space_limit", "axis": "x",
                                        "computed_m": 0.55, "allowed_m": 0.40, "severity": "blocking"}]),
            "val": None, "auto": True,
        },
        {
            "id": "CON-04", "label": "运动冲突-工作空间重叠", "expect": "MOTION_ENVELOPE_CONFLICT",
            "req": None, "plan": scenario_plan(), "layout": None,
            "val": {"conflicts": [], "workspace_overlaps": [{"pair": ["A#0", "B#1"]}]}, "auto": True,
        },
        {
            "id": "CON-05", "label": "资产缺失-定位机构", "expect": "ASSET_MISSING",
            "req": None,
            "plan": scenario_plan(status="INFEASIBLE", unmet_requirements=[
                {"capability": "workpiece_locating", "reason": "no reliable asset"}]),
            "layout": None, "val": None, "auto": False,
        },
        {
            "id": "CON-06", "label": "约束不足-缺尺寸行程", "expect": "INSUFFICIENT_CONSTRAINTS",
            "req": {"parameters": {"target_stroke_m": None, "space_limits_m": None,
                                   "cycle_time_s": None}, "classification": {"CONFLICT": []}},
            "plan": scenario_plan(), "layout": None, "val": None, "auto": False,
        },
        {
            "id": "CON-07", "label": "空间冲突-安装面不匹配", "expect": "MOUNTING_FACE_MISMATCH",
            "req": None, "plan": scenario_plan(),
            "layout": scenario_layout([{"type": "mounting_face_mismatch", "component": "A#0",
                                        "severity": "blocking"}]),
            "val": None, "auto": True,
        },
        {
            "id": "CON-08", "label": "运动冲突-工件通道受阻", "expect": "WORKPIECE_PATH_BLOCKED",
            "req": None, "plan": scenario_plan(),
            "layout": scenario_layout([{"type": "workpiece_path_blocked", "component": "A#0",
                                        "severity": "warning"}]),
            "val": None, "auto": True,
        },
        {
            "id": "CON-09", "label": "需求冲突-停歇大于节拍", "expect": "REQUIREMENT_CONFLICT",
            "req": {"parameters": {}, "classification": {"CONFLICT": ["PARAM:dwell_time_s"]}},
            "plan": scenario_plan(), "layout": None, "val": None, "auto": False,
        },
    ]

    for sc in scenarios:
        cid = sc["id"]
        conflicts = detect_conflicts(sc["req"], sc["plan"], sc["layout"], sc["val"])
        codes = [c.code for c in conflicts]
        check(cid, "detected", sc["expect"] in codes, str(codes))
        hit = next((c for c in conflicts if c.code == sc["expect"]), None)
        if hit is None:
            continue
        check(cid, "category_known", hit.category != "unknown", hit.category)
        res = resolve_conflict(hit, {"layout": sc["layout"]})
        check(cid, "auto_resolvable_flag", res["auto_resolved"] == sc["auto"], str(res["auto_resolved"]))
        check(cid, "strategy_present", bool(res.get("strategy")))
        check(cid, "honest_status", res["resulting_status"] in
              ("FEASIBLE", "FEASIBLE_WITH_WARNINGS", "NEEDS_INPUT", "INFEASIBLE"), res["resulting_status"])
        if sc["expect"] == "ASSET_MISSING":
            check(cid, "never_feasible", res["resulting_status"] == "INFEASIBLE", res["resulting_status"])
            st = classify_status(conflicts, [res], "INFEASIBLE", "FAIL")
            check(cid, "classify_never_upgrades", st == "INFEASIBLE", st)
        if sc["expect"] == "INSUFFICIENT_CONSTRAINTS":
            check(cid, "needs_input", res["resulting_status"] == "NEEDS_INPUT", res["resulting_status"])
        cases.append({"scenario": sc, "detected": [c.as_dict() for c in conflicts],
                      "resolutions": [resolve_conflict(c, {"layout": sc["layout"]}) for c in conflicts]})

    # Real iteration on two requirements.
    registry = load_asset_registry()
    requirement_results = json.loads((ROOT / "validation" / "requirement_test_results.json").read_text(encoding="utf-8"))["requirements"]
    req5 = next(r for r in requirement_results if r["requirement_id"] == "REQ-005")
    req2 = next(r for r in requirement_results if r["requirement_id"] == "REQ-002")
    it5 = iterate(req5, registry=registry)
    it2 = iterate(req2, registry=registry)
    check("ITER-05", "locating_missing_stays_infeasible", it5["final_status"] == "INFEASIBLE", it5["final_status"])
    check("ITER-05", "unmet_preserved",
          any(u["capability"] == "workpiece_locating"
              for u in it5["final_plan"]["unmet_requirements"]))
    check("ITER-02", "feasible_outcome",
          it2["final_status"] in ("FEASIBLE", "FEASIBLE_WITH_WARNINGS"), it2["final_status"])
    check("GLOBAL", "all_conflict_codes_registered",
          set(AUTO_RESOLVABLE) >= {s["expect"] for s in scenarios})

    report = {
        "test": "conflict_resolver",
        "scenario_count": len(scenarios),
        "total_checks": len(checks),
        "pass": sum(1 for c in checks if c["status"] == "PASS"),
        "fail": sum(1 for c in checks if c["status"] == "FAIL"),
        "all_ok": all_ok,
        "checks": checks,
        "cases": cases,
        "iteration_REQ005": it5,
        "iteration_REQ002": it2,
    }
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = run()
    print(json.dumps({k: rep[k] for k in ("scenario_count", "total_checks", "pass", "fail", "all_ok")},
                     indent=2, ensure_ascii=False))
    for c in rep["checks"]:
        if c["status"] == "FAIL":
            print("FAIL", c["case_id"], c["check"], c["detail"][:160])
    sys.exit(0 if rep["all_ok"] else 1)
