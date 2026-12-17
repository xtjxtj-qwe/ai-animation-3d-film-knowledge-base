# STAGE 29 阶段执行报告（ERO-01 地形计算基础）

> 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
> 分支：`learning/terrain-foundation-04`（从 `learning/terrain-foundation-03` 最终 HEAD 创建）
> 基线 SHA：`2339c06f8b8953967c77b45e996d132cfea07b8c`（Stage 28 最终 HEAD）
> 实验目录：`experiments/TerrainFoundation04/`
> 阶段状态：**已通过独立审核，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成，等待独立审核（未正式归档）；最终审核提交 SHA `890cd583d6dbf4b588059095983915e24bcc10f2`；不启动 Stage 30）
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**
> 执行/记录日期：2026-12-17（Asia/Shanghai）
> **TASK-06 独立审核修正（历史记录）**：修正前 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a`；修正内容冻结 HEAD 与最终 HEAD 见交付消息及 `validation/stage29_task06_summary.json`。该任务当时为 Stage 29 定点修正，不归档、不启动 Stage 30；正式归档状态见下节。

## 0. 正式归档记录（ERO-01-ARCHIVE-01）

- **阶段名称**：Stage 29 / ERO-01 地貌侵蚀基本原理与高度场守恒。
- **状态**：已通过独立审核，正式归档；归档日期 2026-12-17（Asia/Shanghai）。
- **最终审核提交 SHA**：`890cd583d6dbf4b588059095983915e24bcc10f2`。
- **归档前状态（历史）**：开发完成，等待独立审核（未正式归档）。
- **修正记录**：TASK-06 补齐节点控制面积权重与体积账本几何一致性；TASK-07 清理 `package.json` 重复键、测试入口说明与 Landlab 口径；TASK-08 补齐 Stage26 目录保护路径并增加保护列表自检。三项修正均已通过审核，归档不重跑、不改写已验收算法、数据或验证结果。
- **验证结果**：全量测试 `100/100 PASS`（10 套件，0 FAIL）；文档/引用/索引/GAP/保护检查 `21/21 PASS`；D-19 保护检查 PASS。验证 JSON 绑定代码冻结提交 `efe504e6b9a86681ef1fd7fdf9962468368eda11`，避免自引用。
- **真实性等级**：`P1_KINEMATIC_MASS_TRANSFER`；仅 DEM 几何契约、D8 拓扑、Priority-Flood、汇流与体积/质量代数账本，不是完整水文/侵蚀/泥沙物理模拟，未达 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **保护**：未修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、Stage 26/27/28 技术成果、已验收算法、真实 DEM、Blender 资产、Three.js 场景与验证结果；GAP-182～207 全部保持 OPEN；未启动 Stage 30。

## 1. 执行摘要

Stage 29 / ERO-01 已按任务书 TASK-01～08 的顺序完成地形计算基础建设与验证，并**不开启新阶段**：

- 只读接入 Stage 27 Mount Rainier 17×17 真实 DEM 与 DEM-XY-01 非等距网格；
- 实现统一 DEM 数据契约、ESRI ASCII 适配、坡度/坡向、D8（物理坡降）、流向图检查、Priority-Flood 填洼、拓扑汇流累积、体积差/填洼/质量代数账本；
- Landlab 与 WhiteboxTools 实际运行对照；其他工具调研/安装/未运行原因记录清晰；
- Blender 4.5 与 Three.js r160 从同源 payload 验证网格/标量场与填洼前后差异；
- 文档、索引、GAP-201～207、证据索引、自动化检查齐备；
- **TASK-06 独立审核修正已完成**：`grid_nodes` 节点控制面积权重统一接入汇流/体积/填洼账本；`volumeLedger` 扩展为 15 字段几何一致性检查；新增 30 项独立解析与负向算例；真实 DEM 汇流/体积口径已同步到数据、payload、Blender/Three.js 与全部报告；
- 本阶段严格停在 ERO-01：**没有**实现 D∞/MFD、破洼、侵蚀引擎、水文/泥沙模拟或展示性长样片。

## 2. 基线与保护检查

- **工作前检查**：确认本地/远端 `learning/terrain-foundation-03` 实际最新 HEAD 为 `2339c06f8b8953967c77b45e996d132cfea07b8c`；工作区仅有用户原有未跟踪 `.miora` 文件（不提交）；从该 SHA 创建/切换到 `learning/terrain-foundation-04`。
- **`main` 保护**：本地 `main` 与 `origin/main` 均保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；`git diff --name-only 2339c06...HEAD -- experiments/TerrainFoundation01 experiments/TerrainFoundation02 experiments/TerrainFoundation03` 为空（见 `validation/stage29_docs_check.json` 保护检查）。
- **Stage 26/27/28 保护**：未修改/覆盖已归档 Stage 26/27 目录与已审核 Stage 28 目录；Stage 27 源文件 SHA-256 运行前后均为 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`；未关闭 GAP-182～200；未启动 Stage 30；TASK-06 当时未正式归档 Stage 29（已于本次归档任务中更新，见 §0）；3 个 `.miora` 文件未提交。
- **提交与检查绑定**：内容冻结提交包含全部代码/文档/数据/测试与技术验证证据；`tests/test_documents.mjs` 在内容冻结提交上运行，生成 `validation/stage29_docs_check.json`（`checked_head` 为检查时实际 `git rev-parse HEAD`，即内容冻结提交 SHA），该 JSON 随后单独作为证据提交；最终分支 HEAD 为证据提交 SHA。**交付消息记录修正前 HEAD、内容冻结提交 SHA、最终分支 HEAD SHA 与远端 HEAD SHA**；本报告不把自身提交之后的证据提交 SHA 写成固定常量，以避免**构造性自引用**（检查结果 JSON 的 `checked_head` 指向被检查的内容冻结提交，而非包含该 JSON 的后续提交）。
- **TASK-06 修正前证据保留**：修正前 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a` 保留全部旧代码/旧账本/旧 JSON；本任务不改 `main`（仍 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`），不改 Stage 26/27/28 目录，Stage 27 源文件 SHA 仍 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`。历史数值只在修正对照字段中出现，不冒充现行口径。

## 3. 实际新增/修改文件清单

均位于 `experiments/TerrainFoundation04/`（根索引/路线图/GAP/CHANGELOG/README 与 `.gitignore` 的文档同步在根记录中列出）：

- **代码/算法**：`src/grid_contract.js`、`src/terrain_algorithms.js`
- **测试**：`tests/test_utils.mjs`、`tests/test_terrain_algorithms.mjs`、`tests/test_real_dem.mjs`、`tests/test_browser_qa.mjs`、`tests/test_documents.mjs`、`tests/run_all.mjs`、`tests/test_node_area_weights.mjs`、`tests/test_geometry_mismatch.mjs`
- **脚本**：`scripts/export_stage29_assets.mjs`、`scripts/compare_landlab.py`、`scripts/compare_whitebox.py`、`scripts/verify_blender.py`
- **Three.js**：`three/stage29_scene.html`、`three/stage29_scene.js`
- **数据**：`data/compare_square_5x5.json`、`data/compare_square_5x5.asc`、`data/compare_slope_5x5.json`、`data/compare_slope_5x5.asc`、`data/compare_nonuniform_4x4.json`、`data/stage29_real_dem_analysis.json`、`data/stage29_visualization_payload.json`
- **Blender 资产/截图**：`renders/stage29_terrain_verified.blend`、`renders/views/stage29_01_elevation.png`、`stage29_02_slope.png`、`stage29_03_flow_d8.png`、`stage29_04_accumulation.png`、`stage29_05_fill_before.png`、`stage29_06_fill_after.png`、`stage29_07_fill_diff.png`
- **文档**：`README.md`、`CONVENTIONS.md`、`STAGE29_RESEARCH.md`、`STAGE29_ALGORITHMS.md`、`STAGE29_REFERENCES.md`、`STAGE29_TOOLS.md`、`STAGE29_DATA_CONTRACT.md`、`STAGE29_MASS_LEDGER.md`、`STAGE29_EXPERIMENTS.md`、`STAGE29_GAP.md`、`STAGE29_REPORT.md`、`evidence/EVIDENCE_INDEX.md`
- **机器可读验证**：`validation/stage29_algorithm_tests.json`、`validation/stage29_real_dem_run.json`、`validation/stage29_real_dem_check.json`、`validation/stage29_node_area_weights.json`、`validation/stage29_node_volume_ledger.json`、`validation/stage29_geometry_mismatch_tests.json`、`validation/stage29_task06_summary.json`、`validation/landlab_comparison.json`、`validation/whitebox_comparison.json`、`validation/blender_report.json`、`validation/threejs_report.json`、`validation/stage29_docs_check.json`、`validation/stage29_test_summary.json`
- **配置文件**：`package.json`

## 4. 工具安装与实际运行情况

| 工具 | 实际安装/运行 | 结果/异常 | 证据 |
|---|---|---|---|
| Landlab 2.12.0（MIT） | venv 安装；`PriorityFloodFlowRouter(fill, epsilon=False)` + `FlowAccumulator(D8)` 实际运行，并核对 `cell_area_at_node` 语义 | 4/4 PASS：LL-01～03 为 3 项实际数值逐格对照（5×5 填洼 400 m³、5×5 D8 内部累积、4×4 dx=100/dy=200 非等距内部 2×2 累积/面积）；LL-04 为节点控制面积手工解析与 Landlab core-node area 语义差异核对，不宣称两者面积总和一致 | `validation/landlab_comparison.json` |
| WhiteboxTools 二进制 v2.4.0 / whitebox 2.3.6（open core MIT） | venv 安装；直接 CLI 运行 `FillDepressions`、`D8Pointer`、`D8FlowAccumulation`、`BreachDepressions` | 3/3 PASS（含 1 项异常检测）：Fill 一致（400 m³）；D8 运行成功但边界策略不同（西南角累积 25，不伪造相等）；Breach 输出 -4.499e15 级非物理异常，检测并拒绝；wrapper Fill 异常大数/ASCII 头空格已记录并绕过 | `validation/whitebox_comparison.json` |
| RichDEM（GPL-3.0） | venv 安装 `richdem-rs 0.2.1`/`py-richdem 2.2.0rc3`；未数值对照 | 已记录 GPL-3.0，不能当 MIT/BSD；不作运行结果声明 | `STAGE29_TOOLS.md` |
| TauDEM 5.5.0（GPL v3） | 本地无 CLI，未安装/未运行 | 仅官方资料/许可调研 | `STAGE29_TOOLS.md` |
| GRASS GIS 8.6.0（GPL） | 本地无 CLI，未安装/未运行 | 仅官方模块/许可调研 | `STAGE29_TOOLS.md` |
| GDAL（MIT） | `pip --only-binary=:all: gdal` 在 Python 3.13 Windows 无匹配 wheel；本地无 CLI，未运行 | 只做官方文档/许可/能力调研，不声称已运行 | `STAGE29_TOOLS.md` |
| Whitebox Next Gen（Rust） | 仅仓库/许可调研，未运行 | 仓库含 MIT/Apache 双许可文件，GitHub API 显示 NOASSERTION，后续需逐文件核对 | `STAGE29_TOOLS.md` |

## 5. 算法实现清单与数据契约数

- `grid_contract.js`：`GRID_SCHEMA='terrain-erosion-grid-v1'`、`validateGridContract`、`assertValidGrid`、`createGrid`、`parseEsriAsciiGrid`、`esriAsciiToGrid`、`cellAreaM2`、`getSampleAreaWeights`、`sampleAreaLedger`、`assertSameGridGeometry`（15 字段）、`gridBounds`、`loadStage27RealDem`、`hashElevationArray`、`fileSha256`。
- `terrain_algorithms.js`：`slopeAspect`、`routeD8`、`analyzeFlowGraph`、`flowAccumulation`、`fillDepressionsPriorityFlood`、`computeVolume`、`volumeLedger`、`fillLedger`、`massLedger`；方向码/常量 `OUTLET=0, NODATA=-1, UNRESOLVED_SINK=-2`。
- 参数/口径：
  - 行序 `south_to_north`；边界 `open_edge`；NoData=`null`；平坦策略默认 `bfs_to_outlet`（可 `sink_marker`）。
  - `dx=190.332348 m`, `dy=276.35 m`, `cellArea=52,598.3443698 m²`（单格）；Stage 27 节点控制面积 = 物理足迹 `13,465,176.1586688 m²`（16×16，角 A/4、边 A/2、内 A），等权包络 `15,200,921.5228722 m²`（17×17，仅历史对照，不再作为贡献面积）。
  - 坡度/坡向：内部中心差分、边界/NoData 单侧差分、dx/dy 独立；坡向北=0°顺时针，平地 null。
  - D8：坡降 `(z-z_n)/实际距离`，对角 `hypot(dx,dy)`；边界 outlet、NoData -1、无有效下游 -2；`analyzeFlowGraph` 检测非法/越界/指 NoData/环流。
  - Priority-Flood：8 邻域最小堆、无 epsilon、不原地修改输入；未与边界连通的有效单元记录 `unprocessed`。
  - 汇流（TASK-06 修正）：Kahn 拓扑排序，`contributingArea[k] = w[k] + ΣcontributingArea[upstream]`，`upstreamCellCount` 仍为节点数；分区守恒残差容差 `max(1e-7, 1e-12*totalValidArea)`。
  - 体积账本（TASK-06 修正）：`ΔV=Σ((z_after−z_before)*w_k)`；`assertSameGridGeometry` 强制 15 字段一致；NoData 掩膜不一致记录错配面积并判不守恒；容差 `max(1e-9, 1e-12*|beforeVolume|)`；质量 `rho_b=rho_s*(1-porosity)`、`solidMass=rho_s*(1-porosity)*volume`，教学算例 ρs=2650、λ=0.4 → ρb=1590 kg/m³、636,000 kg。

## 6. 自动化测试、负向测试与非等距验证结果

### 6.1 测试汇总（实际运行，来自 `validation/`）

| 套件 | 通过/总数 | FAIL | 证据 |
|---|---:|---:|---|
| 算法与负向测试（T-01～T-22） | 22/22 | 0 | `validation/stage29_algorithm_tests.json` |
| 真实 DEM 专用检查（RDEM-01～06） | 6/6 | 0 | `validation/stage29_real_dem_check.json` |
| TASK-06 节点权重/汇流（NAW-01～04、NAF-01～04） | 8/8 | 0 | `validation/stage29_node_area_weights.json` |
| TASK-06 节点体积账本（NAV-01～07） | 7/7 | 0 | `validation/stage29_node_volume_ledger.json` |
| TASK-06 几何负向（GM-01～15） | 15/15 | 0 | `validation/stage29_geometry_mismatch_tests.json` |
| Landlab 对照（LL-01～03 数值对照，LL-04 语义核对） | 4/4 | 0 | `validation/landlab_comparison.json` |
| WhiteboxTools 对照（WB-01～03，含异常检测） | 3/3 | 0 | `validation/whitebox_comparison.json` |
| Blender 同源读取（BL-01～04） | 4/4 | 0 | `validation/blender_report.json` |
| Three.js + 跨引擎（TH-01～08, INT-01～02） | 10/10 | 0 | `validation/threejs_report.json` |
| 文档/引用/索引/GAP/保护结构检查（D-01～D-21） | 21/21 | 0 | `validation/stage29_docs_check.json` |
| **全量编排汇总** | **见 `validation/stage29_test_summary.json`** | **0** | `validation/stage29_test_summary.json` |

**范围声明**：文档检查仅验证文档/引用结构、数值/保护一致性，**不代表物理验证**；算法/工具/Blender/Three.js 检查也仅在其各自真实验证边界内成立，不提升真实性等级。

**Landlab 口径**：Landlab `cell_area_at_node` 仅 core 节点获得完整单元面积、边界节点为 0，总和 `(W−2)*(H−2)*A`；本阶段 `grid_nodes` 为含边界的节点控制面积分区，总和 `(W−1)*(H−1)*A`。LL-04 只核对这一语义差异并给出手工解析基准，不是与前三项同类的逐格数值对照，不能宣称两者面积总和一致。

### 6.2 负向测试结果（均 PASS）

- T-20：10 类非法网格契约（width=1、dx=0、dy<0、cellArea 错、rowOrder 错、nodata 非 null、长度错、非有限高、哈希错、boundaryPolicy 错）全部被 `validateGridContract` 拒绝，`ok=false`。
- T-15：互指 2 单元环流被 `analyzeFlowGraph` 检测 `acyclic=false`、cycles=[[5,6]]；`flowAccumulation` 抛错拒绝而不是静默输出。
- T-12：孤立有效单元无有效下游：D8 标 `-2`，无环，sink 面积账本守恒；填洼 `unprocessed=1`。
- T-14：1e6 m 异常尖峰：不崩溃/无环、尖峰向低处流、无邻居流向尖峰，体积账本如实纳入 100,009,600 m³。
- T-21：ESRI ASCII 缺数据行抛错；正常输入行序翻转正确（NoData→null）。
- TH-07：Three.js 未知 dataset/错误 mode 抛错拒绝，不静默渲染。
- Whitebox WB-03：`BreachDepressions` 输出非物理异常被检测 `plausible=false` 并拒绝，不作为数值结果。

### 6.3 非等距网格验证

- T-01/T-02：方网格与非等距契约；dx=190.332348/dy=276.35 与 cellArea=52,598.3443698 m² 保留，未合并成平均 cellSize。
- T-03/T-04：dx=100/dy=200 解析坡度/坡向；交换 dx/dy 后坡度/坡向改变，不强行相等。
- T-05/T-06：D8 使用实际物理坡降与大对角 `hypot(dx,dy)`，而非仅高程差。
- T-16/T-19：非等距/NoData 汇流面积与体积账本按 cellArea 计算。
- LL-03：Landlab `RasterModelGrid(xy_spacing=(100,200))` 非等距内部 D8 汇流/面积与我们的实现逐格一致。
- T-22/RDEM-02：Stage 27 节点网格 bounds 修正为 0–3045.317568 × 0–4421.6 m；物理网格面积与采样计费包络分列。

### 6.4 体积/质量账本结果

- 合成 5×5 内部洼地：`filledVolume=400 m³`、changed=1、账本残差 0、守恒；含 1 NoData 5×5：included=24、NoData 排除、守恒、质量换算 636,000 kg（代数一致）。
- 真实 DEM（open_edge，节点控制面积）：changed=0、fillVolume=0、before=after=50,332,052,655.52453 m³、residual=0、tolerance≈0.0503320527 m³、守恒；填高深度全 0，不伪造差异。修正前等权 56,065,785,025.69032 m³ 仅作历史对照。汇流终端面积由 15,200,921.522872208 m²（等权包络）修正为 13,465,176.158668797 m²（物理足迹）。
- 详细公式、口径与 Stage 30 接口见 `STAGE29_MASS_LEDGER.md`。

## 7. Blender / Three.js 数据一致性证据

- **同一数据源**：`data/stage29_visualization_payload.json`（真实 DEM，源哈希 `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3`）与 `data/compare_square_5x5.json`（填洼差异 fixture）。
- **Blender 4.5.10 LTS**（`validation/blender_report.json` 4/4 PASS）：289 顶点/16×16 四边形、bounds x 0–3045.317568 / y 0–4421.6 / z 2882–4399、顶点坐标最大差 0；`slope_deg/aspect_deg/d8_direction_code/upstream_cell_count/contributing_area_m2/fill_depth_m` 属性写入（样例 contributing_area_m2=1,025,667.6875 m²，节点控制面积口径，float32 差 0.0277 m² 已记录）；重建 elevation SHA 与源哈希相同；5×5 fill before/after 中心 0→4 m、volume 400 m³；保存 `.blend`。
- **Three.js r160**（`validation/threejs_report.json` 10/10 PASS）：真实 DEM 4 模式截图、5×5 填洼 3 截图（before/after/diff）、非法调用负向、JS 异常 0、GL 错误 0、科学尺度 1:1、`scientific_data_modified=false`；与 Blender 的水平/垂直尺寸、顶点/面数、源哈希、填洼前后值/体积跨引擎一致。
- 输出截图：`renders/views/stage29_01_elevation.png`～`stage29_07_fill_diff.png`；模型证据：`renders/stage29_terrain_verified.blend`。
- 限制：仅基础读取/显示验证；无完整材质/成片/Remotion/HyperFrames 时间轴；不证明 GIS 投影或物理真实性（GAP-206）。

## 8. 数据哈希与参数记录

| 项目 | 值 |
|---|---|
| Stage 27 真实 DEM 源文件 | `experiments/TerrainFoundation02/data/real_dem_mount_rainier.json` |
| 源文件 SHA-256（前后一致） | `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194` |
| elevations 内容哈希 | `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3` |
| 尺寸/布局 | 17×17 nodes、`grid_nodes`、16×16 物理单元 |
| `dx_m` / `dy_m` | 190.332348 / 276.35 |
| `cellArea_m2` | 52598.3443698 |
| 节点控制面积 = 物理足迹 / 等权包络（仅对照） | 13,465,176.1586688 / 15,200,921.5228722 m² |
| 水平范围 | 3045.317568 × 4421.6 m |
| 高程范围 | 2882–4399 m |
| 契约/真实性 | `terrain-erosion-grid-v1` / `P1_KINEMATIC_MASS_TRANSFER` |
| 真实 DEM 运行 token/参数 | `open_edge`、`flatPolicy=bfs_to_outlet`、`nodata=null`、Priority-Flood 无 epsilon；详见 `validation/stage29_real_dem_run.json` |

## 9. 新增 GAP 清单（全部 OPEN）

- **GAP-201**：D∞ 与 MFD 仅研究未数值实现/对照。
- **GAP-202**：破洼未实现；Priority-Flood 无 epsilon 平坦策略局限；WBT BreachDepressions 异常。
- **GAP-203**：真实 DEM 窗口代表性有限；局部米制/基准未做完整 GIS 投影与精度验证。
- **GAP-204**：成熟工具对照范围有限（GDAL/GRASS/TauDEM/RichDEM 未实际运行）；GPL/双许可需法务审查。
- **GAP-205**：质量账本仅常密度/孔隙率代数接口，参数未标定、无动力过程。
- **GAP-206**：三维表达仅基础读取/截图；无完整材质/成片/Remotion 时间轴集成。
- **GAP-207**：平坦区确定性启发式、边界策略差异与完整河网/流域结构未实现/未验证。

详见 `STAGE29_GAP.md` 与根 `00_Overview/GAPS.md`。**GAP-182～190、GAP-191～200 及历史 GAP 全部保持 OPEN**。

## 10. 未解决问题与真实性边界

- 未实现：D∞/MFD、破洼、真实侵蚀/泥沙/水文求解、完整河网分级/流域面、标准 GIS 投影/基准转换、GDAL/GRASS/TauDEM 本地运行、RichDEM 数值对照、完整 Blender 材质/视频/Remotion 接口、质量参数标定。
- 工具异常已记录但未解决为“通用工具可靠性”结论：Whitebox wrapper/BreachDepressions/ASCII 头问题均为本环境/本输入实际观察，后续使用需重新核验版本与输出。
- 真实窗口填洼深度为 0 是当前 `open_edge` 小窗口结果，不可推广；真实填洼差异显示使用 5×5 合成夹具并明确标注。
- 本阶段审核前历史状态：**开发完成，等待独立审核**（未正式归档）；**真实性等级 P1_KINEMATIC_MASS_TRANSFER**，**不是**真实水文/侵蚀模拟，**未达到** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`；不关闭历史 GAP、不启动 Stage 30。独立审核通过后已正式归档，见 §0。

