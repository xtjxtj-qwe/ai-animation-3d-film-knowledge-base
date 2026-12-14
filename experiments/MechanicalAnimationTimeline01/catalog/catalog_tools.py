"""Minimal component catalog loader/search/composer (no third-party packages)."""

from __future__ import annotations

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SCHEMA = json.loads((HERE / "component_schema.json").read_text(encoding="utf-8"))
REQUIRED = SCHEMA["required"]
ALLOWED_CATEGORIES = set(SCHEMA["properties"]["category"]["enum"])
ALLOWED_EVIDENCE = set(SCHEMA["properties"]["evidence_level"]["enum"])
ALLOWED_SOURCES = set(SCHEMA["properties"]["input_parameters"]["items"]["properties"]["source"]["enum"])

# Fields actually available from evaluate_frame() output.
COMPUTABLE_FIELDS = {
    "frame_index", "time_s", "input_angle_rad", "input_omega_rad_s",
    "wheel_angle_rad", "phase", "index_fraction", "output_omega_ratio",
    "output_omega_rad_s", "state_hash", "index_angle_rad", "alpha_rad",
    "index_angle", "motion_parameters", "pin_position_m", "frames",
    "camera_state", "series", "events", "duration_frames",
}


def load_components() -> list[dict]:
    components = []
    for path in sorted((HERE / "components").glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        problems = []
        for key in REQUIRED:
            if key not in data:
                problems.append(f"missing {key}")
        if data.get("category") not in ALLOWED_CATEGORIES:
            problems.append("bad category")
        if data.get("evidence_level") not in ALLOWED_EVIDENCE:
            problems.append("bad evidence_level")
        for p in data.get("input_parameters", []):
            if p.get("source") not in ALLOWED_SOURCES:
                problems.append(f"bad source {p.get('source')}")
        if problems:
            raise ValueError(f"{path.name}: {problems}")
        components.append(data)
    return components


def search(components: list[dict], *, category: str | None = None,
           capability: str | None = None, min_evidence: str | None = None,
           text: str | None = None) -> list[dict]:
    rank = {"UNVERIFIED": 0, "APPROXIMATION": 1, "DERIVED": 2, "VERIFIED": 3}
    out = []
    for c in components:
        if category and c["category"] != category:
            continue
        if capability and capability not in c.get("capabilities", []):
            continue
        if min_evidence and rank[c["evidence_level"]] < rank[min_evidence]:
            continue
        if text:
            blob = json.dumps(c, ensure_ascii=False).lower()
            if text.lower() not in blob:
                continue
        out.append(c)
    return out


def compose(components: list[dict], root_id: str) -> dict:
    """Dependency-closed composition with computable-input check."""
    by_id = {c["component_id"]: c for c in components}
    if root_id not in by_id:
        return {"status": "FAIL", "reason": f"unknown root {root_id}"}

    chosen: dict[str, dict] = {}
    stack = [root_id]
    while stack:
        cid = stack.pop()
        if cid in chosen:
            continue
        if cid not in by_id:
            return {"status": "FAIL", "reason": f"missing dependency {cid}"}
        chosen[cid] = by_id[cid]
        stack.extend(by_id[cid]["dependencies"])

    unmet = []
    for cid, c in chosen.items():
        for p in c["input_parameters"]:
            if p.get("source") == "unresolved":
                unmet.append({"component": cid, "parameter": p["name"], "reason": "unresolved source"})
            elif p.get("source") == "computed" and p["name"] not in COMPUTABLE_FIELDS:
                unmet.append({"component": cid, "parameter": p["name"],
                              "reason": "not provided by evaluate_frame()"})

    invalid_edges = []
    for cid, c in chosen.items():
        for other in c["compatible_components"]:
            if other not in by_id:
                invalid_edges.append({"from": cid, "to": other, "reason": "unknown compatible component"})

    warnings = []
    for cid, c in chosen.items():
        if c["evidence_level"] == "UNVERIFIED":
            warnings.append({"component": cid,
                             "reason": "evidence_level UNVERIFIED; cannot claim production readiness"})

    status = "FEASIBLE_WITH_WARNINGS" if (unmet or invalid_edges or warnings) else "FEASIBLE"
    return {
        "status": status,
        "root": root_id,
        "selected": [{"component_id": c["component_id"], "category": c["category"],
                      "evidence_level": c["evidence_level"]} for c in chosen.values()],
        "dependency_order": list(chosen),
        "unmet": unmet,
        "invalid_edges": invalid_edges,
        "warnings": warnings,
    }
