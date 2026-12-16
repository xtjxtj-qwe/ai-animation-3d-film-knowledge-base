# BRDG-09 桥面系与附属设施

> Stage 25 · Bridge Foundation 03 ｜ 课程编号 BRDG-09 ｜ 场景前缀 `DECK` ｜ 真实性等级 **STRUCTURE_VALIDATED**（几何/结构关系已验证；未做工程验算） ｜ 全部尺寸为教学假设（`teaching_assumption=true`）。

## 1. 学习目标

在已有梁桥主体结构（Stage 23/24：桥墩、桥台、支座、主梁概念）之上，建立桥梁**上部结构的桥面系统与附属设施**的完整三维表达能力：

- 能区分桥面板、防水层、铺装层、纵梁/横隔板等**不同结构层**，并说明其竖向叠合关系；
- 能按参数生成桥面横断面（车道数、桥面宽度、护栏形式、中央分隔带等）并验证宽度分解闭合；
- 能把伸缩缝、防撞护栏、人行道、路缘石、排水口/排水管、照明、标线、交通标志、检修通道、电缆管线、与桥台/引道衔接等附属设施放到与主体结构正确的空间位置；
- 能在不同桥型之间比较桥面系组成（避免只适用于一种桥型）；
- 能把桥面系作为**可复用构件生成模块**，被后续 BRDG-10～14 的装配、施工、环境、动画与综合场景直接调用。

## 2. 基础概念

- **桥面铺装层（pavement layer）**：直接承受车轮作用的磨耗/功能层；本阶段用 100 mm 厚板体表示（教学假设，不代表配合比或结构设计）。
- **防水层（waterproof layer）**：位于铺装与桥面板之间的薄层（本阶段 20 mm），用于表达“铺装—防水—结构板”的层序教学。
- **桥面板（deck slab）**：直接承受局部轮载并把荷载传给纵梁的结构板（本阶段 260 mm 厚、每跨 4 块分块）。
- **横隔板（diaphragm）**：连接各片纵梁、提高横向整体性的构件；本阶段每跨 3 道，250 mm 厚。
- **纵梁（girder）**：桥面板的竖向支承构件；本阶段 4 片，900 mm × 1000 mm。
- **伸缩缝（expansion joint）**：桥面在墩台处适应伸缩变形的装置；本阶段在两端与内支点设置（每跨 1 条、梁端对称布置）。
- **附属设施**：防撞护栏、人行道、路缘石、排水口与排水管、照明灯杆/灯具、桥面标线、交通标志、检修通道、电缆管线与预埋设施、桥台/引道衔接板。
- **宽度分解闭合**：`deck_width = lane_count × lane_width + median_width + 2×shoulder_width + 2×curb_width + 2×sidewalk_width + 2×barrier_width`，是桥面横断面参数化的核心约束。

## 3. 结构组成

`DECK` 场景（standard）共 **123 构件 / 85 关系**，按图层统计如下（`src/core/stage25/bridge_deck.js` 生成）：

| 图层 | 数量 | 说明 |
|------|------|------|
| `deck_slab` | 8 | 两跨 × 每跨 4 块桥面板 |
| `girder` | 8 | 两跨 × 4 片纵梁 |
| `diaphragm` | 18 | 两跨 × 3 道 × 3 空格（简化） |
| `pavement` | 8 | 两跨 × 4 块铺装层 |
| `waterproof` | 8 | 两跨 × 4 块防水层 |
| `joint` | 3 | 两端 + 内支点伸缩缝（120 mm × 80 mm） |
| `barrier` | 4 | 左右两侧 × 两跨防撞护栏（350 mm × 1000 mm） |
| `sidewalk` | 4 | 两侧人行道（900 mm × 120 mm） |
| `curb` | 4 | 两侧路缘石（250 mm × 180 mm） |
| `drain` | 18 | 排水口 + 排水管 + 汇水管 |
| `lighting` | 12 | 左右灯杆/灯臂/灯具 |
| `marking` | 10 | 车道分界线、中心线、边缘线 |
| `sign` | 4 | 左/右标志柱 + 标志板 |
| `walkway` | 4 | 检修通道 |
| `conduit` | 8 | 电缆管线与接线盒 |
| `approach` | 2 | 左右桥台/引道衔接板 |

相关对象：`deck_system`（`deck_id / deck_width_mm / lane_count / z_layout_mm / width_decomposition / layer_order / layer_counts / family_comparison / ids`）；`wide` 变体在加宽 23 m、6 车道、中央分隔带 1000 mm 下为 125 构件。

## 4. 常见类型

