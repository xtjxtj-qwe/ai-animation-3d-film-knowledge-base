"""Stage-07 task 2/3: spec -> plan -> graph -> runtime samples.

Reuses the stage-06 pipeline unchanged; the only stage-07-specific step is
``bootstrap.register()``, which registers the Whitworth adapter, the workpiece
model and the scene profile.  Everything after that is the framework.

Outputs (``validation/``):
    scene_plan.json        structured plan (objects, bindings, connections, gaps)
    assembly_graph.json    node/edge/order dump of the graph the runtime builds
    motion_samples.json    per-frame poses, every one solved from a mechanism
    plan_summary.txt       human-readable summary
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

from asset_registry import load_registry, validate_registry  # noqa: E402
from motion_runtime import MotionRuntime  # noqa: E402
from scene_controller import SceneController  # noqa: E402
from scene_planner import load_spec, plan_scene, save_plan  # noqa: E402
from schema_check import check_file  # noqa: E402

SPEC = STAGE / "scenes" / "reciprocating_transfer_clamp_unit.json"
REGISTRY = STAGE.parent / "MechanicalSceneAutoAssembly01" / "reusable" / "asset_registry.json"
SCHEMA = STAGE.parent / "MechanicalSceneAutoAssembly01" / "reusable" / "scene_spec.schema.json"
OUT = STAGE / "validation"


def main() -> int:
    spec = load_spec(SPEC)

    schema_errors = check_file(SPEC, SCHEMA)
    if schema_errors:
        print("spec does not satisfy scene_spec.schema.json:", file=sys.stderr)
        for item in schema_errors:
            print(f"  {item}", file=sys.stderr)
        return 2

    registry = load_registry(REGISTRY)
    report = validate_registry(registry)
    if not report.get("ok"):
        print(f"registry invalid: {report}", file=sys.stderr)
        return 2

    plan = plan_scene(spec, registry)
    OUT.mkdir(parents=True, exist_ok=True)
    save_plan(plan, OUT / "scene_plan.json")
    print(f"[plan] {plan['scene_name']}: {plan['summary']}")

    runtime = MotionRuntime(plan)
    graph = runtime.graph.describe()
    (OUT / "assembly_graph.json").write_text(
        json.dumps({
            "scene": plan["scene_name"],
            "graph": graph,
            "runtime": runtime.describe(),
            "framework_modules": bootstrap.framework_info(),
        }, indent=2, ensure_ascii=False), encoding="utf-8")

    samples = runtime.motion_samples()
    samples["scene"] = plan["scene_name"]
    samples["workpiece_model"] = plan.get("workpiece_model")
    (OUT / "motion_samples.json").write_text(
        json.dumps(samples, indent=1, ensure_ascii=False), encoding="utf-8")

    controller = SceneController(runtime)
    controller.run_to()
    events = controller.events()

    lines = [
        f"scene            : {plan['scene_name']} ({plan['title_zh']})",
        f"profile          : {plan.get('scene_profile')}",
        f"duration / cycle : {plan['timeline']['duration_s']} s / {plan['timeline']['cycle_seconds']} s "
        f"-> {plan['timeline']['complete_cycles']} complete cycles",
        f"fps / frames     : {plan['timeline']['fps']} / {plan['timeline']['frames']}",
        "",
        "selections:",
    ]
    for item in plan["selections"]:
        lines.append(f"  {item['function_id']} {item['requirement']:<24} -> "
                     f"{item['asset_id'] or item['builtin']:<14} node={item['node']:<12} "
                     f"adapter={item['adapter']} level={item['verification_level']}")
    carriage = next(s for s in plan["selections"] if s["adapter"] == "whitworth")
    cp = carriage["params"]
    lines += [
        "",
        "derived from the Whitworth mechanism:",
        f"  beta            : {cp['beta_rad']:.6f} rad ({cp['beta_rad'] * 180 / 3.141592653589793:.3f} deg)",
        f"  quick ratio     : {cp['quick_ratio']:.4f}",
        f"  stroke          : {cp['stroke_m'] * 1000:.1f} mm",
        f"  forward fraction: {cp['forward_fraction']:.4f} of a cycle (return {cp['return_fraction']:.4f})",
        f"  crank offset    : {cp['phase_offset_rad']:.6f} rad",
        f"  ram x range     : [{cp['x_min_m']:.4f}, {cp['x_max_m']:.4f}] m",
        f"  work / pick x   : {cp['work_x_m']:.4f} / {cp['pick_x_m']:.4f} m "
        f"(block travel {cp['travel_m'] * 1000:.1f} mm)",
        f"  over-travel     : {cp['over_travel_m'] * 1000:.2f} mm (ram keeps going after the block stops)",
        "",
        "graph:",
        f"  order           : {' -> '.join(graph['order'])}",
        f"  nodes / edges   : {len(graph['nodes'])} / {len(graph['edges'])}",
        f"  issues          : {graph['issues'] or 'none'}",
        "",
        "coverage:",
    ]
    for item in plan["coverage"]["items"]:
        lines.append(f"  {item['function_id']} {item['requirement']:<24} satisfied={item['satisfied']} "
                     f"by={item['by']}")
    lines += ["", f"gaps: {len(plan['gaps'])}"]
    for gap in plan["gaps"]:
        lines.append(f"  [{gap['severity']}] {gap['kind']}: {gap['detail'][:90]}")
    lines += ["", f"events (first 2 cycles): {len(events)}"]
    for event in events[:24]:
        lines.append(f"  t={event['time']:6.3f}  {event['event']}")

    (OUT / "plan_summary.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    write_object_list(plan, OUT / "object_list.md")
    write_event_timetable(plan, events, OUT / "event_timetable.md")
    print("\n".join(lines[:40]))
    print(f"[plan] wrote {OUT / 'scene_plan.json'}, assembly_graph.json, motion_samples.json, "
          f"plan_summary.txt, object_list.md, event_timetable.md")
    return 0


def write_object_list(plan: dict, path: Path) -> None:
    """Task-4 deliverable: every object, what drives it, which node owns it."""
    cycle = plan["timeline"]["cycle_seconds"]
    rows = ["# 对象清单（由 scene_plan.json 生成，勿手改）", "",
            f"场景 `{plan['scene_name']}` / profile `{plan.get('scene_profile')}` / "
            f"{len(plan['objects'])} 个动画对象 + {len(plan['static_objects'])} 个静态对象", "",
            "## 动画对象", "",
            "| 对象 | 组 | 角色 | 运动类型 | 绑定通道 / 端点 | 父对象 | 每周期 |",
            "|---|---|---|---|---|---|---|"]
    for o in plan["objects"]:
        b = o.get("binding", {})
        if b.get("type") == "point_link":
            bind = f"point_link {b['from']} -> {b['to']}"
        elif b.get("type") == "workpiece":
            bind = "workpiece（由工件模型给出）"
        elif b.get("type") == "revolute":
            bind = f"revolute {b.get('channel')} (gain {b.get('gain')}, offset {b.get('offset')})"
        else:
            bind = f"{b.get('type')} {b.get('channel') or ''}".strip()
        rows.append(f"| `{o['name']}` | {o['group']} | {o['role']} | {o['motion_type']} | "
                    f"{bind} | {o.get('parent') or '-'} | {o.get('per_cycle') if o.get('per_cycle') is not None else '-'} |")
    rows += ["", "## 静态对象", "", "| 对象 | 组 | 角色 | 位置 (x, y, z) m |", "|---|---|---|---|"]
    for o in plan["static_objects"]:
        p = o["position"]
        rows.append(f"| `{o['name']}` | {o['group']} | {o['role']} | "
                    f"({p[0]:.4f}, {p[1]:.4f}, {p[2]:.4f}) |")
    rows += ["", f"周期 {cycle} s / {plan['timeline']['frames']} 帧 @ {plan['timeline']['fps']} fps。",
             "所有动画对象的位姿只来自 `binding` 声明的通道或端点，没有任何关键帧位移。"]
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")


def write_event_timetable(plan: dict, events: list, path: Path) -> None:
    """Task-4 deliverable: when each event happens, in frames and in cycle fraction."""
    cycle = plan["timeline"]["cycle_seconds"]
    fps = plan["timeline"]["fps"]
    rows = ["# 事件时刻表（由 SceneController 逐帧运行后记录，勿手改）", "",
            f"周期 {cycle} s / {fps} fps；帧号 = round(t·fps)+1；周期内相位 = (t mod {cycle}) / {cycle}", "",
            "| 事件 | t (s) | 帧 | 周期 | 周期内相位 |", "|---|---|---|---|---|"]
    for e in events:
        t = float(e["time"])
        frame = round(t * fps) + 1
        cyc = int(t // cycle)
        u = (t - cyc * cycle) / cycle
        rows.append(f"| `{e['event']}` | {t:.3f} | {frame} | {cyc} | {u:.3f} |")
    rows += ["", f"共 {len(events)} 个事件；事件只由 phase_plan 的窗口边界产生，"
                 "不是手工打的关键帧。"]
    path.write_text("\n".join(rows) + "\n", encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
