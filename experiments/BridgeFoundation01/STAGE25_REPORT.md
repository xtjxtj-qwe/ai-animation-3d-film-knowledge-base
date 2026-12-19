# Stage 25 总结报告 · Bridge Foundation 03（BRDG-09～14）

> 状态：**两轮独立审核完成（`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`），已正式归档**（开发完成于 2026-12-16；FIX-01 2026-12-20；第二轮独立审核完成 2026-12-20；正式归档分支 `archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`）｜ 分支：原开发分支 `learning/bridge-foundation-03`（`03b745f1b84bd53221c5451332bc27abe4ed5219`），修复提交 `c6724800350ec4b1cc909396a5e24240e6b4f1e6`，第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43` ｜ 基线：`7af74da443627712e10b94d992b08f886a38a01f`（Stage 24 最终提交；Stage 24 审核状态仍为 `REVIEW_STATUS_UNVERIFIED`）｜ 第一轮独立审核：`experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md`（结论 `INDEPENDENT_REVIEW_FAILED`，技术交付核验通过；仅因 Stage 24 历史状态声明冲突阻塞）｜ 修复报告：`experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md` ｜ 第二轮独立审核：`experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md`（结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`）｜ 正式归档报告：`experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md` ｜ 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base` ｜ 目录：`experiments/BridgeFoundation01/`（未另建项目）
> 真实性等级：模型/资产/场景 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；程序化施工与展示动画运动学上限 **KINEMATICS_VALIDATED**；**未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED**。全部尺寸、时间、轨迹为教学假设（`teaching_assumption=true`）。

## 1. 本阶段目标与完成情况

| 要求 | 交付物 | 状态 |
|------|--------|------|
| 六门课程完整 Markdown 文档（15 项必备内容） | `knowledge/stage25/BRDG-09_桥面系与附属设施.md` ～ `BRDG-14_桥梁域综合验证.md` + `lessons/BRDG-09～14_*.md` 导读 + `knowledge/stage25/README.md` | 完成 |
| 六门课程对应模型/可运行示例 | 9 个场景：DECK / ASM / CONB / CONC / ENVP / ENVV / ENVU / ANIM / CMP（`src/core/stage25/`，统一入口 `model25.js`） | 完成 |
| 桥梁构件装配与拆解演示 | `ASM`（147 节点装配系统）+ `CMP`（221 节点）+ 浏览器装配/拆解滑条 + `renders/stage25/stage25_assembly_demo.mp4` | 完成 |
| 至少两种桥梁施工阶段演示 | `CONB`（梁桥 6 阶段 14 s）、`CONC`（斜拉桥 6 阶段 16 s）；`renders/stage25/stage25_construction_beam_demo.mp4` | 完成 |
| 三种桥梁环境组合场景 | `ENVP` 平原河流、`ENVV` 山谷跨越、`ENVU` 城市道路衔接 | 完成 |
| 一段真实物体运动的桥梁展示动画（16:9） | `ANIM` 15 s / 30 fps / 26 轨道；`renders/stage25/stage25_anim_showcase.mp4`（15.1 s、1280×720） | 完成 |
| Blender 资产文件 | `assets/BRIDGE01_stage25_library.blend`（9 collection / 1594 网格构件 + 2 根 Empty 根节点，对象总数 1596，0 几何失败） | 完成 |
| Three.js 场景及源码 | `src/scenes/stage25.html` + `stage25_scene.js`（`window.BRIDGE25`） | 完成 |
| 自动化测试脚本 | `tests/stage25_run_model_checks.mjs`、`stage25_extra_tests.mjs`、`stage25_browser_qa.mjs`、`stage25_capture_animations.mjs`、`stage25_export_model_dump.mjs`、`stage25_blender_check.py`、`stage25_check_documents.mjs` | 完成 |
| 测试结果报告 | `validation/stage25_model_structure_checks.json`、`stage25_extra_tests.json`、`stage25_browser_qa_report.json`、`stage25_blender_geometry_report.json`、`stage25_video_report.json`、`stage25_document_check_report.json` | 完成 |
| 资产清单 | 本文 §6（模型 dump / blend / 截图 / 视频 / 验证 / 日志） | 完成 |
| 通用模块与专用模块索引 | `GENERIC_MODULES_INDEX.md` | 完成 |
| GAP 更新 | `STAGE25_GAPS.md`（新增 GAP-174～181 全部 OPEN）+ 根 `00_Overview/GAPS.md` 同步 | 完成 |
| Stage 25 完整总结报告 | 本文件 | 完成 |
| BRDG-01～14 总索引更新 | `BRDG_01_14_TOTAL_INDEX.md` | 完成 |
| Git 分组提交与推送 | 见 §9 | 完成（推送至 `origin learning/bridge-foundation-03`，main 未改） |

## 2. 架构与复用（以现有目录、现有接口为基础）

- **单一参数源**：`config/stage25_params.js`（`B25`：meta / variants / common / scenes / bounds / deckFamilyComparison / genericModules / bridgeModules / sources）。
- **统一构件库**：`src/core/stage25/component_library25.js`（约 50+ 类型，复用 `component_library.js` 的分类/图层/关系语义约定；新增 `stay_cable / street_light_pole / street_light_fixture / riverside_walkway` 等）。
- **统一模型入口**：`src/core/stage25/model25.js`——`build(sceneId,{variant,overrides})` 输出 `components / relations / deck_system / assembly_system / assembly_demo / construction / animation / environment / comprehensive` 及 `hash / hash_full`。
- **两层模块**：
  - 通用（7 个）：`generic/assembly_system.js`、`construction_sequence.js`、`road_generator.js`、`water_river.js`、`terrain.js`、`kinematics.js`、`scene_composer.js`；
  - 桥梁专用（6 个 + 库 + 入口）：`bridge_deck.js`、`bridge_assembly.js`、`bridge_construction.js`、`bridge_environment.js`、`bridge_showcase.js`、`bridge_comprehensive.js`。
- **复用基础与运行环境（FIX-01 修正口径）**：`experiments/ArchitectureFoundation01/src/core/units.js`（`ARCHKB.units`：`TOL_MM=0.5`、FNV-1a 哈希、向量工具）、`classifier.js`、`CONVENTIONS.md` 坐标系/单位协议、Stage 24 参数约定与证据链/检查器结构（`CHECKS + ctx + run(model)` 返回 `{total, applicable, passed, failed, not_applicable, ok}`）、`tests/browser_harness.mjs`（CDP 无头 Chrome）、`experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`。**Stage 25 实际测试不依赖 npm 包或 `node_modules`**：干净 worktree 中没有 `experiments/ArchitectureFoundation05/node_modules` 目录或链接，也不需要该路径；实际运行依赖为 Node.js 内置模块与相对路径源码、Chrome 无头浏览器（浏览器 QA 与逐帧捕获）、Blender 4.5.10 LTS（资产构建/检查），以及捕获脚本视频编码所需的 ffmpeg（如执行视频捕获）。
- **未另建项目/体系**：所有 Stage 25 文件位于 `experiments/BridgeFoundation01/` 既有子目录（config/src/tests/assets/validation/logs/renders/knowledge/lessons）。

## 3. 真实性问题修复记录（开发过程中发现并解决）

| 问题 | 原因 | 处理 |
|------|------|------|
| `construction_sequence.validateSequence` 恒报 `precondition_not_earlier` | 阶段 ID 集合 `stageIds` 从未加入已遍历阶段 | 在重复检查后加入 `stageIds.add(s.stage_id)` |
| 装配系统 `parent_after_child` | 桩基被挂到承台下但顺序在先 | 桩基 `parent_id=null`（根节点），桩→承台以 `support` 语义关系表达 |
| CONC 关系仅 20 条、结构构件孤立 | 塔横梁/支座/节段/拉索缺少语义关系 | 补齐 93 条关系（塔横梁—塔柱、支座—下横梁、相邻节段、拉索—塔/梁锚点） |
| CONC-S5 索力调整与构件唯一归属冲突 | 同构件不能属于两个阶段 | S5 采用空构件清单（概念阶段），`C03` 通过 |
| 环境场景盖梁被判“悬空” | 基础清单误含盖梁 | `structure_refs.foundations` 改为桥台/台帽/承台/桩基；`E04` 对河槽内基础按河床顶面校核 |
| 平原/城市地形校验失败 | `validateTerrain` 要求 ≥3 段且有起伏 | 左右平坦 patch + 中间河槽 patch（top = riverbed − 600）——已记为教学近似（GAP-177） |
| 引道外端越界检查误报 | `createRoad` 未输出 `x_from_mm/x_to_mm/z_from_mm/z_to_mm` | 在 `road_generator.createRoad` 返回值补齐起止字段 |
| `A07` 拆解中点与装配中点比较为 0 差异 | `disassemble(p)` 与 `assemble(1−p)` 严格互逆，p=0.5 为对称点 | `A07` 改为比较 `disassemble(0.25)` 与 `assemble(0.5)` 差异 + `assemble(0.75)` 互逆（`A09` 保留严格逆过程检查） |
| `C06` 跳变阈值误报 | 固定 1500 mm 阈值不适应不同轨迹/窗口 | 改为按每构件轨迹总行程/窗口时长推导解析上限（smoothstep 最大导数 1.5 + 分段吊装轨迹峰值） |
| `C07` 阶段中点要求全部构件同时位移 | 错峰窗口（component_windows）下中点可能无中间态 | 改为 101 点时间采样，统计存在中间位且有位移的构件数 |
| `T04` 协同组 desync | 铺装层与防水层位移不同却编入同一协同组 | 拆为 `pavement_layer_group` 与 `waterproof_layer_group`；协同组内位移向量/时序一致 |
| `T06` 约束窗口边界跳变 | 约束 `offset_mm` 非零导致窗口起止瞬间跳位 | `offset_mm=[0,0,0]` 且 leader 在窗口起止时刻偏移为 0，`T06` 校验边界连续 |
| `E05` cross_slope 误报 | 读取 `rd.cross_section.cross_slope`（不存在） | 改读 `rd.cross_slope` |
| `ENVU` 路灯分类错误 | 使用 `light_pole / light_fixture`（accessory 语义） | 新增 `street_light_pole / street_light_fixture`（environment/surrounding） |
| `U01` datum_or_tolerance 缺字段 | `meta.tolerance_mm` 取错字段名 | 改为 `B25.meta.tolerance_mm` |
| `CMP` 缺单构件运动轨与约束 | 协同组覆盖所有纵梁 | 新增 `CMP-GIRDER-S1-02` 单构件轨与 `CMP-HOIST-01` 约束跟随（约束 `CMP-CONSTRAINT-HOIST`，窗口 [2,7] s） |
| 参数边界覆盖不足 | 多处场景参数未进入统一 bounds；未知键被静默接受 | `model25.validateParams` 增加统一 bounds 检查、正时长/帧率检查与“未知参数键”拒绝；`B25.bounds` 补充 `expansion_joint_width_mm / drain_spacing_mm / river_bed_width_mm / girder_width_mm` |

## 4. 模型与场景规模（standard / wide）

| 场景 | 课程 | 构件 | 关系 | standard 哈希 | wide 哈希 | 特殊系统 |
|------|------|------|------|----------------|-----------|----------|
| DECK | BRDG-09 | 123 / 125 | 85 | `18774164` | `990aa4c0` | `deck_system`（16 图层） |
| ASM | BRDG-10 | 147 / 149 | 123 | `b8939fcd` | `f0d2bcec` | `assembly_system`（147 节点 / 207 连接）+ `assembly_demo`（3 关键节点） |
| CONB | BRDG-11 | 62 / 62 | 96 | `5192b810` | `da483877` | `construction`（6 阶段 / 14 s） |
| CONC | BRDG-11 | 58 / 58 | 93 | `602a6e43` | `3a6c3d96` | `construction`（6 阶段 / 16 s，24 根斜拉索） |
| ENVP | BRDG-12 | 219 / 237 | 125 | `a2c21364` | `180c4c37` | `environment`（plain_river） |
| ENVV | BRDG-12 | 301 / 320 | 190 | `7efd2cbf` | `e009f81c` | `environment`（valley，17 段地形） |
| ENVU | BRDG-12 | 248 / 266 | 125 | `f8223d27` | `3a30db12` | `environment`（urban） |
| ANIM | BRDG-13 | 215 / 233 | 125 | `339bc016` | `528feb13` | `animation`（15 s / 30 fps / 26 轨道）+ `environment` |
| CMP | BRDG-14 | 221 / 239 | 125 | `1b3e315f` | `22cb8283` | `assembly_system` + `construction`（2 阶段 7 s）+ `animation`（8 s / 11 轨道）+ `environment` |

合计：standard **1594 构件**，wide **1689 构件**；全部场景无重复构件 ID、无非法 ID、无关系悬空引用、无孤立结构构件（`U02/U11`）。

## 5. 验证结果汇总（均可复现，证据见 `validation/stage25_*.json` 与 `logs/stage25_*.log`）

| 验证项 | 脚本 | 结果 | 证据 |
|--------|------|------|------|
| 模型结构检查（9 场景 × standard/wide × 60 项） | `tests/stage25_run_model_checks.mjs` | 18 次运行，total=1080，applicable=444，**PASS=444 / FAIL=0**，NOT_APPLICABLE=636，`allOk=true` | `validation/stage25_model_structure_checks.json` |
| 扩展/边界/哈希/复用/API/真实性测试 | `tests/stage25_extra_tests.mjs` | **81/81 PASS**（boundary 29、hash_determinism 19、cross_scene_reuse 15、api_contract 6、truth_labels 12） | `validation/stage25_extra_tests.json` |
| 模型导出 | `tests/stage25_export_model_dump.mjs` | 9 场景 1594 构件，dump 4,880,395 bytes（Git blob / 规范 LF；Windows CRLF 工作树为 5,085,064 bytes，见 §12.4） | `assets/stage25_model_dump.json`、`logs/stage25_export_model_dump.log` |
| Blender 资产构建与几何/装配层级验证 | `tests/stage25_blender_check.py`（Blender 4.5.10 LTS 后台） | 9 collection / **1594 网格构件 + 2 根 Empty 根节点（对象总数 1596）** / 几何失败 0 / 29 项检查 PASS；blend 12,645,437 bytes，SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` | `validation/stage25_blender_geometry_report.json`、`assets/BRIDGE01_stage25_library.blend` |
| 无头 Chrome 浏览器 QA | `tests/stage25_browser_qa.mjs` | **46/46 PASS**；9 场景加载 0 页面异常；分层显隐/拆解/装配/时间轴/镜头与物体分开控制/变体全部通过；11 张截图 | `validation/stage25_browser_qa_report.json`、`renders/stage25/views/` |
| 动态验证样片（真实逐帧构件位移） | `tests/stage25_capture_animations.mjs` | 3 段视频 `ok=true`：ANIM 15.1 s（151 帧、111 帧有位移、单构件 31 个位姿、确定性 diff 0）；CONB 14.2 s（85 帧、84 帧有位移）；ASM 6 s（p=0 时 147 离位 → p=1 时 0） | `validation/stage25_video_report.json`、`renders/stage25/*.mp4` |
| 文档/资产/证据一致性 | `tests/stage25_check_documents.mjs` | 见报告（15 项章节、文件存在、报告状态、哈希一致、GAP、总索引、无越级声称） | `validation/stage25_document_check_report.json` |

