# Stage36 课程差距分析（GATE C）

> 任务：`TASK-POST-STAGE35-ROADMAP-AUDIT-FIX-02`（原 `TASK-POST-STAGE35-ROADMAP-AUDIT` / `FIX-01`）｜ 审计日期：2026-12-20 ｜ 性质：课程能力审计（不补做技术内容、不修改任何课程/代码/GAP）
> 审计基线：`archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`；FIX-01 修订分支 `audit/post-stage35-roadmap-fix-01` @ `7ccb7bd…`；FIX-02 修订分支 `audit/post-stage35-roadmap-fix-02`（自 `7ccb7bd…`）
> 说明：本文件只评估“已有证据支持的能力”，不把规划、文档描述或渲染出图当作已掌握；所有真实性等级保持上游原样，不声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 能力总览

| 知识域 | 当前掌握程度 | 是否纳入 Stage36 | 是否需后续独立阶段 |
|---|---|---|---|
| D1 桥梁类型与结构体系 | 较强（Stage23 已归档；Stage24 开发完成但审核状态未核实；Stage25 开发完成待审核） | 仅作候选案例选择依据，不重讲 | 否（但 Stage24/25 审核与归档是 Stage36 硬性启动门槛） |
| D2 桥梁几何建模与构件组织 | 较强（代码化参数模型、构件库、9 场景） | 只读复用，不重建几何 | 否 |
| D3 梁/板/拱/桁架/索等构件空间关系 | 中上（结构-构件-关系表、装配体系已验证；索体系为教学几何未验算） | 是（案例空间关系核对 + 镜头表达） | 受力/索力验证留后续工程进阶 |
| D4 支座、连接与结构边界条件表达 | 中（构件与关系类型存在；边界条件为表达层，无力学验算） | 是（装配/边界可视化，定性标注） | 力学边界独立进阶 |
| D5 基础荷载与结构响应可视化 | 弱（只有示意与声明；无受力计算/受力可视化实现） | 仅限“定性传力关系示意”，禁止编造受力数值 | 是（工程/物理进阶阶段） |
| D6 桥梁施工阶段与结构状态变化 | 中上（6 阶段程序化演示 CONB/CONC，状态连续校验；非真实施工仿真） | 是（施工阶段章节的镜头/字幕编排） | 真实施工仿真留后续阶段 |
| D7 Blender 建模/材质/灯光/Cycles 渲染 | 建模有（静止库 + 导入验证）；材质/灯光/成片级渲染缺失；Cycles 仅有 Stage35 2 张静帧经验 | 是（核心新增能力） | 持续深入（Stage37～41） |
| D8 Three.js 交互展示与三维运行时 | 较强（9 场景、46/46 浏览器 QA、时间轴/图层/拆解） | 是（同源运行时 + 回读对照） | 否（按需增强） |
| D9 Remotion 镜头/时间轴/字幕/成片合成 | 桥梁域仅 Stage23 旧短片；Stage25 未接入；Stage35 有 45 s 成片工程可借鉴 | 是（正式成片交付） | 持续深入（Stage37～41） |
| D10 多工具数据交换与一致性验证 | 桥梁域弱（dump/Blender 几何/浏览器各自验证，无逐元素跨引擎数值对照）；Stage35 有完整方法可迁移 | 是（核心新增能力） | 后续阶段延续 |

## 2. 分域证据与缺口

