"""Stage-07 task 3 artifact: ``validation/assembly_validation.json``.

This file is the *framework validators'* own verdict, not the test suite's.  The
three validators live in stage 06's ``reusable/scene_validator.py`` and are
called here without modification:

    validate_spec(spec)                       spec structure / requirement names
    validate_plan(plan, registry)             plan structure, ports, phase order,
                                              object bindings, coordinate system
    validate_against_runtime(plan, runtime)   the plan's own expectations vs the
                                              numbers the runtime actually produces

Keeping them here (rather than re-implementing them) is the point of the stage:
if the validators only worked for the feeding machine, they would fail on this
scene, and that failure would be the finding.  The transfer-specific assertions
(Whitworth stroke, one-sided push, clamp hold, readback) live in
``validation/run_transfer_tests.py`` and ``scripts/check_transfer_scene.py``.

    python scripts/validate_transfer_scene.py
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

from asset_registry import load_registry  # noqa: E402
from motion_runtime import MotionRuntime  # noqa: E402
from scene_controller import SceneController  # noqa: E402
from scene_planner import load_spec, plan_scene  # noqa: E402
from scene_validator import (  # noqa: E402
    summary_lines, validate_against_runtime, validate_plan, validate_spec,
)

SPEC = STAGE / "scenes" / "reciprocating_transfer_clamp_unit.json"
REGISTRY = STAGE.parent / "MechanicalSceneAutoAssembly01" / "reusable" / "asset_registry.json"
OUT = STAGE / "validation" / "assembly_validation.json"


def main() -> int:
    spec = load_spec(SPEC)
    registry = load_registry(REGISTRY)
    plan = plan_scene(spec, registry)
    runtime = MotionRuntime(plan)

    spec_result = validate_spec(spec)
    plan_result = validate_plan(plan, registry)
    runtime_result = validate_against_runtime(plan, runtime, samples=192)

    graph = runtime.graph.describe()
    controller = SceneController(runtime)
    controller.run_to()
    events = controller.events()
    model = runtime.describe()

    payload = {
        "generated_by": "scripts/validate_transfer_scene.py",
        "scene": plan["scene_name"],
        "profile": plan.get("scene_profile"),
        "spec_validation": spec_result,
        "plan_validation": plan_result,
        "runtime_validation": runtime_result,
        "graph": graph,
        "controller": {
            "transport": controller.status().as_dict(),
            "scene": {
                "objects": [o["name"] for o in plan["objects"]],
                "static_objects": len(plan["static_objects"]),
                "cycle_seconds": plan["timeline"]["cycle_seconds"],
                "duration_s": plan["timeline"]["duration_s"],
                "events": len(events),
            },
        },
        "workpiece_model": plan.get("workpiece_model"),
        "runtime": model,
        "framework_modules": bootstrap.framework_info(),
        "note": ("三个校验器均来自第六阶段 reusable/scene_validator.py，本阶段未修改；"
                 "transfer 专用断言在 validation/run_transfer_tests.py 与 "
                 "scripts/check_transfer_scene.py，不在此文件中重复"),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    ok = (spec_result["ok"] and plan_result["ok"] and runtime_result["ok"] and not graph["issues"])
    print(f"[spec]    {spec_result['passed']}/{spec_result['total']}")
    print(f"[plan]    {plan_result['passed']}/{plan_result['total']}")
    print(f"[runtime] {runtime_result['passed']}/{runtime_result['total']}")
    print(f"[graph]   issues={graph['issues'] or 'none'}")
    for line in summary_lines(runtime_result)[:6]:
        print("   " + line)
    print(f"[validate] {'OK' if ok else 'PROBLEMS'} -> {OUT.relative_to(REPO).as_posix()}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