### 5.1 需求测试项对照（测试目标 / 方法 / 预期 / 实际 / 结果 / 证据）

| 测试项 | 目标 | 方法 | 预期 | 实际 | 结果 | 证据 |
|--------|------|------|------|------|------|------|
| 构件数量与唯一标识 | 无重复/非法 ID，关系引用完整 | `U02`（ID_RE + 集合去重 + 关系引用） | 重复 0、非法 0、悬空 0 | 全部场景通过 | PASS | `stage25_model_structure_checks.json` |
| 构件参数边界 | 非法参数被拒绝、合法覆盖生效 | `U12` + `stage25_extra_tests` boundary 29 项（`validateParams`） | 非法 ok=false；合法改变哈希 | 29/29 拒绝/生效符合预期 | PASS | `stage25_extra_tests.json` |
| 构件坐标与单位 | 统一 mm、Z 向上、桥面 0 基准、bootstrap 容差 | `U08` + `U03`（bbox/角点/center/size 一致） | 全部构件一致 | 全部场景通过 | PASS | `stage25_model_structure_checks.json` |
| 构件连接关系 | 关系类型与构件类别语义匹配、无孤立结构构件 | `U07` + `U11` | 关系合法、孤立 0 | 全部场景通过 | PASS | 同上 |
| 装配与拆解状态 | 装配体系字段、层级、顺序、互逆、可复现 | `A01–A09`、`REGR-ASSEMBLY-ASM/CMP`、浏览器 assembly_demo、Blender 装配层级 | 全项 PASS | 应用项全部 PASS（ASM 147 节点、CMP 221 节点） | PASS | 模型检查 + `stage25_extra_tests.json` + `stage25_browser_qa_report.json` + `stage25_blender_geometry_report.json` |
| 桥梁与道路衔接 | 引道中心高程/车道宽/纵坡/横坡与外端落位 | `E05` + `E06`（`road.cross_slope`、`x_from_mm/x_to_mm`、`terrainHeightAt`） | 对齐且不埋入地形 | ENVP/ENVV/ENVU + ANIM/CMP 通过 | PASS | `stage25_model_structure_checks.json` |
| 桥梁与地形、水域空间关系 | 地形实体分块、水位区间、净空、基础嵌入不悬空、桥面板不穿地、周边完备 | `E01–E04`、`E07–E08` | 全部通过 | 三环境 + ANIM/CMP 通过 | PASS | 同上 |
| 施工阶段顺序 | 阶段连续可校验、前置条件只引用更早阶段、构件唯一归属、完成状态单调 | `C01–C05`、`validateSequence` | ok=true、无重叠/逆向 | CONB/CONC/CMP 全部通过 | PASS | 模型检查 + `stage25_extra_tests.json` |
| 构件运动起终点 | p=0 为施工初位、p=1 为静止位、轨迹连续无跳变 | `C06`（Δt=0.05 s 采样 + 解析上限） | 无超限跳变 | CONB/CONC/CMP 通过 | PASS | 模型检查 |
| 多对象协同运动 | 协同组同步且位移向量一致 | `T04`（同组逐构件逐关键帧比较） | 同步 | ANIM 4 组协同组、CMP 协同组通过 | PASS | 模型检查 |
| Blender 资产读取 | blend 可读、对象数/几何/层级正确 | Blender 后台脚本读取 dump 构建并保存，重新统计对象/网格/装配层级 | 0 几何失败、对象数一致 | 9 collection / 1594 网格构件 + 2 Empty 根节点 / 0 失败 / 29 检查 PASS | PASS | `stage25_blender_geometry_report.json` |
| Three.js 场景加载 | 9 场景在浏览器加载并渲染 | 无头 Chrome `probe()`（网格数、非背景像素比、glError） | meshCount=components、nonBg>0.01、glError=0 | 9/9 通过，pageErrors=0 | PASS | `stage25_browser_qa_report.json` |
| 浏览器交互 | 场景/变体/图层/拆解/装配/时间轴/镜头与物体开关 | 46 项交互检查 + 11 截图 | 全部通过 | 46/46 PASS | PASS | 同上 + `renders/stage25/views/` |
| 综合场景回归 | 组合无冲突、构成覆盖、施工+动画共存、确定性重建、复用、真实性一致 | `M01–M06`、`REUSE-*`、`REGR-*`、`HASH-DET-*`、`TRUTH-*` | 全项 PASS | CMP 104 项适用检查（standard/wide 同源结构）+ 扩展测试全部通过 | PASS | 模型检查 + `stage25_extra_tests.json` |
| 文档、资产与证据一致性 | 六门知识文档 15 章节、文件存在、报告状态、哈希一致、GAP/索引/无越级声称 | `tests/stage25_check_documents.mjs` | 全部 PASS | 见 `stage25_document_check_report.json` | PASS | `validation/stage25_document_check_report.json` |

