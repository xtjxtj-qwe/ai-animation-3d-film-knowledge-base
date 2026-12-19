# AI 代码动画与 3D 影视制作知识库（V1.1 · 第二轮修复 / 校验机制 V1.2）

面向 GPT / WorkBuddy / Codex 等 Agent 的专业动画制作知识库。目标是把动画原理、镜头设计、视觉设计、灯光渲染、导演叙事、技术美术、动态图形、角色动画、特效、后期声音与质量审查转化为**可执行、可验证、有边界**的规范。

核心原则：**技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准。**

## 入口

| 文件 | 用途 |
|------|------|
| [00_Overview/INDEX.md](00_Overview/INDEX.md) | Agent 首读：30 条条目、13 个领域、阅读路径 |
| [主规范 V1.0](AI%20代码动画与%203D%20影视制作知识库.md) | 用户定义的建设框架（V1.1 仅追加说明） |
| [STATUS_SYSTEM.md](00_Overview/STATUS_SYSTEM.md) | 状态与证据等级；TC-001 的能力边界 |
| [METADATA_SCHEMA.md](00_Overview/METADATA_SCHEMA.md) | 统一条目字段与冲突规则 |
| [AGENT_USAGE.md](00_Overview/AGENT_USAGE.md) | Agent 十步工作流与规则类别处理 |
| [VALIDATION_MATRIX.md](00_Overview/VALIDATION_MATRIX.md) | 11 领域 × LEVEL 1-4 验证矩阵 |
| [QC_THRESHOLDS.json](00_Overview/QC_THRESHOLDS.json) | 通用 QC 规则 v2（12 项；只定义逻辑与规则类别） |
| [QC_PROFILES/TC-001.json](00_Overview/QC_PROFILES/TC-001.json) | 首个项目 Profile：帧数/分辨率/fps/主体/黑场/确定性开关 + 13 项项目专用检查 |
| [TECH_BASELINE.md](00_Overview/TECH_BASELINE.md) | 工具版本范围、锚点与复审触发 |
| [ALIASES.md](00_Overview/ALIASES.md) | 中文关键词 → 条目 ID |
| [GAPS.md](00_Overview/GAPS.md) · [CHANGELOG.md](00_Overview/CHANGELOG.md) | 未解决缺口与变更记录 |
| [ArchitectureFoundation04 / Stage 19](experiments/ArchitectureFoundation04/README.md) | 建筑群体、场地布局、施工过程与程序化场景（ARCH-13~16，开发完成/待审核） |
| [MechanicalCamFollower01 实验资产](experiments/MechanicalCamFollower01/knowledge/CAM_FOLLOWER_PRINCIPLES.md) | 径向凸轮—滚子从动件原理、运动规律、可复用模块与验证边界（2026-12-14 归档） |
| [V1.1_REVIEW_REPORT.md](00_Overview/V1.1_REVIEW_REPORT.md) · [V1.1_VALIDATION_REPORT.md](00_Overview/V1.1_VALIDATION_REPORT.md) | 本轮审查与验证结果 |

## 当前状态

