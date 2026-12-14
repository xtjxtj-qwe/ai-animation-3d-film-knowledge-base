# 机械场景迁移指南（第七阶段）

> 目标：把第六阶段的"场景自动构建系统"用到一台**新机器**上。
> 证据来源：`experiments/MechanicalSceneTransferValidation01/`。
> 原则：**写场景内容和胶水，不写第二套框架；先检索，再写代码；最后必须回读 `.blend`。**

---

## 0. 目录与分支约定

```
experiments/YourNewMachine01/
├── scenes/your_machine.json          # 唯一输入：功能需求 + 节拍，不写机构名
├── your_transfer/                    # 只放新胶水 + 场景 profile
│   ├── __init__.py
│   ├── bootstrap.py                  # register_* 的唯一入口
│   ├── your_adapter.py               # 仅当注册表中 adapter=null 时才需要
│   ├── your_workpiece_model.py       # 仅当工件路径不同于已有模型时才需要
│   └── your_profile.py               # 布局 / 相位 / 对象 / 相机 / GAP
├── scripts/                          # 调管线的薄脚本
├── validation/
└── blend/  renders/
```

分支从 `learning/scene-auto-assembly-01` 切出，不改 main、不覆盖第六阶段。

## 1. 最小可运行示例（零框架改动）

下面这段**可以直接复制运行**：它用现有 profile 之外的默认路径跑通"检索 → 规划 → 运行 → 校验"。要把需求换成你自己的机器，改 spec 的 `requirements` / `constraints.phase_plan`，并对齐 `reusable/scene_spec.schema.json`。

```bash
# 在仓库根目录
python - <<'PY'
import sys, json
from pathlib import Path
sys.path.insert(0, "experiments/MechanicalSceneAutoAssembly01/reusable")
from asset_registry import load_registry, search_assets, assets_with_capability
from scene_planner import load_spec, plan_scene, save_plan, REQUIREMENT_LIBRARY
from motion_runtime import MotionRuntime
from scene_validator import validate_spec, validate_plan, validate_against_runtime

reg = load_registry("experiments/MechanicalSceneAutoAssembly01/reusable/asset_registry.json")
spec = load_spec("experiments/MechanicalSceneTransferValidation01/scenes/reciprocating_transfer_clamp_unit.json")
print("requirements:", REQUIREMENT_LIBRARY)
print("positioning candidates:", [a.asset_id for a in assets_with_capability(reg, "positioning")])
print("hits:", [a.asset_id for a in search_assets(reg, "夹紧 肘节 clamp toggle", {"capability": "clamping"})])
plan = plan_scene(spec, reg)
runtime = MotionRuntime(plan)
print("order:", runtime.graph.topological_order())
print("spec/plan/runtime:", validate_spec(spec)["ok"], validate_plan(plan, reg)["ok"],
      validate_against_runtime(plan, runtime)["ok"])
PY
```

注意：上面的 `plan_scene` **没有**传 `scene_profile`，所以走的是第六阶段默认分支；新机器要接 profile，必须先注册，见下一步。

## 2. 注册入口（复制后改类名/ID）

```python
# experiments/YourNewMachine01/your_transfer/bootstrap.py
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE6 = HERE.parents[1] / "MechanicalSceneAutoAssembly01" / "reusable"
for p in (STAGE6, HERE.parent, HERE):   # 依次：sixth-stage reusable / 本实验 / 本包
    sys.path.insert(0, str(p))

from module_adapter import register_adapter        # noqa: E402
from motion_runtime import register_workpiece_model  # noqa: E402
from scene_planner import register_scene_profile   # noqa: E402

from your_adapter import ADAPTER_SPEC, YourAdapter       # noqa: E402
from your_workpiece_model import YourModel              # noqa: E402
from your_profile import YourProfile                    # noqa: E402

def register() -> None:
    register_adapter("your_adapter", ADAPTER_SPEC, YourAdapter)
    register_workpiece_model("your_model", YourModel)
    register_scene_profile("your_profile", YourProfile())
```

`register()` 必须幂等：三个 `register_*` 在重复注册时抛的是 `*_EXISTS`，用 `try/except` 忽略特定错误码即可（见 `transfer/bootstrap.py`）。

## 3. 新 profile 的最小骨架