## 6. 资产清单

| 类别 | 路径 |
|------|------|
| 统一模型 dump | `assets/stage25_model_dump.json`（Git blob / 规范 LF 4,880,395 bytes；Windows CRLF 工作树 5,085,064 bytes，见 §12.4；9 场景，含各场景系统对象与 generic/bridge 模块索引） |
| Blender 资产 | `assets/BRIDGE01_stage25_library.blend`（12,645,437 bytes；SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`） |
| Three.js 场景 | `src/scenes/stage25.html`、`src/scenes/stage25_scene.js` |
| 浏览器截图（11） | `renders/stage25/views/{DECK,ASM,CONB,CONC,ENVP,ENVV,ENVU,ANIM,CMP}_standard_overview.png`、`ANIM_animation_t6.5.png`、`CMP_animation_t6.5.png` |
| 动态样片（3） | `renders/stage25/stage25_anim_showcase.mp4`（15.1 s / 1280×720 / 30 fps / H.264）、`stage25_construction_beam_demo.mp4`（14.17 s）、`stage25_assembly_demo.mp4`（6 s） |
| 逐帧序列（3 套，.gitignore 忽略、未入库） | `renders/stage25/frames/{ANIM,CONB,ASM}/f_*.png`：151 + 85 + 30 = **266 张 PNG**；独立审核临时捕获实测 **35,988,260 bytes（约 34.3 MiB）**。该统计是独立审核临时捕获的逐帧序列统计，**不是已提交资产数量** |
| 验证报告 | `validation/stage25_model_structure_checks.json`（398 KB）、`stage25_extra_tests.json`、`stage25_browser_qa_report.json`、`stage25_blender_geometry_report.json`、`stage25_video_report.json`、`stage25_document_check_report.json` |
| 执行日志 | `logs/stage25_model_checks.log`、`stage25_extra_tests.log`、`stage25_export_model_dump.log`、`stage25_blender_check.log`、`stage25_browser_qa.log`、`stage25_video.log`、`stage25_document_check.log` |
| 知识文档 | `knowledge/stage25/BRDG-09～14_*.md`、`knowledge/stage25/README.md`、`lessons/BRDG-09～14_*.md` |
| 索引与报告 | `GENERIC_MODULES_INDEX.md`、`BRDG_01_14_TOTAL_INDEX.md`、`STAGE25_REPORT.md`、`STAGE25_GAPS.md` |

## 7. 工具研究结论

- **Blender 4.5.10 LTS**：用于资产构建（9 collection / 1594 对象）、拓扑/体积/包围盒验证与装配父子层级表达；适合后续高保真成片渲染。本阶段未做 Blender 动画导出/渲染（GAP-179）。
- **Three.js**：统一场景阅读器（`stage25.html`），完成 9 场景加载、分层显隐、拆解/装配、施工/动画时间轴播放（暂停/继续/回放、镜头/物体分别开关）与逐帧捕获；性能足以支撑最大 **320 构件**场景（ENVV wide；9 个标准场景中最大为 ENVV standard 301 构件；CMP standard 221 / wide 239 构件）的交互与 151 帧捕获。
- **Remotion**：评估为适合影片级编排（字幕、转场、多片段、音画对位）；本阶段未引入新依赖，以 timeline 数据结构预留接口（GAP-179）。
- **SVG/Canvas**：本阶段未新增 SVG 图纸（Stage 24 GAP-173 保持 OPEN）；BRDG-09/10 的结构分层与装配顺序示意以 Three.js 图层/装配演示与文档图表表达。
- **自动化测试体系**：沿用 Stage 24 的 `CHECKS + ctx + run(model)` 检查器范式与 CDP 浏览器 QA 框架，新增通用模块级测试（`stage25_extra_tests.mjs`）与视频逐帧位移统计。

## 8. 真实性与 GAP 汇总

- 新增 **GAP-174～181**（全部 OPEN，详见 `STAGE25_GAPS.md`）：施工仿真/工艺与悬索桥施工、桥面系附属工程验算、桥面系桥型覆盖、环境教学近似、装配无旋转/无子装配/无碰撞、动画未接 Remotion/Blender/wide 轨道、综合场景单一组合、通用模块跨领域调用与工程计算未验证。
- 历史 GAP：GAP-166～173、GAP-157～165、GAP-123～156、GAP-114 全部保持 OPEN；GAP-171、GAP-172 有部分进展但不关闭。
- 真实性标签：全部场景 `meta.truthfulness_level = STRUCTURE_VALIDATED`、`meta.grading_ceiling = KINEMATICS_VALIDATED`；模型 JSON 与 12 项 `TRUTH-*` 测试确认不含 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`；施工对象显式 `demonstration_kind = procedural_construction_demonstration`、`not_real_simulation = true`。

