# Stage36 候选课程方案（GATE D）

> 任务：`TASK-POST-STAGE35-ROADMAP-AUDIT` ｜ 审计日期：2026-12-20 ｜ 性质：**候选方案，不启动开发、不创建开发分支、不修改任何既有文件/GAP**
> 规划基线：`archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`
> 建议分支名：`learning/bridge-production-01`（备选 `learning/bridge-foundation-04`）；建议实验目录：`experiments/BridgeProduction01/`（新增目录，只读引用 `experiments/BridgeFoundation01/`）

## 1. 阶段名称与定位

- **名称**：Stage36 / BRDG-PROD-01「桥梁工程三维表现、Cycles 渲染与 Remotion 成片」
- **定位**：桥梁工程展示与影视化交付的**综合表现/渲染/成片阶段**，不是桥梁基础重学，不是结构力学求解阶段，不是 Stage25 的重做或返工。
- **与既有成果的关系**：只读消费 Stage23（已归档）与 Stage24/25（开发完成/待审核状态见审计 §5）的模型、关系与时间轴数据；不修改 `experiments/BridgeFoundation01/` 任何文件、不改变 BRDG-01～14 课程与 GAP 状态。
- **建议统一案例**：**一座跨平原河流的三跨连续梁桥**（以 Stage25 `CMP` 综合场景 221 构件 / 125 关系为母体，按模块引用同源 `DECK`、`ASM`、`CONB`、`ANIM`、`ENVP` 资产）。选择理由：
  1. 同一桥梁同时具备结构主体、桥面系、装配关系、施工阶段、环境与动画时间轴，可贯穿“构件→装配→施工→环境→成片”；
  2. 结构空间关系与构件细节（纵梁/横梁/桥面板/铺装/防水/护栏/支座/墩台/桩基）在既有课程与模型中有明确依据；
  3. 有既有 `stage25_model_dump.json` 与 Three.js 场景作为只读输入，不凭空造桥；
  4. 镜头运动、材质灯光、Cycles 渲染质量可在同一场景上逐步加码。
- **结构依据边界**：镜头脚本中的结构解释仅引用既有关联关系与教研文档；若出现“传力路径”，仅允许基于构件连接关系做**定性示意**并标注“非力学计算、非工程依据”，禁止编造任何载荷、索力、应力、挠度数值或真实桥梁结论。

## 2. 学习目标

1. 能把桥梁参数化模型资产（mm、Z 向上）转换为跨引擎一致的“可渲染场景契约”，并在 Blender、Three.js、Remotion 间保持同源、可核对。
2. 能在 Blender 中完成桥梁场景的材质、灯光、相机与构图，理解混凝土/钢/沥青/水/地形的教学级 PBR 表达边界。
3. 能用 Cycles 实际渲染静帧与短序列，记录硬件、采样、降噪、耗时与失败降级，不把静帧能力夸大为完整动画序列能力。
4. 能在 Three.js 中加载同一契约，完成交互检查与离线镜头帧捕获，并用运行时回读与数据源逐元素对照。
5. 能用 Remotion 编排 45–60 s、1920×1080、30 fps 的桥梁工程短片，含分镜、字幕、章节、三维镜头与二维信息图的衔接。
6. 能建立可复现的自动化验证 + 人工视觉验收体系，并在报告中准确区分已验证/未验证/GAP。

## 3. 前置知识与依赖

- **必须**：Stage35 已归档基线可访问；Stage23（BRDG-01～04）归档文档可读；Stage25 资产只读可读（`config/stage25_params.js`、`assets/stage25_model_dump.json`、`src/core/stage25/*`）；具备 Node.js、Blender 4.5.10 LTS、Chrome/Playwright 或仓库现有 CDP QA 工具、Remotion 4 运行环境。
- **建议前置澄清（非永久阻塞，但须在 Stage36 启动计划中处理）**：Stage24（BRDG-05～08）与 Stage25（BRDG-09～14）的审核/归档状态由独立审核确认（见 `BRDG_09_14_EXISTING_ASSET_AND_PROGRESS_AUDIT.md` §5）；在确认前，Stage36 不得宣称使用“已归档 Stage25 资产”，应在文档中写明“只读引用开发期成果，审核状态另计”。
- **只读保护**：`experiments/BridgeFoundation01/`、`experiments/TerrainFoundation10/`、`archive/stage35-ero-07`、`main`、Stage26～35 与 Stage28 文档均不得修改；全局 GAP-001～224 不得改动。
- **不要求**：结构力学/FEM、真实规范验算、IFC、索找形、真实施工仿真。

