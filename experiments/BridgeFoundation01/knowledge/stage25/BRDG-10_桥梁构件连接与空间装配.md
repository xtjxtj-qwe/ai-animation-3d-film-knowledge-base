# BRDG-10 桥梁构件连接与空间装配

> Stage 25 · Bridge Foundation 03 ｜ 课程编号 BRDG-10 ｜ 场景前缀 `ASM`（并在 `CMP` 中复用） ｜ 真实性等级 **STRUCTURE_VALIDATED**（空间关系与装配逻辑已验证；未做连接设计与工程验算） ｜ 全部尺寸与约束为教学假设。

## 1. 学习目标

从“单构件建模”提升到“多构件之间的空间关系、连接关系和装配逻辑”：

- 建立统一的**装配关系表达体系**：构件唯一标识、父子层级、装配位置、局部/世界坐标系、连接端点、连接类型、连接约束、装配顺序、拆解顺序、装配状态；
- 理解并实现梁与梁、梁与墩、梁与支座、支座与盖梁/台帽、桥面板与主梁、横梁与纵梁、桥塔与基础、拉索/吊杆与锚固点、桥面系与主体结构、伸缩缝等连接关系的**教学表达**；
- 实现“从构件分离状态逐步完成装配”“梁体与支座准确对位”“桥面板与主体结构逐步组合”“关键连接节点局部放大”“装配与拆解双向演示”；
- 使装配系统可作为**通用能力**（`GEN-ASM-01`）复用于机械、建筑等领域，而不是只对桥梁有效。

## 2. 基础概念

- **节点（node）**：装配系统中的一个构件实例，携带 `node_id / parent_id / world_position_mm / local_position_mm / local_frame / world_frame / explode_vector_mm / layer / order_rank`。
- **父子层级（parent-child hierarchy）**：构件之间的从属树；本阶段要求“有根树、无环、关键支承链贯通”（`A02`）；桩基等基础构件可作为根节点（`parent_id=null`）。
- **局部坐标 vs 世界坐标**：`world = parent.world + local`（教学简化：局部坐标系与父节点轴对齐、无旋转），由 `deriveLocalPositions()` 派生并由 `A03` 校验一致性。
- **连接（connection）**：装配系统内部的连接记录（`connection_id / type / parent_node / child_node / constraint`），本阶段类型统计：`parent_child` 138、`surface_contact` 53、`bearing_seat` 16（ASM 共 207 条）；同时每个构件在模型 `relations` 中保留语义关系（`support / connect / attach / interface` 等）。
- **约束（constraint）**：连接约束（装配态 coincident / 偏差 ≤ TOL_MM=0.5 mm；支座 seat 接触；父子位置关系）与装配状态约束（`setAssemblyState`）。
- **装配状态机**：`assembled` / `exploded(separated)` / `sequence assemble(p)` / `sequence disassemble(p)`；`p ∈ [0,1]`，`disassemble(p)` 与 `assemble(1-p)` 严格互逆（`A09`）。
- **装配顺序 / 拆解顺序**：覆盖全部节点的线性全序；父先子后，拆解顺序为其严格逆序（`A05`）。

## 3. 结构组成

`ASM` 场景（standard）**147 构件 / 123 语义关系**，装配系统 **147 节点 / 207 连接 / 装配顺序 147 / 拆解顺序 147**；分层：

| 图层 | 数量 | 在装配链中的角色 |
|------|------|------------------|
| `foundation` | 5 | 桩基 + 承台（根节点，先装配） |
| `substructure` | 7 | 墩柱、盖梁、桥台、台帽 |
| `bearing` | 12 | 支座（梁—墩/台之间的关键传力与对位节点） |
| `deck_slab` | 8 | 桥面板（与纵梁组合） |
| `girder` | 8 | 纵梁（支承于支座，支座关系 `bearing_seat`） |
| `diaphragm` | 18 | 横隔板（纵梁—纵梁横向连接） |
| `pavement / waterproof` | 8 + 8 | 桥面铺装/防水层（桥面板之上） |
| `joint / barrier / sidewalk / curb` | 3 / 4 / 4 / 4 | 伸缩缝、防撞护栏、人行道、路缘石 |
| `drain / lighting / marking / sign / walkway / conduit / approach` | 18 / 12 / 10 / 4 / 4 / 8 / 2 | 其余附属设施与引道衔接 |