## 9. Git 提交与验收证据

提交分组（每项提交仅含对应内容，`.miora` 未提交，main 未修改）：

| 组 | 提交主题 | 主要路径 |
|----|----------|----------|
| 1 | BRDG-09 桥面系模型与课程 | `config/stage25_params.js`（基础参数/构件库/桥面系/通用模块框架）、`component_library25.js`、`generic/*`、`bridge_deck.js`、`model25.js`（框架）、DECK 相关检查与测试脚本、BRDG-09 文档 |
| 2 | BRDG-10 构件连接与空间装配 | `bridge_assembly.js`、ASM 检查/演示/测试、BRDG-10 文档 |
| 3 | BRDG-11 施工阶段体系 | `bridge_construction.js`、`construction_sequence.js`、CONB/CONC 相关检查与视频脚本、BRDG-11 文档 |
| 4 | BRDG-12 道路、河流、山地组合 | `bridge_environment.js`、`road_generator.js`、`water_river.js`、`terrain.js`、ENVP/ENVV/ENVU 检查、BRDG-12 文档 |
| 5 | BRDG-13 动画系统及验证样片 | `bridge_showcase.js`、`kinematics.js`、ANIM 检查、`stage25_scene.js`/`stage25.html`、`stage25_capture_animations.mjs`、动态样片与截图、BRDG-13 文档 |
| 6 | BRDG-14 综合验证 | `bridge_comprehensive.js`、`scene_composer.js`、CMP 检查、`stage25_extra_tests.mjs`、BRDG-14 文档 |
| 7 | 文档、GAP、索引与归档 | `STAGE25_REPORT.md`、`STAGE25_GAPS.md`、`GENERIC_MODULES_INDEX.md`、`BRDG_01_14_TOTAL_INDEX.md`、`knowledge/stage25/*`、`lessons/BRDG-09～14_*.md`、`validation/*`、`logs/*`、`assets/*`、README/CONVENTIONS/`00_Overview/GAPS.md` 更新 |