## 4. 学习成果与验收标准

### 4.1 学习成果（可交付物）
- `experiments/BridgeProduction01/` 下：场景清单/契约（`schema/bridge-visualization-v1`）、源数据哈希台账、Blender 场景脚本 + `.blend`、Cycles 静帧 ≥3 张 + 短序列（≥36 帧）、Three.js 查看器与离线帧、Remotion 工程与最终成片 45–60 s、自动化验证 JSON、日志、视觉验收记录、阶段报告与 GAP 说明。

### 4.2 量化验收门槛（建议，供 Stage36 任务书确认）
| 门 | 验收标准（须真实执行并写报告） |
|---|---|
| A 基线/保护 | 新分支基于约定基线；`git diff` 仅新增 `experiments/BridgeProduction01/` 与必要的阶段文档；对 `experiments/BridgeFoundation01/`、`experiments/TerrainFoundation10/`、`main`、既有归档的修改为 0；GAP 表行 0 改动 |
| B 契约与同源 | `bridge-visualization-v1` schema 可执行校验；契约测试 ≥20 项正/负向全 PASS；场景清单中的构件数/ID/关系与源数据子集逐项一致；源数据与产物哈希记录在册 |
| C Blender | 脚本从清单构建场景可复现；对象数 = 清单构件数；几何失败 0；包围盒最大误差 ≤1 mm；至少 3 类材质（混凝土/钢/沥青或水/地形）与灯光可渲染；`.blend` 可重新打开核验 |
| D Cycles | 静帧 ≥3 张（≥1280×720，非空、非纯色、含材质灯光与阴影）；短序列 ≥36 帧（1280×720，3 s 左右）；日志含设备/版本/采样/降噪/每帧耗时；若超出时间预算，允许降采样或减少帧数并以 GAP 披露，**不得**用 Three.js 截图冒充 Cycles 输出；完整 45 s Cycles 成片不作为验收硬门槛 |
| E Three.js | 同一清单加载；无头浏览器 QA ≥30 项全 PASS、页面异常 0；运行时回读全部场景构件位置/包围盒与清单一致（容差 ≤1 mm，并记录最大误差）；离线镜头捕获 ≥150 帧有效帧（非空帧比例 100%），帧率/分辨率记录在报告 |
| F Remotion | 成片 45–60 s、1920×1080、30 fps、H.264；帧数=时长×30 精确；抽检 ≥8 个时间点静帧非空且字幕可读；含至少 6 章节（见 §5 M5）；无占位/黑帧；成片与工程产物 SHA256 记录 |
| G 跨引擎一致性 | 至少 3 个代表性机位/帧：按构件 ID 对照清单 ↔ Blender ↔ Three.js 的坐标/包围盒（至少覆盖 ≥60 个关键构件或全部在镜构件）；对清单坐标/尺寸做负向篡改，验证检查器能报错；仅“画面相似”不作为数值一致的证据；Blender 与 Three.js 相机换算关系有文档 |
| H 人工视觉验收 | 评分表 6 项（结构空间关系可读、构件细节、材质灯光、镜头构图与运动、字幕信息清晰、真实性标注可见），每项 0–5 分且 **0 项阻断级问题**；记录审查截图路径与结论 |
| I 真实性 | 阶段标签沿用 `STRUCTURE_VALIDATED` / `KINEMATICS_VALIDATED` + 表现层标签；全库检索确认无 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 声称；Cycles 渲染只证明视觉输出；定性示意图必须标注非力学计算 |
| J 文档与停止 | 阶段报告、GAP 清单、验证报告、资产清单完整；新 GAP 全部 OPEN；完成后停止等待独立审核，不自动进入 Stage37 |

## 5. 课程模块与顺序（6 个模块，一个案例贯穿）

