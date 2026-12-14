# VALIDATION_REPORT · MechanicalSceneAutoAssembly01

- 分支：`learning/scene-auto-assembly-01`（基线 `3af8bdda0efc2d7424ea1c967079d343b984a27c`，**未合并 main**）
- 生成时间：2026-12-14
- 运行环境：Windows 10/11 · Python 3.13.14（本轮重跑）· Blender 4.5.10 LTS（Workbench）· ffmpeg 9.1
- 测试入口：`python validation/run_scene_tests.py`（A/B/C/E + F）+ `blender -b -P scripts/check_scene.py`（D）
- 结果：**A–E 55 项，PASS 54 · FAIL 0 · KNOWN 1 · SKIP 0**；另有 **F 组 runtime_validation 9/9 PASS**（1.4 s，不含 Blender 环节）
- 修订：2026-12-14 第二轮，修正 `RUN-INDEX-ANGLE` 的周期计数与符号约定，详见 §7.1

## 1. 证据等级口径

| 等级 | 本轮含义 | 覆盖的测试 |
|---|---|---|
| **VERIFIED** | 本机实际执行并通过；D 组的证据来自**重新打开 .blend 逐帧读 `matrix_world`** | A 组 10、B 组 9、C 组 13、D 组 12、E 组 10 |
| **VERIFIED** | F 组：同一进程内采样 runtime（96 个均匀时刻），**不是** Blender 证据，用途见 §7.1 | F 组 9（单独统计，不计入 A–E 的 55） |
| **DERIVED** | 由几何/运动学推导，未做逐帧回读 | 传动比 −1/3、日内瓦 ±π/slots 窗口、肘节间隙曲线、工件圆弧路径 |
| **APPROXIMATION** | 教学近似，明确标注 | 平面布局下工件沿圆弧进出工位（E08b）、推头"接触穿透 0.44 mm"的接触近似、曲柄滑块旧模块（未采用） |
| **UNVERIFIED** | 未验证，写入限制与 GAP | 力/摩擦/惯量/碰撞、真实夹紧力、上料机构、工业级结构 |

一条硬规则：**注册表里 `VERIFIED` 必须同时有"可导入 + 测试全 PASS + `blender_readback.json`"三件证据**；README 手写的"状态"只进 `declared_status`，不抬等级（A04 校验）。

## 2. A 组 · 资产发现与注册（10/10 PASS）

| 编号 | 结论 | 关键数字 |
|---|---|---|
| A01 | 注册表结构合法 | 24 条资产，`errors=0`，`warnings=16`（可执行但未绑定 adapter） |
| A02 | 无重复登记 | 24 id / 24 个唯一实验目录 |
| A03 | 模块入口真实存在 | 21 个可执行资产全部解析成功 |
| A04 | 等级由证据决定 | VERIFIED 6 / DERIVED 15 / APPROXIMATION 1 / UNVERIFIED 2 |
| A05 | 文档不被当成模块 | 21 可执行 / 3 仅文档，无 `.md` 入口 |
| A06 | 点名机构全部识别 | 万向节、齿轮副、凸轮、曲柄滑块、Oldham、离合/制动、日内瓦、肘节 |
| A07 | 功能/中英/IO 检索可用 | `geneva`→GNV-001；`分度`→GNV-001；`output_kind=linear`→7 条 |
| A08 | 等级过滤不混入低等级 | VERIFIED 过滤 = 6 条，全部 `level_rank≤0` |
| A09 | 自身与纯文档实验不入库 | skipped：`CinematicAirlock01`、`MechanicalMotion01`、本阶段自身 |
| A10 | 重复扫描确定性 | 两次重扫 fingerprint 均为 `0e5a77360f11c49c`（0.8 s） |

## 3. B 组 · 场景规划（9/9 PASS）

