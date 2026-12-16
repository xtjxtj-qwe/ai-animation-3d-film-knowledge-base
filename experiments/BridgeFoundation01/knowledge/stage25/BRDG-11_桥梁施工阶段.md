# BRDG-11 桥梁施工阶段

> Stage 25 · Bridge Foundation 03 ｜ 课程编号 BRDG-11 ｜ 场景前缀 `CONB`（梁桥）、`CONC`（斜拉桥） ｜ 运动学上限 **KINEMATICS_VALIDATED**（仅程序化时间顺序/位姿/约束/轨迹），模型整体 **STRUCTURE_VALIDATED** ｜ 程序化施工演示 ≠ 真实施工仿真，更不等于真实施工过程模拟。

## 1. 学习目标

- 学习桥梁从施工准备到主体结构完成的基本阶段构成，区分**静态施工阶段模型 / 程序化施工演示 / 真实施工过程模拟**三类表达及其边界；
- 建立**可复用的施工阶段数据结构**（阶段编号、名称、构件清单、初始位置、目标位置、开始/结束时间、前置条件、完成状态、运动轨迹、阶段切换逻辑）；
- 研究梁桥（A）、连续梁桥（B）、斜拉桥（C）、悬索桥（D）四类施工类型；
- 至少选择两种代表性施工过程制作**程序化演示**，且必须包含真正的物体运动（梁体吊装移动、节段拼接、拉索安装等）；
- 明确不得把程序化演示称为真实施工仿真。

## 2. 基础概念

- **阶段（stage）**：具有 `stage_no / stage_id / name / components / initial_positions_mm / target_positions_mm / component_windows / start_s / end_s / preconditions / trajectory / completion_state` 的时间片；所有阶段首尾相接、单调不重叠（`C02`）。
- **前置条件（preconditions）**：阶段依赖的先前阶段 ID；只允许引用更早阶段（`validateSequence` 检查 `precondition_not_earlier`）。Stage 25 中 `stageIds.add` 修复了此前校验器恒报错的缺陷。
- **阶段完成状态**：`t=0` 首阶段激活、末时刻全部完成，完成数随 `t` 单调（`C05`）；每阶段构件在窗口内由初始位移至目标位。
- **运动轨迹（trajectory）**：`linear`（起终点线性/缓动插值）与 `lift_travel_lower`（起升 0–0.25、平移 0.25–0.65、下落 0.80–1.00 的分段吊装轨迹，`lift_height_mm` 为起升高度）。
- **三档表达区分**：
  1. *静态施工阶段模型*：只呈现某阶段的几何状态（无时间轴）；
  2. *程序化施工演示*：本阶段的实现——由 `construction_sequence.js` 按时间驱动构件位置，位移是纯运动学插值；
  3. *真实施工过程模拟*：需工艺约束、临时结构受力、机械台班、施工荷载、进度计划与不确定性——**未实现**。

## 3. 结构组成

### 3.1 梁桥施工演示 `CONB`（62 构件 / 96 关系，14 s）

| 阶段 | 名称 | 时间 (s) | 构件数 | 轨迹类型 |
|------|------|----------|--------|----------|
| CONB-S1 | 基础施工（桩基 + 承台） | 0 – 2 | 5 | linear |
| CONB-S2 | 桥墩与桥台施工 | 2 – 4 | 7 | linear |
| CONB-S3 | 支座安装 | 4 – 5.5 | 12 | linear |
| CONB-S4 | 梁体运输、吊装与架设（预制场存放 → 起吊 → 横移 → 下落就位） | 5.5 – 10 | 8 | lift_travel_lower |
| CONB-S5 | 横向连接（横隔板安装） | 10 – 11.5 | 18 | linear |
| CONB-S6 | 桥面系施工（桥面板 + 防撞护栏） | 11.5 – 14 | 12 | linear |

`CONB` 只包含与施工过程直接相关的构件（基础 5 / 下部 7 / 支座 12 / 纵梁 8 / 横隔板 18 / 桥面板 8 / 护栏 4），不含铺装、照明等最终附属（见 §4 与 GAP-174）。

### 3.2 斜拉桥施工演示 `CONC`（58 构件 / 93 关系，16 s）

