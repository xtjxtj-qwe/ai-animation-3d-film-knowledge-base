"""Mechanism retrieval and plan composition from structured requirements.

Reuses stage-6 registry (``load_registry`` / ``discover_assets`` / ``search_assets`` /
``assets_with_capability``). Never invents a mechanism, never copies a formula,
never promotes a clamp to a locator.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent.parent  # repository root
STAGE6_REUSABLE = ROOT / "experiments" / "MechanicalSceneAutoAssembly01" / "reusable"
if str(STAGE6_REUSABLE) not in sys.path:
    sys.path.insert(0, str(STAGE6_REUSABLE))

from asset_registry import assets_with_capability, load_registry, search_assets  # noqa: E402
from asset_discovery import discover_assets  # noqa: E402

from candidate_evaluation import DEFAULT_WEIGHTS, cap_view, evaluate_candidate  # noqa: E402

PLANNER_VERSION = "1.0.0"

# Capability vocabulary deliberately mirrors stage-6 CAPABILITIES.
# workpiece_locating / workpiece_processing have NO assets -> UNMET_REQUIREMENT.
FUNCTION_TO_CAPABILITY = {
    "locating": "workpiece_locating",
    "clamping": "clamping",
    "indexing": "intermittent_indexing",
    "intermittent": "intermittent_indexing",
    "transport": "workpiece_transfer",
    "output_unload": "workpiece_transfer",
}

FEATURE_BONUS = [
    # (predicate on requirement, capability, bonus, reason)
    (lambda r: "reciprocating" in _cats(r) and "intermittent" not in _cats(r),
     "quick_return", 0.08, "reciprocating without dwell favours quick-return kinematics"),
    (lambda r: "intermittent" in _cats(r) or "indexing" in _cats(r),
     "intermittent_indexing", 0.05, "explicit dwell/indexing request"),
    (lambda r: (r.get("parameters", {}).get("target_stroke_m") or 0) > 0.15,
     "linear_advance", 0.06, "long stroke favours per-revolution linear drives"),
]


def _cats(req: dict) -> set:
    return {fn["category"] for fn in req.get("functions", [])}


def load_asset_registry(repo_root: str | Path | None = None, use_discovery: bool = False):
    """Load stage-6 registry. use_discovery=True re-scans experiments via discover_assets()."""
    if use_discovery:
        return discover_assets(repo_root or ROOT)
    return load_registry()


def required_capabilities(req: dict) -> dict:
    """Derive required capability buckets from functions + IO parameters."""
    cats = _cats(req)
    p = req.get("parameters", {})
    wanted: list[str] = []
    for fn_cat, cap in FUNCTION_TO_CAPABILITY.items():
        if fn_cat in cats and cap not in wanted:
            wanted.append(cap)
    if p.get("input_type") == "rotation" and str(p.get("output_type") or "").startswith("linear"):
        if "rotation_to_translation" not in wanted:
            wanted.append("rotation_to_translation")
    if "processing" in cats and "workpiece_processing" not in wanted:
        wanted.append("workpiece_processing")
    if "release" in cats and "release" not in wanted:
        wanted.append("release")
    return {
        "wanted": wanted,
        "source": "DERIVED from functions + input/output types",
        "unsupported_capabilities": [c for c in wanted if c in ("workpiece_locating", "workpiece_processing", "release")],
    }


def retrieve_candidates(registry, capability: str, requirement: dict,
                        weights: dict | None = None) -> tuple[list[dict], list[dict]]:
    """Return (evaluated candidates, rejected records) for one capability."""
    evaluated, rejected = [], []
    records = list(assets_with_capability(registry, capability))
    # Screw drive registers as linear_advance, not rotation_to_translation.
    # It is still a rotary-to-linear candidate and must enter the comparison.
    if capability == "rotation_to_translation":
        seen = {r.asset_id for r in records}
        records += [r for r in assets_with_capability(registry, "linear_advance")
                    if r.asset_id not in seen]
    for record in records:
        cap = cap_view(record)
        result = evaluate_candidate(
            cap, requirement, [capability], weights=weights,
            space_limit=requirement.get("parameters", {}).get("space_limits_m"),
        )
        for predicate, feat_cap, bonus, reason in FEATURE_BONUS:
            if predicate(requirement) and feat_cap in cap["capabilities"]:
                result["score"] = round(result["score"] + bonus, 4)
                result.setdefault("adjustments", []).append(
                    {"bonus": bonus, "capability": feat_cap, "basis": "heuristic", "reason": reason})
        if not record.executable:
            rejected.append({"asset_id": record.asset_id, "reason_code": "ASSET_NOT_EXECUTABLE",
                             "reason": "registry marks asset non-executable; cannot be planned into runtime"})
            continue
        if record.verification_level in ("UNVERIFIED", "UNKNOWN"):
            rejected.append({"asset_id": record.asset_id, "reason_code": "NO_VERIFICATION_EVIDENCE",
                             "reason": f"verification_level={record.verification_level}"})
            continue
        evaluated.append(result)
    evaluated.sort(key=lambda e: (-e["score"], e["asset_id"]))
    return evaluated, rejected


def _axis_family(kinds: set) -> str | None:
    """Group rotation_intermittent / rotation into one rotational axis family."""
    if any("rotation" in str(k) for k in kinds):
        return "rotation"
    if any("linear" in str(k) or "point" in str(k) for k in kinds):
        return "linear"
    return None


def _io_compatible(chain: list[dict]) -> tuple[bool, str]:
    for left, right in zip(chain, chain[1:]):
        outs = {p.get("kind") for p in left["capability_view"].get("outputs", [])}
        ins = {p.get("kind") for p in right["capability_view"].get("inputs", [])}
        out_fam, in_fam = _axis_family(outs), _axis_family(ins)
        if out_fam and in_fam and out_fam != in_fam:
            return False, f"{left['asset_id']} outputs {sorted(outs)} ({out_fam}) cannot feed {right['asset_id']} inputs {sorted(ins)} ({in_fam})"
        if in_fam is None:
            # Undocumented input ports must not silently block a chain; record as warning later.
            continue
    return True, "port kinds compatible at axis-family level; undocumented ports tolerated"


def plan(requirement: dict, weights: dict | None = None,
         registry=None, use_discovery: bool = False) -> dict:
    """Produce an explainable plan with recommended / alternatives / rejected / unmet."""
    registry = registry or load_asset_registry(use_discovery=use_discovery)
    derived = required_capabilities(requirement)
    wanted = derived["wanted"]
    p = requirement.get("parameters", {})

    unmet: list[dict] = []
    for cap in derived["unsupported_capabilities"]:
        unmet.append({
            "capability": cap,
            "reason_code": "UNMET_REQUIREMENT",
            "reason": "no reliable asset in stage-6 registry provides this capability",
            "candidate_count": len(assets_with_capability(registry, cap)),
            "note": "A clamping mechanism MUST NOT be substituted for locating.",
        })

    all_candidates: dict[str, list[dict]] = {}
    all_rejected: list[dict] = []
    for capability in wanted:
        evaluated, rejected = retrieve_candidates(registry, capability, requirement, weights)
        all_candidates[capability] = evaluated
        all_rejected.extend(rejected)
        if not evaluated and capability not in derived["unsupported_capabilities"]:
            unmet.append({
                "capability": capability,
                "reason_code": "UNMET_REQUIREMENT",
                "reason": "registry search returned no executable, evidenced candidate",
                "candidate_count": 0,
            })

    # Build best chain respecting IO compatibility.
    chosen: list[dict] = []
    chain_ok, chain_note = True, ""
    for capability in wanted:
        candidates = all_candidates.get(capability, [])
        if not candidates:
            continue
        best = candidates[0]
        if chosen:
            ok, note = _io_compatible(chosen + [best])
            if not ok:
                alt = next((c for c in candidates[1:] if _io_compatible(chosen + [c])[0]), None)
                if alt is None:
                    all_rejected.append({"asset_id": best["asset_id"], "reason_code": "IO_KIND_MISMATCH",
                                         "reason": note})
                    continue
                best = alt
        chosen.append(best)

    coverage = len(chosen) / len(wanted) if wanted else 0.0
    avg_score = sum(c["score"] for c in chosen) / len(chosen) if chosen else 0.0
    confidence = round(avg_score * coverage, 4)

    needs_input: list[str] = []
    if p.get("target_stroke_m") is None and "rotation_to_translation" in wanted:
        needs_input.append("target_stroke_m")
    if p.get("cycle_time_s") is None and any(c in wanted for c in ("intermittent_indexing", "workpiece_transfer")):
        needs_input.append("cycle_time_s")
    if p.get("space_limits_m") is None:
        needs_input.append("space_limits_m")
    conflicts = requirement.get("classification", {}).get("CONFLICT", [])

    if conflicts:
        status = "NEEDS_INPUT"
    elif unmet:
        status = "INFEASIBLE"
    elif needs_input and coverage < 1.0:
        status = "NEEDS_INPUT"
    elif any(c.get("score", 0) < 0.55 for c in chosen) or all_rejected:
        status = "FEASIBLE_WITH_WARNINGS"
    else:
        status = "FEASIBLE"

    recommended = {"mechanisms": [c["asset_id"] for c in chosen], "chain": chosen} if chosen else None
    alternatives = []
    for capability, candidates in all_candidates.items():
        for c in candidates[1:3]:
            alternatives.append({"capability": capability, "asset_id": c["asset_id"],
                                 "score": c["score"], "reason": "same capability, lower heuristic score"})

    return {
        "planner_version": PLANNER_VERSION,
        "requirement_id": requirement.get("requirement_id", ""),
        "status": status,
        "derived_capabilities": derived,
        "recommended": recommended,
        "alternatives": alternatives,
        "rejected": all_rejected,
        "candidates_by_capability": all_candidates,
        "unmet_requirements": unmet,
        "needs_user_input": needs_input,
        "conflicts": conflicts,
        "chain_check": {"ok": chain_ok, "note": chain_note or "single mechanism or compatible chain"},
        "confidence": {"value": confidence,
                       "basis": "heuristic score x capability coverage; NOT an engineering guarantee"},
        "score_weights": weights or DEFAULT_WEIGHTS,
        "notes": ["All mechanism selection is performed by retrieval + scoring; no mechanism name is read from raw_text."],
    }


if __name__ == "__main__":  # pragma: no cover
    sample = {"requirement_id": "DEMO", "functions": [
        {"category": "power_input"}, {"category": "reciprocating"}],
        "parameters": {"input_type": "rotation", "output_type": "linear_reciprocating",
                       "target_stroke_m": 0.1, "cycle_time_s": 2.0, "space_limits_m": None},
        "classification": {"CONFLICT": []}}
    print(json.dumps(plan(sample), indent=2, ensure_ascii=False)[:2000])
