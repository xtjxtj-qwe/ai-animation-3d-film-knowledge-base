"""最小可复制示例：不打开 Blender，走通「查资产 → 写场景 → 规划 → 校验 → 取位姿」。

    python examples/minimal_example.py

它会打印两件事：
1. 注册表里跟分度/夹紧/凸轮有关的资产（含验证等级）；
2. 同一份场景描述换三个参数（90 rpm / 2 s 周期 / 60 mm 推程）后，规划器重新算出的
   机构组合、拒绝理由，以及 t=1.25 s 那一帧的对象位姿。

注意：本文件不生成任何几何，也不写关键帧。那一步在 scripts/build_scene.py。
"""

from __future__ import annotations

import sys
from pathlib import Path

STAGE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(STAGE))

from reusable.asset_registry import load_registry, search_assets          # noqa: E402
from reusable.motion_runtime import MotionRuntime                        # noqa: E402
from reusable.scene_planner import load_spec, plan_scene                 # noqa: E402
from reusable.scene_validator import (                                   # noqa: E402
    validate_against_runtime, validate_plan, validate_spec,
)


def main() -> int:
    # ---- 1. 知识库里有什么 ---------------------------------------------
    reg = load_registry(STAGE / "reusable" / "asset_registry.json")
    print(f"[1] registry: {len(reg)} assets, fingerprint {__import__('reusable.asset_discovery',
          fromlist=['fingerprint']).fingerprint(reg)}")
    for query in ("indexing", "clamping", "cam", "gear"):
        hits = search_assets(reg, query)
        print(f"    '{query}' -> " + ", ".join(
            f"{h.asset_id}({h.verification_level})" for h in hits[:4]))

    # ---- 2. 场景描述：一份 JSON，两处参数改动就变成另一个场景 ----------
    base = load_spec(STAGE / "scenes" / "intermittent_feeding_machine.json")
    spec = dict(base)
    spec["scene_name"] = "intermittent_feeding_fast"
    spec["constraints"] = dict(base["constraints"], motor_rpm=90.0, cycle_seconds=2.0,
                               push_stroke_m=0.06)
    print(f"\n[2] spec: {spec['scene_name']}  rpm=90  cycle=2.0s  stroke=60mm  "
          f"duration={spec['motion_duration']}s")

    # ---- 3. 规划 -------------------------------------------------------
    plan = plan_scene(spec, reg)
    print("[3] selections:")
    for sel in plan["selections"]:
        print(f"    {sel['requirement']:22s} -> {sel['asset_id'] or 'builtin':12s} "
              f"node={sel['node']:10s} level={sel['verification_level']}")
        print(f"        reason: {sel['reason']}")
    print("    rejected:")
    for rej in plan["rejected"]:
        print(f"    - {rej['asset_id']}: {rej['reason']}")

    # ---- 4. 校验 -------------------------------------------------------
    sv, pv = validate_spec(spec), validate_plan(plan, reg)
    print(f"\n[4] spec ok={sv['ok']} ({sv['passed']}/{sv['total']}),"
          f" plan ok={pv['ok']} ({pv['passed']}/{pv['total']})")
    for err in sv.get("errors", []) + pv.get("errors", []):
        print(f"    ERROR {err['id']}: {err['detail']}")

    # ---- 5. 运行时：逐帧位姿 -------------------------------------------
    runtime = MotionRuntime(plan)
    state = runtime.sample(1.25)
    print(f"\n[5] t=1.25s: {len(state.objects)} objects, "
          f"mechanism_states={sorted(state.mechanism_states)}")
    for name in ("motor_shaft", "geneva_wheel", "index_table", "push_rod", "clamp_pad"):
        pose = state.objects[name]
        print(f"    {name:14s} pos={[round(v, 4) for v in pose['position']]} "
              f"quat={[round(v, 4) for v in pose['rotation']]}")
    rv = validate_against_runtime(plan, runtime, samples=96)
    print(f"    runtime ok={rv['ok']} ({rv['passed']}/{rv['total']})")

    # ---- 6. 交给 Blender（本进程不执行）--------------------------------
    print("\n[6] next steps (Blender):")
    print("    blender -b -P scripts/build_scene.py -- --render --detail")
    print("    blender -b -P scripts/check_scene.py")
    return 0 if (sv["ok"] and pv["ok"] and rv["ok"]) else 1


if __name__ == "__main__":
    raise SystemExit(main())