| 阶段 | 名称 | 时间 (s) | 构件数 | 轨迹类型 |
|------|------|----------|--------|----------|
| CONC-S1 | 基础施工（桩基 + 承台） | 0 – 2 | 10 | linear |
| CONC-S2 | 索塔施工（塔柱 + 下/中/上横梁）与支座安装 | 2 – 5 | 14 | linear |
| CONC-S3 | 主梁节段悬臂施工（节段由拼装场起吊、横移、就位于塔旁） | 5 – 10 | 9 | lift_travel_lower |
| CONC-S4 | 斜拉索安装（拉索自塔端锚点向梁端锚点展开就位） | 10 – 13 | 24 | linear |
| CONC-S5 | 索力调整（概念阶段，仅阶段状态，无位移与受力计算） | 13 – 14 | 0 | linear |
| CONC-S6 | 主梁合龙段安装 | 14 – 16 | 1 | linear |

- 索塔：2 座塔，塔高 17000 mm，塔柱 5600 mm 偏心，塔柱 ×3 横梁（下/中/上）；
- 主梁节段：`CONC-SEG-01..10`，节段长 3000 mm，合龙段索引 5；斜拉索 2 索面 × 每侧 3 根 × 2 塔 × 2 侧 = 24 根 `stay_cable`；
- `CONC-S5` 构件清单为空是**有意的**：同一构件只能归属一个阶段（`C03`），索力调整是概念状态而非新的位移，无索力/受力计算（GAP-174）。

哈希：CONB `5192b810` / wide `da483877`；CONC `602a6e43` / wide `3a6c3d96`（两个场景的 wide 变体构件数与 standard 相同，主要影响桥面宽度参数继承）。`construction.demonstration_kind = "procedural_construction_demonstration"`、`not_real_simulation = true`。

## 4. 常见类型（研究范围与实现状态）

| 类型 | 典型工序 | 本阶段实现 |
|------|----------|------------|
| A. 梁桥施工 | 基础 → 桥墩 → 支座安装 → 梁体预制 → 运输吊装 → 架设 → 横向连接 → 桥面系 | **`CONB` 完整 6 阶段程序化演示** |
| B. 连续梁桥施工 | 墩顶现浇段、悬臂浇筑、挂篮移动、节段施工、合龙段、体系转换概念 | **部分覆盖**：`CONC` 的节段悬臂拼装流程与合龙段为“预制拼装”式运动学演示，未建挂篮、现浇湿接缝与体系转换（GAP-174） |
| C. 斜拉桥施工 | 桥塔施工 → 主梁节段施工 → 斜拉索安装 → 索力调整概念 → 主梁合龙 | **`CONC` 6 阶段程序化演示**（索力调整为概念阶段） |
| D. 悬索桥施工 | 锚碇与索塔、主缆架设、吊索安装、加劲梁架设、桥面系 | **未实现**，仅课程文档研究（GAP-174） |

## 5. 三维建模方法

- **构件来源**：`bridge_construction.js` 复用 `bridge_assembly.js` 的基础/墩柱/支座/纵梁/横隔板构件生成函数；斜拉桥塔、节段梁、拉索由 `bridge_construction.js` 专用生成（`stay_cable` 使用 `oriented_segment` 两点定向段）。
- **施工位/目标位**：每个阶段为构件给定 `initial_positions_mm`（施工位，如预制场 `yard_y_offset_mm=4200`、`yard_level_mm=-1500`；斜拉桥拼装场 `segment_yard_y_mm=13000`、`segment_yard_z_mm=-1200`、`segment_lift_mm=5000`）与 `target_positions_mm`（= 模型静止位，`C03` 校验）。
- **轨迹参数化**：吊装类（纵梁 S4、节段 S3）使用 `lift_travel_lower` 分段轨迹；线形推进类（基础、墩柱、支座、横隔板、桥面系、索塔、拉索、合龙）使用 `linear`，并按 `component_windows` 让同阶段构件错峰运动（避免一次全部跳变）。
- **关系补齐**：`CONC` 增加塔柱—横梁（`connect/fixed`）、支座—下横梁（`support/bearing`）、相邻节段（`connect/joint`）、斜拉索—塔横梁/主梁节段（`attach/anchor`），关系数 20→93，保证无孤立结构构件。

## 6. 参数化设计方法

