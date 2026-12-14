# IMPLEMENTATION_GUIDE · 未来 Agent 的落地手册

> 目标读者：接到"做一个 XX 机械场景"的 Agent。按本文件顺序执行，不要跳步，不要自己发明机构。

## 0. 决策顺序（照做）

1. **先查注册表**，不要先写代码：`search_assets(reg, "你的功能词")`。
2. **再读知识文档**：命中资产后，读它 `source_path` 下的 `README.md` 与 `knowledge/*.md`，确认接口与假设。
3. **写场景描述 JSON**：只写功能词、节拍、约束、输出要求，不写机构名。
4. **跑规划器**：`plan_scene(spec, reg)`，看 `selections` 与 `rejected`，确认"为什么选它"和"为什么没选别的"。
5. **跑校验**：`validate_spec` / `validate_plan` / `validate_against_runtime`，有 error 就改 spec 或补资产，不要改校验器。
6. **调用 adapter / runtime**：拿逐帧位姿；先在没有 Blender 的环境里把数值验证跑通。
7. **建 Blender 场景**：只写关键帧，不写运动公式。
8. **回读对账**：`check_scene.py` → 逐帧 `matrix_world` → 与 runtime 比。
9. **出报告**：四档证据等级 + PASS/FAIL + 已知限制 + GAP。

## 1. 最小可复制示例

保存为 `examples/minimal_example.py` 后可直接运行（不需要 Blender）：

```python
import sys
from pathlib import Path

STAGE = Path(__file__).resolve().parents[1]          # experiments/MechanicalSceneAutoAssembly01
sys.path.insert(0, str(STAGE))

from reusable.asset_registry import load_registry, search_assets
from reusable.scene_planner import load_spec
from reusable.motion_runtime import MotionRuntime
from reusable.scene_validator import validate_spec, validate_plan, validate_against_runtime

# 1) 知识库里有什么 ------------------------------------------------------
reg = load_registry(STAGE / "reusable" / "asset_registry.json")
print(f"registry: {len(reg)} assets")

for query in ("indexing", "clamping", "cam"):
    hits = search_assets(reg, query)
    print(f"  '{query}' -> {[(h.asset_id, h.name, h.verification_level) for h in hits]}")

# 2) 场景描述（唯一输入）-------------------------------------------------
spec = load_spec(STAGE / "scenes" / "intermittent_feeding_machine.json")

# 改一处参数就能生成另一个场景：90 rpm、2 s 周期、60 mm 推程
spec = dict(spec)
spec["constraints"] = dict(spec["constraints"], motor_rpm=90.0, cycle_seconds=2.0, push_stroke_m=0.06)

# 3) 规划 ----------------------------------------------------------------
from reusable.scene_planner import plan_scene

plan = plan_scene(spec, reg)
for sel in plan["selections"]:
    print(f"  {sel['requirement']:22s} -> {sel['asset_id'] or 'builtin'}  ({sel['node']})")
print("rejected:", [(r["asset_id"], r["reason"]) for r in plan["rejected"]])

# 4) 校验 ----------------------------------------------------------------
print("spec ok :", validate_spec(spec)["ok"])
print("plan ok :", validate_plan(plan, reg)["ok"])

# 5) 运行时：逐帧位姿 ----------------------------------------------------
runtime = MotionRuntime(plan)
state = runtime.sample(1.25)
print("t=1.25s  objects:", len(state.objects))
print("  geneva_wheel:",
      [round(v, 4) for v in state.objects["geneva_wheel"]["position"]],
      [round(v, 4) for v in state.objects["geneva_wheel"]["rotation"]])
print("  mechanism states:", {k: v.get("phase") for k, v in state.mechanism_states.items()})

print("runtime ok:", validate_against_runtime(plan, runtime, samples=96)["ok"])

# 6) 交给 Blender（命令行，不需要在本进程里）------------------------------
#   blender -b -P scripts/build_scene.py -- --render --detail
#   blender -b -P scripts/check_scene.py
```

要点：

