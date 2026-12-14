"""10-case requirement parsing regression. Run from repository root."""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

from requirement_parser import PARAM_FIELDS, parse_batch, validate_structure  # noqa: E402


def close(a, b, tol=1e-9):
    return a is not None and b is not None and abs(a - b) <= tol


def run() -> dict:
    cases = json.loads((ROOT / "validation" / "requirement_cases.json").read_text(encoding="utf-8"))
    results = parse_batch(cases)
    checks = []
    all_ok = True

    def check(case_id: str, name: str, cond: bool, detail: str = "") -> None:
        nonlocal all_ok
        ok = bool(cond)
        all_ok = all_ok and ok
        checks.append({"case_id": case_id, "check": name, "status": "PASS" if ok else "FAIL", "detail": detail})

    for case, req in zip(cases, results):
        cid = case["id"]
        errors = validate_structure(req)
        check(cid, "schema_structure", not errors, "; ".join(errors))
        cats = [f["category"] for f in req["functions"]]
        for expected in case.get("expect_functions", []):
            check(cid, f"function:{expected}", expected in cats, str(cats))
        p = req["parameters"]
        if "expect_input" in case:
            check(cid, "input_type", p["input_type"] == case["expect_input"], str(p["input_type"]))
        if "expect_output" in case:
            check(cid, "output_type", p["output_type"] == case["expect_output"], str(p["output_type"]))
        for key, field, expect in (
            ("expect_stroke", "target_stroke_m", None),
            ("expect_cycle", "cycle_time_s", None),
            ("expect_dwell", "dwell_time_s", None),
            ("expect_load", "load_requirement_N", None),
            ("expect_tolerance", "tolerance_m", None),
        ):
            if key in case:
                check(cid, field, close(p[field], case[key]), f"got={p[field]} expected={case[key]}")
        if "expect_space" in case:
            check(cid, "space_limits_m", p["space_limits_m"] == case["expect_space"], str(p["space_limits_m"]))
        if "expect_unknown_all" in case:
            check(cid, "all_params_unknown",
                  all(p[name] is None for name in PARAM_FIELDS if name != "functional_priority")
                  and len(req["classification"]["UNKNOWN"]) >= 12,
                  f"unknown={req['parse_meta']['unknown_count']}")
        if "expect_unknown_at_least" in case:
            check(cid, "unknown_count",
                  req["parse_meta"]["unknown_count"] >= case["expect_unknown_at_least"],
                  f"unknown={req['parse_meta']['unknown_count']}")
        if "expect_conflicts_at_least" in case:
            check(cid, "conflict_count",
                  req["parse_meta"]["conflict_count"] >= case["expect_conflicts_at_least"],
                  f"conflicts={req['classification']['CONFLICT']}")
        # No mechanism name may leak into function categories.
        banned = {"slider_crank", "geneva", "toggle", "cam", "rack", "screw"}
        check(cid, "no_mechanism_inference", not (set(cats) & banned), str(cats))

    report = {
        "test": "requirement_parser",
        "case_count": len(cases),
        "total_checks": len(checks),
        "pass": sum(1 for c in checks if c["status"] == "PASS"),
        "fail": sum(1 for c in checks if c["status"] == "FAIL"),
        "all_ok": all_ok,
        "checks": checks,
        "requirements": results,
    }
    out = ROOT / "validation" / "requirement_test_results.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    rep = run()
    print(json.dumps({k: rep[k] for k in ("case_count", "total_checks", "pass", "fail", "all_ok")},
                     indent=2, ensure_ascii=False))
    for c in rep["checks"]:
        if c["status"] == "FAIL":
            print("FAIL", c["case_id"], c["check"], c["detail"])
    sys.exit(0 if rep["all_ok"] else 1)
