# STAGE 29 证据索引

> 分支：`learning/terrain-foundation-04`；基线：`2339c06f8b8953967c77b45e996d132cfea07b8c`
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**；所有自动化检查只在其声明的几何/拓扑/结构范围内有效，不代表物理验证。

## 1. 输入数据与保护

| 资产 | 路径 | 哈希/数值 | 说明 |
|---|---|---|---|
| Stage 27 真实 DEM（只读，未修改） | `experiments/TerrainFoundation02/data/real_dem_mount_rainier.json` | 文件 SHA-256 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`；elevations SHA-256 `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3` | 17×17 节点，`dx=190.332348 m`、`dy=276.35 m`、单格面积 52,598.3443698 m²；运行前后 SHA 不变 |
| 本阶段真实 DEM 分析 | `data/stage29_real_dem_analysis.json` | SHA-256 前缀 `f1d5d12374e186be`；85,957 bytes | 289 节点 elevation/slope/aspect/D8/fill/accumulation 与账本全量数值 |
| 同源可视化 payload | `data/stage29_visualization_payload.json` | SHA-256 前缀 `4e71a996da04921b`；52,111 bytes | Blender 与 Three.js 共用；`scientific_data_modified_by_display=false` |
| 填洼差异夹具 | `data/compare_square_5x5.json` / `.asc` | JSON 前缀 `83ad863d8274a200`；ASC 前缀 `8d00f01676199ad4` | 5×5、dx=dy=10 m、中心 0→4 m、体积 400 m³；工具/可视化共用 |
| 坡面夹具 | `data/compare_slope_5x5.json` / `.asc` | JSON 前缀 `6cef2e2e5aaa7824`；ASC 前缀 `a4210eddcca3f968` | 5×5 D8/汇流工具对照夹具 |
| 非等距夹具 | `data/compare_nonuniform_4x4.json` | 前缀 `cc800fec25fa2d90` | 4×4、dx=100 m/dy=200 m，Landlab tuple spacing 对照 |

## 2. 代码与脚本入口

| 角色 | 文件 | 关键证据 |
|---|---|---|
| 数据契约 | `src/grid_contract.js` | schema `terrain-erosion-grid-v1`、校验、ASCII/Stage27 只读适配、gridBounds 节点边界修正 |
| 算法 | `src/terrain_algorithms.js` | slopeAspect、routeD8、analyzeFlowGraph、flowAccumulation、fillDepressionsPriorityFlood、computeVolume/volumeLedger/fillLedger/massLedger |
| 导出脚本 | `scripts/export_stage29_assets.mjs` | 生成真实 DEM 分析、可视化 payload 与工具夹具 |
| Landlab 对照 | `scripts/compare_landlab.py` | 子进程实际调用 Landlab 2.12.0；结果 `validation/landlab_comparison.json` |
| Whitebox 对照 | `scripts/compare_whitebox.py` | 子进程实际调用 `whitebox_tools.exe` v2.4.0；记录异常；结果 `validation/whitebox_comparison.json` |
| Blender 读取 | `scripts/verify_blender.py` | Blender background 读取同源 payload、写顶点属性与 `.blend`；结果 `validation/blender_report.json` |
| Three.js 场景 | `three/stage29_scene.html`、`three/stage29_scene.js` | 7 张截图；`window.STAGE29.probe()` 探针；结果 `validation/threejs_report.json` |
| 测试 | `tests/test_terrain_algorithms.mjs`、`tests/test_real_dem.mjs`、`tests/test_browser_qa.mjs`、`tests/test_documents.mjs`、`tests/run_all.mjs` | 全部机器可读检查与汇总 |

## 3. 运行命令与结果记录

| # | 命令（工作目录 `experiments/TerrainFoundation04`） | 结果 | 证据文件 |
|---|---|---|---|
| 1 | `node tests/test_terrain_algorithms.mjs` | **22/22 PASS**，failed=0 | `validation/stage29_algorithm_tests.json`（checks T-01～T-22；同时写 `stage29_real_dem_run.json`） |
| 2 | `node tests/test_real_dem.mjs` | **6/6 PASS**，failed=0 | `validation/stage29_real_dem_check.json`（RDEM-01～06） |
| 3 | `node scripts/export_stage29_assets.mjs` | 生成 7 个 data 文件/质量分析/可视化 payload | `data/*`（不修改 Stage27） |
| 4 | `E:\Temp\tf04-tools-venv\Scripts\python.exe scripts/compare_landlab.py` | **3/3 PASS**（LL-01～03） | `validation/landlab_comparison.json` |
| 5 | `E:\Temp\tf04-tools-venv\Scripts\python.exe scripts/compare_whitebox.py` | **3/3 PASS**（WB-01～03；WB-03 为异常检测并拒绝） | `validation/whitebox_comparison.json` |
| 6 | `"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --python scripts/verify_blender.py` | **4/4 PASS**（BL-01～04） | `validation/blender_report.json`、`renders/stage29_terrain_verified.blend` |
| 7 | `node tests/test_browser_qa.mjs` | **10/10 PASS**（TH-01～08、INT-01～02）；0 页面 JS 异常 | `validation/threejs_report.json`、`renders/views/*.png` |
| 8 | `node tests/test_documents.mjs` | 文档/引用/索引/GAP/保护/证据结构检查（详见 JSON；**不代表物理验证**） | `validation/stage29_docs_check.json`（`checked_head` 为实际 HEAD） |
| 9 | `node tests/run_all.mjs` | 套件汇总 | `validation/stage29_test_summary.json` |

**真实 DEM 关键实测值**（直接读取 `validation/stage29_real_dem_run.json` / `stage29_real_dem_check.json`）：

- elevation hash：`75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3`；源文件 SHA 前后 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`。
- 坡度：min 3.6208963875711593°、max 50.75191800798209°、mean 32.52838461918285°；289 有效/已计算，0 平地。
- D8：64 outlet、225 downhill、0 flatResolved、0 sink、raw/filled 无环。
- 填洼（open_edge）：processed 289、changed 0、maxDepth 0、filledVolume 0 m³；账本 before=after=56,065,785,025.69032 m³、residual 0、tolerance 0.056065785025690325 m³、conserved。
- 汇流：maxUpstreamCells 32、maxContributingArea 1,683,147.0198336004 m²、outletTerminalArea 15,200,921.522872208 m²、totalValidArea 15,200,921.522872202 m²、residual −5.587935447692871e-9 m²、partitionConserved。
- 非等距/面积：`dx=190.332348`、`dy=276.35`、`cellArea=52,598.3443698 m²`、物理网格足迹 13,465,176.1586688 m²、采样计费包络 15,200,921.5228722 m²；bounds X 0–3045.317568 m、Y 0–4421.6 m。

## 4. 工具对照证据摘要

| 检查 | 结果 | 证据 |
|---|---|---|
| LL-01（Landlab 2.12.0 Priority-Flood fill） | 5×5 pit 填后高程逐格一致、changed=1、volume=400 m³ | `validation/landlab_comparison.json` |
| LL-02（Landlab D8 5×5） | 内部 3×3 上游单元数/面积一致 | 同上 |
| LL-03（Landlab 4×4 dx=100/dy=200） | 内部 2×2 汇流/面积一致（40000/20000 m²） | 同上 |
| WB-01（WBT 二进制 `FillDepressions`） | 5×5 pit 填后高程逐格一致、volume=400 m³ | `validation/whitebox_comparison.json` |
| WB-02（WBT `D8Pointer` + `D8FlowAccumulation`） | 运行成功；WBT 西南角累积 25，不强制边界全 outlet；与 open_edge 策略不同，不做相等断言 | 同上 |
| WB-03（WBT `BreachDepressions`） | 输出 max_abs 4,499,999,999,999,996（`-4.5e15` 级）非物理异常，`plausible=false`，拒绝采纳 | 同上 |
| 未运行工具 | GDAL（Python 3.13 无 wheel/无 CLI）、GRASS/TauDEM（本地无 CLI）、RichDEM（仅安装/许可调研）、Whitebox Next Gen（仅调研） | `STAGE29_TOOLS.md` §1/§4 |

## 5. Blender / Three.js 证据

- **Blender**（`validation/blender_report.json`）：`blender_version=4.5.10 LTS`；BL-01 bounds x 0–3045.317568、y 0–4421.6、z 2882–4399，289 vertices / 256 faces，坐标差 0；BL-02 属性差值（slope 3.72e-7°、area 0.0124 m²，float32 容差内）；BL-03 重建 elevation 哈希与源哈希一致；BL-04 5×5 填洼 before/after 中心 0→4 m、volume 400 m³。
- **Three.js**（`validation/threejs_report.json`）：r160；TH-01 同源真实 DEM 289v/512t、dx/dy/scale 1:1/scientific_data_modified=false；TH-02～05 四模式非背景比例约 0.1396–0.1400、GL error 0（flow 模式 450 顶点 D8 线段）；TH-06 填洼 fixture before/after/diff 中心 0→4 m、深度 4 m、wireframe 存在；TH-07 非法 dataset/mode 抛错；TH-08 页面异常 0；INT-01/02 与 Blender 尺寸/哈希/填洼值一致。
- **截图/模型**：
  - `renders/views/stage29_01_elevation.png`（86,390 B，前哈希 `406464f1c6dc8092`）
  - `stage29_02_slope.png`（113,283 B，`ab272a06495d1c49`）
  - `stage29_03_flow_d8.png`（135,360 B，`6369f943ddc084cc`）
  - `stage29_04_accumulation.png`（131,897 B，`13ef94150b7c5850`）
  - `stage29_05_fill_before.png`（91,472 B，`efd6c00ffb589cc0`）
  - `stage29_06_fill_after.png`（79,401 B，`ac4f2e6fa58ea19b`）
  - `stage29_07_fill_diff.png`（58,596 B，`9fc27896c02c4388`）
  - `renders/stage29_terrain_verified.blend`（464,293 B，前缀 `38084cb1dc69de49`）
- 说明：真实 DEM 17×17 窗口 fillDepth 全 0，填洼前后差异由 5×5 合成夹具显示，已明确标注，不伪造真实 DEM 差异。

## 6. 文档/引用/保护证据

- 必需文档：`README.md`、`CONVENTIONS.md`、`STAGE29_RESEARCH.md`、`STAGE29_ALGORITHMS.md`、`STAGE29_REFERENCES.md`、`STAGE29_TOOLS.md`、`STAGE29_DATA_CONTRACT.md`、`STAGE29_MASS_LEDGER.md`、`STAGE29_EXPERIMENTS.md`、`STAGE29_GAP.md`、`STAGE29_REPORT.md`、`evidence/EVIDENCE_INDEX.md`。
- 学术参考：`STAGE29_REFERENCES.md` R29-01～R29-06（DOI 经 Crossref 核验）+ O-01～O-08 官方工具/数据来源，并关联 `STAGE29_RESEARCH.md`/`STAGE29_ALGORITHMS.md` 章节。
- GAP：`STAGE29_GAP.md` 新增 GAP-201～207 全部 OPEN；根 `00_Overview/GAPS.md` 更新进展但保持 GAP-182～190、GAP-191～200 及历史 GAP OPEN。
- 根索引：`README.md`、`00_Overview/INDEX.md`、`00_Overview/CHANGELOG.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/GAPS.md` 增加 Stage 29 入口/记录（不修改 protected 目录）。
- 检查绑定：`validation/stage29_docs_check.json` 由 `tests/test_documents.mjs` 在内容冻结提交上运行生成，`checked_head` 记录实际 HEAD；证据 JSON 随后单独提交，最终分支 HEAD 为证据提交（见交付消息/`stage29_report`）。检查仅证明文档/引用/索引/保护/证据结构一致，**不是物理验证**。
- 保护核验：`git diff --name-only 2339c06f8b8953967c77b45e996d132cfea07b8c..HEAD -- experiments/TerrainFoundation01 experiments/TerrainFoundation02 experiments/TerrainFoundation03` 应为空；`main`/`origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；3 个用户 `.miora` 未提交。

## 7. 未解决/未运行边界（指引）

- 未实现/未验证：D∞/MFD、Depression Breaching、真实水文/侵蚀/泥沙、完整河网分级/流域面、GDAL/GRASS/TauDEM 本地运行、RichDEM 数值对照、完整 Blender 材质/成片/Remotion 时间轴、质量参数标定 → GAP-201～207。
- 不得用本索引/截图/文档检查替代独立物理/工程审核；本阶段状态为“开发完成，等待独立审核”，不正式归档，不启动 Stage 30。