### D1 桥梁类型与结构体系
- **当前掌握程度**：较强。桥型覆盖：梁桥（简支/连续/T 梁/箱梁/空心板）、拱桥（实腹/空腹）、斜拉桥、悬索桥、刚构/组合（教学概念）、下部结构。
- **已有证据**：`experiments/BridgeFoundation01/lessons/BRDG-01～08_*.md`、`knowledge/` Stage23/24 专题、`STAGE23_REPORT.md`（已归档）、`STAGE24_REPORT.md`、`BRDG_01_14_TOTAL_INDEX.md`。Stage23 已通过独立审核并归档；Stage24 的独立审核状态为 `REVIEW_STATUS_UNVERIFIED`（仅 `BRDG_01_14_TOTAL_INDEX.md` 经提交 03b745f 改为“独立审核通过，尚未正式归档”，与 `STAGE24_REPORT.md`/README/INDEX/CHANGELOG/GAPS 的“开发完成/待独立审核”冲突，且无审核者/日期/被审核 SHA/审核结论/PR/Issue 等可追溯证据，详见 GATE B §2.3、§5 B-05）。
- **尚存缺口**：Stage24 独立审核/归档证据链未闭合（`REVIEW_STATUS_UNVERIFIED`，B-05）；Stage25 未独立审核未归档（B-06）；刚构/组合桥型覆盖在 GAP-161 中披露不足；无工程规范/力学验算。
- **是否适合纳入 Stage36**：不重讲桥型理论；只用已掌握桥型知识选定并解释统一案例。
- **是否需独立阶段**：否（但 Stage24 状态明确/必要时独立审核与归档、Stage25 独立审核与正式归档，是启动 Stage36 前的硬性前置任务，不属 Stage36 课程内容）。

### D2 桥梁几何建模与构件组织
- **当前掌握程度**：较强（代码化参数建模）。
- **已有证据**：`config/stage25_params.js`、`component_library25.js`（约 50+ 类型）、`model25.js`；9 场景（DECK 123、ASM 147、CONB 62、CONC 58、ENVP 219、ENVV 301、ENVU 248、ANIM 215、CMP 221，standard 合计 1594 构件）；`validation/stage25_model_structure_checks.json`（444 适用项全 PASS）；`assets/stage25_model_dump.json`（SHA256 `3c0f504f…`）。
- **尚存缺口**：构件以盒体/定向线段近似（GAP-169/178），无精细节点网格、无 UV/材质贴图规范；Blender 侧仅几何与装配层级验证。
- **是否适合纳入 Stage36**：是——但只读消费既有 dump/模型，不重建、不修改几何定义；重点补“模型→渲染资产”的材质/层级/可渲染化组织。
- **是否需独立阶段**：精细建模/IFC/节点细部可在后续工程进阶阶段处理。

### D3 梁、板、拱、桁架、索等构件的空间关系
- **当前掌握程度**：中上。结构-构件-关系表、装配层级、空间位置/包围盒校验已验证；斜拉/悬索索体系为教学几何，未做找形/索力。
- **已有证据**：`stage25_model_structure_checks.json` 中关系合法、无悬空引用、无孤立结构构件；`stage25_blender_geometry_report.json` 9 collection/1594 对象/0 几何失败；`GENERIC_MODULES_INDEX.md`（`GEN-ASM-01`）；`BRDG-13` ANIM 26 条轨道（护栏/铺装/防水/纵梁/吊具/相机）。
- **尚存缺口**：无逐元素跨引擎数值对照（只有对象数/几何/包围盒级）；索体系几何为教学近似（GAP-166/167）；关系类型是表达语义，不是力学连接。
- **是否适合纳入 Stage36**：是——桥面系→纵梁→支座→墩台→基础→环境的层级关系可在成片镜头与 Three.js/Blender 同源对照中反复验证。
- **是否需独立阶段**：索体系/节点细部在后续进阶。

### D4 支座、连接和结构边界条件的表达
- **当前掌握程度**：中。Stage24 有下部结构/支座/基础场景 SUB 与组件库；Stage25 装配系统有 147 节点/207 连接（ASM），边界以关系类型和位置表达。
- **已有证据**：`BRDG-07` 课程与知识、`STAGE24_REPORT.md`（SUB 场景）、`STAGE25_REPORT.md` §4–5、`GENERIC_MODULES_INDEX.md`。
- **尚存缺口**：支座/连接仅为几何与关系表达，无支座刚度/边界条件数值模型（GAP-168）；无结构边界条件图示规范（如固定/滑动支座符号）。
- **是否适合纳入 Stage36**：是，限“边界条件表达与镜头标注”，必须标注为教学定性示意。
- **是否需独立阶段**：力学边界/支座计算留工程进阶。

