# BRDG-01～14 桥梁基础课程总索引

> 主线：BridgeFoundation01（`experiments/BridgeFoundation01/`） ｜ 三个阶段：Stage 23（BRDG-01～04，正式归档）、Stage 24（BRDG-05～08，已完成独立审核，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档：归档分支 `archive/stage24-bridge-foundation-01`，归档内容提交 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`，最终化前置提交/远程 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136`；被审核 SHA `7af74da443627712e10b94d992b08f886a38a01f`，独立审核分支 `audit/stage24-independent-review-01` @ `3c21fccb8b9d364ef7ec46d9d0502424f729b111`；独立审核报告 `experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md`，正式归档报告 `experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md`）、Stage 25（BRDG-09～14，开发完成，两轮独立审核完成，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；已正式归档：归档分支 `archive/stage25-bridge-foundation-01`（基于第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43`），正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`；第一轮审核记录见 `experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md`，修复记录见 `experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md`，第二轮独立审核记录见 `experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md`）。 ｜ 全体系真实性等级 **STRUCTURE_VALIDATED**；Stage 25 程序化运动学上限为 **KINEMATICS_VALIDATED**；不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 课程全景（BRDG-01～14）

| 编号 | 课程 | 阶段/分支 | 课程文档 | 知识文档 | 模型/场景入口 | 规模（standard） |
|------|------|-----------|----------|----------|----------------|------------------|
| BRDG-01 | 桥梁类型与基本组成 | Stage 23 · `learning/bridge-foundation-01`（已归档） | `lessons/BRDG-01.md` | `knowledge/01_bridge_principles_and_composition.md`、`02_*` | `assets/model_dump.json`（S/C/H/A/P） | 五场景 |
| BRDG-02 | 桥梁总体布置与孔径 | Stage 23（已归档） | `lessons/BRDG-02.md` | `knowledge/03_*`、`04_*` | 同上 | — |
| BRDG-03 | 梁桥（简支梁/连续梁/T梁/箱梁/空心板） | Stage 23（已归档） | `lessons/BRDG-03.md` | `knowledge/05_*` | S/C/H | — |
| BRDG-04 | 拱桥（实腹式/空腹式） | Stage 23（已归档） | `lessons/BRDG-04.md` | `knowledge/06_*` | A/P | — |
| BRDG-05 | 斜拉桥 | Stage 24 · 原开发分支 `learning/bridge-foundation-02`（独立审核 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；已正式归档 `archive/stage24-bridge-foundation-01`） | `lessons/BRDG-05_CABLE_STAYED_BRIDGE.md` | `knowledge/stage24/` | `model24.js` / `stage24.html`（CS、CSH） | CS 76 / CSH…（详见 STAGE24_REPORT） |
| BRDG-06 | 悬索桥 | Stage 24（独立审核 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；已正式归档 `archive/stage24-bridge-foundation-01`） | `lessons/BRDG-06_SUSPENSION_BRIDGE.md` | `knowledge/stage24/02_suspension_modeling.md` | SB | — |
| BRDG-07 | 下部结构、支座与基础 | Stage 24（独立审核 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；已正式归档 `archive/stage24-bridge-foundation-01`） | `lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md` | `knowledge/stage24/03_substructure_bearings_foundations.md` | SUB | — |
| BRDG-08 | 桥梁构件建模（统一构件库） | Stage 24（独立审核 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；已正式归档 `archive/stage24-bridge-foundation-01`） | `lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md` | `knowledge/stage24/04_component_library_and_interfaces.md` | LIB + `component_library.js` | 40 类型 |
| BRDG-09 | 桥面系与附属设施 | Stage 25 · 原开发分支 `learning/bridge-foundation-03`；正式归档分支 `archive/stage25-bridge-foundation-01`（两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档） | `lessons/BRDG-09_桥面系与附属设施.md` | `knowledge/stage25/BRDG-09_桥面系与附属设施.md` | DECK（`stage25.html`） | 123 构件 / 85 关系 |
| BRDG-10 | 桥梁构件连接与空间装配 | Stage 25（两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档） | `lessons/BRDG-10_桥梁构件连接与空间装配.md` | `knowledge/stage25/BRDG-10_桥梁构件连接与空间装配.md` | ASM（CMP 复用） | 147 构件 / 123 关系 / 207 装配连接 |
| BRDG-11 | 桥梁施工阶段 | Stage 25（两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档） | `lessons/BRDG-11_桥梁施工阶段.md` | `knowledge/stage25/BRDG-11_桥梁施工阶段.md` | CONB / CONC | 62 / 58 构件，各 6 阶段 |
| BRDG-12 | 桥梁与道路、河流、山地组合 | Stage 25（两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档） | `lessons/BRDG-12_桥梁与道路河流山地组合.md` | `knowledge/stage25/BRDG-12_桥梁与道路河流山地组合.md` | ENVP / ENVV / ENVU | 219 / 301 / 248 构件 |
| BRDG-13 | 桥梁结构展示动画 | Stage 25（两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档） | `lessons/BRDG-13_桥梁结构展示动画.md` | `knowledge/stage25/BRDG-13_桥梁结构展示动画.md` | ANIM（`stage25_anim_showcase.mp4`） | 215 构件，26 轨道，15 s / 30 fps |
| BRDG-14 | 桥梁域综合验证 | Stage 25（两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已正式归档） | `lessons/BRDG-14_桥梁域综合验证.md` | `knowledge/stage25/BRDG-14_桥梁域综合验证.md` | CMP | 221 构件，3 组合模块，四套系统 |

