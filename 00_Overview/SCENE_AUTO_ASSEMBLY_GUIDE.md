# 机械场景自动构建使用指南（SCENE_AUTO_ASSEMBLY_GUIDE）

> 面向未来 Agent：当你接到"做一个 XX 机械装置/产线/机构演示"的需求时，**按本文件顺序执行**。
> 系统实现在 `experiments/MechanicalSceneAutoAssembly01/`，本文件只讲"怎么用"。
> 最后更新：2026-12-14（第六阶段 · `learning/scene-auto-assembly-01`）

---

## 0. 一句话流程

**查资产 → 读知识 → 写场景 JSON → 规划 → 校验 → 取逐帧位姿 → 建 Blender 场景 → 回读对账 → 出报告。**
任何一步想跳过，都会在后面某一步被数据打回来。

## 1. 先查资产注册表（不要先写代码）

```python
import sys
from pathlib import Path
STAGE = Path("experiments/MechanicalSceneAutoAssembly01")
sys.path.insert(0, str(STAGE))
from reusable.asset_registry import load_registry, search_assets, get_asset

reg = load_registry(STAGE / "reusable" / "asset_registry.json")   # 24 条，fingerprint 0e5a77360f11c49c
search_assets(reg, "分度")                       # 关键词（中英文都行）
search_assets(reg, "", {"output_kind": "linear"}) # 按输入/输出种类
search_assets(reg, "", {"verification_level": "VERIFIED"})  # 只接受已验证
get_asset(reg, "MECH-GNV-001").to_dict()          # 单条详情：capabilities / inputs / outputs / limitations
```

判据：

- **`verification_level` 决定你能说什么**：VERIFIED 可作结论；DERIVED 只能作推导；APPROXIMATION 必须标注；UNVERIFIED 不得引用为能力。
- **`limitations` 是必读项**，它写的是"这个模块不保证什么"，比能力更重要。
- 一个实验目录只登记一条资产（按 `source_path` 去重），不会因为文档多就重复。

当前可检索的机构（24 条中的主力）：齿轮副、锥齿轮、行星排、蜗轮蜗杆、带/链传动、齿轮齿条、丝杆、棘轮、日内瓦、Whitworth 急回、凸轮从动件、曲柄滑块、四杆、肘节、万向节、双万向节、Oldham、差速器、离合/制动、轴系组合、间歇送料组合。

## 2. 再读知识文档

命中资产后，读它 `source_path` 下的 `README.md` 与 `knowledge/*.md`。至少确认三件事：

1. **输入输出单位**（本库统一 m / rad，但历史模块可能在内部用 deg）；
2. **相位/窗口约定**（例如日内瓦的分度窗是曲柄角 ±π/slots）；
3. **它"不是"什么**（例如肘节是力放大不是让位、棘轮是理想分度不是自锁证明）。

## 3. 写场景需求 JSON（唯一输入）

只写"要什么功能、什么节拍、什么约束"，**不要写机构名**（写了也不会被采纳，规划器只看 `requirements`）。

```json
{
  "scene_name": "intermittent_feeding_machine",
  "title_zh": "电机驱动的间歇送料与夹紧装置",
  "requirements": ["continuous_motor_input", "speed_reduction",
                   "intermittent_indexing", "linear_pushing", "clamping"],
  "motion_duration": 8.0,
  "constraints": {
    "cycle_seconds": 3.0, "motor_rpm": 60.0, "index_angle_deg": 90.0,
    "push_stroke_m": 0.075, "min_verification": "DERIVED",
    "min_mechanisms": 3, "max_mechanisms": 5,
    "prefer": ["MECH-GNV-001"], "forbid_approximation": true
  },
  "phase_plan": {
    "clamp_close": [0.06, 0.12], "push": [0.14, 0.25], "retract": [0.26, 0.34],
    "clamp_open": [0.34, 0.40], "index": [0.42, 0.67],
    "release": [0.67, 0.85], "idle": [0.85, 1.0]
  },
  "output": {"blender": true, "render": true, "validation": true, "fps": 24,
             "resolution": [1280, 720]}
}
```

字段权威定义在 `reusable/scene_spec.schema.json`。`requirements` 只能取 `scene_planner.REQUIREMENT_LIBRARY` 的键或别名；写别的词不会报错，但会进 `coverage.unmapped` 与 `gaps`（"可以扩展，但不能假装认识"）。

**自然语言 → JSON 这一步由 Agent 完成**，这是唯一需要"理解"的环节；之后的检索、打分、连线、校验全部是确定性的。

## 4. 规划机构组合

```python
from reusable.scene_planner import load_spec, plan_scene, save_plan

spec = load_spec(STAGE / "scenes" / "intermittent_feeding_machine.json")
plan = plan_scene(spec, reg)
save_plan(plan, STAGE / "validation" / "scene_plan.json")
```

必须检查三个字段：