| 编号 | 结论 | 关键数字 |
|---|---|---|
| B01 | spec 校验 | 5 项检查全过 |
| B02 | plan 校验 | 18 项检查全过（含相位顺序、相位不重叠、端口闭合） |
| B03 | ≥3 种机构 | 4 个机构槽位 / 4 个不同资产：GPR / GNV / CAM / TGL |
| B04 | 需求全覆盖 | 5 条需求全部映射，无遗漏 |
| B05 | 拒绝有理由 | `MECH-IDX-001`（无 rotation 输入端口）×2、`MECH-SLC-001`（APPROXIMATION 低于 DERIVED） |
| B06 | 输出完整 | 连接 7 条、动画对象 21、静态 25、GAP 14 条、验证项 12 条 |
| B07 | 未知能力报缺口 | 注入 `hydraulic_pressing` → 进 `coverage.unmapped` 与 `gaps`，不静默丢弃 |
| B08 | 等级不够不硬拼 | `min_verification=VERIFIED` 时 `linear_pushing` 无可用模块 → `NO_CAPABLE_ASSET` |
| B09 | 非法连线明确报错 | 破坏一条边 → `validate()` 报 2 条（`edge target node missing`） |

## 4. C 组 · 适配与运行时（13/13 PASS）

| 编号 | 结论 | 关键数字 |
|---|---|---|
| C01/C02 | 平面角 ↔ 四元数等价 | 0.000000°；最大偏差 `1.11e-16 m` |
| C03 | 单位换算可逆 | deg↔rad、mm↔m 往返误差 < 1e-9 |
| C04 | 齿轮比由机构给出 | 0.3 rad → −0.1 rad，`ratio_abs=3.0`，`direction_opposite=True` |
| C05 | 日内瓦相位可区分 | crank 1.60 → dwell（table −1.5708）；crank 0.00 → index（table −0.7854） |
| C06 | 凸轮升程不越界 | `[0.00, 75.00] mm`，回到零位 |
| C07 | 肘节开合单调 | 83° → 0.100 mm（闭）；252° → 3.507 mm（开） |
| C08 | 缺输入报错 | `AdapterError MISSING_INPUT` |
| C09 | 求值顺序正确 | `motor → gear_pair → geneva → push_cam → toggle → workpiece_flow` |
| C10 | 帧↔秒一致 | t=2.4567 s → frame 60 → 2.4583 s @24fps |
| C11 | 多机构同步 | 21 个对象 / 6 组 `mechanism_states` |
| C12 | 控制器语义 | 暂停期间位移 Δ=0；reset 后 t=0 |
| C13 | 逐帧 JSON 可序列化 | stride 8 → 24 条，覆盖 8.0 s |

## 5. D 组 · Blender 实测回读（12/12 PASS）

`scripts/check_scene.py` 会**重新打开** `blend/MechanicalSceneAutoAssembly01.blend`，逐帧 `frame_set` 后读 `matrix_world`，再与同一份 plan 驱动的 runtime 对账。

| 编号 | 结论 | 实测量 |
|---|---|---|
| D01 | 回读规模 | **192 帧 × 16 对象**（要求 ≥96 帧） |
| D02 | 与 runtime 一致 | 最大位置偏差 **0.001 mm**，最大姿态偏差 **0.000°** |
| D03 | 齿轮比回读 | driver +2865.0° / driven −955.0° → **−0.3333**（理论 −12/36） |
| D04 | 分度总角 | **+269.62°** = 3 × 90° 的 99.9%（2 步完整 + 第 3 步差 0.38°，见 §7.1），反向步进 0 次 |
| D05 | 台面随槽轮 | 两者差 **0.000°**（同轴） |
| D06 | 停歇占空比 | 136/191 帧步无转动 = **71.2%**（4 槽理论 75%） |
| D07 | 推料行程 | **75.00 mm**（= 凸轮升程），x 0.2190..0.2940 |
| D08 | 夹紧行程 | **3.41 mm**（z 0.0281..0.0315） |
| D09 | 无冻结物体 | 16/16 个动画对象均改变位姿 |
| D10 | 周期重复 | 相隔 3.00 s 的位姿差 **0.000 mm**，覆盖 2 个周期 |
| D11 | 工件输送 | 4/4 工件位移 >20 mm：0.1451 / 0.4403 / 0.5738 / 0.2838 m |
| D12 | 规模达标 | 192 帧 × 16 对象写入 JSON |

