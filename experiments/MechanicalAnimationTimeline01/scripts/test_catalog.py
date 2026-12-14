"""Prove catalog metadata is searchable and composable. Emits JSON results."""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATALOG = HERE.parent / "catalog"
sys.path.insert(0, str(CATALOG))

from catalog_tools import compose, load_components, search  # noqa: E402

OUT = HERE.parent / "validation" / "catalog_test_results.json"
checks: list[dict] = []


def check(group: str, name: str, ok: bool, detail: str = "") -> None:
    checks.append({"group": group, "name": name, "verdict": "PASS" if ok else "FAIL", "detail": detail})


def main() -> None:
    components = load_components()
    check("schema", "12+ component metadata files loaded", len(components) >= 12)
    categories = sorted({c["category"] for c in components})
    check("schema", "all 12 suggested categories covered", len(categories) == 12, ", ".join(categories))

    q1 = search(components, capability="intermittent_indexing", min_evidence="VERIFIED")
    check("search", "query intermittent_indexing + VERIFIED returns Geneva wheel",
          [c["component_id"] for c in q1] == ["mechanical.geneva_wheel"],
          str([c["component_id"] for c in q1]))

    q2 = search(components, category="camera-motion", capability="independent_channel")
    check("search", "query camera + independent finds 2 components", len(q2) == 2,
          str([c["component_id"] for c in q2]))

    q3 = search(components, text="dwell")
    check("search", "free-text search finds dwell-related components", len(q3) >= 2,
          str([c["component_id"] for c in q3]))

    rejected = search(components, category="mechanical-moving-part", min_evidence="VERIFIED")
    check("search", "evidence filter rejects low-grade moving parts",
          all(c["evidence_level"] == "VERIFIED" for c in rejected),
          str([c["component_id"] for c in rejected]))

    comp = compose(components, "scene.geneva_drive_3d")
    check("composition", "root composition closes required dependencies",
          comp["status"] in ("FEASIBLE", "FEASIBLE_WITH_WARNINGS")
          and "mechanical.geneva_wheel" in comp["dependency_order"], comp["status"])
    check("composition", "all selected inputs computable from evaluate_frame()",
          not comp["unmet"], json.dumps(comp["unmet"], ensure_ascii=False))
    check("composition", "no unknown compatible-component edges",
          not comp["invalid_edges"], json.dumps(comp["invalid_edges"], ensure_ascii=False))

    rejected_comp = compose(components, "audio.click_track")
    check("composition", "unverified audio component flagged",
          rejected_comp["status"] == "FEASIBLE_WITH_WARNINGS"
          or any(u["component"] == "audio.click_track" for u in rejected_comp["unmet"]),
          rejected_comp["status"])

    total = len(checks)
    passed = sum(1 for c in checks if c["verdict"] == "PASS")
    report = {
        "components": [{"component_id": c["component_id"], "category": c["category"],
                        "evidence_level": c["evidence_level"]} for c in components],
        "categories": categories,
        "queries": {
            "intermittent_indexing_VERIFIED": [c["component_id"] for c in q1],
            "camera_independent": [c["component_id"] for c in q2],
            "text_dwell": [c["component_id"] for c in q3],
            "moving_verified": [c["component_id"] for c in rejected],
        },
        "composition": comp,
        "rejected_example": rejected_comp,
        "checks": checks,
        "summary": {"total": total, "pass": passed, "fail": total - passed},
    }
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=False))
    for c in checks:
        if c["verdict"] == "FAIL":
            print("FAIL", c["name"], c["detail"])


if __name__ == "__main__":
    main()