- 时间参数：`CONB.duration_s = 14`、`CONC.duration_s = 16`（`B25.bounds.duration_s ∈ [2,120]`）；`yard_y_offset_mm / lift_height_mm / yard_level_mm`、塔高/塔柱/横梁/节段长/索距参数均位于 `config/stage25_params.js`。
- `model25.validateParams` 检查未知覆盖键与数值范围；`construction_duration_s/animation_duration_s` 必须为正（`non_positive` 检查）。
- `construction_info` 输出摘要（`prefix / bridge_kind / stage_count / duration_s / moving_component_count`），供 BRDG-14 综合场景与报告使用。
- 边界：参数只是**教学时间与尺寸**，不代表施工进度计划、机械产能、吊装工况或工期。

## 7. 空间关系

- 坐标系/单位：与 Stage 23/24 相同（mm，X 顺桥向、Y 横桥向、Z 向上；桥面顶 = 0）；吊装起点在桥侧预制场/拼装场，终点位于目标跨位/塔旁。
- `CONB` 纵梁由 `(x, y+4200, -1000)` 起吊 → 横移至桥位 → 下落至支座顶 `(x, y, -880)`；桥面板/护栏在 S6 由上方/侧向进入。
- `CONC` 节段由 `(x, 13000, -1200)` 起吊 5000 mm → 横移至塔旁 → 下落就位；斜拉索自塔端锚点向梁端锚点展开；合龙段位于主梁中部。
- 吊装路径无碰撞检查（GAP-174/GAP-178）；运动学起终点正确性由 `C03/C06` 校验。

## 8. 动画或交互方法

- **求值 API**：`model25.evaluateAt(model, t)` 返回 `construction.component_states[cid].position_mm` 等，纯函数、不修改模型；`generic/construction_sequence.js` 导出 `createSequence / validateSequence / evaluateSequence / evaluateStageStatus / trajectoryPosition`。
- **浏览器交互**（`stage25_scene.js`）：选择 CONB/CONC 后显示“施工序列”时间轴，`setTime(t)` / 播放 / 暂停 / 继续 / 回放；`advance(seconds)` 推进；可勾选关闭物体运动进行对比（构件不动、仅镜头/阶段状态变化）。
- **逐帧证据**：`renders/stage25/stage25_construction_beam_demo.mp4`（CONB 14 s，6 fps 逐帧浏览器截图编码，`validation/stage25_video_report.json`：85 帧中 84 帧存在真实构件位移，单帧最大 62 个构件偏移）。
- **可复现**：同一 t 重复求值结果一致（`T09`、`stage25_extra_tests` 的确定性与哈希检查）。

## 9. Blender 实现方法

- Stage 25 的施工阶段时间轴为**模型数据**（`construction` 字段进入 dump），Blender 资产 `assets/BRIDGE01_stage25_library.blend` 包含其静止态全部构件（`STAGE25_CONB` 62 对象、`STAGE25_CONC` 58 对象，含 24 根斜拉索），可在 Blender 中用对象变换关键帧复现，但**本阶段未在 Blender 内做动画驱动验证**（GAP-179）。
- 构件自定义属性保留 `component_type / layer / group`，便于在 Blender 中筛选施工阶段对象。

## 10. Three.js 实现方法

- `stage25_scene.js` 通过 `Model.evaluateAt` 取 `construction.component_states`，计算每个构件相对静止位的偏移并叠加到网格；时间轴滑条、播放/暂停/继续/回放按钮直接驱动 `generic/kinematics.js` 的 `createPlayback` 时间推进（施工序列使用同一播放控制器）。
- `probe().movedMeshes` 统计位移中的网格数，用于判断“真实物体运动”。
- 浏览器 QA（`validation/stage25_browser_qa_report.json`）：CONB/CONC 的 timeline_motion PASS，逐帧移动网格数 > 0。

## 11. 常见错误

