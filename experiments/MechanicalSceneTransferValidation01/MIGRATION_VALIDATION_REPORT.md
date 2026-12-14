# 第七阶段 · 机械场景迁移与自动构建能力验证报告

**目标**：证明 Agent 能用已积累的机械知识构建一台**不同类型**的新机器，而不是把第六阶段的送料机再生成一遍。

- 分支：`learning/scene-transfer-validation-01`（基于 `d5d8f75815449a3f5b6bd3335648dc161917151c`）
- 实验目录：`experiments/MechanicalSceneTransferValidation01/`
- 新机器：**机械往复搬运—定位—夹紧单元**（Whitworth 急回滑座 + 12/24 齿轮副（减速 2:1、外啮合反向、运动学 −0.5）+ 肘节夹紧）
- 本阶段功能提交 SHA：`8acdf9c61dc612f1b0590d1029d33ecc9f608ccd`（已推送 `origin/learning/scene-transfer-validation-01`）
- SHA 回填说明：本报告在功能提交**之后**才写入该 SHA，因此回填本身是紧随其后的第二个提交；功能内容全部在 `8acdf9c` 中。未合并 main，未开启第八阶段。
- 归档一致性修正提交 SHA：`21dea703c40f4a3b2896134f40789bd94bf2fe31`（齿轮文档修正 + `clamp_yoke` 21 对象回读 + B03 描述修正，已推送）。该条同样在提交后回填，因此本报告的末次改动是一个只写 SHA 的后续提交。

---

## A. 知识复用情况

### A1. 真正被复用的知识资产

| 资产 | 用途 | 证据 |
|---|---|---|
| `MECH-GPR-001` | 主动 12 齿 / 从动 24 齿外啮合直齿轮副，减速 2:1 且反转，运动学比值 −0.5 | 注册表 `rotation_reduction`，adapter `gear_pair` 为第六阶段原文件 |
| `MECH-WQR-001` | Whitworth 急回机构，把转动变成慢去快回的 120.1 mm 往复 | 几何/运动学来自 `experiments/MechanicalWhitworthQuickReturn01/reusable/`，**没有复制公式** |
| `MECH-TGL-001` | 肘节过中心夹紧，3.41 mm 行程 | adapter `toggle` 为第六阶段原文件 |

三个机构分别承担"减速 / 往复搬运 / 夹紧"，没有为了凑数量加入无功能机构。

### A2. 真正被复用的框架模块

`bootstrap.framework_info()` 把运行时实际解析到的路径写进 `validation/assembly_graph.json` 与 `validation/assembly_validation.json`，不是口头声明：

```
asset_registry.py  asset_discovery.py  scene_planner.py  module_adapter.py
assembly_graph.py  motion_runtime.py   coordinate_system.py  scene_controller.py
scene_validator.py schema_check.py     build_scene.py      check_scene.py(参照其回读口径)
```

**没有第二套框架**：本阶段的 `transfer/` 里只有 4 个文件，分别是 1 个 Whitworth adapter、1 个工件模型、1 个场景 profile 和 1 个注册入口；`scripts/` 里只有调管线的入口脚本与媒体/回读脚本。

### A3. 新代码与复用的边界（不把新代码包装成复用）

| 类别 | 文件 | 性质 |
|---|---|---|
| 新写的机构胶水 | `transfer/whitworth_adapter.py`（164 行） | 唯一真正新增的机构接入代码；调用已有 Whitworth 几何/运动学，不复制公式 |
| 新写的工件模型 | `transfer/carriage_model.py`（219 行） | **模型不是机构**：只消费 `ram_x_m` / `clamp_closed` / `clamp_gap_m`，做单侧推动 + 释放 |
| 场景描述 | `transfer/transfer_profile.py`（734 行） | 本机器的布局、相位、对象、相机、GAP、不变量声明；属于"场景内容" |
| 注册入口 | `transfer/bootstrap.py`（72 行） | 只调用第六阶段暴露的 `register_*` 扩展点 |
| 共用框架改动 | 5 个 reusable 模块 + schema + `build_scene.py` + `scene_validator.py` | 均为向后兼容扩展；第六阶段回归 54 PASS / 1 KNOWN / 0 FAIL |

第六阶段框架原本为送料机写死了几处内容，为使新场景可接入而增加扩展点：`register_adapter`、`register_requirements`、`register_scene_profile`、`register_workpiece_model`、profile 驱动的 `model_nodes` / `model_taps` / `timeline` / `synthesise` / `camera_rig` / `validation_items` / `scene_gaps`、`--bootstrap` 与 `--blend-name`。**第六阶段场景不指定 profile，走原来的分支，行为不变**。