| 顺序 | 模块 | 核心内容 | 主要产出 |
|---|---|---|---|
| M0/S36-01 | 基线、只读资产盘点与同源契约 | 核对归档基线；盘点 BRDG-01～14 可用资产与只读边界；定义 `bridge-visualization-v1` 场景清单（构件 ID/层级/关系/坐标 mm→m 单一换算源/材质分组/相机/时间轴引用）；从 CMP/ENVP 抽取统一案例子集并记录哈希 | schema、契约测试、场景清单、只读保护报告 |
| M1/S36-02 | Blender 场景重建、材质与灯光 | 从清单以脚本生成/整理场景；材质分类（混凝土、钢、沥青、防水、水、地形/植被）；太阳/环境光/区域补光；4 类机位（总览、梁端/支座细节、施工侧视、俯视/剖面）；不含 Cycles 渲染 | Blender 构建脚本、`.blend`、几何检查报告、材质/灯光测试图 |
| M2/S36-03 | Cycles 静帧与短序列渲染 | 采样/降噪/色彩管理（沿用 Stage35 已验证的 GTX 1060 6GB + CUDA 配置并记录实测）；先 3 张静帧（总览、细节、施工阶段），再 3–5 s 短序列；记录每帧耗时/显存/失败降级；明确“静帧 ≠ 完整动画序列” | Cycles 静帧 ≥3、短序列 ≥36 帧、渲染日志与性能记录、降级说明 |
| M3/S36-04 | Three.js 同源浏览与离线镜头捕获 | 同一清单驱动 Three.js 查看器：图层显隐、装配/施工阶段、时间轴播放、镜头独立控制；无头 QA 与运行时回读对照；捕获统一案例的离线镜头（≥150 帧）用于 Remotion | 查看器/场景脚本、QA 报告、回读对照报告、离线帧与报告 |
| M4/S36-05 | Remotion 分镜、字幕与成片 | 6 章节：①桥梁与场地总览（结构体系说明）②构件与空间关系（纵梁/桥面板/铺装/防水/护栏/支座）③装配与空间组织（ASM 层级/关键节点）④施工阶段（CONB 程序化演示，标注非真实仿真）⑤环境与镜头运动（道路/河流/地形）⑥数据、验证与真实性边界；字幕/镜头清单/时间轴；二维图文与三维镜头衔接；导出成片 | Remotion 工程、分镜表、字幕稿、45–60 s 成片、渲染报告 |
| M5/S36-06 | 跨引擎一致性、综合回归与验收 | 三向逐元素抽样对照（≥60 构件）、负向篡改、帧有效性、视觉验收评分、保护 diff、GAP 登记、文档与最终交付 | 一致性报告、负向测试报告、视觉验收记录、阶段报告/GAP/清单 |

**顺序理由**：先锁契约与只读边界（M0），再让 Blender 渲染与 Three.js 运行时并行服务于同一案例（M1–M3），Remotion 最后编排（M4），一致性/验收贯穿并在末尾收口（M5）。Cycles 短序列可与 Three.js/Remotion 主流程并行，不阻塞成片交付。

## 6. 各工具分工（Stage36 内）

| 工具 | 负责 | 不负责 |
|---|---|---|
| 源数据/清单（Node.js） | 单一真源：构件 ID、关系、mm 坐标、材质分组、时间轴与相机参数；契约校验与哈希 | 不做受力计算、不改写 Stage25 模型 |
| Blender 4.5.10 LTS（建模/材质/灯光/相机） | 从清单重建场景、材质与灯光、构图、`.blend` 资产；几何/包围盒自检 | 不作为结构真值；不替代 Three.js 交互运行时 |
| Cycles（GPU CUDA，GTX 1060 6GB） | 静帧与短序列高质量渲染：材质、阴影、反射、景深；记录性能与降级 | 不承担全片所有镜头（非阻塞）；不证明物理正确 |
| Three.js（WebGL/WebGL2） | 同源场景加载、交互检查、运行时回读、离线逐帧镜头捕获 | 不承担高保真离线渲染主质量；不独立维护另一套几何 |
| Remotion 4 | 分镜、时间轴、字幕、章节转场、二维信息图 + 三维镜头合成、最终 MP4 | 不生成结构数据；不把三维镜头实时录制冒充（如使用离线帧须明确说明） |

## 7. 预计产生的 GAP 与管理方式

- **管理原则**：只在 Stage36 正式启动并实际验证后，按当时全局最大编号 +1 登记；不关闭、不合并、不重编号 GAP-001～224；所有新 GAP 初始一律 OPEN；不把局限性写成已解决。
- **预留候选（编号仅为建议，不在本审计中登记）**：
  1. `GAP-225`（建议）Cycles 仅静帧 + 短序列，未完成全片/长序列渲染与跨设备性能基准；
  2. `GAP-226`（建议）材质/贴图为教学级程序化材质，无实拍纹理/扫描资产与物理测量参数；
  3. `GAP-227`（建议）跨引擎逐元素一致性为抽样（若干机位/构件），非全场景每帧全构件对照；
  4. `GAP-228`（建议）施工阶段仍为程序化运动学演示，非真实施工仿真/工艺（与 GAP-174 区分：本条针对 Stage36 成片表达）；
  5. `GAP-229`（建议）任何荷载/传力示意仅定性关系图，无结构计算与工程依据（与既有 GAP-168/174 关联但不替代）；
  6. `GAP-230`（建议）Remotion 配音/音乐/音效版权与多语言字幕/ProRes 母版未纳入本阶段；
  7. `GAP-231`（建议）上游 Stage24/25 审核/归档状态未闭合，Stage36 只读引用开发期资产。