## 6. E 组 · 组合场景（10 PASS + 1 KNOWN）

| 编号 | 结论 | 实测量 |
|---|---|---|
| E01 | ≥2 个完整周期 | 8.00 s / 3.00 s = **2.67** |
| E02 | 分度/停歇交替 | `dwell, index, dwell, index, dwell, index` |
| E03 | 关键物体非静止 | 分度盘累计 +269.6° |
| E04 | 方向一致 | 191 个帧步：正向 53 / 反向 0 |
| E05 | 推料往复 | 换向 5 次，行程 75.00 mm |
| E06 | 夹紧周期开合 | 压脚 z 换向 5 次，行程 3.41 mm |
| E07 | ≥2 类运动 | 4 个工件位移 >10 mm，另有转动与直线往复 |
| E08 | 闭合时不穿透 | 压脚闭合 10 帧，最小间隙 **0.100 mm** |
| **E08b** | **KNOWN**：分度期间工件扫过压脚占位 | 6 帧、最大 81.8 mm；根因是 XZ 竖直平面布局（GAP-036） |
| E09 | 推头不穿透工件 | 接触 6 帧，最小 −0.436 mm（接触近似，在 2 mm 容差内） |
| E10 | 事件表可用 | 事件窗口按 1/fps 生效 |

## 7. 关键数值交叉验证

三个独立来源互相印证，任何一处写错都会在这里露出来：

| 量 | 理论 | runtime | Blender 回读 |
|---|---|---|---|
| 减速轴转速 | 60 rpm ÷ 3 = 20 rpm | 1 转/周期（3 s） | +2865.0° / 7.958 s = 360°/s ✔ |
| 齿轮比 | −12/36 = −0.3333 | −0.3333 | −0.3333 ✔ |
| 分度步长 | 360/4 = 90°（planar 为 **−**90°/步） | −90°/步 planar = **+**90°/步 yaw | 3 步 / +269.62° yaw ✔ |
| 8 s 分度总角 | 268.8°（2 完整窗 + 1 截断窗 98.7%） | 269.99° | 269.62°（只到 t=7.958 s）✔ |
| 停歇占比 | 75% | 75%（窗口 0.25） | 71.2%（边界帧效应） |
| 推料行程 | 凸轮升程 75 mm | 75 mm | 75.00 mm ✔ |
| 夹紧间隙 | 0.10 / 3.51 mm | 同 | 0.0281..0.0315 m ✔ |
| 周期重复 | 3.00 s | 3.00 s | 差 0.000 mm ✔ |

> 分度角一行必须读 §7.1：**planar 角与 +Y yaw 差一个负号**，270° 与 −270° 是同一个物理转角；三个来源的 269.99 / 269.62 差异只来自采样网格末端。

## 7.1 分度角度的正负约定，与两个验证器的分工

本节记录第二轮修正的**冲突来源**，避免以后再把"符号约定不同"读成"结果不一致"。

### 7.1.1 冲突现象（修正前）

| 文件 | 记的内容 |
|---|---|
| `assembly_validation.json` → `runtime_validation` | `ok=false`：`RUN-INDEX-ANGLE` 失败，`table turned 269.99 deg over 8.0s, expected **-180.00** deg (2 completed indexes x 90.0 deg, single direction)` |
| `test_results.txt` | `TOTAL 55: PASS 54 / FAIL 0`——**完全没有**这 9 条 runtime 检查 |
| `blender_readback.json` → D04 | 回读 **+269.62°**，判定 3 × 90° 分度、反向步进 0 次，PASS |

三份产物同一轮次却互相矛盾：一份说失败、一份说零失败、一份说 270° 正常。

### 7.1.2 根因：验证器两个缺陷，场景本身没有错

**(a) 周期计数错（这是失败的直接原因）。** 旧逻辑只数"整窗都落在样片内"的分度窗（原文，`git show d24c4ac:.../scene_validator.py`）：

