# BridgeFoundation01 · 桥梁基础主线（Stage 23 归档 + Stage 24 开发完成待独立审核 + Stage 25 两轮独立审核完成已正式归档）

> **当前阶段入口（2026-12-20，Stage 25 正式归档任务更新；历史开发/归档导航保留于下文）**：仓库 `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`。
> **Stage 25（BRDG-09～14）**：原开发分支 `learning/bridge-foundation-03`（`03b745f1b84bd53221c5451332bc27abe4ed5219`），修复提交 `c6724800350ec4b1cc909396a5e24240e6b4f1e6`。第一轮独立审核结论 `INDEPENDENT_REVIEW_FAILED`（仅 Stage 24 历史状态声明冲突）；修复后第二轮独立审核结论 **`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**（审核分支 `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43`）。当前**已正式归档**（归档分支 `archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`）。第一轮审核报告：`experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md`；修复报告：`experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md`；第二轮独立审核报告：`experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md`；正式归档报告：`experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md`。
> **Stage 24（BRDG-05～08）**：开发完成于分支 `learning/bridge-foundation-02`（`7af74da443627712e10b94d992b08f886a38a01f`）；审核状态 **`REVIEW_STATUS_UNVERIFIED`**——独立审核状态尚未核实，等待正式独立审核，**尚未正式归档**。状态核实依据：`experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md`（分支 `audit/stage24-status-verification-01` @ `91135816a9c46475521b7c9d4c33eec468550478`）。状态核实任务完成不等于 Stage 24 技术审核通过，不得写成“独立审核通过”。
>
> **Stage 24 课程与资产入口（历史开发成果，当前审核状态见顶部）**：开发分支 `learning/bridge-foundation-02`（从 Stage 23 最终审核 HEAD `5429362daebf063a882e64a8dc5763cfd698e835` 创建）。真实性等级 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达 PHYSICS/ENGINEERING）。四门课程：`lessons/BRDG-05_CABLE_STAYED_BRIDGE.md`、`BRDG-06_SUSPENSION_BRIDGE.md`、`BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md`、`BRDG-08_BRIDGE_COMPONENT_MODELING.md`；知识索引 `knowledge/stage24/README.md`；阶段报告 `STAGE24_REPORT.md`；GAP 清单 `STAGE24_GAPS.md`（新增 GAP-166～173 全部 OPEN；历史 GAP-157～165、GAP-123～156、GAP-114 保持 OPEN）。统一 Three.js 入口 `src/scenes/stage24.html`（`window.BRIDGE24`）；模型 dump `assets/stage24_model_dump.json`（5 场景 537 构件）；Blender 资产 `assets/BRIDGE01_stage24_library.blend`（5 collection 537 对象）；图纸 `drawings/stage24/`（17 SVG）；截图 `renders/stage24/views/`（16 张）；短验证预览 `renders/stage24/stage24_validation_preview.mp4`（28.77 s 截图蒙太奇，非施工动画）；验证结果 `validation/stage24_*.json`。
>
> **Stage 23 归档记录（保持正式归档）**：分支 `learning/bridge-foundation-01`，上游建筑基础归档基线 `caec301e747959042ecdb8e9ccc5442291e95637`；实验目录 `experiments/BridgeFoundation01/`。阶段状态：**正式归档 / 已通过独立审核**（归档日期：2026-12-16；审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`；本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`；本阶段已正式归档）。真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。本阶段只做桥梁基础学习、参数化几何/关系建模、图纸/场景/动画表达与验证，不做承载力/抗震/抗风/疲劳/稳定/预应力/规范符合性计算或结论。

## 0A. Stage 24 导航与验证入口

- **四门课程入口**：`lessons/BRDG-05_CABLE_STAYED_BRIDGE.md`（斜拉桥）、`lessons/BRDG-06_SUSPENSION_BRIDGE.md`（悬索桥）、`lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md`（桥墩/桥台/支座/基础）、`lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md`（统一构件库）；专题知识见 `knowledge/stage24/README.md`。
- **统一模型入口**：`src/core/stage24/model24.js`（`SCENE_IDS = CS/CSH/SB/SUB/LIB`）；五个场景 standard/wide 哈希：CS `7dfc3804`/`a7191fa4`、CSH `a224820d`/`096f3015`、SB `d9fa9381`/`1101ee0f`、SUB `18eaed87`/`3320c10e`、LIB `a796dad9`/`d99efe7b`；合计 537 构件。
- **展示与资产**：`src/scenes/stage24.html` + `stage24_scene.js`（切换场景/变体/覆盖参数/图层显隐/单件隐藏/拆解/恢复/查询）；`assets/BRIDGE01_stage24_library.blend`；`drawings/stage24/` 17 SVG；`renders/stage24/views/` 16 截图；`renders/stage24/stage24_validation_preview.mp4`。
- **Stage 24 验证结果（以 `validation/stage24_*.json` 为准）**：模型结构检查 480 总项 **PASS 260 / FAIL 0 / NOT_APPLICABLE 220**（allOk=true）；Node **58/58**；负向 **48/48**；参数变体 **29/29**；哈希 **8/8**；SVG **17 文件 / 22 检查 PASS**；Blender **5 collection / 537 对象 / 16 检查 PASS**；浏览器 QA **52/52 + 16 截图**；短验证视频 `ok=true`（28.77 s / 1280×720 / 30 fps / H.264，截图蒙太奇）；文档与证据一致性检查见 `validation/stage24_document_check_report.json`。
- **Stage 24 复现命令（在 `experiments/BridgeFoundation01` 下执行）**：

```powershell
node tests/stage24_export_model_dump.mjs
node tests/stage24_run_model_checks.mjs
node tests/stage24_node_tests.mjs
node tests/stage24_negative_tests.mjs
node tests/stage24_variant_tests.mjs
node tests/stage24_hash_tests.mjs
node tests/stage24_generate_drawings.mjs
node tests/stage24_check_drawings.mjs
node tests/stage24_capture_scene.mjs
node tests/stage24_make_preview_video.mjs
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup --python tests\stage24_blender_check.py --python-exit-code 1
node tests/stage24_check_documents.mjs
```

> 注（历史开发边界记录）：Stage 24 开发完成时曾要求“完成后停止，不启动 Stage 25”；Stage 25 后续已由独立开发任务在 `learning/bridge-foundation-03` 完成开发，当前状态见文首。Stage 24 新增 GAP-166～173 全部保持 OPEN；历史 GAP-157～165、GAP-123～156、GAP-114 保持 OPEN；不得宣称承载力/抗震/抗风/疲劳/稳定/支座力学/地基承载力/规范符合性验算通过。

## 0. 正式归档与导航入口

- **归档结论**：Stage 23（BRDG-01～04，桥梁基础第一阶段）已通过独立技术审核并**正式归档**（阶段状态：**正式归档 / 已通过独立审核**；审核日期：2026-12-16；审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`；本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`）。
- **四门课程入口（学习顺序）**：
  1. `lessons/BRDG-01.md`（`experiments/BridgeFoundation01/lessons/BRDG-01.md`）：桥梁类型与基本组成 → 先建立六类桥型分类、通用构件字典与命名规范。
  2. `experiments/BridgeFoundation01/lessons/BRDG-02.md`：桥梁总体布置与孔径 → 再学习桥位、跨径布置、横断面、引道与标高关系。
  3. `experiments/BridgeFoundation01/lessons/BRDG-03.md`：梁桥 → 学习简支梁、连续梁、T 梁、箱梁、空心板五类内容与支座关系。
  4. `experiments/BridgeFoundation01/lessons/BRDG-04.md`：拱桥 → 学习主拱圈、拱轴线、矢跨比、实腹式/空腹式与拱上构造。
  - 术语表：`experiments/BridgeFoundation01/lessons/GLOSSARY.md`；知识文档：`experiments/BridgeFoundation01/knowledge/01_bridge_principles_and_composition.md` ～ `experiments/BridgeFoundation01/knowledge/08_parameters_sources_and_assumptions.md`。
- **五个桥梁模型入口**：
  - S 简支 T 梁桥：`experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.S`），交互查看 `experiments/BridgeFoundation01/src/scenes/index.html`，构件导出 `experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`。
  - C 连续箱梁桥：`experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.C`），交互视图 `experiments/BridgeFoundation01/src/scenes/index.html`，Blender 集合 `experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`。
  - H 空心板梁桥：`experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.H`），交互视图 `experiments/BridgeFoundation01/src/scenes/compare.html`，Blender 集合 `experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`。
  - A 实腹式拱桥：`experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.A`），交互视图 `experiments/BridgeFoundation01/src/scenes/index.html`，Blender 集合 `experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`。
  - P 空腹式拱桥：`experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.P`），交互视图 `experiments/BridgeFoundation01/src/scenes/compare.html`，Blender 集合 `experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`。
  - 统一对照：`experiments/BridgeFoundation01/src/scenes/compare.html`；模型生成源：`experiments/BridgeFoundation01/src/core/model.js`；唯一参数源：`experiments/BridgeFoundation01/config/bridge_params.js`。
- **如何查看测试结果、日志与渲染资产**：
  - 完整归档报告：`experiments/BridgeFoundation01/STAGE23_REPORT.md`（§12 正式归档记录与逐项证据索引）。
  - 验证报告：`experiments/BridgeFoundation01/validation/model_structure_checks.json`、`experiments/BridgeFoundation01/validation/node_test_results.json`、`experiments/BridgeFoundation01/validation/negative_test_results.json`、`experiments/BridgeFoundation01/validation/variant_test_results.json`、`experiments/BridgeFoundation01/validation/hash_test_results.json`、`experiments/BridgeFoundation01/validation/document_path_report.json`、`experiments/BridgeFoundation01/validation/archive_consistency_report.json`、`experiments/BridgeFoundation01/validation/render_manifest.json`。
  - 执行日志：`experiments/BridgeFoundation01/logs/node_tests.log`、`experiments/BridgeFoundation01/logs/negative_tests.log`、`experiments/BridgeFoundation01/logs/variant_tests.log`、`experiments/BridgeFoundation01/logs/hash_tests.log`、`experiments/BridgeFoundation01/logs/model_checks.log`、`experiments/BridgeFoundation01/logs/document_path_check.log`、`experiments/BridgeFoundation01/logs/archive_consistency.log`。
  - 渲染与表达资产：`experiments/BridgeFoundation01/renders/BRIDGE01_bridge_foundation_lesson.mp4`（12 秒教学动画）；`experiments/BridgeFoundation01/renders/keyframes/`（13 张关键帧）；`experiments/BridgeFoundation01/renders/video_frames/`（18 张采样帧）；`experiments/BridgeFoundation01/renders/views/`（6 张浏览器截图）；`experiments/BridgeFoundation01/drawings/`（21 张 SVG 图纸）。
- **真实性等级与未验证内容**：当前真实性等级 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED；未做桥梁承载力/抗震/抗风/疲劳/稳定/预应力/材料本构/施工安全/规范符合性验算。GAP-157～165 与历史 GAP-123～156 全部保持 OPEN，详见 `00_Overview/GAPS.md` 与 `experiments/BridgeFoundation01/STAGE23_REPORT.md` §12.5。
- **后续阶段（Stage 23 归档时的历史记录）**：当时 Stage 24（BRDG-05～08）、Stage 25（BRDG-09～14）均待开展；当前实际状态见文首（Stage 24 开发完成、`REVIEW_STATUS_UNVERIFIED`；Stage 25 两轮独立审核完成、已正式归档）。本归档记录不改变 Stage 23 正式归档结论。

## 1. 交付内容

- 四课与术语表：`lessons/BRDG-01.md`～`BRDG-04.md`、`lessons/GLOSSARY.md`。
- 八份知识文档：`knowledge/01_bridge_principles_and_composition.md`～`08_parameters_sources_and_assumptions.md`（桥梁原理与组成、构件字典与命名、分类判别、总体布置、梁桥建模、拱桥建模、验证与真实性边界、参数来源与教学假设）。
- 唯一参数源：`config/bridge_params.js`（5 场景 S/C/H/A/P、standard/wide 两变体、14 个 BRDG 模块及 Stage 23/24/25 映射、六类桥型分类表、教学假设声明）。
- 核心代码：`src/core/layout.js`（BRDG-02 总体布置生成器）、`src/core/arch_axis.js`（BRDG-04 拱轴线生成器，支持 circle/parabola/catenary）、`src/core/classifier.js`（BRDG-01 六类桥型判别与构件四分法）、`src/core/model.js`（五场景独立参数化模型 + 确定性哈希）、`src/core/simulation.js`（逐构件装配状态与旋转拱段生长）、`src/validation/checks.js`（通用/LAYOUT/BEAM/S/C/H/ARCH/AS/P/D 检查，PASS/FAIL/NOT_APPLICABLE 三分类）。
- 五类独立桥梁场景：
  - S 简支 T 梁桥（4 片 T 梁 + 8 支座）
  - C 连续箱梁桥（两跨 18000 + 22000，中墩/盖梁/基础 + 6 支座）
  - H 空心板梁桥（6 块空心板 + 5 道湿接缝 + 6 个 void 记录）
  - A 实腹式拱桥（圆弧拱轴，2 片拱肋 × 16 旋转拱段 + 8 块实腹填充）
  - P 空腹式拱桥（抛物线拱轴，2 片拱肋 × 20 旋转拱段 + 16 根立柱 + 8 道横向联系 + 16 段腹拱）
- 图纸：`drawings/` 21 张 SVG（S/C/H/A/P 各 plan/elevation/section 共 15 张 + `drawings/type_*.svg` 6 张）。
- 资产：`assets/model_dump.json`、`assets/BRIDGE01_bridge_library.blend`（5 场景 262 对象）。
- 交互场景：`src/scenes/index.html` + `scene.js`（Three.js）+ `compare.html` 统一对照视图；浏览器截图 6 张于 `renders/views/`。
- 教学动画：`renders/BRIDGE01_bridge_foundation_lesson.mp4`（12.0 s / 360 帧 / 30fps / 1280×720 / H.264），固定相机真实构件装配；关键帧 `renders/keyframes/` 13 张，采样帧 `renders/video_frames/` 18 张。
- 验证与日志：`validation/*.json`、`logs/*.log`（真实执行日志）。
- 文档：`README.md`、`CONVENTIONS.md`、`STAGE23_REPORT.md`、`tests/README.md`。
- 新分支说明：`learning/architecture-foundation-07` 保持 ARCH-19 归档结果不变；Stage 23 在新分支 `learning/bridge-foundation-01` 开发，`main` 未修改。

## 2. 五场景与参数变体

| 场景 | 内容 | standard 构件/关系/洞口 | standard hash | wide hash |
|------|------|--------------------------|---------------|-----------|
| S | 简支 T 梁桥 | 33 / 30 / 0 | `e89a586d` | `a4705e52` |
| C | 连续箱梁桥 | 35 / 35 / 0 | `48530166` | `2e804027` |
| H | 空心板梁桥 | 40 / 52 / 6 | `306aaa89` | `4abcccbf` |
| A | 实腹式拱桥 | 57 / 64 / 0 | `b69145e7` | `2a91f500` |
| P | 空腹式拱桥 | 97 / 116 / 0 | `cefc40a3` | `405b7092` |

wide 变体保持构件/关系/洞口数量和截面厚度不变，改变桥宽与横断面分带；两变体均通过同一套检查且哈希不同。全部参数均为教学假设（GAP-158）。

## 3. 复现命令（在 `experiments/BridgeFoundation01` 下执行）

```powershell
node tests/export_model_dump.mjs
node tests/run_model_checks.mjs
node tests/node_tests.mjs
node tests/negative_tests.mjs
node tests/hash_tests.mjs
node tests/variant_tests.mjs
node tests/generate_drawings.mjs
node tests/check_drawings.mjs
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests/blender_build_check.py
node tests/browser_harness.mjs
node tests/capture_scene.mjs
npx remotion render src/remotion/index.tsx BridgeFoundationLesson renders/BRIDGE01_bridge_foundation_lesson.mp4 --browser-executable="C:\Program Files\Google\Chrome\Application\chrome.exe" --codec=h264 --crf=18 --concurrency=1
node tests/check_video.mjs
node tests/run_archive_verification.mjs
```

> 归档后验证唯一入口为在 experiments/BridgeFoundation01 下运行 node tests/run_archive_verification.mjs：调度器使用同一 STAGE23_ARCHIVE_RUN_ID 与 fresh-log 模式，严格按“文档路径检查 → 渲染清单 → 归档一致性检查 → 只读最终审计”单向执行，每步覆盖旧报告/日志并校验时间顺序与 SHA256。归档一致性报告与归档日志不参与渲染清单哈希绑定（仅排除清单自身和步骤 3 归档自引用证据，避免循环依赖；普通课程/模型/图纸/视频/测试报告照常绑定），所以渲染清单绑定文件数为 79。归档后状态一致性以 `tests/check_stage23_archive.mjs`（24 项，已增强 A18/A20/A24 证据链校验）为准；`tests/check_document_consistency.mjs` 的 26/26 是归档前历史证据，断言针对“开发完成 / 待独立审核”，归档后不再改写或重跑；模型结构/Node/负向/变体/哈希/SVG/Blender/浏览器/视频等技术审核结果沿用历史证据，本轮未重跑。依赖通过不入库的共享 `node_modules`（指向 `experiments/ArchitectureFoundation05/node_modules`）复用现有 React/Remotion/Three.js 等包；浏览器检查使用本地 Chrome headless CDP。

## 4. 验证结果摘要（以 `validation/*.json` 为准）

- 模型结构检查：5 场景 × 2 变体，合计 **480 项**（总项含 NA）：**PASS 266 / FAIL 0 / NOT_APPLICABLE 214**；NA 单列不计入 PASS；分场景 standard：S 25/25 + 23NA，C 26/26 + 22NA，H 25/25 + 23NA，A 28/28 + 20NA，P 29/29 + 19NA。
- Node 功能测试 **66/66**（含刚构/组合体系判别负向与引道纵坡几何）；负向测试 **27/27**（原 22 项 + 5 项坡度真实破坏测试，均真实触发预期检查 FAIL）；哈希测试 **39/39**（含修正前五场景 standard/wide 哈希冻结断言与零坡度不变断言）；参数变体测试 **73/73**（含 0%/±2%/4% 与左右独立坡度）；SVG 参数对应 **78/78**（21 张 SVG）。
- Blender：5 场景 262 对象（33/35/40/57/97），拓扑/非流形/包围盒复核通过，`ok=true`。
- 浏览器 QA：28/28，6 张截图（S/C/H/A/P overview + compare_view）。
- 视频：`renders/BRIDGE01_bridge_foundation_lesson.mp4` 12.0s / 360 帧 / 30fps / 1280×720 / H.264，SHA256 `8697365cf83de9ad76dc388d1170d39634dad007feb942ce5cfb6f27be67bc26`，freezedetect 无冻结；视频检查 10/10；固定相机 S/C/P 各 119/119 帧对对象几何变化（`unchangedPairs=0`、`camera_motion_used=false`）。
- 文档一致性检查、文档路径检查与渲染清单：归档前文档一致性 **26/26 PASS** 作为历史证据保留；归档状态一致性 **24/24 PASS**（`validation/archive_consistency_report.json`、`logs/archive_consistency.log`）；文档路径检查 **538/538 PASS（17 份 Markdown，FAIL 0）**、检查器自检 **7/7**，见 `validation/document_path_report.json`、`logs/document_path_check.log`；渲染清单 **79 文件 / 14 checks PASS（allOk=true）**，见 `validation/render_manifest.json`、`logs/render_manifest.log`；三份归档证据报告同一 run_id、严格时间顺序、文件数 79 一致，只读最终审计 9/9 PASS（见 logs/archive_final_audit.log）。

## 5. 真实性等级、GAP 与边界

- **真实性等级 STRUCTURE_VALIDATED**：验证几何、参数、构件组成、分类判别、支承/连接关系、空间层次、参数变体、确定性哈希、图纸/Blender/浏览器/动画表达一致性；不含任何工程承载力或物理计算。
- **新增 GAP-157～164（全部 OPEN）**：结构验算未做（157）；参数为教学假设（158）；基础/桩基/河床冲刷仅示意（159）；拱桥离散分段/盒体与推力效应未验证（160）；斜拉/悬索/刚构/组合仅分类示意未建独立模型（161）；桥面系/支座/伸缩缝/排水/护栏与施工阶段简化（162）；Stage 编号跨域复用/冲突登记与重排（163）；仅单机短动画验证，未做跨 GPU/BIM/IFC/规范审查（164）。**新增 GAP-165（OPEN）**：引道纵坡仅为几何坡面表达，未做道路纵断面设计、竖曲线半径计算、排水或道路规范验算。历史 GAP-123～156 保持原状态，未关闭/未重编号。
- **禁止宣称**：已通过承载力验算、抗震/抗风/疲劳/稳定验算、符合实际桥梁工程设计规范、已验证预应力/钢索应力/材料本构/施工安全。
- **保护**：不修改 `main`、ARCH-01～19 历史实验目录、机械历史成果、跨领域统一验收标准；未新建仓库或额外项目目录；用户未跟踪 `.miora` 文件未提交。

## 6. 状态与后续

- **Stage 23**：正式归档 / 已通过独立审核（2026-12-16 审核通过并归档；审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`；本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`）；`BRDG-STAGE23-REVIEW-FIX-01` 三项审核修正已随审核通过版本归档。
- **Stage 24（BRDG-05～08）**：开发完成；独立审核状态尚未核实（`REVIEW_STATUS_UNVERIFIED`），等待正式独立审核，尚未正式归档。
- **Stage 25（BRDG-09～14）**：两轮独立审核已完成，最终结论为 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`（第二轮审核分支 `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43`）；已正式归档（`archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`），**未自动启动 Stage 36 或其他下一阶段**。
- 不自动启动 ARCH-20 或后续桥梁阶段、地形、城市、人物车辆课程；Stage 25 正式归档提交须记录实际归档 SHA，完成后停止并等待独立审核。