## B. 系统迁移性

### B1. 工作流确实是"需求 → 检索 → 规划 → 图 → 运行 → 回读"

1. `discover_transfer_assets.py`：`discover_assets()` 重扫得到 24 条资产、fingerprint `0e5a77360f11c49c`，与归档一致；按能力过滤得到候选集；没有候选的 `positioning` 被记成 GAP。
2. `build_transfer_plan.py`：`plan_scene()` 选出 3 个机构、生成 6 条带类型的连接、5 节点 DAG、21 个动画对象 + 20 个静态对象、15 条 GAP。
3. `assembly_graph.py` 单遍拓扑求值：`motor → gear_pair → carriage → toggle → carriage_transfer`；工件模型只接机制通道，不接时间轴。
4. `MotionRuntime` 逐帧给出所有位姿；`SceneController` 跑完 9 s，记录 29 个事件。
5. `build_scene.py` 把位姿写进 Blender；`check_transfer_scene.py` 重开 `.blend` 读 `matrix_world` 对账。

### B2. 这台机器和送料机的真实差异

| 维度 | 第六阶段 | 第七阶段 |
|---|---|---|
| 主运动 | 日内瓦间歇分度（转位后停歇） | Whitworth 连续急回（慢去快回） |
| 工作对象路径 | 绕圆台 4 工位流转 | 直线从取料位推到工作位，再沿出 rails 离开 |
| 夹紧时序 | 夹紧覆盖推料，松开后分度 | 工件到位后夹紧，滑座先退回，保持结束才松开卸料 |
| 驱动链 | 电机 → 齿轮 → 日内瓦 → 凸轮 → 肘节 | 电机 → 齿轮 → Whitworth → 肘节（工件模型） |
| 工件模型 | 4 工位圆弧流转 | 料仓塌落 + 单侧推料 + 出 rails 卸料 |
| 周期 | 3.0 s × 2.67（8 s） | 2.5 s × 3.6（9 s，3 个完整周期） |
| 相机 | 两个固定机位（写死在 build_scene） | profile 声明 `camera_rig`，框架不改 |

两者共用同一套"通道 + 相位窗口 + DAG"语义，但**机构、拓扑、对象、时序与工件路径都不同**；这满足"迁移"而非"复现"。

### B3. 迁移时暴露并修掉的框架问题

- `scene_planner._score` 对"无 adapter 的资产"扣 8 分，避免选到接不进图的 5 个减速候选；第六阶段选型结果不变。
- `assembly_graph` 的模型节点改为读 `plan["model_nodes"]`，只在送料机声明 `workpiece_flow` 时回退旧逻辑。
- `scene_validator.validate_plan` 的三条送料机专用相位规则改为：窗口不存在时标 SKIPPED 并说明原因；通用部分（唯一/区间/时序）继续检查；新机器的规则由 `timeline.phase_invariants` 数据驱动（5 条全 PASS）。第六阶段 `assembly_validation.json` 只有一条 detail 字符串变化，PASS/FAIL 不变。

这些改动都发生在共用框架中并做了回归，不是把新代码复制一份叫"复用"。

## C. 与第六阶段的对比（证据侧）

| 项目 | 第六阶段（送料机） | 第七阶段（本机器） |
|---|---|---|
| 资产重扫 fingerprint | `0e5a77360f11c49c` | `0e5a77360f11c49c`（同一注册表） |
| 机构数 / 类型数 | 4 / 5 | 3 / 5（不同组合） |
| 三级校验器 | spec 5/5、plan 18/18、runtime 9/9 | spec 5/5、plan 20/23（3 SKIPPED，0 FAIL）、runtime 6/6 |
| 测试套件 | TOTAL 55：PASS 54 / FAIL 0 / KNOWN 1 | **TOTAL 45：PASS 45 / FAIL 0**（原 44 项全部复核 PASS + 新增 D14；见 `test_results.txt`） |
| Blender 回读 | 192 帧 × 16 对象，12 PASS | 216 帧 × 21 对象，14 PASS / 0 FAIL（plan 覆盖 21/21） |
| 最大位置偏差 | — | 0.001 mm |
| 渲染 | 8 s / 192 帧主镜头 + 特写 PIP | 9 s / 216 帧主镜头 + 特写 PIP |
| 未满足需求 | GAP-036 等已知干扰 | `workpiece_locating` 记 `UNMET_REQUIREMENT`（P1） |
| 等级升级 | 无 | 无：APPROXIMATION / UNVERIFIED 均未升级 |

