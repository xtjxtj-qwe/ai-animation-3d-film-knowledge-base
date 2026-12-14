"""Stage-07 task 1: ask the knowledge base what it can do, do not hand-pick.

Three questions are answered here, in this order:

1. **Does the discovery layer reproduce the registry?**  ``discover_assets()``
   rescans every experiment directory from scratch; its fingerprint must equal the
   archived ``reusable/asset_registry.json`` from stage 06.  If it does not, the
   registry is stale and no planning result below can be trusted.
2. **What can deliver each requirement?**  ``search_assets()`` with the capability
   filters the planner itself uses, so the report shows the same candidate set the
   planner saw - including the assets it rejected and why.
3. **What does the library not have?**  Requirements with no capable asset become
   GAP entries instead of being quietly dropped.

Writes ``validation/asset_discovery_results.json``.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
REPO = STAGE.parents[1]
sys.path.insert(0, str(STAGE))

from transfer import bootstrap  # noqa: E402

bootstrap.register()

from asset_discovery import discover_assets, fingerprint  # noqa: E402
from asset_registry import (  # noqa: E402
    assets_with_capability, load_registry, search_assets, validate_registry,
)
from scene_planner import (  # noqa: E402
    REQUIREMENT_LIBRARY, PlanningError, build_functions, load_spec, plan_scene,
)

SPEC_PATH = STAGE / "scenes" / "reciprocating_transfer_clamp_unit.json"
ARCHIVE = STAGE.parent / "MechanicalSceneAutoAssembly01" / "reusable" / "asset_registry.json"
OUT = STAGE / "validation" / "asset_discovery_results.json"

#: The query each requirement turns into.  Written out so a reader can see that
#: no mechanism name was smuggled into the search.
QUERIES = {
    "continuous_motor_input": ("", {"builtin_only": True}),
    "speed_reduction": ("减速 齿轮 reduction gear", {"capability": "rotation_reduction"}),
    "reciprocating_transfer": ("往复 急回 quick return reciprocating",
                               {"capability": "quick_return"}),
    "clamping": ("夹紧 肘节 clamp toggle", {"capability": "clamping"}),
    "workpiece_locating": ("定位 夹具 locating fixture", {"capability": "positioning"}),
}


def main() -> int:
    spec = load_spec(SPEC_PATH)
    archive = load_registry(ARCHIVE)
    archived_fp = fingerprint(archive)

    print("[1] rescanning the knowledge base ...")
    rescanned = discover_assets(repo_root=REPO)
    rescanned_fp = fingerprint(rescanned)
    same = rescanned_fp == archived_fp
    print(f"    assets={len(rescanned)} fingerprint={rescanned_fp} matches_archive={same}")
    if not same:
        print("    WARNING: rescan does not reproduce the archived registry", file=sys.stderr)

    registry = archive if same else rescanned
    checks = validate_registry(registry)
    print(f"[2] registry validation: {checks.get('ok')} ({checks.get('problem_count', 0)} problems)")

    print("[3] searching per requirement ...")
    functions, unmapped = build_functions(spec)
    requirement_rows = []
    for slot in functions:
        query, filters = QUERIES.get(slot.requirement, ("", {}))
        if slot.builtin:
            requirement_rows.append({
                "function_id": slot.function_id,
                "requirement": slot.requirement,
                "capability": slot.capability,
                "query": None,
                "builtin": slot.builtin,
                "candidates": [],
                "note": "场景内置运动源（电机），不查知识库",
            })
            continue
        hits = assets_with_capability(registry, slot.capability)
        textual = search_assets(registry, query, filters) if query else []
        requirement_rows.append({
            "function_id": slot.function_id,
            "requirement": slot.requirement,
            "capability": slot.capability,
            "query": query or None,
            "candidates": [
                {
                    "asset_id": asset.asset_id,
                    "name": asset.name,
                    "verification_level": asset.verification_level,
                    "role": asset.role,
                    "adapter": asset.adapter,
                    "executable": asset.executable,
                    "capabilities": asset.capabilities,
                }
                for asset in hits
            ],
            "textual_matches": [asset.asset_id for asset in textual],
            "candidate_count": len(hits),
        })
        print(f"    {slot.function_id} {slot.requirement:<26} capability={slot.capability:<22} "
              f"candidates={len(hits)}")

    print("[4] planning ...")
    try:
        plan = plan_scene(spec, registry)
    except PlanningError as exc:
        print(json.dumps(exc.as_dict(), indent=2, ensure_ascii=False), file=sys.stderr)
        return 2

    selected = {s["requirement"]: s for s in plan["selections"]}
    for row in requirement_rows:
        choice = selected.get(row["requirement"])
        row["selected"] = None if choice is None else {
            "asset_id": choice["asset_id"],
            "node": choice["node"],
            "adapter": choice["adapter"],
            "verification_level": choice["verification_level"],
            "reason": choice["reason"],
        }
        row["rejected"] = [r for r in plan["rejected"] if r["function_id"] == row["function_id"]]

    gaps = [g for g in plan["gaps"] if g["kind"] in ("UNMET_REQUIREMENT", "UNMAPPED_REQUIREMENT")]
    print(f"    mechanisms={plan['summary']['mechanism_count']} "
          f"objects={len(plan['objects'])} statics={len(plan['static_objects'])} gaps={len(plan['gaps'])}")

    payload = {
        "stage": "MechanicalSceneTransferValidation01",
        "task": "asset retrieval through the knowledge base, not by hand",
        "spec": str(SPEC_PATH.relative_to(REPO)).replace("\\", "/"),
        "registry": {
            "archive_path": str(ARCHIVE.relative_to(REPO)).replace("\\", "/"),
            "archive_fingerprint": archived_fp,
            "rescanned_fingerprint": rescanned_fp,
            "rescanned_asset_count": len(rescanned),
            "reproduced_archive": same,
            "validation_ok": bool(checks.get("ok")),
            "validation_problems": checks.get("problem_count", 0),
        },
        "capability_vocabulary": sorted(REQUIREMENT_LIBRARY),
        "requirements": requirement_rows,
        "unmapped_requirements": unmapped,
        "requirement_gaps": gaps,
        "summary": {
            "requirement_count": len(functions),
            "satisfied": plan["coverage"]["satisfied"],
            "unsatisfied": plan["coverage"]["total"] - plan["coverage"]["satisfied"],
            "mechanism_count": plan["summary"]["mechanism_count"],
            "distinct_motion_types": plan["summary"]["distinct_motion_types"],
            "verification_levels": plan["summary"]["verification_levels"],
        },
        "note": ("候选集由 registry 的 capabilities 决定；查询字符串只用于人工核对，"
                 "不参与选型。选型逻辑在 scene_planner.select_for_function。"),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[5] wrote {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