- **场景描述是唯一输入**。换 `motor_rpm` / `cycle_seconds` / `push_stroke_m`，规划器会重算齿轮比、凸轮相位、日内瓦装配偏移、时间轴，不需要改任何代码。
- `rejected` 列表必须看。它说明"为什么没用某个看似合适的机构"（例如 `MECH-SLC-001` 是 APPROXIMATION，被 `min_verification=DERIVED` 挡掉）。
- `validate_against_runtime` 是纯 Python 的反向检查：它不信任 Blender，只信任 runtime 自己的输出。

## 2. 新增一个场景 = 新增一个 JSON

`scenes/*.json` 的字段（`scene_spec.schema.json` 是权威定义）：

```json
{
  "scene_name": "intermittent_feeding_machine",
  "title_zh": "电机驱动的间歇送料与夹紧装置",
  "requirements": ["continuous_motor_input", "speed_reduction",
                   "intermittent_indexing", "linear_pushing", "clamping"],
  "motion_duration": 8.0,
  "constraints": {"cycle_seconds": 3.0, "motor_rpm": 60.0, "index_angle_deg": 90.0,
                  "push_stroke_m": 0.075, "min_verification": "DERIVED",
                  "min_mechanisms": 3, "max_mechanisms": 5,
                  "prefer": ["MECH-GNV-001"], "forbid_approximation": true},
  "phase_plan": {"clamp_close": [0.06, 0.12], "push": [0.14, 0.25],
                 "retract": [0.26, 0.34], "clamp_open": [0.34, 0.40],
                 "index": [0.42, 0.67], "release": [0.67, 0.85], "idle": [0.85, 1.0]},
  "layout": {"depths": {"...": "..."}, "table": {"...": "..."}},
  "output": {"blender": true, "render": true, "validation": true, "fps": 24,
             "resolution": [1280, 720]}
}
```

`requirements` 只能取 `scene_planner.REQUIREMENT_LIBRARY` 里的键或它的别名（`indexing`、`pushing`、`clamp`…）。写别的词不会报错，但会进 `coverage.unmapped` 与 `gaps` —— 这是"可以扩展，但不能假装认识"的处理方式。

## 3. 要加一个新机构（比如棘轮分度）时改哪里

1. **注册资产**：在 `reusable/asset_registry.py` 的 profile 表里加一条（或让 `asset_discovery` 扫出来），必须写清 `capabilities`、`inputs` / `outputs` 的 `kind`、`verification_level`、`limitations`。
2. **写 adapter**：在 `reusable/module_adapter.py` 加一个类，只 import 原始模块、只做单位换算与通道命名；`ADAPTER_SPECS` 里声明 `inputs` / `outputs`（图里的通道名以此为准）。
3. **加需求映射**：若它是一个新的功能（不是已有 5 个之一），在 `REQUIREMENT_LIBRARY` 加一条 `capability` / `label_zh` / `input_kind` / `output_kind` / `node`。
4. **加几何 recipe**：`scripts/build_scene.py` 的 `recipe_mesh()` 加一个分支（纯几何，不含运动）。
5. **加绑定**：`scene_planner._synthesise_objects()` 里给它加对象与 binding（`revolute` / `prismatic` / `point_link`）。
6. **加验证项**：`_validation_items()` 写清楚"要验证什么量"，`run_scene_tests.py` 里补对应断言。

**不要做的事**：不要复制一份旧模块改名；不要在 `build_scene.py` 里写 `if mechanism == 'ratchet'`；不要把整库逻辑塞进一个 if/else 大函数。

## 4. 排错表（本轮真实踩过的坑）

