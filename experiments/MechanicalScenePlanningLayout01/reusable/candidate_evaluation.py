"""Explainable, configurable scoring for mechanism candidates.

All scores are heuristics on a 0..1 scale. Each dimension carries its basis.
A score is NEVER presented as an engineering conclusion or proof of feasibility.
"""
from __future__ import annotations

from pathlib import Path

LEVEL_SCORE = {
    "VERIFIED": 1.0,
    "DERIVED": 0.7,
    "APPROXIMATION": 0.4,
    "UNVERIFIED": 0.1,
    "UNKNOWN": 0.0,
}

DEFAULT_WEIGHTS = {
    "function_match": 0.30,
    "parameter_compat": 0.25,
    "io_match": 0.15,
    "space_fit": 0.10,
    "verification_level": 0.10,
    "complexity": 0.07,
    "known_gap": 0.03,
}
assert abs(sum(DEFAULT_WEIGHTS.values()) - 1.0) < 1e-9

# Registry-default stroke capabilities (DERIVED from asset parameters).
# Absent entry means "unknown", not "zero" and not "unlimited".
STROKE_MODEL = {
    "MECH-CAM-001": {"kind": "fixed_lift", "value_m": 0.110, "basis": "registry_default lift_m"},
    "MECH-SLC-001": {"kind": "fixed_lift", "value_m": 2 * 1.0 * 0.05, "basis": "derived 2*r*scale_m"},
    "MECH-SCR-001": {"kind": "per_revolution", "value_m": 0.004, "basis": "registry_default lead_m"},
    "MECH-RKP-001": {"kind": "unbounded_with_rack_length", "value_m": None, "basis": "rack length not fixed in registry"},
    "MECH-WQR-001": {"kind": "unknown", "value_m": None, "basis": "ratio only; stroke not documented"},
}


def cap_view(record) -> dict:
    """Project a stage-6 AssetRecord into the extended capability schema view."""
    params = record.parameters or {}
    ranges = {}
    for key, value in params.items():
        unit = "m" if key.endswith("_m") else "1"
        ranges[key] = {
            "value": value,
            "unit": unit,
            "basis": "registry_default",
            "evidence_level": "DERIVED",
        }
    outputs = list(record.outputs or [])
    return {
        "asset_id": f"CAP-{record.asset_id}",
        "source_asset_id": record.asset_id,
        "name": record.name,
        "role": record.role,
        "capabilities": list(record.capabilities),
        "inputs": list(record.inputs or []),
        "outputs": outputs,
        "degrees_of_freedom": None,
        "motion_form": None,
        "transmission_relation": None,
        "applicable_parameter_range": ranges,
        "mounting_orientation": None,
        "connection_conditions": [],
        "required_inputs": [p.get("name") for p in (record.inputs or [])],
        "output_interface": [p.get("name") for p in outputs],
        "verification_level": record.verification_level,
        "known_limitations": list(record.limitations or []),
        "not_applicable_conditions": [],
        "executable": bool(record.executable),
        "adapter": record.adapter,
        "module_symbols": list(record.module_symbols or []),
        "source_path": record.source_path,
        "geometry_recipe": record.geometry_recipe,
        "evidence_level": "DERIVED",
    }


def _parameter_compat(asset_id: str, requirement: dict) -> tuple[float, list[str], str]:
    """Return (score, derived facts, basis). Never claims dynamic feasibility."""
    p = requirement.get("parameters", {})
    stroke = p.get("target_stroke_m")
    cycle = p.get("cycle_time_s")
    facts: list[str] = []
    if stroke is None:
        return 0.60, ["no target stroke supplied"], "UNVERIFIED: neutral score, needs user input"

    model = STROKE_MODEL.get(asset_id)
    if model is None:
        return 0.55, ["no stroke model for this asset"], "UNVERIFIED: neutral score"
    if model["kind"] == "unknown":
        return 0.45, [f"stroke undocumented ({model['basis']})"], "UNVERIFIED"
    if model["kind"] == "unbounded_with_rack_length":
        facts.append(f"stroke requires rack length design; registry does not fix it ({model['basis']})")
        score = 0.80
    elif model["kind"] == "per_revolution":
        turns = stroke / model["value_m"]
        facts.append(f"requires {turns:.2f} input revolutions at lead={model['value_m']} m ({model['basis']})")
        if cycle:
            facts.append(f"input speed {turns / cycle * 60:.1f} rpm for cycle {cycle}s")
        score = 0.85 if turns <= 20 else 0.55
    else:  # fixed_lift
        rel = abs(stroke - model["value_m"]) / model["value_m"]
        facts.append(f"asset stroke {model['value_m']:.3f} m vs target {stroke:.3f} m, rel diff {rel:.1%}")
        score = max(0.0, 1.0 - rel / 0.5)
        if rel > 0.5:
            facts.append("outside current asset parameterisation; requires redesign or another asset")
    if cycle:
        facts.append(f"cycle time {cycle}s accepted as timing request; no dynamic verification")
    return score, facts, "DERIVED: kinematic only, no load/dynamics"