### D5 基础荷载与结构响应可视化
- **当前掌握程度**：弱。尚未有任何桥梁荷载/响应可视化模块、数据或图件；Stage25 仅程序化运动学与阶段状态演示，文档明确未做受力验证。
- **已有证据**：仅边界声明：`knowledge/stage25/BRDG-13_桥梁结构展示动画.md` 写明所有运动为程序化运动学、无受力验证；`STAGE25_REPORT.md` §8 真实性标签；GAP-168/174。
- **尚存缺口**：无荷载路径/弯矩/剪力/轴力/挠度数据或可视化；无结构与受力对应关系的教学图示资产。
- **是否适合纳入 Stage36**：仅可做“基于显式构件关系的定性传力路径示意”（标明“定性、非计算结果、不可用于工程”）；**禁止**在 Stage36 编造数值、应力云图或“真实桥梁受力结果”。
- **是否需独立阶段**：是——结构力学/有限元/工程验证应作为后续独立进阶，且需独立审核与明确真值来源。

### D6 桥梁施工阶段与结构状态变化
- **当前掌握程度**：中上（程序化演示）。CONB 梁桥 6 阶段 14 s；CONC 斜拉桥 6 阶段 16 s（24 根斜拉索）；CMP 2 阶段 7 s；阶段前置条件/完成状态单调性经 C01–C05 校验。
- **已有证据**：`bridge_construction.js`、`stage25_video_report.json`（3 段动态样片 ok=true，真实逐帧位移；CONB 85 帧、84 帧有位移）、`STAGE25_REPORT.md` §5。
- **尚存缺口**：施工是程序化运动学演示（`not_real_simulation=true`），非真实工法/施工仿真（GAP-174）；无悬索桥施工序列；无 Blender/Cycles 渲染与 Remotion 编排；无结构状态随阶段变化的力学含义。
- **是否适合纳入 Stage36**：是——用既有 CONB/ANIM/CMP 时间轴数据编排“施工阶段/装配过程”章节，强调“过程演示≠施工仿真”。
- **是否需独立阶段**：真实施工仿真/工法留后续阶段。

### D7 Blender 建模、材质、灯光和 Cycles 渲染
- **当前掌握程度**：分化。桥梁 Blender 建模/导入验证已有（3 个 `.blend`；Stage25 9 collection/1594 对象）；**材质、灯光、相机、Cycles 桥梁渲染为零**；全仓库 Cycles 经验仅 Stage35 的 2 张静帧（frame 0/6，GTX 1060 6GB、CUDA、48 samples、OIDN、1280×720、AgX，见 GAP-221 与 `STAGE35_ARCHIVE_REPORT.md`）。
- **已有证据**：`assets/BRIDGE01_stage25_library.blend`（SHA256 `1bfb62a4…`）、`stage25_blender_geometry_report.json`；`experiments/TerrainFoundation10/outputs/wp05/stage35_stage32.blend`、`cycles_stage32_frame00/06.png`、`STAGE35_TEST_REPORT.md`；`04_Lighting_Materials_Rendering/` 知识目录（主题文件少量）。
- **尚存缺口**：桥梁高保真材质（混凝土/钢/沥青/水/植被）、三点布光/HDRI、相机路径、Cycles 采样/降噪/性能基线、Blender 动画曲线与渲染输出、跨设备一致性、完整序列渲染能力（不能把 2 张静帧等同于序列动画能力）。若后续 Stage36 获批，Cycles 降级与插值边界必须遵守 FIX-01 规则：记录源时间点/帧率/采样间隔/实际渲染帧数；可降低分辨率、采样数、帧数或选择关键时间点；不得把插值后的构件状态冒充真实模拟状态；相机运动插值与结构/施工状态插值分开管理；Remotion 补帧仅属视频表现处理，不提升物理真实性；降级后如实披露 Cycles 实际渲染覆盖范围（详见 `STAGE36_PROPOSED_CURRICULUM.md` §7）。
- **是否适合纳入 Stage36**：**是，Stage36 核心能力域**——先静帧（≥3 视角）→短序列（3–5 s）→成片镜头；Cycles 不阻塞主流程（可先 Eevee/Three.js 输出主叙事，Cycles 作为质量镜头，设定时间预算与降级方案）。
- **是否需独立阶段**：持续深入至 Stage37～41（材质库、夜景、时间序列、成片级渲染）。

