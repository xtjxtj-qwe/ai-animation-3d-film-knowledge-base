# STAGE 29 证据索引

> 分支：`learning/terrain-foundation-04`；基线：`2339c06f8b8953967c77b45e996d132cfea07b8c`
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**；所有自动化检查只在其声明的几何/拓扑/结构范围内有效，不代表物理验证。
> TASK-06 修正前 HEAD：`50646b17908585657ef0667b09e53fdcbef0a81a`（保留全部旧代码/旧账本证据）；修正不启动新阶段，GAP-201～207 保持 OPEN。

## 1. 输入数据与保护

| 资产 | 路径 | 哈希/数值 | 说明 |
|---|---|---|---|
| Stage 27 真实 DEM（只读，未修改） | `experiments/TerrainFoundation02/data/real_dem_mount_rainier.json` | 文件 SHA-256 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`；elevations SHA-256 `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3` | 17×17 节点，`dx=190.332348 m`、`dy=276.35 m`、单格面积 52,598.3443698 m²；运行前后 SHA 不变 |
| 本阶段真实 DEM 分析 | `data/stage29_real_dem_analysis.json` | SHA-256 前缀 `fa7fc82c6773db6c`；88,427 bytes | 289 节点 elevation/slope/aspect/D8/fill/accumulation 与账本全量数值；新增 `grid.nodeAreaWeights`，汇流/体积为节点控制面积口径 |
| 同源可视化 payload | `data/stage29_visualization_payload.json` | SHA-256 前缀 `01eb27313b0616d9`；52,413 bytes | Blender 与 Three.js 共用；`scientific_data_modified_by_display=false`；新增 `source.stage29_node_control_area_m2` 与等权包络对照 |
| 填洼差异夹具 | `data/compare_square_5x5.json` / `.asc` | JSON 前缀 `83ad863d8274a200`；ASC 前缀 `8d00f01676199ad4` | 5×5、dx=dy=10 m、中心 0→4 m、体积 400 m³；工具/可视化共用 |
| 坡面夹具 | `data/compare_slope_5x5.json` / `.asc` | JSON 前缀 `827fef59a72ae29e`；ASC 前缀 `a4210eddcca3f968` | 5×5 D8/汇流工具对照夹具（cell_centered 口径不变，stats 新增 areaBasis） |
| 非等距夹具 | `data/compare_nonuniform_4x4.json` | 前缀 `db563cf5e005284e` | 4×4、dx=100 m/dy=200 m，Landlab tuple spacing 对照 |

## 2. 代码与脚本入口

| 角色 | 文件 | 关键证据 |
|---|---|---|
| 数据契约 | `src/grid_contract.js` | schema `terrain-erosion-grid-v1`、校验、ASCII/Stage27 只读适配、gridBounds 节点边界修正；TASK-06 新增 `getSampleAreaWeights`、`sampleAreaLedger`、`assertSameGridGeometry`（15 字段） |
| 算法 | `src/terrain_algorithms.js` | slopeAspect、routeD8、analyzeFlowGraph、flowAccumulation、fillDepressionsPriorityFlood、computeVolume/volumeLedger/fillLedger/massLedger；TASK-06 统一按节点控制面积积分 |
| 导出脚本 | `scripts/export_stage29_assets.mjs` | 生成真实 DEM 分析、可视化 payload 与工具夹具 |
| Landlab 对照 | `scripts/compare_landlab.py` | 子进程实际调用 Landlab 2.12.0；结果 `validation/landlab_comparison.json` |
| Whitebox 对照 | `scripts/compare_whitebox.py` | 子进程实际调用 `whitebox_tools.exe` v2.4.0；记录异常；结果 `validation/whitebox_comparison.json` |
| Blender 读取 | `scripts/verify_blender.py` | Blender background 读取同源 payload、写顶点属性与 `.blend`；结果 `validation/blender_report.json` |
| Three.js 场景 | `three/stage29_scene.html`、`three/stage29_scene.js` | 7 张截图；`window.STAGE29.probe()` 探针；结果 `validation/threejs_report.json` |
| 测试 | `tests/test_terrain_algorithms.mjs`、`tests/test_real_dem.mjs`、`tests/test_node_area_weights.mjs`、`tests/test_geometry_mismatch.mjs`、`tests/test_browser_qa.mjs`、`tests/test_documents.mjs`、`tests/run_all.mjs` | 全部机器可读检查与汇总；TASK-06 四份验证 JSON 见 `validation/` |

## 3. 运行命令与结果记录

| # | 命令（工作目录 `experiments/TerrainFoundation04`） | 结果 | 证据文件 |
|---|---|---|---|
| 1 | `node tests/test_terrain_algorithms.mjs` | **22/22 PASS**，failed=0 | `validation/stage29_algorithm_tests.json`（checks T-01～T-22；同时写 `stage29_real_dem_run.json`） |
| 2 | `node tests/test_real_dem.mjs` | **6/6 PASS**，failed=0（RDEM-05 已按节点控制面积更新） | `validation/stage29_real_dem_check.json`（RDEM-01～06） |
| 3 | `node tests/test_node_area_weights.mjs` | **8/8 + 7/7 PASS**（NAW/NAF/NAV 独立解析算例） | `validation/stage29_node_area_weights.json`、`validation/stage29_node_volume_ledger.json` |
| 4 | `node tests/test_geometry_mismatch.mjs` | **15/15 PASS**（GM-01～15，拒绝而非文本匹配） | `validation/stage29_geometry_mismatch_tests.json` |
| 5 | `node scripts/export_stage29_assets.mjs` | 生成 7 个 data 文件/质量分析/可视化 payload（节点控制面积口径） | `data/*`（不修改 Stage27） |
| 6 | `E:\Temp\tf04-tools-venv\Scripts\python.exe scripts/compare_landlab.py` | **4/4 PASS**（LL-01～03 数值逐格对照；LL-04 节点面积语义差异核对） | `validation/landlab_comparison.json` |
| 7 | `E:\Temp\tf04-tools-venv\Scripts\python.exe scripts/compare_whitebox.py` | **3/3 PASS**（WB-01～03；WB-03 为异常检测并拒绝） | `validation/whitebox_comparison.json` |
| 8 | `"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --python scripts/verify_blender.py` | **4/4 PASS**（BL-01～04） | `validation/blender_report.json`、`renders/stage29_terrain_verified.blend` |
| 9 | `node tests/test_browser_qa.mjs` | **10/10 PASS**（TH-01～08、INT-01～02）；0 页面 JS 异常 | `validation/threejs_report.json`、`renders/views/*.png` |
| 10 | `node tests/test_documents.mjs` | 文档/引用/索引/GAP/保护/证据结构检查 **21/21 PASS**（D-01～D-21；**不代表物理验证**） | `validation/stage29_docs_check.json`（`checked_head` 为实际 HEAD） |
| 11 | `node tests/run_all.mjs` | 10 套件汇总 | `validation/stage29_test_summary.json` |

**真实 DEM 关键实测值**（直接读取 `validation/stage29_real_dem_run.json` / `stage29_real_dem_check.json`）：

- elevation hash：`75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3`；源文件 SHA 前后 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`。
- 坡度：min 3.6208963875711593°、max 50.75191800798209°、mean 32.52838461918285°；289 有效/已计算，0 平地。
- D8：64 outlet、225 downhill、0 flatResolved、0 sink、raw/filled 无环。
- 填洼（open_edge，节点控制面积）：processed 289、changed 0、maxDepth 0、filledVolume 0 m³；账本 before=after=**50,332,052,655.52453 m³**、residual 0、tolerance 0.050332052655524526 m³、conserved。修正前等权 56,065,785,025.69032 m³（tolerance 0.056065785025690325）仅作历史对照。
- 汇流（节点控制面积）：maxUpstreamCells 32（节点数）、maxContributingArea **1,656,847.8476487002 m²**、outletTerminalArea **13,465,176.158668797 m²**、totalValidArea **13,465,176.158668835 m²**、residual 3.725290298461914e-8 m²、partitionConserved。修正前等权 1,683,147.0198336004 / 15,200,921.522872208 / 15,200,921.522872202 m² 仅作历史对照。
- 非等距/面积：`dx=190.332348`、`dy=276.35`、单格 `cellArea=52,598.3443698 m²`；节点控制面积 = 物理网格足迹 13,465,176.1586688 m²（16×16）；等权包络 15,200,921.5228722 m²（17×17，仅对照）；bounds X 0–3045.317568 m、Y 0–4421.6 m。
- **TASK-06 节点权重**：3×3 权重 50/100/200 m²、总和 800；17×17 总权重 = 13,465,176.1586688 m²；NoData 权重 0；`assertSameGridGeometry` 检查 15 字段；四份验证 JSON：`stage29_node_area_weights.json`（8/8）、`stage29_node_volume_ledger.json`（7/7）、`stage29_geometry_mismatch_tests.json`（15/15）、`stage29_task06_summary.json`。

## 4. 工具对照证据摘要

| 检查 | 结果 | 证据 |
|---|---|---|
| LL-01（Landlab 2.12.0 Priority-Flood fill） | 5×5 pit 填后高程逐格一致、changed=1、volume=400 m³ | `validation/landlab_comparison.json` |
| LL-02（Landlab D8 5×5） | 内部 3×3 上游单元数/面积一致 | 同上 |
| LL-03（Landlab 4×4 dx=100/dy=200） | 内部 2×2 汇流/面积一致（40000/20000 m²） | 同上 |
| LL-04（Landlab 节点面积语义核对） | 本阶段手工解析 3×3 角 50/边 100/内 200、总和 800=4A；Landlab `cell_area_at_node` 仅 core=200、边界 0、总和 200=(W−2)²A；定义不同，显式记录差异不宣布一致 | 同上 |
| Landlab 口径汇总 | LL-01～03 为三项实际数值逐格对照；LL-04 为语义差异核对，不是同类数值对照；综合 4/4 PASS，不宣称 core-node area 与本阶段完整节点控制面积总和一致 | 同上 |
| WB-01（WBT 二进制 `FillDepressions`） | 5×5 pit 填后高程逐格一致、volume=400 m³ | `validation/whitebox_comparison.json` |
| WB-02（WBT `D8Pointer` + `D8FlowAccumulation`） | 运行成功；WBT 西南角累积 25，不强制边界全 outlet；与 open_edge 策略不同，不做相等断言 | 同上 |
| WB-03（WBT `BreachDepressions`） | 输出 max_abs 4,499,999,999,999,996（`-4.5e15` 级）非物理异常，`plausible=false`，拒绝采纳 | 同上 |
| 未运行工具 | GDAL（Python 3.13 无 wheel/无 CLI）、GRASS/TauDEM（本地无 CLI）、RichDEM（仅安装/许可调研）、Whitebox Next Gen（仅调研） | `STAGE29_TOOLS.md` §1/§4 |

## 5. Blender / Three.js 证据

- **Blender**（`validation/blender_report.json`）：`blender_version=4.5.10 LTS`；BL-01 bounds x 0–3045.317568、y 0–4421.6、z 2882–4399，289 vertices / 256 faces，坐标差 0；BL-02 属性差值（slope 3.72e-7°、贡献面积样例 1,025,667.6875 m² / float32 差 0.0277 m²，节点控制面积口径）；BL-03 重建 elevation 哈希与源哈希一致；BL-04 5×5 填洼 before/after 中心 0→4 m、volume 400 m³。
- **Three.js**（`validation/threejs_report.json`）：r160；TH-01 同源真实 DEM 289v/512t、dx/dy/scale 1:1/scientific_data_modified=false；TH-02～05 四模式非背景比例约 0.1396–0.1400、GL error 0（flow 模式 450 顶点 D8 线段）；TH-06 填洼 fixture before/after/diff 中心 0→4 m、深度 4 m、wireframe 存在；TH-07 非法 dataset/mode 抛错；TH-08 页面异常 0；INT-01/02 与 Blender 尺寸/哈希/填洼值一致。
- **截图/模型**：
  - `renders/views/stage29_01_elevation.png`（86,390 B，前哈希 `406464f1c6dc8092`）
  - `stage29_02_slope.png`（113,283 B，`ab272a06495d1c49`）
  - `stage29_03_flow_d8.png`（135,360 B，`6369f943ddc084cc`）
  - `stage29_04_accumulation.png`（92,792 B，`5b588adfb8f88e4a`；节点控制面积标量场重绘）
  - `stage29_05_fill_before.png`（91,472 B，`efd6c00ffb589cc0`）
  - `stage29_06_fill_after.png`（79,401 B，`ac4f2e6fa58ea19b`）
  - `stage29_07_fill_diff.png`（58,596 B，`9fc27896c02c4388`）
  - `renders/stage29_terrain_verified.blend`（464,293 B，前缀 `29f3be900c1f04a1`；属性含节点控制面积口径）
- 说明：真实 DEM 17×17 窗口 fillDepth 全 0，填洼前后差异由 5×5 合成夹具显示，已明确标注，不伪造真实 DEM 差异。

## 6. 文档/引用/保护证据

- 必需文档：`README.md`、`CONVENTIONS.md`、`STAGE29_RESEARCH.md`、`STAGE29_ALGORITHMS.md`、`STAGE29_REFERENCES.md`、`STAGE29_TOOLS.md`、`STAGE29_DATA_CONTRACT.md`、`STAGE29_MASS_LEDGER.md`、`STAGE29_EXPERIMENTS.md`、`STAGE29_GAP.md`、`STAGE29_REPORT.md`、`evidence/EVIDENCE_INDEX.md`。
- 学术参考：`STAGE29_REFERENCES.md` R29-01～R29-06（DOI 经 Crossref 核验）+ O-01～O-08 官方工具/数据来源，并关联 `STAGE29_RESEARCH.md`/`STAGE29_ALGORITHMS.md` 章节。
- GAP：`STAGE29_GAP.md` 新增 GAP-201～207 全部 OPEN；根 `00_Overview/GAPS.md` 更新进展但保持 GAP-182～190、GAP-191～200 及历史 GAP OPEN。
- 根索引：`README.md`、`00_Overview/INDEX.md`、`00_Overview/CHANGELOG.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/GAPS.md` 增加 Stage 29 入口/记录（不修改 protected 目录）。
- 检查绑定：`validation/stage29_docs_check.json` 由 `tests/test_documents.mjs` 在内容冻结提交上运行生成，`checked_head` 记录实际 HEAD；证据 JSON 随后单独提交，最终分支 HEAD 为证据提交（见交付消息/`stage29_report`）。检查仅证明文档/引用/索引/保护/证据结构一致，**不是物理验证**。
- 保护核验：`git diff --name-only 2339c06f8b8953967c77b45e996d132cfea07b8c..HEAD -- experiments/TerrainFoundation01 experiments/TerrainFoundation02 experiments/TerrainFoundation03` 应为空；`main`/`origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；3 个用户 `.miora` 未提交。

## 6.1 TASK-06 修正证据（独立审核定点修正）

| 项目 | 路径/字段 | 证据 |
|---|---|---|
| 节点面积权重数学定义 | `src/grid_contract.js` `getSampleAreaWeights` / `sampleAreaLedger` | 角 A/4、边 A/2、内 A；无 NoData 时总和 =(W−1)(H−1)A；NoData 权重 0 |
| 几何一致性断言 | `src/grid_contract.js` `assertSameGridGeometry` / `GRID_GEOMETRY_FIELDS` | 15 字段逐项抛错；GM-01～15 证明拒绝输入 |
| 汇流面积修正 | `src/terrain_algorithms.js` `flowAccumulation` | `C_k=w_k+ΣC_up`；真实 DEM 终端 13,465,176.158668797 m² |
| 体积账本修正 | `computeVolume` / `volumeLedger` / `fillLedger` / `fillDepressionsPriorityFlood` | 真实 DEM 基准体积 50,332,052,655.52453 m³；合成 5×5 仍 400 m³ |
| 四份验证 JSON | `validation/stage29_node_area_weights.json`、`stage29_node_volume_ledger.json`、`stage29_geometry_mismatch_tests.json`、`stage29_task06_summary.json` | 实际运行时间、HEAD、总数、PASS/FAIL、解析算例、期望/实际/容差、`cannot_prove` |
| 修正前证据保留 | Git HEAD `50646b17908585657ef0667b09e53fdcbef0a81a` | 旧代码/旧账本/旧 JSON 未经重写；修正前后数值并列于报告与本报告 |

## 7. 未解决/未运行边界（指引）

- 未实现/未验证：D∞/MFD、Depression Breaching、真实水文/侵蚀/泥沙、完整河网分级/流域面、GDAL/GRASS/TauDEM 本地运行、RichDEM 数值对照、完整 Blender 材质/成片/Remotion 时间轴、质量参数标定 → GAP-201～207。
- 不得用本索引/截图/文档检查替代独立物理/工程审核；本阶段状态为“开发完成，等待独立审核”，不正式归档，不启动 Stage 30。