```python
index_start = windows["index"][0]
# count index windows that fully fit in the take
complete = 0
while complete * cycle_seconds + (index_start + windows["index"][1] - windows["index"][0]) * cycle_seconds <= duration + 1e-9:
    complete += 1
```

括号里 `index_start + (index_end − index_start)` 就等于 `index_end`，所以判定实际是 `complete × 3.0 + 0.67 × 3.0 ≤ 8.0`。

3.0 s 周期、分度窗 `[0.42, 0.67]` → 窗位于 **1.26 / 4.26 / 7.26 s**，第三个窗结束在 **8.01 s**，比 8.0 s 的样片晚 **0.01 s（0.24 帧）**。整窗被丢弃 → 期望 2 × 90° = 180°，而台面实际转了 3 步 ≈ 270°。**期望值少数了一整个 90° 步。**

**(b) 符号约定错（这是"-180.00"的来源）。** 旧消息用 `f"expected {-expected:.2f}"` 硬写负号，而这个负号从来没有参与判定（判定用的是 `abs(abs(total) - expected)`）。真正的问题是三个来源用两套符号：

| 来源 | 量 | 8 s 结果 | 约定 |
|---|---|---|---|
| 日内瓦模块（DERIVED） | `table_angle_rad` | **−269.99°** | planar：+X→+Z 为正；`wheel = -delta*(rev+f)`，故台面负向分度 |
| runtime 姿态 | `index_table` 四元数的 +Y yaw | **+269.99°** | `planar_quat(θ) = quat_about_y(−θ)`，故 yaw = −planar |
| Blender 回读 | `geneva_wheel` / `index_table` 的 +Y yaw（unwrap） | **+269.62°** | 与 runtime 同一约定；帧 1..192 → t = 0..7.9583 s |

结论：**理论方向、runtime、回读用的是同一个物理转角，只是平面角与 +Y yaw 差一个负号**。−270°（planar）与 +270°（yaw）不是矛盾，是同一件事的两种写法。

**(c) 0.37° 的差从哪来。** 两个验证器的采样网格不同（见下表），回读最后一帧是 t = 191/24 = 7.9583 s，比 runtime 的 8.0 s 少 1/24 s，正好是第 3 个分度窗最后一段的转角（0.363°）。D04 文案里的 "over 8.00 s" 是 `len(frames)/fps`，真实跨度是 7.9583 s。

### 7.1.3 两个验证器用途不同，必须分开读

| | `reusable/scene_validator.py::validate_against_runtime`（F 组） | `scripts/check_scene.py`（D 组） |
|---|---|---|
| 回答的问题 | 运行时**是否兑现了规划**（plan → runtime） | 烘焙出的 **.blend 是否保住了运行时**（runtime → 场景） |
| 输入 | 进程内 `MotionRuntime`，不碰 Blender | 重新打开 .blend，逐帧读 `matrix_world` |
| 时间网格 | 96 个均匀时刻，t = 0 … **8.0000** s | 帧 1..192，t = 0 … **7.9583** s |
| 检查数 | 9（RUN-*） | 11（D01..D11）+ D12 规模 |
| 产物 | `assembly_validation.json` + `test_results.txt` **F 组** | `blender_readback.json` + `test_results.txt` **D 组** |
| 证据等级 | VERIFIED（本次执行） | VERIFIED（逐帧回读） |

两者**不互相替代**：D 组通过只能说明 .blend 与 runtime 一致，runtime 本身对不对要靠 F 组；F 组通过也不能证明烘焙没丢帧。因此 F 组单独成节、单独计数，不并入 A–E 的 55 项。

### 7.1.4 修正后的判定（三条断言，都不许删）

`RUN-INDEX-ANGLE` 现在同时要求：

1. **exact**：最后一个完整分度窗末端必须正好是整数步。实测 **t=5.010 s 处 +180.00°**（2 × 90°），容差 0.5°。
2. **band**：全样片 |总转角| 必须落在"完整窗 + 截断窗覆盖比例"的期望带内。期望 **268.80°**，容差带 **[255.3, 273.3]**（下侧放宽 15% 步长，因为截断窗可能只走了一部分；上侧只留 5%），实测 **269.99°**。容差要宽是因为日内瓦窗内速度不均匀（两端为零、中间最快），按时间比例外推会有 1° 量级偏差。
3. **sign**：姿态 yaw 必须是 planar 通道的镜像，`|planar + yaw| ≤ 0.5°`。实测 **−269.99 + 269.99 = 0.000°**。