| 字段 | 看什么 |
|---|---|
| `selections[].reason` | 为什么选它（能力匹配 + 等级 + 评分） |
| `rejected[].reason` | 为什么**没**选看起来更合适的那个（等级不够 / 端口不匹配） |
| `gaps` / `coverage.unmapped` | 哪些需求没有机构能实现 |

规划器会显式报错的三种情况，都要当作"设计问题"而不是"bug"：
`NO_CAPABLE_ASSET`（没有资产能满足能力）、`TOO_FEW_MECHANISMS`（组合不足）、`NO_UPSTREAM_PORT`（缺输入源）。

它输出的方案包含：功能列表、机构选择、依赖关系、输入输出连接、坐标系约定、时间安排、预期物体运动、需要验证的项目、未解决 GAP。

## 5. 校验

```python
from reusable.scene_validator import validate_spec, validate_plan, validate_against_runtime
validate_spec(spec)        # SPEC-*：schema、需求已知、时长≥2 周期、帧数≥96
validate_plan(plan, reg)   # PLAN-*：端口闭合、拓扑无环、相位不重叠、等级达标
validate_against_runtime(plan, MotionRuntime(plan), samples=96)  # RUN-*：真实跑一遍再断言
```

有 error 就改 spec 或补资产，**不要改校验器**。校验器是这一层唯一的守门人。

## 6. 调用 Adapter / 运行时

```python
from reusable.motion_runtime import MotionRuntime
runtime = MotionRuntime(plan)          # 统一时间基：t = (frame-1)/fps
state = runtime.sample(1.25)
state.objects["geneva_wheel"]          # {"position": [...], "rotation": [x,y,z,w], "scale": [...]}
state.mechanism_states                 # 每个机构的内部状态（相位、角度、升程）
state.events                           # 该时刻的事件（分度开始/结束、推料到位、夹紧闭合…）

for frame, t, st in runtime.frames():  # 逐帧
    ...
runtime.motion_samples(stride=1)       # 可直接落盘的逐帧 JSON
```

控制播放：

```python
from reusable.scene_controller import SceneController
ctrl = SceneController(runtime)
ctrl.play(); ctrl.advance(0.5); ctrl.pause(); ctrl.resume(); ctrl.seek(2.0); ctrl.reset()
```

三条硬规矩：

1. **不要自己算角度**。`state.objects` 里的四元数就是唯一真源。
2. **不要在 adapter 里改方向**。外啮合反向、日内瓦阶梯负向都由模块自己给出。
3. **不要用摄像机运动冒充机械运动**。相机只允许换机位、不允许"镜头推一下当作东西在动"。

## 7. 建 Blender 场景

```bash
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/build_scene.py -- --render --detail
# 可选：--frames 96（只做前 96 帧）、--plan path/to/scene_plan.json
```

`build_scene.py` 做四件事：按 `plan.objects[].mesh.recipe` 造几何 → 按 `binding` 设原点 → 逐帧写 `location/rotation_quaternion/scale` 关键帧（含四元数符号连续修正）→ 存 `.blend` 并按需渲染两路镜头。

**它不含任何运动公式**。要改运动，改 spec 或模块，不要改这里。

新机构需要新的几何 recipe 时，在 `recipe_mesh()` 加分支（纯几何），在 `_synthesise_objects()` 加 binding（纯数据）。

## 8. 运行实际验证

```bash
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/check_scene.py
python validation/run_scene_tests.py
```

`check_scene.py` 会**重新打开 .blend**，逐帧 `frame_set` 后读 `matrix_world`，与同一份 plan 驱动的 runtime 对账，输出 `validation/blender_readback.json`（本轮：192 帧 × 16 对象，最大位置偏差 0.001 mm、姿态 0.000°）。

回读五条口径（踩过坑才写下来的）：

1. 角度用**累加包裹差分**，不要首末相减（超过 2π 会绕回）。
2. 姿态差用 `2·atan2(‖a−b‖, ‖a+b‖)` 取 min，不要 `acos(dot)`（0 附近会放大 float32 噪声到 0.12°）。
3. 判"换向"要先把平台段折叠，否则折返点落在两帧等值上会被漏数。
4. 判"非静止"用位移/转角阈值，不用帧差。
5. 干涉检查是包络级，斜置零件会漏报，结论要写清是"包络筛查"。

## 9. 输出交付文件

| 文件 | 内容 |
|---|---|
| `validation/scene_plan.json` | 结构化方案（可复现的唯一真源） |
| `validation/blender_readback.json` | 逐帧回读 |
| `validation/asset_discovery_results.json` | 资产发现证据 |
| `validation/assembly_validation.json` | spec/plan/runtime/graph 校验 |
| `validation/motion_samples.json` | 逐帧位姿 |
| `validation/test_results.txt` | PASS/FAIL 明细 |
| `validation/VALIDATION_REPORT.md` | 报告（四档等级 + 交叉验证） |
| `validation/KNOWN_LIMITATIONS.md` | 已知限制 + 升级路径 |
| `blend/*.blend` + `renders/*.mp4` + `renders/contact_sheet.png` | 工程、样片、接触表 |