### D8 Three.js 交互展示和三维运行时
- **当前掌握程度**：较强（桥梁域最成熟的交互验证链）。
- **已有证据**：`src/scenes/stage25.html`、`stage25_scene.js`；`validation/stage25_browser_qa_report.json` **46/46 PASS**、0 页面异常、11 张截图；`stage25_extra_tests.json` 81/81；Stage35 有 300 帧 Three.js 离线逐帧镜头（`stage35_cinematic_3d.mp4`）。
- **尚存缺口**：桥梁 Three.js 仅有截图/运动样片（fps_capture 5–10），无 1920×1080 成片级离线帧；无 Blender↔Three.js 逐元素/逐关键帧数值对照；无共享场景描述文件驱动的跨引擎加载（当前 Blender 读 dump、Three.js 读 JS 模型，各自构建）。
- **是否适合纳入 Stage36**：是——同源场景清单/坐标契约 + 运行时回读 + 相机/动画数据共享。
- **是否需独立阶段**：否（持续复用）。

### D9 Remotion 镜头、时间轴、字幕和最终合成
- **当前掌握程度**：分化。Stage23 有 Remotion 12 s（360 帧 / 30 fps / 1280×720）教学短片（`src/remotion/index.tsx`、`remotion:render` 脚本、`renders/BRIDGE01_bridge_foundation_lesson.mp4` 1,407,560 B）；Stage25 未引入（GAP-179）；Stage35 有完整 45 s 1920×1080/30 fps/1350 帧成片工程与 300 帧三维源视频接入经验（`experiments/TerrainFoundation10/visualization/remotion/`）。
- **已有证据**：`BridgeFoundation01/package.json` Remotion 4 依赖与渲染脚本；`renders/BRIDGE01_bridge_foundation_lesson.mp4`；Stage35 `STAGE35_ARCHIVE_MANIFEST.md` 产物表、`wp06_render_report.json`、`stage35_lesson_full_45s.mp4`（SHA256 `cb90f6b6…`）。
- **尚存缺口**：桥梁 Stage25 内容未进 Remotion；无分镜脚本、字幕规范、音画对位、转场、镜头衔接、多分辨率输出（ProRes/透明通道/多语言）；无 1920×1080 桥梁成片。
- **是否适合纳入 Stage36**：**是，Stage36 最终交付环节**（45–60 s 成片：结构总览→构件与装配→施工阶段→环境镜头→数据/验证章节）。
- **是否需独立阶段**：持续深入（Stage37～41 的成片交付标准）。

### D10 多工具之间的数据交换和一致性验证
- **当前掌握程度**：桥梁域弱；方法可借鉴。
- **已有证据**：桥梁已有 `stage25_model_dump.json` → Blender 构建（对象数/几何/层次验证）→ Three.js 浏览器 QA，三者分别有检查报告；无 Blender↔Three.js↔源数据的逐元素坐标/包围盒/动画关键帧对照。Stage35 有成熟方法：六适配器契约、跨引擎逐元素 127/127、位置篡改负向测试、300 帧有效性检查（`experiments/TerrainFoundation10/STAGE35_FIX01_FIX_B_ELEMENTWISE.md`、`STAGE35_FIX01_FIX_C_CAMERA.md`、`STAGE35_ARCHIVE_REPORT.md`）。
- **尚存缺口**：桥梁无统一跨引擎 scene 契约；无 mm↔m/坐标系换算单一真源；无逐元素（构件 ID→位置/尺寸/关键帧）对照；无负向篡改测试；无 Blender 与 Three.js 画面相似但数值不一致的防伪检查。
- **是否适合纳入 Stage36**：**是，Stage36 核心质量门**——建立 `bridge-visualization-v1` 契约，对选定案例做 dump/model→Blender→Three.js→Remotion 数据链对照与负向测试。
- **是否需独立阶段**：否（作为持续工程纪律延续到后续阶段）。

## 3. 差距归因与 Stage36 取舍