## 2. 技术主线演进

| 阶段 | 状态 | 核心能力 | 代表性证据 |
|------|------|----------|------------|
| Stage 23 | 已归档（正式归档 / 已通过独立审核） | 桥梁分类、总体布置、梁桥/拱桥五类参数化模型、图纸/场景/教学动画 | `STAGE23_REPORT.md`、`validation/model_structure_checks.json` 等（已归档） |
| Stage 24 | 已正式归档（独立审核结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；归档分支 `archive/stage24-bridge-foundation-01`，归档内容提交 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`，最终化前置提交/远程 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136`；被审核 SHA `7af74da443627712e10b94d992b08f886a38a01f`，审核 HEAD `3c21fccb8b9d364ef7ec46d9d0502424f729b111`） | 斜拉桥/悬索桥/下部结构/构件库、统一构件接口与关系语义、统一 dump/Blender/Three.js/SVG | `experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md`、`experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md`、`experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`、`STAGE24_REPORT.md`、`validation/stage24_*.json`、`../Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md`、`../Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md` |
| Stage 25 | 两轮独立审核完成（`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`）；已正式归档（`archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`） | 桥面系与附属设施、空间装配体系、施工阶段数据结构与程序化演示、桥-路-河-地形环境组合、展示动画时间轴、综合验证；提炼 7 个通用模块 | `STAGE25_REPORT.md`、`validation/stage25_*.json`、`renders/stage25/*.mp4`、`../Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md`、`../Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md`、`../Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md` |

## 3. Stage 25 新增体系

- **9 个场景**（DECK / ASM / CONB / CONC / ENVP / ENVV / ENVU / ANIM / CMP），standard 合计 **1594 构件**；wide 变体合计 1689 构件。
- **三套可复用数据系统**：装配系统（`generic/assembly_system.js`）、多阶段施工序列（`generic/construction_sequence.js`）、动画时间轴（`generic/kinematics.js`）；及道路/河流/地形/场景组合四个通用生成系统。
- **统一入口**：`config/stage25_params.js`（参数）、`src/core/stage25/model25.js`（模型 API）、`src/scenes/stage25.html`（Three.js）、`assets/BRIDGE01_stage25_library.blend`（Blender）、`assets/stage25_model_dump.json`（统一 dump）。
- **验证结果**：模型检查 18 次运行 total=1080 / applicable=444 / PASS=444 / FAIL=0；扩展测试 81/81；浏览器 QA 46/46；Blender 29 检查 PASS（9 collection / 1594 网格构件 + 2 根 Empty 根节点，对象总数 1596，0 几何失败）；3 段真实构件运动样片；文档一致性检查见 `validation/stage25_document_check_report.json`。

## 4. 跨课程关系