```python
# experiments/YourNewMachine01/your_transfer/your_profile.py
from scene_planner import SceneProfile

class YourProfile(SceneProfile):
    def prepare(self, selections, spec):
        """按需求给选中资产分配节点名 / adapter；不要在这里写运动公式。"""
        for s in selections:
            if s.requirement == "your_function" and s.adapter is None:
                s.adapter = "your_adapter"

    def configure(self, selection, spec, layout, ratio, motor_omega, phase_plan):
        """从已有机构参数派生工作位、行程等。不要写死工作位坐标。"""
        return super().configure(selection, spec, layout, ratio, motor_omega, phase_plan)

    def model_taps(self, selections):
        """工件模型只接机制通道。"""
        return [{"from": "your_mechanism.ram_x_m", "to": "your_model.ram_x_m",
                 "kind": "linear"}]

    def model_nodes(self, selections):
        return [{"node": "your_model",
                 "inputs": {"ram_x_m": "linear", "clamp_closed": "state"}}]

    def timeline(self, spec, layout, phase_plan, selections):
        t = super().timeline(spec, layout, phase_plan, selections)
        # 本机器的排序规则写成数据，交给通用校验器求值
        t["phase_invariants"] = [
            {"id": "PHASE-INV-ARRIVE-BEFORE-CLAMP", "kind": "window_ends_before",
             "a": "advance", "b": "clamp_hold", "detail": "工件到位后才允许保持"},
        ]
        return t

    def synthesise(self, layout, selections, timeline, spec):
        """返回 (animated_objects, static_objects)；每项写 binding，不写关键帧。"""
        return super().synthesise(layout, selections, timeline, spec)

    def camera_rig(self, layout, spec):
        return [{"name": "camera_main", "location": [-0.3, -1.1, 0.4],
                 "target": [0.1, 0.0, 0.05], "lens": 40.0, "main": True}]

    def scene_gaps(self, spec):
        return [{"kind": "SCENE_LEVEL", "severity": "P2", "detail": "未建模摩擦/接触力"}]
```

`spec` 里加 `"scene_profile": "your_profile"` 即启用。`phase_windows` 的名字**由你决定**；第六阶段的 push/index 规则在窗口不存在时会在 `assembly_validation.json` 中标 SKIPPED 并写明理由，必须用 `phase_invariants` 补上本机器自己的规则。

## 4. 五条命令跑完全链路

```bash
# 1) 检索（确认候选与 GAP）
cd experiments/YourNewMachine01 && python scripts/discover_transfer_assets.py

# 2) 规划 + 图 + 采样 + 对象清单 + 事件表
python scripts/build_transfer_plan.py

# 3) 三个校验器
python scripts/validate_transfer_scene.py

# 4) Blender 建场 + 渲染（注意 --bootstrap）
cd ../..
"/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" -b --factory-startup \
  -P experiments/MechanicalSceneAutoAssembly01/scripts/build_scene.py -- \
  --stage experiments/YourNewMachine01 \
  --bootstrap your_transfer.bootstrap \
  --plan experiments/YourNewMachine01/validation/scene_plan.json \
  --blend-name YourNewMachine01 --render --detail

# 5) 重开 .blend 回读 + 全套测试
"/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" -b \
  experiments/YourNewMachine01/blend/YourNewMachine01.blend \
  -P experiments/YourNewMachine01/scripts/check_transfer_scene.py
cd experiments/YourNewMachine01 && python validation/run_transfer_tests.py --with-readback
```

## 5. 六条不要

1. 不要把新写的机构代码叫"复用"：写清楚哪个 adapter 是新的、它 import 了哪些已有几何/运动学模块。
2. 不要用 Blender 关键帧驱动机构：关键帧只是把运行时位姿写进去，回读偏差应为 0.001 mm 量级。
3. 不要用相机运动冒充物体运动：`camera` 不能出现在动画对象里。
4. 不要把未回读的数字标 VERIFIED：没有跑第 5 步就没有 VERIFIED 的运动结论。
5. 不要删除失败检查让测试变绿：窗口不适用就标 SKIPPED 并写理由，测量口径错了就改断言语义并保留条目。
6. 不要升级证据等级：`APPROXIMATION` / `UNVERIFIED` 不会因为有样片就变成 `VERIFIED`。

## 6. 迁移尚未覆盖的范围

见 `../00_Overview/GAPS.md` 的 GAP-040 / GAP-041：多场景批量回归、需求冲突消解、空间机构、拓扑随时间改变、10 个以上异构需求的零改码、真实夹紧力与定位精度，均**未验证**。