装配树链路（`A02` 关键支承链）：`桩基 → 承台 → 墩柱 → 盖梁/台帽 → 支座 → 纵梁 → 横隔板/桥面板 → 铺装/防水/附属设施`。`wide` 变体为 149 构件 / 123 语义关系（装配系统重新生成）。哈希：`b8939fcd`（standard）、`f0d2bcec`（wide）。

## 4. 常见类型

- **支承类连接**：梁—支座（`bearing_seat`，支座顶/梁底接触）、支座—盖梁/台帽（`surface_contact`）、墩柱—盖梁（`parent_child`）。
- **固结/刚接（教学简化）**：塔柱—横梁、桥塔—基础（在 `CONC` 中以 `connect/fixed` 语义关系表达；未做节点刚度计算）。
- **横向连接**：横梁/横隔板—纵梁（`connect/joint`）；桥面板—纵梁（`support`，与同跨全部纵梁连接）。
- **锚固/附着**：斜拉索—塔横梁/主梁锚点（`attach/anchor`，见 `CONC` 93 条关系）；吊杆—主缆（Stage 24 悬索桥未纳入 Stage 25 装配系统——见 §15）。
- **界面连接**：桥面系—引道（`interface/road`）、伸缩缝—梁端/墩台、防撞护栏—桥面板。
- **紧固件表达边界**：螺栓、连接板等在 `component_library25.js` 中仅以通用类型/占位表达为预留，不展开真实螺栓群/焊缝几何（GAP-169）。

## 5. 三维建模方法

- **构件几何**来自 `bridge_assembly.js` 对 `buildBridgeStructure`（下部/支座）与 `buildDeckAccessories`（桥面系）的组合，每个构件同时生成 `connection_points`（start/end/center）。
- **装配系统建模**：`generic/assembly_system.js` 的 `createAssembly(spec)` 为每个构件建立节点，按构件语义关系推导父节点与连接：
  - 支座父节点为盖梁/台帽；纵梁父节点为支座；横隔板/桥面板父节点为纵梁或支座；铺装/防水/附属设施父节点为桥面板；桩基为根节点。
  - `deriveLocalPositions()` 计算局部坐标；`checkConstraints()` 检查装配态端点/接触偏差。
- **关键节点**：`assembly_demo.critical_joints` 3 处（梁体—支座、支座—盖梁/台帽、桥面板—纵梁），供局部放大演示。
- **拆解向量**：按 `LAYER_EXPLODE[layer]` 分层（例如基础向下、桥面层向上、附属设施向外），保证拆解后视觉可分辨且可逆。

## 6. 参数化设计方法

- 参数继承 `B25.common` 与 `B25.variants`（standard/wide 通过桥宽/车道/分隔带影响附属设施数量与位置），并通过 `bridge_assembly.js` 的 `validate()` 校验。
- 装配系统由参数派生，而不是硬编码：节点列表、层级、顺序、连接约束全部由构件几何与类型规则推导；`model25.build('ASM',{variant:'wide'})` 自动得到 149 节点/123 关系。
- 可覆盖参数示例：`pavement_thickness_mm` 等桥面参数影响节点几何与装配位置；不合法参数被统一边界校验拒绝（`tests/stage25_extra_tests.mjs` 29 项 boundary PASS）。
- 边界（教学）：装配约束仅几何/逻辑层（共面、接触、父子位置），不代表真实支座刚度、预紧力、焊缝或螺栓强度。

## 7. 空间关系