## 11. 复现命令

见 `README.md` §3；关键证据与 JSON 字段对应见 `evidence/EVIDENCE_INDEX.md`。文档检查最后在内容冻结提交上运行，结果单独提交；交付提供修正前 HEAD、内容冻结提交 SHA、最终分支 HEAD SHA 与远端 HEAD SHA。

## 12. TASK-06 修正前后对照（独立审核定点修正）

| 指标 | 修正前（等权节点，HEAD `50646b1`） | 修正后（节点控制面积） |
|---|---:|---:|
| 17×17 节点贡献面积 | 15,200,921.522872208 m²（289×A，等权包络） | 13,465,176.158668797 m²（16×16 物理足迹） |
| 最大上游节点贡献面积 | 1,683,147.0198336004 m² | 1,656,847.8476487002 m² |
| 基准体积（高于零基准） | 56,065,785,025.69032 m³ | 50,332,052,655.52453 m³ |
| 填洼体积（真实 DEM / 合成 5×5） | 0 / 400 m³ | 0 / 400 m³（cell_centered 口径保持） |
| 体积账本容差 | ≈0.0560657850 m³ | ≈0.0503320527 m³ |
| 体积账本汇总残差 | 0（等权） | 3.725290298461914e-8 m²（汇流分区残差），体积残差 0 |
| `volumeLedger` 几何检查字段 | 5（width/height/dx/dy/rowOrder） | 15（含原点/CRS/基准/布局/cellCount/单位/边界策略） |
| 架构测试 | 68/68（原 7 套件） | 100/100（原 7 套件 + TASK-06 权重/体积/几何负向套件，共 10 套件；详见 `validation/stage29_test_summary.json`） |

数学定义：记 \(A=dx\cdot dy\)，节点控制面积 \(w_k=A/4\)（角）、\(A/2\)（边）、\(A\)（内），无 NoData 时 \(\sum w_k=(W-1)(H-1)A\)；\(C_k^{terminal}=w_k+\sum_{u\to^*k} C_u^{terminal}\)，\(\Delta V=\sum(z_{after}-z_{before})w_k\)。修正前证据完整保留在 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a`，不重写历史、不关闭/重编号 GAP。