`config/stage25_params.js` 的 `deckFamilyComparison` 给出五类桥型桥面系的**教学对比**（不是规范规定）：

| 桥型 | 伸缩缝数量（示意） | 纵梁/主梁体系 | 桥面板类型 | 附属设施关注点 |
|------|--------------------|----------------|------------|----------------|
| 梁桥 `beam` | 3（两端 + 内支点） | 多片纵梁 + 端/中横隔板 | 预制/现浇分块板 | 伸缩缝按墩台设置；两侧排水 |
| 斜拉桥 `cable_stayed` | 2 | 箱梁或边主梁 + 横梁 | 正交异性钢桥面板或混凝土板 | 拉索锚固区避让排水/检修通道（概念） |
| 悬索桥 `suspension` | 2 | 加劲梁（桁架/箱形）+ 吊索锚固点 | 正交异性钢桥面板 | 吊索/索夹与检修通道关系 |
| 拱桥 `arch` | 2 | 拱上立柱/纵梁 + 桥面板 | 混凝土桥面板 | 拱上排水与桥面排水路径协调 |
| 刚构桥 `rigid_frame` | 2 | 墩梁固结整体箱梁 | 混凝土桥面板 | 仅两端伸缩缝、墩顶无支座 |

本阶段实际建模的桥面系为**梁桥**（两跨 12 m + 12 m，DECK/ASM/ENVP/ENVU/ANIM/CMP）与**三跨变体**（ENVV 三跨、12 块桥面板）；斜拉桥桥面系仅出现在 BRDG-11 的施工演示（`CONC`）中作为施工对象，未单独做桥面系对比模型。

## 5. 三维建模方法

- **几何内核**：全部构件以 `box`（AABB）或 `oriented_segment`（两端点定向段，用于斜拉索等）表达；统一字段：`id / type / category / group / layer / bbox / size / center / connection_points / attrs / display`（`component_library25.js`）。
- **分层建模**：`bridge_deck.js` 先按 z 向叠合自下而上建立 纵梁 → 桥面板 → 防水层 → 铺装层，z 向布局由 `z_layout_mm` 记录：
  - 纵梁顶 = 桥面板底；桥面板顶 = 防水层底；防水层顶 = 铺装层底；铺装层顶 = 0 mm（桥面基准）。
- **横断面分带**：自桥面中心向两侧依次排布：行车道（`lane_count × lane_width`）→ 中央分隔带（`median_width`）→ 路肩 → 路缘石 → 人行道 → 防撞护栏；`D03` 逐带校核 y 向不重叠。
- **附属设施建模**：排水口按 6000 mm 间距沿两侧布置并生成落水管与汇水管；照明按 12000 mm 间距生成灯杆/灯臂/灯具；标线按车道边界生成；标志、检修通道、电缆管线按参数生成。
- **关系语义**：桥面板与所在跨全部纵梁建立 `support` 关系；护栏/人行道/路缘石与桥面板建立 `support`/`connect`；伸缩缝位于梁端对称位置；无孤立结构构件（`U11`）。

## 6. 参数化设计方法

- **唯一参数源**：`config/stage25_params.js`（`B25.common`、`B25.variants`、`B25.scenes.DECK`、`B25.bounds`）。
- **变体**：`standard`（16000 mm / 4 车道 / 无分隔带 / concrete 护栏）与 `wide`（23000 mm / 6 车道 / 分隔带 1000 mm / concrete 护栏）。哈希：`18774164`（standard）、`990aa4c0`（wide）。
- **可调参数（教学边界）**：`deck_width_mm ∈ [10000, 32000]`、`lane_count ∈ [2, 8]`、`lane_width_mm ∈ [2500, 3750]`、`pavement_thickness_mm ∈ [40, 200]`、`waterproof_thickness_mm ∈ [5, 60]`、`slab_thickness_mm ∈ [150, 500]`、`barrier_height_mm ∈ [600, 1500]`、`girder_count ∈ [2, 8]`、`girder_width_mm ∈ [300, 2500]`、`expansion_joint_width_mm ∈ [40, 300]`、`drain_spacing_mm ∈ [2000, 20000]` 等（`B25.bounds`）。
- **边界与负向校验**：`model25.validateParams` 统一检查未知参数键、数值范围、非有限值与非正时长/帧率；`tests/stage25_extra_tests.mjs` 中 29 项边界测试全部 PASS（例如 `deck_width_mm=-16000`、`lane_count=0`、`girder_count=0`、`pavement_thickness_mm=-10` 均被拒绝）。
- **宽度闭合校验**：构建时 `deck_width_decomposition_mismatch` 会直接拒绝不闭合的覆盖参数（例如仅改 `deck_width_mm` 而不改车道/分隔带会被拒绝——这是有意的约束）。

