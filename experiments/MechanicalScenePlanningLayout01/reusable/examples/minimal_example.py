"""Minimal callable example: natural language -> plan -> layout. No Blender needed."""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from requirement_parser import parse_requirement  # noqa: E402
from mechanism_planner import plan  # noqa: E402
from layout_solver import solve_layout  # noqa: E402

TEXT = "旋转输入，输出直线往复运动，目标行程 100mm，工作节拍 2 秒，空间 400×300×250mm"


def main():
    req = parse_requirement(TEXT, "MINIMAL-001")
    p = plan(req)
    layout = solve_layout(p, req)
    print(json.dumps({
        "requirement_id": req["requirement_id"],
        "functions": [f["label"] for f in req["functions"]],
        "unknown_parameters": req["parse_meta"]["unknown_count"],
        "plan_status": p["status"],
        "recommended": p["recommended"]["mechanisms"] if p["recommended"] else [],
        "candidates": {k: [c["asset_id"] for c in v]
                       for k, v in p["candidates_by_capability"].items()},
        "placements": [{"id": x["component_id"], "position": x["position"],
                        "source": x["position_source"]} for x in layout["placements"]],
        "conflicts": len(layout["unresolved_conflicts"]),
    }, indent=2, ensure_ascii=False))
    assert p["status"] in ("FEASIBLE", "FEASIBLE_WITH_WARNINGS")
    assert all(x["position_source"] == "computed" for x in layout["placements"])
    print("MINIMAL_EXAMPLE_OK")


if __name__ == "__main__":
    main()
