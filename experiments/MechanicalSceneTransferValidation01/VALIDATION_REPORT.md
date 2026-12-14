# 第七阶段 · 验证报告

> 这台机器必须被**证明**真的动了，而不是"看起来动了"。
> 报告中所有数字来自下列文件，不靠截图目测：
> `validation/assembly_validation.json`、`validation/blender_readback.json`、
> `validation/test_results.txt`、`validation/{scene_plan,asset_discovery_results,motion_samples,assembly_graph}.json`。

## 1. 两类验证器，不要混为一谈

| 类别 | 入口 | 回答的问题 | 产物 |
|---|---|---|---|
| 框架三级校验器 | `reusable/scene_validator.py`：`validate_spec` / `validate_plan` / `validate_against_runtime` | spec、plan 和 runtime 是否符合声明，plan 的期望和 runtime 的实测是否一致 | `validation/assembly_validation.json` |
| 本阶段测试套件 | `validation/run_transfer_tests.py`（A–E） | 检索是否真的发生、机构分工、运动语义、产物是否齐备 | `validation/test_results.txt` |
| Blender 回读 | `scripts/check_transfer_scene.py`（在 Blender 内跑） | 保存的 `.blend` 里逐帧 `matrix_world` 是否真的等于运行时算出的位姿 | `validation/blender_readback.json` |

`assembly_validation.json` 里的 `runtime_validation` 和 D 组回读**不是同一件事**：前者在纯 Python 里采样运行时（192 点），后者把 `.blend` 重新打开读 216 帧 × 21 个对象。第六阶段曾因为把两者混为一谈产生过一次结果冲突，本阶段在文件里也保留了这段说明（`assembly_validation.json → note`）。

## 2. 框架三级校验器的结果

```
python scripts/validate_transfer_scene.py
[spec]    5/5
[plan]    20/23      (3 项 SKIPPED，0 项失败)
[runtime] 6/6
[graph]   issues=none
[validate] OK
```

`plan_validation` 中的 3 项 SKIPPED 是**真实发现**，不是隐藏失败：`validate_plan` 的三条相位规则写死在第六阶段的词汇（`push` / `index` / `clamp`）上，而本机器没有推料凸轮和分度盘，所以规则无法测量。处理方式：

- 保留这三条记录，标记 `"skipped": true`、`severity: "skipped"` 并写明理由，既不算通过也不算失败；
- 把通用部分（窗口唯一、落在 [0,1] 内、按时间排序）留给 `PLAN-PHASE-ORDER`，它与第六阶段原规则等价（原 `expected` 列表本身就是按时间排序的），对第六阶段输出**只有 detail 字符串变化**；
- 本机器自己的排序语义由 profile 以 `timeline.phase_invariants` 声明，由校验器通用求值：5 条 `PHASE-INV-*`（换向前到位、夹紧在保持前闭合、定位在保持前完成、保持结束后才松开、完全张开后才卸料）全部 PASS。

这样"没有推料机构"不会伪造出失败，也不会静默丢掉覆盖。对第六阶段的回归见 §5。

## 3. 关键数字（运行时 → Blender 双向对齐）

| 量 | 运行时推导 | Blender 回读 | 结论 |
|---|---|---|---|
| 齿轮传动比 | 主动 12 齿 / 从动 24 齿，−z₁/z₂ = −12/24 = −0.5000（减速 2:1、外啮合反向） | 主动 +2580.0° / 从动 −1290.0° → −0.5000 | 一致 |
| Whitworth 行程 | `drive.slider_stroke()` = 120.104 mm | 滑座 x −0.0601 .. +0.0600 → 120.09 mm | 一致（0.014 mm 为帧采样差） |
| 快回比 | β = 17.458°，快回比 1.4813，回/去 = 0.675079 | 去程 1.500 s / 回程 1.000 s → 0.6667 | 帧量化为 1/24 s，两者相容 |
| 运行位 / 取料位 | 由 WhitworthDrive 独立复算 `work_x` = 0.106713 m，与 plan 差 0.000 µm | 工件到达 x = 0.1067 m | 一致 |
| 夹紧行程 | 3.407 mm（0.100 .. 3.507 mm） | 压头 z 0.0581 .. 0.0615 → 3.41 mm | 一致 |
| 夹紧保持 | `clamp_hold` 内工件 x 位移 0 nm，滑座后退 14.28 mm | 夹紧期间工件位移 0.000000 mm（8 帧），滑座后退 20.62 mm | 一致：工件由夹钳而非滑座保持 |
| 位姿一致 | 运行时逐帧位姿 | 216 帧 × 21 对象最大位置偏差 **0.001 mm**、最大角度偏差 **0.00004°** | 一致 |

`clamp_hold` 内"滑座后退 14.28 mm（运行时 41 点采样）"与回读"20.62 mm（8 帧）"取样区间不同，二者都是同一性质的测量；文档保留两个数字，不挑好看的那个。

## 4. Blender 回读：14 项全 PASS；全套件 45/45

```bash
python validation/run_transfer_tests.py --with-readback
TOTAL 45: PASS 45 / FAIL 0     # A 7 + B 8 + C 10 + D 15 + E 5
```

**含 D 组回读的完整套件零失败**；`validation/test_results.txt` 是这次运行的原始输出。

### Blender 回读明细

命令：

```bash
"/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" -b \
  experiments/MechanicalSceneTransferValidation01/blend/MechanicalSceneTransferValidation01.blend \
  -P experiments/MechanicalSceneTransferValidation01/scripts/check_transfer_scene.py
```