反向对照（确认检查没有被削弱，用临时探针跑，不入库）：

| 注入的故障 | 判定 | 触发点 |
|---|---|---|
| 台面完全不转 | FAIL | exact 0.00° ≠ 180°，band 0 ∉ [255.3, 273.3] |
| 只转 2 步（第 3 窗被忽略） | FAIL | band 180 ∉ [255.3, 273.3] |
| 姿态符号翻转 | FAIL | sign `+269.99` 与 planar `−269.99` 同号 |
| 转角超量 | FAIL | exact 240.00° ≠ 180°，band 240 ∉ [255.3, 273.3] |

### 7.1.5 本轮没有做的事

- 没有删除任何失败检查，也没有放宽到"只要 >0 就算过"。
- 没有改 .blend、没有重渲染 MP4、没有动前五阶段的机构模块。
- `E08b` 仍是 `KNOWN`（`APPROXIMATION`），GAP-036 仍 OPEN；夹紧 3.41 mm、无上料、无动力学、无面级碰撞的表述不变。
- 没有把任何 `APPROXIMATION` / `UNVERIFIED` 升级为 `VERIFIED`。

## 8. 复现步骤

```bash
cd experiments/MechanicalSceneAutoAssembly01

# 纯 Python（秒级）
python reusable/asset_discovery.py --write
python validation/run_scene_tests.py --fast      # 不含 A10 与 D 组

# Blender：建场 + 双路渲染（约 80 s）
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/build_scene.py -- --render --detail

# Blender：重新打开 .blend 逐帧回读 → validation/blender_readback.json
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/check_scene.py

# 完整测试（含 A10 与 D 组）
python validation/run_scene_tests.py

# 样片与接触表（main_*.png + detail_*.png → 8 s MP4 画中画 + contact_sheet.png）
python scripts/make_media.py
```

产物校验：`test_results.txt` 应同时出现

```
TOTAL 55: PASS 54 / FAIL 0 / KNOWN 1 / SKIP 0      <- A-E
  F: PASS 9  FAIL 0  (runtime_validation, 不计入 A-E 总数)
```

并且 `assembly_validation.json` 的 `runtime_validation` 必须是 `ok=true, passed=9, total=9, errors=[]`——三者任一不符即视为产物不一致。`run_scene_tests.py` 的退出码在 A–E 有 FAIL **或** F 组有 error 时都为 1。

## 9. 已知问题与不做的部分

见 `KNOWN_LIMITATIONS.md`（模型边界、9 条限制、升级路径）与 `00_Overview/GAPS.md` 的 GAP-036～GAP-040。摘要：

1. **平面布局导致工件扫过压脚**（E08b，81.8 mm 穿插，6 帧）——运动学正确、布局维度不足。
2. **夹紧只有 3.41 mm 行程**——肘节是力放大，不是让位机构。
3. **工件预置、无上料机构**——料仓只是静态示意。
4. **无动力学**——推料、滑出、夹紧力都是几何量，不是力学结果。
5. **几何是教学示意**——不能当工业零件尺寸使用。

## 10. 交付物清单

| 文件 | 说明 |
|---|---|
| `reusable/asset_registry.json` | 24 条资产，fingerprint `0e5a77360f11c49c` |
| `validation/scene_plan.json` | 结构化场景方案（4 机构 / 7 连线 / 21 对象 / 14 GAP） |
| `validation/asset_discovery_results.json` | A 组证据 + 检索探针 |
| `validation/assembly_validation.json` | spec / plan / runtime / graph / controller 校验 |
| `validation/motion_samples.json` | 逐帧位姿（stride 8） |
| `validation/blender_readback.json` | 192 帧 × 16 对象回读 |
| `validation/test_results.txt` | A–E 55 项明细 + F 组 9 条 runtime 检查 |
| `blend/MechanicalSceneAutoAssembly01.blend` | 192 帧关键帧 |
| `renders/MechanicalSceneAutoAssembly01_8s.mp4` | 8 s / 1280×720 / 24 fps / 右下特写画中画 |
| `renders/contact_sheet.png` | 12 帧接触表 |
| `renders/main_0001..0192.png`、`detail_0001..0192.png` | 原始帧 |