| 症状 | 根因 | 修法 |
|---|---|---|
| `NO_UPSTREAM_PORT` | builtin 电机没有输出端口 | 给 builtin 补 `shaft_angle_rad` 输出，`kind=rotation` |
| 图校验报 `toggle has no input channel 'phi_rad'` | 连线用资产端口名，adapter 契约名不同（`cam_angle_rad`） | `_connect` 用 `_adapter_input_name()` 取 adapter 的输入名 |
| 分度"卡住不动" | 窗口宽度写成 `0.25 − 1/slots`，4 槽时为 0 | 改成 `1/(2·slots)`，窗口 = 2β |
| 推料杆左端脱离凸轮 | 用 `stretch` 绑定拉伸定长杆 | 改 `prismatic` + 定长杆，凸轮半径 = `base + lift`，杆左端恒贴轮廓 |
| 槽轮看不见（只剩黑盘） | 台面是实心圆盘 | 改 `annulus_mesh`（0.190–0.235），台面换深灰材质 |
| 台面像"翻倒的盘子" | `disc_mesh` 生成在 XY 平面 | 顶点改 `(r·cos, y, r·sin)`，板面回到 XZ |
| 工件 y 跑到 −0.048 | `plan` 没带 `layout`，`WorkpieceFlow` 用了默认层深 | plan 输出里补 `"layout": layout` |
| 工件永不滑出 | 释放判定用台面半径 | 改以 `exit_chute.start_x` 为目标反解推头位置 |
| 推头穿过工件 | 周期顺序是"先分度后推料" | 改成"夹紧→推料→退回→松开→分度" |
| 回读报 0.12° 假偏差 | `acos(dot)` 在 0 附近放大 float32 噪声 | 改 `2·atan2(‖a−b‖, ‖a+b‖)` 并取 min |
| 回读报"只转了 90°" | 首末四元数直接相减，超过 2π 绕回 | 逐步累加包裹差分 |
| 逐帧采样几乎抓不到事件 | `events_at` 默认窗口 1/240 s | 改成 `1/fps` |
| 压脚"0 次换向" | 折返点落在两帧等值平台上 | 先折叠平台段再数折返 |

## 5. 渲染与样片

- 引擎 `BLENDER_WORKBENCH`，`render_aa='8'`，`show_cavity` 开，`view_transform='Standard'`。80 s 出 384 帧（192 主 + 192 特写），不需要 GPU。
- 材质只在 `GROUP_MATERIAL` 里按"组"给色（steel / brass / accent / work / frame / dark / table），不做 PBR、不打灯。目的是"看得懂"，不是好看。
- 相机两台：`camera_main`（全景，1280×720）与 `camera_detail`（推料工位特写，640×360）。合成时把小图缩到 384×216 叠在右下角，样片就能同时交代"整机在动"和"夹紧/推料在做什么"。
- ffmpeg 合成命令：

```bash
ffmpeg -y -framerate 24 -i renders/main_%04d.png -framerate 24 -i renders/detail_%04d.png \
  -filter_complex "[1:v]scale=384:216,pad=392:224:4:4:color=0x202020[dt];[0:v][dt]overlay=W-w-24:H-h-24,format=yuv420p[v]" \
  -map "[v]" -r 24 -c:v libx264 -crf 20 -movflags +faststart renders/MechanicalSceneAutoAssembly01_8s.mp4
```

## 6. 交付自检（提交前逐条打勾）

- [ ] `python validation/run_scene_tests.py` 全 PASS（KNOWN 需在报告里点名）
- [ ] `blender_readback.json` ≥ 96 帧，`D02_MATCHES_RUNTIME` 位置 < 0.5 mm、姿态 < 0.005°
- [ ] 至少 3 种不同机构，且每一种都在 `selections` 里有 `reason`
- [ ] 至少 2 个完整周期（`E01`）
- [ ] 关键物体全程非静止（`D09`）
- [ ] 方向一致性（`E04`）与周期重复（`D10`）都过
- [ ] 干涉/穿插要么为零，要么写进 KNOWN + GAPS
- [ ] 样片 6–8 s、720p、能看清分度/推料/夹紧
- [ ] `VALIDATION_REPORT.md` 里每个数字都能在 JSON 里找到出处
- [ ] 没有修改 `main`、没有覆盖历史实验、没有把旧模块复制改名

## 7. 一句话总结

**注册表决定"有什么"，规划器决定"用谁"，adapter 决定"怎么接"，运行时决定"怎么动"，Blender 只负责"照着动"。** 任何一层想越界替别的层做决定，都会在回读那一步暴露。