1. **把程序化演示说成“真实施工仿真”**：必须显式标记 `demonstration_kind=procedural_construction_demonstration`、`not_real_simulation=true`，且未做受力/工艺/机械仿真。
2. **用镜头运动或录屏缩放冒充施工**：`C07` 逐阶段采样要求构件 `position_mm` 发生真实位移。
3. **阶段时间重叠或前置条件引用未来阶段**：`C02` 校验；`construction_sequence.validateSequence` 曾因 `stageIds` 集合未加入而恒错，已修复。
4. **同一构件归属多个阶段**：会让目标位冲突；`C03` 强制唯一归属（索力调整阶段因此为空构件清单）。
5. **吊装轨迹不连续导致跳变**：`C06` 以 Δt=0.05 s 采样核对单步位移不超过按构件轨迹行程/窗口时长推导的解析上限（smoothstep 最大导数 1.5、分段轨迹峰值）。
6. **悬臂浇筑/挂篮/体系转换未建却声称覆盖连续梁施工**：`CONC` 是斜拉桥预制拼装式演示，不是连续梁悬臂浇筑演示。
7. **把施工阶段参数当作真实工期或吊装工况**：全部时间为教学假设。

## 12. 验证方法

- **模型检查**：C01–C08（`src/validation/stage25_checks.js` → `validation/stage25_model_structure_checks.json`），CONB/CONC standard/wide 全部适用项 PASS；C06 最大单步位移满足解析上限；C07 逐阶段 101 点采样，CONB/CONC 各阶段均存在中间位移构件。
- **通用模块校验**：`validateSequence` 对 CONB/CONC 均返回 `ok=true`（`stage25_extra_tests.json` 的 `REGR-CONSTRUCTION-SEQ`）。
- **浏览器**：`tests/stage25_browser_qa.mjs`（timeline_motion、截图 `renders/stage25/views/CONB_standard_overview.png` 等）。
- **逐帧视频**：`tests/stage25_capture_animations.mjs` → `validation/stage25_video_report.json`（`CONB_construction ok=true`）。
- **边界**：`tests/stage25_extra_tests.mjs`（`duration_s=0` 等被拒绝）。

## 13. 可复用模块

- **通用能力 `GEN-CON-01`**：`src/core/stage25/generic/construction_sequence.js`（多阶段施工/流程序列系统，无桥梁专有语义），可用于建筑施工、工业设施安装、设备装配流程。
- **桥梁专用 `BRDG-M11`**：`src/core/stage25/bridge_construction.js`（`buildBeamConstruction / buildCableStayedConstruction / validate`）。
- 数据契约：`construction` 对象的阶段字段、`component_windows`、`trajectory` 与 `evaluateSequence` 返回值，可作为施工/工艺流程动画的统一接口。

## 14. 与其他课程的关联

- **BRDG-09**：CONB-S6 施工的桥面板/防撞护栏复用 DECK 构件类型；CONB 不含桥面铺装/照明等，避免重复（最终状态由 DECK/ENV 场景完整表达）。
- **BRDG-10**：施工目标位置 = 装配静止位；施工顺序与装配顺序同源（基础→下部→支座→梁→横向连接→桥面）。
- **BRDG-12**：环境场景中的桥墩/基础与 `CONB`/`CONC` 尺寸一致，但环境场景为建成态。
- **BRDG-13**：施工序列与展示动画共享 `kinematics.js` 播放/约束机制；`CMP` 的施工阶段演示为 `CONB` 的片段式复用。
- **BRDG-14**：`CMP` 含 2 阶段施工演示（第一跨纵梁吊装 + 防撞护栏安装，0–7 s）。
- **Stage 24**：斜拉索构件类型（`stay_cable`）与 Stage 24 拉索语义对齐；悬索桥施工研究仅文档（GAP-174）。

## 15. 尚未解决的问题

- **真实施工工艺与物理仿真缺失**：无挂篮、模板、湿接缝、临时支撑、施工荷载、机械作业半径、工期与资源约束；悬索桥施工（锚碇/主缆/吊索/加劲梁）未实现（GAP-174）。
- **索力调整仅概念状态**：`CONC-S5` 无位移、无索力求解、无体系转换概念的可视化。
- **吊装路径未做碰撞/净空检查**，也未与机械臂/吊具运动学耦合（GAP-174/GAP-178）。
- **施工阶段完整性有限**：CONB 仅含 7 类构件，施工完成态不等于最终 DECK 全量桥面系；CONC 缺少桥面附属施工阶段。
- **时间轴与工程进度计划无关联**：未引入 WBS/网络图/关键路径。
- **工程验证边界**：所有施工数值为教学假设，未做施工安全、临时结构稳定或规范符合性验算，不得标记 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。