- 坐标系/单位与 DECK 一致（mm，X 顺桥向、Y 横桥向、Z 向上，桥面铺装顶面 = 0）；`A03` 逐节点验证 `world = parent.world + local`。
- 装配态（`A04`/`A06`）：梁体—支座接触、支座—盖梁/台帽接触、桥面板—纵梁支承，偏差 ≤ 0.5 mm；支座位于墩顶/台帽上方，纵梁梁底落在支座顶面。
- 局部坐标系：每节点 `local_frame.origin` 与 `world_frame.origin` 一致（无旋转简化），轴向量与全局坐标轴一致。
- 拆解态：`exploded` 状态下节点按 `explode_vector_mm` 平移；`sequence assemble(p)` 中构件按 `order_rank` 从分离位回到世界位置；不同时的构件保持分离偏移。

## 8. 动画或交互方法

- **状态查询**：`setAssemblyState(asm,{mode:'assembled'|'exploded'|'sequence', direction:'assemble'|'disassemble', progress:p})` 返回 `{offsets, state_label, assembled_count, total}`；浏览器 `window.BRIDGE25.setAssemblyState(...)` 驱动网格位移。
- **浏览器交互**：装配分区提供“装配/拆解方向”“进度滑条”“播放装配”“完全分离”；`getInfo().assembly` 返回当前方向、进度与状态；`meshPositions()` 可逐构件核对。
- **验证样片**：`renders/stage25/stage25_assembly_demo.mp4`（ASM 装配序列 0→1，30 帧真实逐帧位移；`validation/stage25_video_report.json` 记录 start=147 moved、mid max=142、end=0）。
- **关键节点放大**：`assembly_demo.critical_joints` 给出节点 ID/说明，可在场景中隐藏其他图层或叠加相机缩放实现局部讲解。
- **复现**：同一 `(mode,direction,p)` 连续调用返回一致偏移（`A07`）。

## 9. Blender 实现方法

- `tests/stage25_blender_check.py` 为 `ASM`/`CMP` 建立 `ASM_ROOT_<scene>` 空物体，并按 `assembly_system.nodes[].parent_id` 把构件对象挂为父子层级（`matrix_parent_inverse` 保持世界位置不变）；验证“全部节点对应本场景对象”“装配/拆解顺序覆盖全部节点”，分别写入 `validation/stage25_blender_geometry_report.json` 的 `assembly` 字段。
- 资产：`assets/BRIDGE01_stage25_library.blend` 中 `STAGE25_ASM` collection 147 构件 + 1 根空物体；共 9 场景 1594 对象，几何失败 0。
- 这使 Blender 侧可以直接按父子层级做拖动/逐层装配动画，而无需重新建模。

## 10. Three.js 实现方法

- `stage25_scene.js` 对给定装配状态计算每个构件偏移（基于 `model25.applyAssemblyState` 的克隆结果与原始中心之差），在 `applyMeshState()` 叠加到网格位置；`mode='assembly'` 时禁用拆解因子与时间轴。
- 默认（`explode`）模式通过 `setExplode` 按层拆解；`setAssemblyState` 切换为装配演示；`restoreAll()` 只恢复显隐不改变当前装配进度。
- 浏览器 QA（`validation/stage25_browser_qa_report.json`）：ASM 的 load / layer_visibility / explode / assembly_demo / variant 均 PASS；`assembly_demo` 实测 `p=0` 时 147 网格全部离位、`p=1` 时全部归位（moved=0）、`disassemble(0.25)` 与 `assemble(0.5)` 存在不同节点。

## 11. 常见错误

1. **“把多个模型摆在一起”就称为装配系统**：没有父子层级、世界/局部坐标、端点、连接类型、约束、顺序、状态；本阶段用 `A01–A05` 强制检查数据集完备。
2. **父子关系成环或父节点后装配**：`validateAssembly` 检查树/环与 `parent_after_child`；桩基等应作为根节点。
3. **局部坐标/世界坐标不一致**：节点 `world_position_mm` 与模型 `center` 不一致会造成装配对位偏移；`A03/A04/A06` 校验。
4. **拆解顺序不是装配顺序的逆序**：会导致“拆得开、装不回”；`A05` 与 `A09` 强制。
5. **把支座接触关系当成真实支座力学**：`bearing_seat` 只是几何接触与位置约束，不代表支座刚度、转角或摩擦。
6. **忽略同一构件只能属于一个阶段/一处位置**：在施工阶段中重复归属会破坏顺序；`C03` 检查唯一归属。
7. **误以为装配系统只适用于桥梁**：`generic/assembly_system.js` 不依赖桥梁语义，应直接复用于机械/建筑。