- 30 条知识条目：9 `LIMITED_PRODUCTION` / 2 `VERIFIED` / 19 `REVIEWED`；**当前无 PRODUCTION**。
- 机械实验资产：`MechanicalCamFollower01`（凸轮—滚子运动学/几何验证，非动力学；不占 30 条计数）。
- 建筑实验资产：Stage 19 `ArchitectureFoundation04`（ARCH-13~16，506 构件 / 320 关系 / 32 项检查 / 8 s 样片，开发完成/待审核；不占 30 条计数）。
- 地形实验资产：Stage 26 `TerrainFoundation01`（TERR-01～03：地形坐标/高程/数据、地貌学与 9 种参数化地貌模型、地形网格/TIN/LOD/2×2 分块/Blender/Three.js；18/18 + 10/10 + 14/14 + 回归 12/12 + 浏览器 12/12 + 文档 11/11，全量 77/77；**独立审核通过，正式归档完成**（2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`），真实性 GEOMETRY_VALIDATED；最终审核收尾 TASK-01～03 已确认 3 个陡峰异常三角形为解析法线不匹配而非绕序错误并同步性能数据；GAP-182～190 全部保持 OPEN；不占 30 条计数；详见 `experiments/TerrainFoundation01/reports/STAGE26_REPORT.md` §16）。
- 桥梁实验资产：`BridgeFoundation01` Stage 25 `Bridge Foundation 03`（BRDG-09~14：桥面系、空间装配、施工阶段、桥-路-河-地形环境、展示动画、综合验证；9 场景 / 1594 构件 / 444 项模型检查 PASS / 3 段真实构件运动样片，开发完成/待独立审核；不占 30 条计数；详见 `experiments/BridgeFoundation01/STAGE25_REPORT.md`）。
- 地形实验资产：Stage 27 `TerrainFoundation02`（TERR-04～06：峡谷/悬崖/陡坡、河流/湖泊/海岸、岩石/土壤与地表材质；TASK-A 真实 DEM GLO-90 小规模采样接入并完成 DEM-XY-01 非等距修正 dx=190.332348 m / dy=276.35 m、范围 3045.3176×4421.6 m、TASK-B 网格进阶、TASK-C 跨模块组合；测试 9 套件 92/92 PASS（DEM 19/19）；Blender 18/18 ok + 重开验证；Three.js QA 11/11 + 12 截图；**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档前审核基线 `c92749bbccf69908a203692b51ff462eae37dca1`；归档不修改技术内容）；真实性 GEOMETRY_VALIDATED；GAP-182～190 全部保持 OPEN；不占 30 条计数；详见 `experiments/TerrainFoundation02/reports/STAGE27_REPORT.md`、`reports/STAGE27_ARCHIVE_REPORT.md`、`validation/archive_consistency_report.json` 与 `reports/DEM_X_Y_SPACING_INVESTIGATION.md`）。
- 地形实验资产：Stage 28 `TerrainFoundation03`（地貌侵蚀与沉积第一阶段：六大知识模块调研、14 个成熟工具/GitHub 项目对比、7 类算法研究、五层 7 门课程 ERO-01～07 体系设计；**研究/课程设计完成（第一阶段），未写核心代码，未正式归档，等待独立审核**；分支 `learning/terrain-foundation-03`，基线 `4de651edad276a6929c2a1520d9ae227efaaef53`；真实性 `R0_RESEARCH`（无新增模拟/技术资产验证，既有 Stage 26/27 仍 GEOMETRY_VALIDATED）；新增 GAP-191～200 全部 OPEN，GAP-182～190 保持 OPEN；不占 30 条计数；详见 `experiments/TerrainFoundation03/README.md`、`STAGE28_RESEARCH.md`、`STAGE28_TOOLS.md`、`STAGE28_ALGORITHMS.md`、`STAGE28_REFERENCES.md`、`STAGE28_CURRICULUM.md`、`STAGE28_ROADMAP.md`、`GAPS/STAGE28_GAP.md` 与 `TERRAIN_TOTAL_INDEX.md`；2026-12-17 已完成独立审核 TASK-01～05 定点修正（水力/泥沙公式与单位、Thermal Relaxation 术语与 ERO-03 命名、R-01～R-18 学术参考、非等距单元面积 52,598.3443698 m²、引用结构检查 18/18，仍待独立复审）。
- 地形实验资产：Stage 29 `TerrainFoundation04`（ERO-01 地貌侵蚀基本原理与高度场守恒：DEM 契约与 Stage 27 真实 DEM 只读非等距接入、坡度/坡向、D8、Priority-Flood 填洼、汇流累积、体积/质量账本、Landlab/WhiteboxTools 实际对照、Blender/Three.js 同源读取验证；**已通过独立审核，正式归档**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核（未正式归档）；最终审核提交 SHA `890cd583d6dbf4b588059095983915e24bcc10f2`；TASK-06/07/08 修正已纳入；全量测试 100/100 PASS、文档检查 21/21 PASS）；分支 `learning/terrain-foundation-04`，基线 `2339c06f8b8953967c77b45e996d132cfea07b8c`；真实性 `P1_KINEMATIC_MASS_TRANSFER`（仅 DEM 几何/拓扑/账本，不是真实水文/侵蚀模拟，未达 PHYSICS_VALIDATED/ENGINEERING_VALIDATED）；**TASK-06 独立审核修正已完成（2026-12-17）：`grid_nodes` 改用节点控制面积（角 A/4、边 A/2、内 A），17×17 节点贡献面积由 15,200,921.5228722 m² 修正为 13,465,176.1586688 m² 物理足迹，基准体积由 56,065,785,025.69032 m³ 修正为 50,332,052,655.52453 m³；`volumeLedger` 扩展为 15 字段几何一致性检查；新增 NAW/NAF/NAV/GM 共 30 项独立解析与负向算例；修正前 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a` 完整保留**；新增 GAP-201～207 全部 OPEN，GAP-182～200 保持 OPEN；不启动 Stage 30；详见 `experiments/TerrainFoundation04/README.md`、`STAGE29_RESEARCH.md`、`STAGE29_ALGORITHMS.md`、`STAGE29_REFERENCES.md`、`STAGE29_TOOLS.md`、`STAGE29_DATA_CONTRACT.md`、`STAGE29_MASS_LEDGER.md`、`STAGE29_EXPERIMENTS.md`、`STAGE29_GAP.md`、`STAGE29_REPORT.md`、`evidence/EVIDENCE_INDEX.md`）。
- 地形实验资产：Stage 30 `TerrainFoundation05`（ERO-02 水力侵蚀与河流地貌基础研究：径流形成机制、河流侵蚀与河道演化、侵蚀模型与公式体系、成熟工具调研、三维动画技术路线、模型比较与技术选型；**已通过审核，正式归档**（归档日期 2026-12-17；归档前历史状态：研究完成，等待独立审核（未正式归档））；分支 `learning/terrain-foundation-05`，基线 `d93430a4e1ce7442d3448a551a1121145c8e88aa`；真实性 `R0_RESEARCH`（无侵蚀求解器、无正式样片、无物理验证，未达 PHYSICS_VALIDATED/ENGINEERING_VALIDATED）；**独立审核定点修正两轮已完成（2026-12-17）**：第一轮 TASK-01～06（水量平衡区分速率/累计形式、Manning n 量纲 s·m⁻¹ᐟ³、Landlab OverlandFlow 研究、FastScape 许可分层（顶层 BSD-3-Clause / 核心依赖 GPL-3.0）、CAESAR-Lisflood 论文 DOI `10.1002/esp.3478`、公式与单位表）；第二轮 TASK-07～09（控制体拆分为地表/土壤/合并且入渗内部抵消并附数值例子、Stream Power 三指标 \(\Omega_{\mathrm{total}}\) W / \(\Omega\) W/m / \(\Omega/B\) W/m² / \(\omega\) W/m²（整段总功率须乘河段长度，功率指标≠侵蚀速率）、Manning 经典关系与浅水阻力闭合区分；TASK-10 校准 \(G_{\mathrm{in}}\)（外部地下水进入土壤控制体的输入）与 \(D\)（离开土壤控制体的输出）方向术语，土壤水向地下水补给计入 \(D\)、毛管上升计入 \(G_{\mathrm{in}}\)）；文档一致性检查 20/20 PASS（D-01～D-20，仅结构/表述检查，不代表物理验证）；审核依据提交：TASK-11 内容 `5807ba899c084c6d168b63b5a3b842c94134cef2`、验证证据 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`；新增 GAP-208～214 全部 OPEN，GAP-182～207 保持 OPEN；Stage 31 已通过技术验收并正式归档（见下条）；详见 `experiments/TerrainFoundation05/README.md`、`STAGE30_RUNOFF_RESEARCH.md`、`STAGE30_RIVER_GEOMORPHOLOGY.md`、`STAGE30_EROSION_MODELS.md`、`STAGE30_TOOLS_RESEARCH.md`、`STAGE30_3D_VISUALIZATION_DESIGN.md`、`STAGE30_TECHNICAL_ASSESSMENT.md`、`STAGE30_REFERENCES.md`、`STAGE30_REPORT.md`、`STAGE30_GAP.md`、`evidence/EVIDENCE_INDEX.md`）。
- 地形实验资产：Stage 31 `TerrainFoundation06`（ERO-03 坡面重力再分配与休止角松弛：**技术验收通过，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核）；分支 `learning/terrain-foundation-06`，从 Stage30 归档 HEAD `e8a46fa46f863d105dab94d8ee3ae86402794953` 创建；最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`；真实性逐项 P1/P2（运动学/经验近似与极限平衡判据），**完整滑坡物理验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际对照均未完成**；验收证据：`logs/stage31_tests.log` 86/86 PASS、`logs/stage31_render.log` Three.js r160 几何投影 8/8 CHECK PASS；GAP-194/197/198/199/200/214 与 GAP-208～214 全部 OPEN；`main` 与 Stage26～30 未改；未启动 Stage32；TERR 统计口径不变；详见 `experiments/TerrainFoundation06/README.md`、`STAGE31_REPORT.md`、`STAGE31_ALGORITHMS.md`、`STAGE31_GAP.md`、`evidence/EVIDENCE_INDEX.md`）。
- 地形实验资产：Stage 32 `TerrainFoundation07`（ERO-04 风力侵蚀、沙丘形成与迁移：**技术验收通过，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成 / 已按 TASK-STAGE32-FIX-01 与 FIX-02 完成审核修正 / 等待独立审核（未正式归档））；分支 `learning/terrain-foundation-07`，从 Stage31 正式归档基线 `269378bdda0055d79ab56f6ecce7f8f4a691939f` 创建；技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`；真实性 **P2_EMPIRICAL_PROCESS**（CA 对照 P0/P1 教学近似；坡度—风速反馈为未标定教学启发式），**AeoLiS 实际对照、参数标定、活性层厚度演化等未完成，不得称真实物理验证**；稳定性 `dtMax_s` 为参考步长启发式，不构成逐控制体局部 CFL 保证；验收证据：`logs/stage32_tests.log` 67/67 PASS、`logs/stage32_render.log` Three.js r160 几何投影 10/10 PASS（Canvas 2D 表达，**非 WebGL**；**Blender 未安装、未运行**）；GAP-195/197/198/199/214 与历史 GAP 全部 OPEN；`main` 与 Stage26～31 未改；未启动 Stage33；TERR 统计口径不变；详见 `experiments/TerrainFoundation07/README.md`、`STAGE32_REPORT.md`、`STAGE32_ALGORITHMS.md`、`STAGE32_GAP.md`、`evidence/EVIDENCE_INDEX.md`）。
- 地形实验资产：Stage 33 `TerrainFoundation08`（ERO-05 冰川运动与冰川侵蚀：1D SIA/Glen + SMB + 滑动 + 侵蚀 + 概念沉积账本；**已通过技术验收并正式归档**（归档日期 2026-12-19；正式验收结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；归档前历史状态：开发完成 / TASK-STAGE33-04 最终验收准备完成 / 等待独立审核）；归档分支 `learning/terrain-foundation-08`，归档前基线 `0c5c3088e338d8363bb68dfd2976f97c917d590b`；真实性 **P2_TEACHING_APPROXIMATION**（不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）；V12-BUELER-1D 32/32 PASS，V12-CISM 与原始 V12 NOT_RUN，Blender 本体未安装、实际导入 NOT_RUN；全量 64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN（沿用已审核证据，非归档任务重跑）；M6 FIX-01～FIX-05 完成双端契约加固；M6 载荷 SHA `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`；所有历史 GAP 保持 OPEN；Cycles 归 FUTURE_LEARNING；不占 30 条计数；不启动 Stage34；详见 `experiments/TerrainFoundation08/README.md`、`STAGE33_ARCHIVE_REPORT.md`、`STAGE33_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE33_TEST_REPORT.md`、`STAGE33_GAP.md`）。
- 地形实验资产：Stage 34 `TerrainFoundation09`（ERO-06 海岸侵蚀、岸线变化与沉积：CERC 沿岸输沙 + 一线岸线 + 简化剖面几何表达 + 泥沙账本；**已正式归档**（归档日期 2026-12-19；结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；归档分支 `archive/stage34-ero-06`，从开发 HEAD `057243cecccf66772ae33a98fe6d07948acac8dc` 创建；开发分支 `learning/terrain-foundation-09` 保留）；真实性 **P2_EMPIRICAL_PROCESS**（未标定、合成波浪、非工程岸线预测，不宣称 PHYSICS_VALIDATED/ENGINEERING_VALIDATED）；沿用已审核证据：自动化 50 项 = 49 PASS + 1 PARTIAL + 0 FAIL + 0 NOT_RUN，浏览器烟测 13/13、Blender/Cycles 10/10 PASS；**V14 保持 PARTIAL**，第三类海岸特征缺失与 Stage27→Stage34 一一单元对应缺失保留 OPEN_GAP，历史 GAP 全 OPEN；FIX-01/02 提交 `d8263cc`/`057243c`；不启动 Stage35；详见 `experiments/TerrainFoundation09/STAGE34_ARCHIVE_REPORT.md`、`STAGE34_ARCHIVE_MANIFEST.md`、`STAGE34_FINAL_REPORT.md`、`STAGE34_FINAL_ACCEPTANCE_MATRIX.md`、`evidence/v14_geometry_mapping_fix02.json`）。
- 13 个专业领域：原 10 个 + 角色绑定、视觉特效、后期声音。
- TC-001：PASSED，但仅验证最小 Web 技术用例；不能证明完整 3D 影视生产能力。
- GAP-001~005 已关闭；新增 GAP-006~012 记录未验证方向与 LEVEL 3/4 缺口。

## 目录

| 目录 | 内容 |
|------|------|
| `00_Overview` | 索引、状态体系、元数据、Agent 规范、验证矩阵、报告、阈值、别名、版本基线 |
| `01`–`10` | 原有 10 个专业领域 |
| `11`–`13` | 角色动画与绑定、视觉特效与模拟、后期制作与声音设计 |
| `artifacts/TC-001` | 渲染脚本、150 帧 PNG、preview.mp4、量化证据与校验报告 |

## 自动化校验

```bash
node 00_Overview/metadata_validator.mjs                    # 严格状态/证据映射 + 全库检查
node 00_Overview/tests/test_metadata_validator.mjs         # 22 个状态组合/一致性用例
node 00_Overview/tests/test_validate_qc.mjs                # 17 个 QC 边界与失败用例
node 00_Overview/tests/run_final_tests.mjs                 # 最终汇总测试（含链接/JSON/记忆清理）
node 00_Overview/link_checker.mjs                          # 内部链接校验
node artifacts/TC-001/src/validate_qc.mjs --project TC-001 # 通用 runner + TC-001 Profile
```

新项目：复制 `00_Overview/QC_PROFILES/TC-001.json` 为 `{project_id}.json`，改项目参数后用 `--project {project_id}` 调用。TC-001 的 150 帧、24fps、ballY、帧目录只属于 TC-001，不是默认规则。

依赖安装（仅在本地重新渲染时需要）：

```bash
cd artifacts/TC-001
npm install
CHROME_PATH="/path/to/chrome" node src/render.mjs  # 需本地 HTTP 服务；不硬编码本机路径
```

公开仓库不含 `.workbuddy/`（Agent 私人记忆与会话数据）；该目录仅存在于本地工作环境。