1. **不重开桥梁基础课**：D1～D4、D6、D8 已有实质资产与证据，Stage36 不应重复开发 BRDG-01～14 模型；Stage36 缺口集中在 D7（Blender/Cycles 质感与镜头）、D9（Remotion 成片）、D10（跨引擎一致性），以及 D5（受力可视化必须限定为定性且不得编造）。
2. **Stage24/25 状态问题是 Stage36 的硬性启动门槛**：五项门槛逐项状态以 GATE D §3.1 状态矩阵为准——门槛 1–3 为 `NOT_MET`（Stage24 为 `REVIEW_STATUS_UNVERIFIED`，尚未由独立审核明确；Stage25 仍待独立审核、尚无正式归档分支与归档提交）；门槛 4 为 `MET_FOR_CURRENT_AUDIT / REVALIDATE_BEFORE_STAGE36`（本轮审计未修改受保护内容，但不代表未来 Stage36 开发保护结果，启动前及开发结束后仍须复核）；门槛 5 为 `PARTIALLY_MET`（已有候选资产、分支和部分 SHA 信息，尚未形成最终完整资产来源清单，候选资产信息不等同于最终批准的资产清单）。五项未全部达到要求，Stage36 当前不得启动；五项全部达到要求后仍须用户明确授权与独立任务书确认，不自动启动。在上述条件满足前，本 GATE C 的能力分析只用于候选规划，Stage36 只能保持候选方案，不得创建开发分支或启动技术开发。
3. **Cycles 能力不能夸大**：现有能力只证明“2 张静帧可渲染”，Stage36 需从静帧→短序列→镜头级逐步验证，并记录耗时/硬件/采样/降级路径；全片 Cycles 不是主流程阻塞项。
4. **受力表达边界**：Stage36 若展示“荷载传递方向”，只能基于构件连接关系作定性示意并显式标注“非力学计算结果”，不得输出力值、应力云图或真实桥梁结论。

## 4. GATE C 结论

- 10 项审计域（D1～D10）中，桥梁结构/几何/装配/施工/Three.js 基础较扎实；**Blender 材质灯光与 Cycles、Remotion 成片、跨引擎同源一致性是三大主缺口**；受力/荷载数值能力缺失且本阶段不应硬补。
- 若五项硬性门槛后续全部达到要求并获用户明确授权与独立任务书确认，Stage36 应定位为“**既有桥梁模型的工程级三维表现与成片管线学习**”，而非“桥梁基础重建”或“结构力学计算”；教学案例所需结构依据来自既有 Stage23～25 文档与构件关系表，足以支撑空间关系/构件细节/施工顺序/镜头/渲染训练，但不足以支撑任何定量受力结论。在门槛满足前，Stage36 仅为候选方案。
- 其余缺口（真实施工仿真、索力/找形、有限元、IFC、精细节点）需要后续独立阶段或工程进阶，不纳入 Stage36。

## 5. 证据清单

| 证据 | 路径 |
|---|---|
| Stage23 归档证据 | `experiments/BridgeFoundation01/validation/archive_consistency_report.json`、`STAGE23_REPORT.md`、`renders/BRIDGE01_bridge_foundation_lesson.mp4` |
| Stage24 报告/验证 | `experiments/BridgeFoundation01/STAGE24_REPORT.md`、`validation/stage24_*.json` |
| Stage25 报告/验证 | `experiments/BridgeFoundation01/STAGE25_REPORT.md`、`STAGE25_GAPS.md`、`validation/stage25_model_structure_checks.json`、`stage25_extra_tests.json`、`stage25_browser_qa_report.json`、`stage25_blender_geometry_report.json`、`stage25_video_report.json`、`stage25_document_check_report.json` |
| Stage25 文档/代码 | `lessons/BRDG-09～14_*.md`、`knowledge/stage25/*`、`GENERIC_MODULES_INDEX.md`、`config/stage25_params.js`、`src/core/stage25/*`、`src/scenes/stage25*` |
| Stage35 可迁移方法 | `experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md`、`STAGE35_FIX01_FIX_B_ELEMENTWISE.md`、`STAGE35_FIX01_FIX_C_CAMERA.md`、`outputs/wp07/verification_report.json` |
| 全局状态 | `00_Overview/GAPS.md`、`00_Overview/INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` |