## D. 真实验证（重新打开 `.blend` 读 `matrix_world`）

不是查看生成脚本的返回值，而是用 Blender 后台**重新打开保存的 `.blend`**，逐帧读取 **全部 21 个动画对象**的 `matrix_world`（plan 声明 21 个、清单覆盖 21 个），共 **216 帧（9 s @ 24 fps）**、覆盖 **3 个完整周期**：

- 与运行时位姿最大偏差：**0.001 mm / 0.00004°**；
- 滑座行程 **120.09 mm**，去程 1.500 s、回程 1.000 s，实测快回比 0.6667（理论 0.6751，差值为 1 帧量化）；
- 工件跟随推头 34 帧误差 **0.0000 mm**，到达工作位 **0.1067 m**；
- 夹紧压头行程 **3.41 mm**；夹紧期间工件位移 **0.000000 mm**，滑座同时后退 **20.62 mm**——夹钳确实在保持工件，不是滑座带着走；
- 事件顺序：frame 36 夹紧 → 43 松开 → 46 卸料；
- 工件 x 在 216 帧内 **0 次倒退**；相隔一个周期的位姿差 **0.0000 mm**；**21/21** 对象都在运动；
- 齿轮主动 **12 齿 / 从动 24 齿**、减速 2:1、外啮合反向，实测比值 **−0.5000 = −12/24**；
- `clamp_yoke`（第一次回读遗漏的对象）z 0.0581..0.0615 m、行程 **3.41 mm**，与 `clamp_pad` 的最大相对平移 **0.0000 mm**、z 相位差 **0.0000 mm**，闭合帧集合一致（8/8），证实其随压脚真实升降；
- **14 项检查 14 PASS / 0 FAIL**，明细见 `validation/blender_readback.json` 与 `VALIDATION_REPORT.md`。

命令与输出摘要：

```bash
cd experiments/MechanicalSceneTransferValidation01
python validation/run_transfer_tests.py --with-readback
# TOTAL 45: PASS 45 / FAIL 0  (原 44 项复核全 PASS，新增 D14_CLAMP_YOKE_TRACKS_PAD)
python scripts/validate_transfer_scene.py
# spec 5/5 ; plan 20/23 (3 SKIPPED, 0 FAIL) ; runtime 6/6 ; graph issues=none
cd ../.. && cd experiments/MechanicalSceneAutoAssembly01 && python validation/run_scene_tests.py
# 第六阶段回归：TOTAL 55: PASS 54 / FAIL 0 / KNOWN 1 / SKIP 0；F: PASS 9 FAIL 0
```

## E. 文档与交付物更新

| 文件 | 内容 |
|---|---|
| `ASSET_SELECTION_REPORT.md` | 检索/候选/选型理由与 GAP |
| `VALIDATION_REPORT.md` | 两类验证器区分、三级校验结果、回读数字、复现命令 |
| `KNOWN_LIMITATIONS.md` | 16 条限制与"没有发生的事" |
| `MIGRATION_VALIDATION_REPORT.md` | 本报告（A–E） |
| `validation/asset_discovery_results.json` | 任务 1 原始检索结果 |
| `validation/scene_plan.json` / `assembly_graph.json` / `motion_samples.json` / `assembly_validation.json` | 任务 2/3 产物 |
| `validation/object_list.md` / `event_timetable.md` | 任务 4 对象清单与事件表 |
| `blend/` + `renders/`（216 主帧 + 216 特写帧 + MP4 + contact_sheet） | 任务 4 场景与媒体 |
| `../00_Overview/INDEX.md`、`CHANGELOG.md`、`GAPS.md`、`MECHANICAL_SCENE_MIGRATION_GUIDE.md` | 任务 5 概览更新与迁移手册 |

## 结论与边界

迁移**成立**：同一套框架用检索到的三个不同机构，构建并证明了另一台机器；运行时的运动语义与 `.blend` 的实际位姿一致，且第六阶段未被改坏。

迁移**尚未证明**的部分：10 个以上异构需求的零改码、需求冲突消解、空间机构、拓扑随时间改变、力/摩擦/强度的真实性。`GAP-040` 因此保持 OPEN；本阶段不关闭它，也不把任何 APPROXIMATION / UNVERIFIED 升级成 VERIFIED。