- BRDG-09 桥面系被 BRDG-10（装配）、11（施工桥面系阶段）、12（环境场景）、13（分层显现动画）、14（综合）全部复用；
- BRDG-10 装配系统是 BRDG-14 综合装配演示的底座，其通用模块 GEN-ASM-01 独立于桥梁；
- BRDG-11 施工序列与 BRDG-13 动画共享 `kinematics` 播放控制；
- BRDG-12 环境模块的组合方式在 BRDG-14 通过 `scene_composer` 实践；
- BRDG-14 验证 BRDG-09～13 的复用、耦合与统一数据源重建能力。

## 5. 通用能力（面向未来领域）

详见 `GENERIC_MODULES_INDEX.md`：`GEN-ASM-01` 装配、`GEN-CON-01` 多阶段流程、`GEN-ROAD-01` 道路、`GEN-WAT-01` 河流水域、`GEN-TER-01` 地形、`GEN-KIN-01` 运动时间轴、`GEN-CMP-01` 场景组合；桥梁专用模块为 `BRDG-M09`～`BRDG-M14`。

## 6. 真实性等级与 GAP

- 全体系当前等级：`STRUCTURE_VALIDATED`（含 `GEOMETRY_VALIDATED`）；Stage 25 程序化施工/动画在时间顺序、位姿、约束、轨迹范围内为 `KINEMATICS_VALIDATED`。
- 未达到且禁止声称：`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`。
- GAP 总账：仓库根 `00_Overview/GAPS.md`。Stage 25 新增 **GAP-174～181**（OPEN）；历史 GAP-123～173、GAP-114 全部保持 OPEN，无关闭/合并/重编号。
- 后续：Stage 25 已完成两轮独立审核（最终结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`），已正式归档（`archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`）；不自行启动其他领域或下一阶段。

## 7. Stage 25 场景哈希清单（standard / wide，确定性哈希）

| 场景 | standard 哈希 | wide 哈希 |
|------|----------------|-----------|
| DECK | `18774164` | `990aa4c0` |
| ASM | `b8939fcd` | `f0d2bcec` |
| CONB | `5192b810` | `da483877` |
| CONC | `602a6e43` | `3a6c3d96` |
| ENVP | `a2c21364` | `180c4c37` |
| ENVV | `7efd2cbf` | `e009f81c` |
| ENVU | `f8223d27` | `3a30db12` |
| ANIM | `339bc016` | `528feb13` |
| CMP | `1b3e315f` | `22cb8283` |

## 8. Stage 24 审核与归档状态记录（2026-12-20）

- **历史事实（保留）**：此前本索引中曾出现“Stage 24 独立审核通过，尚未正式归档/待正式归档”的表述（由提交 `03b745f1b84bd53221c5451332bc27abe4ed5219` 引入），但当时没有找到可验证的独立审核任务、审核报告、审核者/审核日期、被审核 SHA 或正式审核结论；`audit/stage24-status-verification-01` @ `91135816a9c46475521b7c9d4c33eec468550478` 的 `experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md` 已将该状态核实为 `REVIEW_STATUS_UNVERIFIED`。因此，此前“独立审核通过”表述不作为审核通过证据，也不追认历史审核日期。
- **首次可追溯独立审核依据**：2026-12-20 的独立审核（任务 `TASK-STAGE24-INDEPENDENT-REVIEW-01`），独立审核分支 `audit/stage24-independent-review-01` @ `3c21fccb8b9d364ef7ec46d9d0502424f729b111`，被审核分支 `learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；报告 `experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md`。
- **当前状态**：Stage 24 已基于独立审核 HEAD 建立正式归档分支 `archive/stage24-bridge-foundation-01` 并正式归档；正式归档内容提交 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`，最终化前置提交/归档分支远程 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136`（独立核验见 `experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`），正式归档报告 `experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md`，归档状态补充记录 `experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md`。
- **保留限制**：结论为 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；F-01 参数校验边界空档、F-02 U05 空操作循环、F-03 恒真边界表达式、F-04 BRDG-08/知识 04 字段名不一致、F-05 报告占位未回填仍为待后续独立任务处理的问题；GAP-166～173 与全部历史 GAP 保持 OPEN；未宣称且不得宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`；其他阶段（Stage 23/Stage 25）的审核结论与归档状态未修改。