- 最终检查：分支 `learning/bridge-foundation-03`；基线 `7af74da443627712e10b94d992b08f886a38a01f`；`main` 未修改；推送 `origin learning/bridge-foundation-03`；`.miora` 未提交；无无关临时文件。
- 提交 SHA 与推送证据见 §9.1（在提交完成后回填）。

### 9.1 提交证据（回填）

- 分支：`learning/bridge-foundation-03`；基线（父提交）：`7af74da443627712e10b94d992b08f886a38a01f`（Stage 24 最终提交）；`main` 未修改。
- 推送：`git push origin learning/bridge-foundation-03` → `* [new branch] learning/bridge-foundation-03 -> learning/bridge-foundation-03`（经本机系统代理 `127.0.0.1:7890` 完成；首次直连因 TLS 握手失败已重试成功）。

| 组 | 提交 SHA | 主题 |
|----|----------|------|
| 1 | `58ad23b71530aa5a4e178a8d02ccb2971d7e8502` | feat(bridge): add stage 25 shared foundation and BRDG-09 deck system |
| 2 | `fa2431349e818d906942ee49c6500dbdca038f6b` | feat(bridge): add BRDG-10 spatial assembly system |
| 3 | `97678e9f07b1b2dd2391031605f9817597fe17a4` | feat(bridge): add BRDG-11 construction stage system |
| 4 | `101568ccbee8e841eeea5fff25bef01f7b4e02bd` | feat(bridge): add BRDG-12 road river terrain environments |
| 5 | `ab731a6454f66045ce5048c506c3542f88d48df0` | feat(bridge): add BRDG-13 showcase animation and motion samples |
| 6 | `074370bd47e867c4a2f7caa963aad0ce2966de11` | feat(bridge): add BRDG-14 comprehensive scene and stage 25 assets |
| 7 | `b9b477bc02b21520a1dbab87f06c9aa7c77c6a3d` | docs(bridge): archive stage 25 lessons gaps indexes and verification |
| 8 | `e47142c781db8b21eabcbe5770c337db534e3fcc` | `docs(bridge): record stage 25 commit evidence and final verification`（回填提交证据、补充 `.gitignore` 忽略逐帧中间帧目录） |
| 9 | `03b745f1b84bd53221c5451332bc27abe4ed5219` | `docs(bridge): fix stage 24 review status in BRDG total index`（该提交对 Stage 24 状态的无证据表述已被独立审核判定与事实不符；FIX-01-A 已恢复为 `REVIEW_STATUS_UNVERIFIED`） |