## 12. 验证方法

- **模型结构检查**：A01–A09（`src/validation/stage25_checks.js`，`tests/stage25_run_model_checks.mjs`）。ASM standard/wide 及 CMP 中适用检查全部 PASS；最新 `validation/stage25_model_structure_checks.json`：18 次运行 444 项 applicable 全 PASS。
- **扩展测试**：`tests/stage25_extra_tests.mjs`（`validation/stage25_extra_tests.json`）中 `REGR-ASSEMBLY-ASM`、`REGR-ASSEMBLY-CMP`、`API-ASM-STATE` 等 PASS；`REUSE-DECK-*` 验证 DECK 构件被 ASM 复用。
- **浏览器**：`tests/stage25_browser_qa.mjs` → `validation/stage25_browser_qa_report.json`（assembly_demo PASS）。
- **Blender**：`tests/stage25_blender_check.py` → `validation/stage25_blender_geometry_report.json`（装配层级与顺序检查 PASS）。
- **动态样片**：`renders/stage25/stage25_assembly_demo.mp4`（见 `validation/stage25_video_report.json`）。

## 13. 可复用模块

- **通用模块 `GEN-ASM-01`**：`src/core/stage25/generic/assembly_system.js`，导出 `createAssembly / deriveLocalPositions / validateAssembly / setAssemblyState / checkConstraints / nodeMap`；不包含桥梁专有词汇，可供机械装配、建筑装配调用。
- **桥梁专用 `BRDG-M10`**：`src/core/stage25/bridge_assembly.js`（`buildAssemblySystem / buildAssemblyModel / buildAssemblyDemo`），负责把桥梁构件语义映射为通用装配系统节点与连接。
- 数据契约：节点的 `local_frame / world_frame / explode_vector_mm / order_rank` 与状态机返回值结构，可作为后续装配系统的标准接口。

## 14. 与其他课程的关联

- **BRDG-09**：ASM 的桥面系全部来自 DECK 模块（按去前缀 ID 对比 123 个桥面构件 bbox 一致）。
- **BRDG-11**：施工阶段的目标位置与装配静止位一致（`C03`）；CONB/CONC 施工序列是装配逻辑的时间展开。
- **BRDG-12/13/14**：`CMP` 复用 ASM 装配系统（221 节点）、`ANIM` 用约束跟随（`fixed_offset`）演示与装配相关的约束运动。
- **Stage 24**：支座/墩台/基础构件语义与坐标约定沿用 `CONVENTIONS.md`；斜拉索/吊杆等锚固连接的装配表达目前仅在 `CONC` 中作为语义关系出现。

## 15. 尚未解决的问题

- **真实连接节点设计未做**：螺栓群、连接板、焊缝、锚固区、支座内部构造仅为占位或语义关系（GAP-169）。
- **旋转自由度被简化**：局部坐标系与父节点轴对齐、无旋转，无法表达斜索锚固角度、曲线梁偏心或支座转角（GAP-178）。
- **悬索桥吊杆—主缆、斜拉桥拉索锚固未纳入装配系统**：仅在 `CONC` 语义关系（`attach/anchor`）中出现，未做节点层级、约束或约束运动验证。
- **多级装配/子装配（assembly of assemblies）**：当前为单层树（根→构件），未支持“节段梁/桁架片”作为子装配体再整体吊装。
- **碰撞/可装配性检查**：未做拆解路径碰撞、净空或可维护性检查；仅验证位姿与顺序。
- **工程验证边界**：所有连接约束为几何/逻辑约束，未做受力、预紧、疲劳或规范验算，不得标记为 `ENGINEERING_VALIDATED`。