结果（`validation/blender_readback.json`，216 帧 @ 24 fps × 21 个动画对象，plan 覆盖 21/21）：

| 检查 | 结果 |
|---|---|
| D01_READBACK_FRAMES | 216 帧经 `matrix_world` 回读，21/21 计划对象均被读取 |
| D02_MATCHES_RUNTIME | 最大位置偏差 0.001 mm、角度偏差 0.00004° |
| D03_GEAR_RATIO | +2580.0° / −1290.0° = −0.5000 |
| D04_RAM_STROKE | 120.09 mm（理论 120.1 mm） |
| D05_ADVANCE_AND_RETURN | 3 个完整周期；去程 1.500 s / 回程 1.000 s |
| D06_QUICK_RETURN | 实测回/去 0.6667，理论 0.6751 |
| D07_WORKPIECE_FOLLOWS_RAM | 去程 34 帧跟踪推头误差 0.0000 mm，抵达工作位 0.1067 m |
| D08_CLAMP_ACTUATES | 压头行程 3.41 mm，夹紧 24 帧 |
| D09_HOLDS_WHILE_RAM_RETURNS | 夹紧时工件 0.000000 mm，滑座 20.62 mm |
| D10_EVENT_ORDER | 夹紧 frame 36 → 松开 frame 43 → 卸料 frame 46 |
| D11_NO_BACKTRACK | 216 帧内工件 x 0 次倒退 |
| D12_CYCLE_REPEAT | 相隔一个周期的位姿差 0.0000 mm |
| D13_NO_FROZEN_OBJECT | 21/21 动画对象都在动 |
| D14_CLAMP_YOKE_TRACKS_PAD | `clamp_yoke` z 0.0581..0.0615 m（3.41 mm），与 `clamp_pad` 相对位移 0.0000 mm，闭合帧 8/8 一致 |

**216 帧 ≥ 96 帧要求，且 3 个完整周期 > 2 个周期要求。**

`clamp_yoke` 第一次回读被 `KEY_OBJECTS` 漏掉，因此当时它**未被验证**（只报了 20 个对象 / 13 项）。本次把该对象补入清单、逐帧重读现有 `.blend`：它确实以 3.41 mm 行程随压脚升降，与压脚平移逐帧一致，闭合帧集合相同，且两个对象相隔一个周期的位姿差均为 0.0000 mm（D12）。该结论来自 `matrix_world`，不是从"绑定同一通道"推测出来的。

事件时刻表由 phase window 边界产生（见 `validation/event_timetable.md`），夹紧通道实际达到 ≤0.5 mm 的帧比窗口结束早约 2 帧；这是窗口边界与凸轮曲线的定义差，不是"没夹紧就开始回程"——D09 已直接证明夹紧期间工件不动。

## 5. 回归：第六阶段没有被改坏

改动共用框架后重新运行第六阶段原测试：

```bash
cd experiments/MechanicalSceneAutoAssembly01 && python validation/run_scene_tests.py
TOTAL 55: PASS 54 / FAIL 0 / KNOWN 1 / SKIP 0
F: PASS 9 FAIL 0   (runtime_validation，不计入 A–E 总数)
```

产物 `validation/assembly_validation.json` 的唯一内容变化是 `PLAN-PHASE-ORDER` 的 detail 字符串追加了 `(chronological, unique, inside [0, 1])`；`test_results.txt` / `asset_discovery_results.json` 只变化了运行时间字符串。GAP-036 仍然是 OPEN 的已知干扰，E08b 没有升级，APPROXIMATION / UNVERIFIED 一个都没有被升级为 VERIFIED。

## 6. 证据等级说明

| 等级 | 用在哪里 |
|---|---|
| VERIFIED | 本轮实际执行的测试与从 `.blend` 读回的数字 |
| DERIVED | 机构几何/运动学推导（β、快回比、行程、工作位），未在物理实物上验证 |
| APPROXIMATION | 曲柄滑块、齿轮齿形近似等第六阶段已有记录的近似；本场景**没有选中**这些资产 |
| UNVERIFIED | 接触力、摩擦、强度、寿命——记在 GAPS / KNOWN_LIMITATIONS，不宣称已验证 |

## 7. 复现清单

```bash
# 1) 检索
cd experiments/MechanicalSceneTransferValidation01
python scripts/discover_transfer_assets.py

# 2) 规划 / 图 / 采样 / 对象清单 / 事件表
python scripts/build_transfer_plan.py

# 3) 三级校验器
python scripts/validate_transfer_scene.py

# 4) 建场景 + 渲染（Blender 后台）
cd ../..
"/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" -b --factory-startup \
  -P experiments/MechanicalSceneAutoAssembly01/scripts/build_scene.py -- \
  --stage experiments/MechanicalSceneTransferValidation01 \
  --bootstrap transfer.bootstrap \
  --plan experiments/MechanicalSceneTransferValidation01/validation/scene_plan.json \
  --blend-name MechanicalSceneTransferValidation01 --render --detail

# 5) 逐帧回读（Blender 后台）
"/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" -b \
  experiments/MechanicalSceneTransferValidation01/blend/MechanicalSceneTransferValidation01.blend \
  -P experiments/MechanicalSceneTransferValidation01/scripts/check_transfer_scene.py

# 6) 媒体
cd experiments/MechanicalSceneTransferValidation01
D:/Programs/Python311/python.exe scripts/make_transfer_media.py   # 该解释器带 Pillow

# 7) 测试（含回读）
python validation/run_transfer_tests.py --with-readback
```