## 11. 提交信息与文件清单

| 项目 | 值 |
|---|---|
| 分支 | `learning/scene-auto-assembly-01` |
| 基点 commit | `3af8bdda0efc2d7424ea1c967079d343b984a27c`（`learning/mechanical-drivetrain-assembly-01`） |
| 构建提交 SHA | `d24c4ac1e4a773b44f9928570af281db1b7935be` |
| 提交文件数 | 41 |
| 是否合并 main | 否（等待评审） |

### 11.1 验证一致性修正提交

| 项目 | 值 |
|---|---|
| 修正提交 SHA | `c1dead5`（`fix(validation): 修正 RUN-INDEX-ANGLE 的周期计数与符号约定，统一三份产物口径`） |
| 后续提交 | `bd466d0` 补记本表；再后一条把 `RUN-INDEX-ANGLE` 消息里的 `±13.5` 改成真实容差带 `[255.3, 273.3]`。两者只改记录与文案，判定结果不变；完整链条见 `git log --oneline fa309ad..HEAD` |
| 改动文件数 | 9（2 个代码 + 3 个验证产物 + 4 个说明文档） |
| 未改动 | 前五阶段实验、`main`、`blend/*.blend`、`renders/*.mp4`、已审核的机构模块 |
| 说明 | 只修验证器与产物口径，见 §7.1；A–E 仍是 55 项，E08b 仍为 KNOWN，等级未升级 |

| # | 路径 | 改了什么 |
|---|---|---|
| 1 | `reusable/scene_validator.py` | `RUN-INDEX-ANGLE` 重写为三条断言 + 模块 docstring 记录平面角/yaw 符号关系 |
| 2 | `validation/run_scene_tests.py` | runtime 检查打印为 F 组（单独计数）+ F 组 error 也返回非零退出码 |
| 3 | `validation/assembly_validation.json` | 重跑生成：`runtime_validation.ok=false → true`，`passed 8/9 → 9/9`，`errors` 清空 |
| 4 | `validation/test_results.txt` | 重跑生成：新增 F 组 9 条 + `F: PASS 9 FAIL 0` 汇总行 |
| 5 | `validation/asset_discovery_results.json` | 仅 A10 耗时字符串（0.8s → 0.7s），判定未变 |
| 6 | `validation/VALIDATION_REPORT.md` | 新增 §7.1、§11.1；§5 D04、§7 表、§8 产物校验、§10 同步 |
| 7 | `validation/KNOWN_LIMITATIONS.md` | 模型层级表补"9 项 runtime 检查（F）" |
| 8 | `README.md` | 结果行补 F 组 |
| 9 | `00_Overview/CHANGELOG.md` | 新增本次修正条目 |

文件清单（构建提交新增/修改的全部路径）：