## 7. 空间关系

- 坐标系：右手系、+Z 向上；X 顺桥向、Y 横桥向；桥面铺装顶面为 z=0；数据层单位 mm，展示层 m（唯一换算点在 `stage25_scene.js` 与 Blender 脚本）。
- 竖向层序（`D02`）：铺装 0～-100、防水 -100～-120、桥面板 -120～-380、纵梁 -380～-1380 mm（标准厚度）。
- 横向分带（`D03`）：护栏位于最外侧，人行道与路缘石位于护栏内侧、行车道外侧；`wide` 变体增加中央分隔带。
- 伸缩缝（`D05`）：位于 x = 120 mm/2、内支点 12000 mm 附近对称，以及 24000 mm 端部；标准场景共 3 条。
- 与下部结构（`D08`）：`ASM/ENVP/…` 中 DECK 桥面系由支座与墩台支承，桥面板底高于墩顶盖梁。
- 环境场景中（BRDG-12）桥面系与道路引道在桥台处衔接。

## 8. 动画或交互方法

- **分层显隐**：`model25.applyVisibility(model,{layers:{waterproof:false}})` 仅修改 `display.visible`，不改变几何；`stage25_scene.js` 左侧图层复选框与 `restoreAll()` 驱动。
- **拆解/组合**：`model25.applyExplode(model, factor)` 按 `attrs.decompose_offset_mm` 或 `LAYER_EXPLODE[layer]` 平移构件（铺装/防水沿 z 向抬升、护栏向外侧拉开等）；浏览器 `setExplode(0→1)` 连续可调。
- **桥面层显现动画**（BRDG-13）：`ANIM` 时间轴把 4 片护栏、8 块铺装、8 块防水层分别编为协同组，在不同时间段抬升/回装（见 BRDG-13 文档）。
- **分层递进教学**：建议课堂顺序为 桥面板 → 纵梁/横隔板 → 防水层 → 铺装层 → 附属设施，每步用图层开关或拆解因子讲解。

## 9. Blender 实现方法

- `tests/stage25_blender_check.py` 读取 `assets/stage25_model_dump.json`，为 `STAGE25_DECK` 建立 collection，构件对象名即构件 ID（如 `DECK-SLAB-01`），写入自定义属性 `component_id / component_type / group / layer / system / zone / geometry_kind / category / truthfulness_level`。
- 材质按 `type` 建 `S25_MAT_<type>`，颜色取 `display.color`；非结构构件（含铺装/防水/标线等 `non_structural`）透明度上限 0.55，以便观察结构层。
- 验证：每对象 8 顶点 / 6 面 / 12 边、闭合（非流形边 0）、体积 > 0、世界包围盒与模型包围盒误差 ≤ 2 mm（实测 DECK 最大 0.000916 mm）；资产 `assets/BRIDGE01_stage25_library.blend`（9 collection / 1594 对象，SHA256 见 `validation/stage25_blender_geometry_report.json`）。

## 10. Three.js 实现方法

- 入口：`src/scenes/stage25.html` + `src/scenes/stage25_scene.js`（`window.BRIDGE25`），脚本按序加载 `three.min.js → units.js → bridge_params.js → classifier.js → stage25_params.js → component_library25.js → generic/* → bridge_deck.js … → model25.js → stage25_scene.js`。
- 每个构件生成一个 `MeshStandardMaterial` 盒体网格（`m` 单位），拆解/装配/时间偏移都在展示层叠加到 `baseCenter`；`probe()` 返回非背景像素比例、可见/移动网格数、WebGL 错误码。
- 实测（`validation/stage25_browser_qa_report.json`）：DECK 加载 123 网格，非背景像素比 0.2272，`glError=0`；隐藏最大图层后网格数精确减少，恢复后复原；拆解 0/0.5/1 的移动网格数为 0/123/123；变体切换正常。
- 截图：`renders/stage25/views/DECK_standard_overview.png`。

## 11. 常见错误

1. **把铺装层直接画在桥面板顶面而没有层厚**：会导致防水层“消失”或 z 向穿插；必须由 `z_layout_mm` 逐层叠合，并由 `D02` 校验层厚。
2. **桥面宽度与横断面分带不闭合**：只改 `deck_width_mm` 不放宽车道/分隔带会被拒绝；`D01` 检查闭合。
3. **附属设施悬浮或穿入行车道**：护栏/人行道/路缘石必须按 y 向分带严格相邻不重叠（`D03`）。
4. **伸缩缝只放端部、内支点遗漏**：连续/简支多跨桥内支点也应设置；`D05` 检查期望位置。
5. **标线数量按“车道数”而非“车道边界”计**：`D04` 校验车道分界线/中心线/边缘线数量与位置。
6. **只有一种桥型参数**：本阶段用 `deckFamilyComparison` 明确对比五类桥型差异，但桥面系参数化本体只覆盖梁桥与三跨变体（见 §15）。
7. **将教学尺寸当作规范值或直接用于工程**：所有参数为教学假设，未做荷载、排水能力、护栏防撞等级、照明照度或钢筋构造验算。