def evaluate_candidate(cap: dict, requirement: dict, wanted_capabilities: list[str],
                       weights: dict | None = None, space_limit: dict | None = None) -> dict:
    """Score one candidate. Returns a fully explainable record."""
    w = dict(DEFAULT_WEIGHTS)
    if weights:
        unknown = set(weights) - set(w)
        if unknown:
            raise ValueError(f"unknown score weight keys: {sorted(unknown)}")
        w.update(weights)
        if abs(sum(w.values()) - 1.0) > 1e-6:
            raise ValueError("score weights must sum to 1.0")

    have = set(cap.get("capabilities") or [])
    want = set(wanted_capabilities)
    function_match = len(have & want) / len(want) if want else 0.0

    param_score, param_facts, param_basis = _parameter_compat(cap["source_asset_id"], requirement)

    in_kinds = {p.get("kind") for p in cap.get("inputs", [])}
    out_kinds = {p.get("kind") for p in cap.get("outputs", [])}
    p = requirement.get("parameters", {})
    io_notes = []
    if p.get("input_type") == "rotation":
        io_score = 1.0 if "rotation" in in_kinds else 0.0
        io_notes.append(f"required input=rotation, asset inputs={sorted(in_kinds)}")
    else:
        io_score = 0.5
        io_notes.append("input type unknown; neutral score")
    if p.get("output_type") and p["output_type"].startswith("linear") and "linear" not in out_kinds:
        io_score = min(io_score, 0.2)
        io_notes.append("asset has no linear output port")

    if space_limit:
        space_score = 0.5
        space_notes = ["no asset envelope in registry; neutral score"]
    else:
        space_score = 0.5
        space_notes = ["no device envelope supplied; neutral score"]

    level_score = LEVEL_SCORE.get(cap.get("verification_level"), 0.0)
    complexity = 0.85 if cap.get("adapter") else 0.55
    complexity_notes = ["adapter bound" if cap.get("adapter") else "no adapter binding; integration cost unknown"]
    gap_penalty = min(0.3, 0.05 * len(cap.get("known_limitations") or []))

    dimensions = {
        "function_match": {"score": round(function_match, 4), "basis": "DERIVED: capability set overlap"},
        "parameter_compat": {"score": round(param_score, 4), "basis": param_basis, "detail": param_facts},
        "io_match": {"score": round(io_score, 4), "basis": "DERIVED: port kind check", "detail": io_notes},
        "space_fit": {"score": round(space_score, 4), "basis": "UNVERIFIED: neutral", "detail": space_notes},
        "verification_level": {"score": round(level_score, 4), "basis": "registry verification_level"},
        "complexity": {"score": round(complexity, 4), "basis": "heuristic: adapter availability", "detail": complexity_notes},
        "known_gap": {"score": round(-gap_penalty, 4), "basis": "heuristic: limitation count penalty"},
    }
    total = sum(w[key] * dimensions[key]["score"] for key in w)
    return {
        "candidate_id": cap["asset_id"],
        "asset_id": cap["source_asset_id"],
        "name": cap.get("name", ""),
        "verification_level": cap.get("verification_level"),
        "score": round(total, 4),
        "all_scores_are_heuristics": True,
        "score_weights": w,
        "dimensions": dimensions,
        "capability_view": cap,
    }