| # | 路径 | 说明 |
|---|---|---|
| 1 | `00_Overview/CHANGELOG.md` | 本轮条目（倒序插在 Drivetrain 条目前） |
| 2 | `00_Overview/GAPS.md` | 新增 GAP-036～040，更新 P1/P2 清单 |
| 3 | `00_Overview/INDEX.md` | 追加第 29 节（29.1–29.8） |
| 4 | `00_Overview/SCENE_AUTO_ASSEMBLY_GUIDE.md` |  |
| 5 | `experiments/MechanicalSceneAutoAssembly01/.gitignore` |  |
| 6 | `experiments/MechanicalSceneAutoAssembly01/README.md` |  |
| 7 | `experiments/MechanicalSceneAutoAssembly01/blend/MechanicalSceneAutoAssembly01.blend` |  |
| 8 | `experiments/MechanicalSceneAutoAssembly01/examples/minimal_example.py` |  |
| 9 | `experiments/MechanicalSceneAutoAssembly01/knowledge/GEOMETRY.md` |  |
| 10 | `experiments/MechanicalSceneAutoAssembly01/knowledge/IMPLEMENTATION_GUIDE.md` |  |
| 11 | `experiments/MechanicalSceneAutoAssembly01/knowledge/KINEMATICS.md` |  |
| 12 | `experiments/MechanicalSceneAutoAssembly01/knowledge/PRINCIPLES.md` |  |
| 13 | `experiments/MechanicalSceneAutoAssembly01/renders/MechanicalSceneAutoAssembly01_8s.mp4` |  |
| 14 | `experiments/MechanicalSceneAutoAssembly01/renders/contact_sheet.png` |  |
| 15 | `experiments/MechanicalSceneAutoAssembly01/reusable/__init__.py` |  |
| 16 | `experiments/MechanicalSceneAutoAssembly01/reusable/assembly_graph.py` |  |
| 17 | `experiments/MechanicalSceneAutoAssembly01/reusable/asset_discovery.py` |  |
| 18 | `experiments/MechanicalSceneAutoAssembly01/reusable/asset_manifest.schema.json` |  |
| 19 | `experiments/MechanicalSceneAutoAssembly01/reusable/asset_registry.json` |  |
| 20 | `experiments/MechanicalSceneAutoAssembly01/reusable/asset_registry.py` |  |
| 21 | `experiments/MechanicalSceneAutoAssembly01/reusable/coordinate_system.py` |  |
| 22 | `experiments/MechanicalSceneAutoAssembly01/reusable/module_adapter.py` |  |
| 23 | `experiments/MechanicalSceneAutoAssembly01/reusable/motion_runtime.py` |  |
| 24 | `experiments/MechanicalSceneAutoAssembly01/reusable/scene_controller.py` |  |
| 25 | `experiments/MechanicalSceneAutoAssembly01/reusable/scene_planner.py` |  |
| 26 | `experiments/MechanicalSceneAutoAssembly01/reusable/scene_spec.schema.json` |  |
| 27 | `experiments/MechanicalSceneAutoAssembly01/reusable/scene_validator.py` |  |
| 28 | `experiments/MechanicalSceneAutoAssembly01/reusable/schema_check.py` |  |
| 29 | `experiments/MechanicalSceneAutoAssembly01/scenes/intermittent_feeding_machine.json` |  |
| 30 | `experiments/MechanicalSceneAutoAssembly01/scripts/build_scene.py` |  |
| 31 | `experiments/MechanicalSceneAutoAssembly01/scripts/check_scene.py` |  |
| 32 | `experiments/MechanicalSceneAutoAssembly01/scripts/make_media.py` |  |
| 33 | `experiments/MechanicalSceneAutoAssembly01/validation/KNOWN_LIMITATIONS.md` |  |
| 34 | `experiments/MechanicalSceneAutoAssembly01/validation/VALIDATION_REPORT.md` |  |
| 35 | `experiments/MechanicalSceneAutoAssembly01/validation/assembly_validation.json` |  |
| 36 | `experiments/MechanicalSceneAutoAssembly01/validation/asset_discovery_results.json` |  |
| 37 | `experiments/MechanicalSceneAutoAssembly01/validation/blender_readback.json` |  |
| 38 | `experiments/MechanicalSceneAutoAssembly01/validation/motion_samples.json` |  |
| 39 | `experiments/MechanicalSceneAutoAssembly01/validation/run_scene_tests.py` |  |
| 40 | `experiments/MechanicalSceneAutoAssembly01/validation/scene_plan.json` |  |
| 41 | `experiments/MechanicalSceneAutoAssembly01/validation/test_results.txt` |  |

未入库（可重建，见 `experiments/MechanicalSceneAutoAssembly01/.gitignore`）：`renders/main_0001..0192.png`、`renders/detail_0001..0192.png`（384 张 / 249 MB）、`blend/*.blend1`、`__pycache__/`。重建命令：`blender -b -P scripts/build_scene.py -- --render --detail`（约 80 s）。