## 12. 验证方法

- **自动化模型检查**（`src/validation/stage25_checks.js`，`tests/stage25_run_model_checks.mjs`）：通用 U01–U12 + BRDG-09 专用 D01–D08，覆盖 DECK standard/wide 两变体。最新结果：`validation/stage25_model_structure_checks.json`，18 次运行 total=1080、applicable=444、PASS=444、FAIL=0、NOT_APPLICABLE=636。
- **浏览器交互验证**：`tests/stage25_browser_qa.mjs` → `validation/stage25_browser_qa_report.json`（DECK 的 load / layer_visibility / explode / variant 均 PASS）。
- **Blender 资产验证**：`tests/stage25_blender_check.py` → `validation/stage25_blender_geometry_report.json`（DECK 123 对象 0 几何失败）。
- **边界/负向**：`tests/stage25_extra_tests.mjs` → `validation/stage25_extra_tests.json`（81/81 PASS，其中 boundary 29 项）。
- **人工验证记录**：`node -e` 构建 DECK 列出 16 个图层计数（见 §3 表）。

## 13. 可复用模块

- **桥梁专用**：`src/core/stage25/bridge_deck.js`（`BRDG-M09`，`buildDeckSystem` / `buildDeckAccessories` / `validate`）——被 ASM、ENVP、ENVV、ENVU、ANIM、CMP 六个场景直接复用；`component_library25.js` 的桥面构件类型定义。
- **通用能力**（可跨领域）：暂无新的通用模块专属于本课；桥面分层/拆解依赖 `component_library25.js` 的统一 `LAYER_EXPLODE` 机制（见 `GENERIC_MODULES_INDEX.md`）。
- **接口约定**：桥面系模块不直接依赖 Three.js / Blender，只输出统一构件、关系与 `deck_system` 元数据，可被未来场景或外部工具重新调用。

## 14. 与其他课程的关联

- **BRDG-10（装配）**：`ASM` 直接复用 DECK 桥面系构件，并把“桥面板—纵梁”“支座—纵梁”“附属设施—桥面板”纳入装配父子层级与约束。
- **BRDG-11（施工）**：`CONB-S6` 演示桥面板与防撞护栏由施工位移动至最终位；`CONC` 的节段梁/拉索施工不包含完整桥面附属。
- **BRDG-12（环境）**：三个环境场景复用 DECK 桥面系，并把桥面与道路（横坡/纵坡/车道）在桥台处衔接。
- **BRDG-13（动画）**：`ANIM` 的 4 片护栏协同抬升、8 块铺装与 8 块防水层分层显现与回装，演示桥面结构层拆解/组合。
- **BRDG-14（综合）**：`CMP` 组合 DECK+ASM 结构与 DECK 桥面系，作为综合验证中的“桥面系/附属设施”部分。
- **Stage 23/24 基础**：坐标/单位约定、`classifier.js` 分类与 `component_library.js` 类型语义被复用；Stage 24 的支座/桥台/墩柱概念被 ASM/ENV 复用。

## 15. 尚未解决的问题

- **桥型桥面系仅梁桥有参数化模型**：斜拉桥/悬索桥/拱桥/刚构桥的桥面系只有 `deckFamilyComparison` 教学对比表，没有独立参数化几何（悬索桥主缆/吊索锚固点与桥面系关系未建模）。→ 记录为 GAP-176。
- **桥面系细部未展开**：伸缩缝仅块体示意、排水口/排水管无水力计算、照明无照度计算、护栏无防撞等级、标线无视认性验证、电缆管线仅为占位几何。→ 归入 GAP-169 / GAP-175。
- **铺装/防水组合未做工程构造**：未有排水坡度（横坡仅道路参数有）、混凝土/沥青材料参数、防水层搭接等构造表达。
- **宽度分解校验只支持梁桥横断面公式**：未来斜拉桥（锚固区避让）或城市高架（防抛网等）需扩展专用分解校验。
- **未做工程验证**：未引用任何桥梁设计规范条款进行荷载、构造或安全验算，不得标记 `ENGINEERING_VALIDATED`。