## 10. 完整最小调用示例（可直接复制运行）

保存为 `my_scene.py` 放在知识库根目录，`python my_scene.py` 即可（不需要 Blender）：

```python
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent
STAGE = REPO / "experiments" / "MechanicalSceneAutoAssembly01"
sys.path.insert(0, str(STAGE))

from reusable.asset_registry import load_registry, search_assets
from reusable.scene_planner import plan_scene
from reusable.scene_validator import validate_spec, validate_plan, validate_against_runtime
from reusable.motion_runtime import MotionRuntime

reg = load_registry(STAGE / "reusable" / "asset_registry.json")

# 1) 我需要的功能，知识库里有没有？
for q in ("分度", "夹紧", "推料", "减速"):
    print(q, "->", [(h.asset_id, h.verification_level) for h in search_assets(reg, q)][:3])

# 2) 场景描述（换成你自己机器的需求）
spec = {
    "scene_name": "my_intermittent_feeder",
    "title_zh": "我的间歇送料机",
    "requirements": ["continuous_motor_input", "speed_reduction",
                     "intermittent_indexing", "linear_pushing", "clamping"],
    "motion_duration": 9.0,
    "constraints": {"cycle_seconds": 3.0, "motor_rpm": 45.0, "index_angle_deg": 90.0,
                    "push_stroke_m": 0.06, "min_verification": "DERIVED",
                    "min_mechanisms": 3, "forbid_approximation": True},
    "phase_plan": {"clamp_close": [0.06, 0.12], "push": [0.14, 0.25],
                   "retract": [0.26, 0.34], "clamp_open": [0.34, 0.40],
                   "index": [0.42, 0.67], "release": [0.67, 0.85], "idle": [0.85, 1.0]},
    "output": {"blender": True, "render": True, "validation": True,
               "fps": 24, "resolution": [1280, 720]},
}

# 3) 规划 + 校验
plan = plan_scene(spec, reg)
print("spec ok:", validate_spec(spec)["ok"], "| plan ok:", validate_plan(plan, reg)["ok"])
for s in plan["selections"]:
    print(f"  {s['requirement']:22s} -> {s['asset_id'] or 'builtin'} ({s['node']})")
for r in plan["rejected"]:
    print(f"  rejected {r['asset_id']}: {r['reason']}")
for g in plan["gaps"]:
    print("  GAP:", g)

# 4) 逐帧位姿
runtime = MotionRuntime(plan)
print("runtime ok:", validate_against_runtime(plan, runtime, samples=96)["ok"])
st = runtime.sample(1.0)
print("t=1.0s objects:", len(st.objects),
      "| wheel:", [round(v, 3) for v in st.objects["geneva_wheel"]["position"]])
runtime.motion_samples(stride=1)   # 可直接 json.dump 落盘

# 5) 交给 Blender（在终端执行）
print("blender -b -P experiments/MechanicalSceneAutoAssembly01/scripts/build_scene.py -- --render --detail")
print("blender -b -P experiments/MechanicalSceneAutoAssembly01/scripts/check_scene.py")
```

要点：**换 `motor_rpm` / `cycle_seconds` / `push_stroke_m` 就会得到另一台机器**（齿轮比、凸轮相位、日内瓦装配偏移、时间轴全部自动重算），`reusable/` 一行都不用改。

## 11. 常见失败与处理

| 现象 | 处理 |
|---|---|
| `NO_CAPABLE_ASSET` | 需求在本库没有可执行资产：先找 APPROXIMATION/UNVERIFIED 里的候选并升级证据，或明确写进 GAP，**不要临时手写一个机构** |
| `TOO_FEW_MECHANISMS` | 降低 `min_mechanisms` 或补需求对应的资产；不要为了凑数选不相关机构 |
| `NO_UPSTREAM_PORT` | 缺旋转源：确认 `continuous_motor_input` 在 `requirements` 里 |
| 校验报相位重叠 | 检查 `phase_plan`：推料与分度不能同时；夹紧必须覆盖推料 |
| Blender 回读对不上 | 先看 `D02` 的最差帧与对象名，通常是"plan 变了但 .blend 没重建"或"对象被改名" |
| 画面里东西不动 | 检查 `plan.objects[].animated` 与 `binding`，以及 runtime 是否真的给了非零增量（`D09`） |

## 12. 一句话判断标准

**下一次让你做一台完全不同的机械装置时，你应该只写一份新的场景 JSON + 少量新几何 recipe，而不是重写一套机构代码。** 如果做不到，说明缺的不是代码，是注册表里缺一条带证据的资产。