- 说明：逐帧序列 `renders/stage25/frames/` 为捕获脚本生成的中间产物（`.gitignore` 忽略、未入库）。独立审核在干净 worktree 中临时重新捕获统计为 151 + 85 + 30 = **266 张 PNG、35,988,260 bytes（约 34.3 MiB）**；该数字是**独立审核临时捕获的逐帧序列统计，不是已提交资产数量**（早先报告中逐帧文件数/体积口径已按本说明更正）。交付视频 MP4 与 11 张截图已入库；`.miora` 文件未提交；`logs/stage25_*.log` 以 `git add -f` 强制入库（`.gitignore` 默认忽略 `*.log`，与 Stage 24 一致）。

## 10. 复现命令（在 `experiments/BridgeFoundation01/` 下执行）

```powershell
node tests/stage25_run_model_checks.mjs
node tests/stage25_extra_tests.mjs
node tests/stage25_export_model_dump.mjs
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests\stage25_blender_check.py
node tests/stage25_browser_qa.mjs
node tests/stage25_capture_animations.mjs
node tests/stage25_check_documents.mjs
```

## 11. 结论与停止声明

Stage 25（BRDG-09～14）六门课程、模型/场景、装配与拆解演示、两种施工阶段演示、三种环境组合、16:9 真实构件运动展示动画、Blender 资产、Three.js 场景、自动化测试、报告、索引与 GAP 均已交付。第一轮独立审核（审核对象 `03b745f1b84bd53221c5451332bc27abe4ed5219`）技术交付核验通过但因 Stage 24 历史状态声明冲突结论为 `INDEPENDENT_REVIEW_FAILED`；`TASK-STAGE25-REVIEW-FIX-01` 已纠正相关文档、补强测试并保留全部限制披露；第二轮独立审核（审核对象 `c6724800350ec4b1cc909396a5e24240e6b4f1e6`，审核分支 `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43`）结论为 **`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**。当前**已正式归档**（`archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`），具备归档资格并已获用户明确授权执行正式归档（真实性等级 STRUCTURE_VALIDATED，运动学上限 KINEMATICS_VALIDATED；未做任何工程验算；不授权启动 Stage 36）。

## 12. 独立审核意见修复与复现口径（TASK-STAGE25-REVIEW-FIX-01）

> 本节用于闭合独立审核报告（`experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md`）中的非阻塞文档/测试问题；独立审核报告本身保持原样，作为对原始 Stage 25 HEAD `03b745f1...` 的历史审核记录。本次修复报告、验证日志与保护审计见 `experiments/Stage25ReviewFix01/`（入口 `README.md`）。
>
> **历史记录说明**：§12 保留 FIX-01 完成时的历史表述（含当时“尚未通过复审/未归档”状态）；Stage 25 当前正式归档状态以本文文首与 §13 为准。

### 12.1 状态纠正（F-01 / F-02）

- `BRDG_01_14_TOTAL_INDEX.md`：已删除 Stage 24 “独立审核通过/待正式归档”等无证据表述，统一恢复为“开发完成，独立审核状态尚未核实 `REVIEW_STATUS_UNVERIFIED`，等待正式独立审核，尚未正式归档”，并注明依据 `experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md`（`audit/stage24-status-verification-01` @ `91135816a9c46475521b7c9d4c33eec468550478`）；Stage 25 统一为“开发完成，独立审核修复/复审待完成，尚未通过最终独立复审、未正式归档”。
- `README.md`：已更新当前阶段入口，Stage 24 保持 `REVIEW_STATUS_UNVERIFIED`，Stage 25 处于独立审核修复阶段，并指向独立审核报告与本次修复报告；旧“Stage 25 保持待开展”等状态文字已改为明确的历史记录或移除。

### 12.2 报告数字与环境（F-03 / F-04 / F-05）

- **F-03 逐帧序列**：改为 151 + 85 + 30 = **266 张 PNG、35,988,260 bytes（约 34.3 MiB）**，并明确该统计是**独立审核临时捕获的逐帧序列统计，不是已提交资产数量**（见 §6、§9.1）。
- **F-04 构件规模**：改为最大 **320 构件**（ENVV wide）；9 个标准场景中最大为 ENVV standard **301 构件**；CMP standard 221 / wide **239 构件**（见 §7）。Blender 对象口径区分“1594 网格构件 + 2 根 Empty 根节点，对象总数 1596”。
- **F-05 Node 环境**：不再把不存在的路径作为依赖；明确 Stage 25 测试不依赖 npm 包或 `node_modules`，实际依赖 Node.js 内置模块与相对路径源码、Chrome 无头浏览器、Blender 4.5.10 LTS（以及视频捕获时的 ffmpeg），见 §2。

### 12.3 测试质量补强（F-06）

| 项 | 处理决定 | 说明 |
|---|---|---|
| C06 每阶段仅首构件端点 | **已补强** | 改为逐阶段遍历全部参与构件校验轨迹 p=0/p=1 与静止位；连续采样与解析步长上限保留。新增负向变异测试（篡改非首构件目标位应使 C06 判 FAIL）。 |
| T06 仅窗口起点连续 | **已补强** | 增加窗口终点边界 `win[1]` 前后 follower 位移跳变校验（`discontinuity_at_window_end`）；新增负向变异测试（在窗口终点后制造跳变应使 T06 判 FAIL）。 |
| 浏览器 `timeline_motion` 只查 `movedMid>0` | **已补强** | 统一断言：`d>0 && movedMid>0 && movedEnd===0 && (animation ? moved0===0 : moved0>0)`（动画初末均静止；施工初态安装位离位、末态归位）；负向输入由断言辅助函数测试覆盖。 |
| `OVR-*` 的 `actual.ok` 硬编码 | **已修复** | 改为读取 `Model.validateParams` 真实返回值（`validateParamsOk`/`errors`）并纳入判定；负向测试验证非法覆盖返回 `ok=false` 且判定拒绝、参数未变化时判定拒绝。 |
| `API-ASM-STATE` 断言过弱 | **已补强** | 要求 `state_label==='assembling'` 且 `0 < assembled_count < total`；负向测试验证 progress=0（0/total）与 progress=1（total/total）均判定拒绝。 |
| A03 派生字段一致性 | **保留实现并更名披露** | A03 本身是 `world = parent.world + local` 派生字段自洽检查，不引入新几何测量、不放宽判定；标题/说明改为“派生字段自洽；非独立几何验证”，并注明连接端点/关键节点几何对位由 A04/A06 负责。新增负向变异测试证明派生字段被篡改时 A03 判 FAIL。 |

上述补强测试入口为 `experiments/BridgeFoundation01/tests/stage25_fix01_tests.mjs`（详细结果与原始日志见 `experiments/Stage25ReviewFix01/`）。

### 12.4 模型导出字节与换行符（F-08）

- `assets/stage25_model_dump.json` Git blob / 规范 LF 导出为 **4,880,395 bytes**（SHA256 `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0`）；Windows `core.autocrlf` 检出的 CRLF 工作树为 **5,085,064 bytes**，差异来自换行符转换。
- 独立审核以规范 LF 重新导出并与提交 blob 比较：排除 `generated_at` 时间戳后内容语义完全一致（`equal_excluding_generated_at=true`）。
- 字节数一致不是模型语义正确的证明；语义一致性由模型检查（444/444）、扩展测试（81/81）及排除时间戳后的逐字段比较共同支撑。原始模型文件未为匹配字节数而修改。

### 12.5 截图复现性（F-07）

- 独立审核在相同环境重新捕获 11 张视图截图：**9/11 字节级一致**；2/11 存在哈希差异（`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`，文件字节数相同），3 段 MP4 哈希完全一致。差异归因于浏览器/GPU 像素级渲染非确定性。
- 截图是视觉辅助证据，不是几何/装配/运动验证的唯一依据；几何与行为结论由模型检查、dump、Blender 实测、浏览器状态探针与逐帧统计支撑。原始提交截图全部保留，未用重新生成的截图覆盖原始资产；本次修复未改动 `renders/stage25/views/`、未新增软件渲染替代实验。

### 12.6 CMP 装配演示零位移构件（F-09）

- CMP 场景包含 12 个零拆解向量环境占位节点：**8 棵树 + 4 栋建筑**；在装配演示 `p=0` 时它们留在原位，因此 `assembled_count = 12 / 221`、`moved = 209`（ASM 为 147/147 离位）。
- 这些环境构件不参与拆解位移；**零位移不等于构件缺失，也不代表装配失败**。桥梁主体装配构件与静态环境占位在组成与统计上区分；浏览器 `assembly_demo` 判定仍为 PASS，真实统计未作修饰。

### 12.7 E05 日志字段（F-10）

- `src/validation/stage25_checks.js` 的 E05 判定逻辑保持 `rd.cross_slope > 0` 不变；detail 文本字段由不存在的 `left.cross_section.cross_slope` 修正为真实的 `left.cross_slope` / `right.cross_slope`，日志输出真实横坡数值（`0.02`），不再显示 `undefined`。新增测试验证正常日志包含真实横坡且篡改横坡为 0 时 E05 判 FAIL。

### 12.8 修复验证与边界

- 原有 7 类测试与新增修复测试在干净 worktree 中实际执行，命令、退出码、原始日志、历史保护对比与最终远程 HEAD 记录于 `experiments/Stage25ReviewFix01/` 的验证报告、保护审计与证据台账。
- 本修复**不**改变任何 GAP 状态（GAP-174～181 仍全部 OPEN，历史 GAP 零改动）、Stage 24 原始课程/源码/资产、Stage 25 原始课程/模型/Blender/视频/截图、Stage 35 归档或 `main`；**不**创建 Stage 25 归档分支，**不**启动 Stage 36。
- 本次修复完成仅表示修复交付完成并等待独立复审，**不代表 Stage 25 已通过独立复审或可自动归档**。

## 13. Stage 25 正式归档记录（TASK-STAGE25-OFFICIAL-ARCHIVE-01，2026-12-20）

- **第二轮独立审核**：分支 `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43`，被审核 SHA `c6724800350ec4b1cc909396a5e24240e6b4f1e6`，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；报告 `experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md`。
- **正式归档分支**：`archive/stage25-bridge-foundation-01`（从第二轮独立审核 HEAD `e062df6…` 创建）；正式归档提交 SHA `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`；最终归档 HEAD 为基于该提交的元数据同步提交（其精确 SHA 由远程分支 `archive/stage25-bridge-foundation-01` 与 WP-08 远程自检/最终交付报告记录，不在提交内容中自引用）。报告与 Manifest：`experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md`、`STAGE25_ARCHIVE_MANIFEST.json`。
- **归档前修正**：F-ARCH-01 Stage25 `knowledge/stage25/README.md` 状态页头与相关状态索引；F-ARCH-02 `BRDG-13` 与导读中镜头关闭行为说明（关闭后不自动复位相机，需 `setView`/视图按钮或切换场景）；F-ARCH-03 C06 文案系数更正为源码实际 `×1.5`（校验逻辑不变；原错误倍数表述已清除）。
- **真实性与 GAP 边界**：`STRUCTURE_VALIDATED` + 运动学上限 `KINEMATICS_VALIDATED`；`VISUAL_VALIDATED` 仅展示层有限成立；**未达到** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。`GAP-174～181` 全部保持 OPEN，历史 GAP 未修改；Stage 24 保持 `REVIEW_STATUS_UNVERIFIED`；Stage 35 归档 SHA `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` 未变；`main` 未变；不启动 Stage 36。