- 若某验证项实际全部完成且证据充分，也**不得**在本轮关闭任何既有 GAP；新 GAP 的关闭须另行走独立审核与关闭条件。

## 8. 限制与不宣称声明（写入 Stage36 课程与报告）

- 不宣称 `PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`；不宣称受力、承载力、抗震、抗风、疲劳、稳定、索力/找形、施工安全或规范符合性。
- 不把 Cycles 渲染成功、画面精美、Three.js 与 Blender 画面相似等同于数据一致或物理正确；一致性必须有数值/结构检查证据。
- 不把 Cycles 2 张静帧的历史能力等同于完整动画序列渲染能力；Stage36 的短序列产出只证明有限范围的序列渲染。
- 不把 Stage25 课程自测或本阶段验收表述为独立审核/正式归档；不修改 Stage23～25 历史状态。
- 不编造真实桥梁受力结果；示例桥梁为教学案例，参数与结构依据来自既有 Stages 文档。

## 9. 风险与应对

| 风险 | 应对 |
|---|---|
| Cycles 在 GTX 1060 6GB 上耗时超预算 | 先 1280×720/32–48 samples/OIDN 静帧测时；短序列可降至 24–36 帧或 12 fps 采样并由 Remotion 补间；记录实测与降级 GAP，不阻塞成片 |
| Stage24/25 状态未审核导致资产不可引用 | 在任务书与报告中明示“只读引用开发期成果”；必要时先执行独立审核/归档确认（不计入 Stage36 开发） |
| 跨引擎坐标系/单位错误 | 单一换算 Source（mm→m），所有引擎从同一清单读取；加入负向篡改检查与逐元素对照 |
| 案例范围过大 | 限定 CMP 子集 + 同源引用，不新造桥型、不重做 1594 构件全量场景的逐帧 Cycles |
| 文档与历史状态混乱 | 禁止改写既有归档文件；新目录自包含；开始与结束都核对保护 diff 与 GAP 行不变 |
| 视觉审查主观 | 预定义 6 项评分表与阻断条件；记录每项截图与评分人/日期 |

## 10. 开发基线与分支命名建议

- **基线**：`archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`（保证包含 Stage35 归档文档与 Stage23～25 资产；不基于旧 `main`）。
- **分支**：`learning/bridge-production-01`（推荐，语义清晰：桥梁表现/成片第一期）；若需延续领域编号，可用 `learning/bridge-foundation-04`。
- **目录**：`experiments/BridgeProduction01/`（新增；只读引用 `experiments/BridgeFoundation01/` 与 `experiments/TerrainFoundation10/` 的资产路径与哈希）。
- **提交与停止**：完成后提交、推送、核验远程 HEAD、输出交付报告并停止，等待 ChatGPT 独立审核；不自动进入 Stage37。

## 11. 证据与依据

| 判断 | 依据 |
|---|---|
| 案例来源与构件规模 | `experiments/BridgeFoundation01/STAGE25_REPORT.md` §4–5；`validation/stage25_model_structure_checks.json`；`assets/stage25_model_dump.json` |
| Blender/Three.js/Remotion 现状 | `STAGE25_REPORT.md` §7；`knowledge/stage25/BRDG-13_桥梁结构展示动画.md`；`experiments/BridgeFoundation01/package.json`；`validation/stage25_browser_qa_report.json`、`stage25_blender_geometry_report.json`、`stage25_video_report.json` |
| Cycles 经验边界 | `experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md`；`00_Overview/GAPS.md` GAP-221；`STAGE35_TEST_REPORT.md` |
| 跨引擎方法 | `STAGE35_FIX01_FIX_B_ELEMENTWISE.md`、`STAGE35_FIX01_FIX_C_CAMERA.md`、`outputs/wp07/verification_report.json` |
| GAP 边界 | `experiments/BridgeFoundation01/STAGE25_GAPS.md`、`STAGE24_GAPS.md`；`00_Overview/GAPS.md` |