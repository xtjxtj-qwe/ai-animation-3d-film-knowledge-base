# STAGE 29 实验设计与结果

> 阶段：Stage 29 / ERO-01；分支：`learning/terrain-foundation-04`
> 环境：Windows 10（19045）、Node `v22.23.4`、Python `3.13.16`（临时 venv）、Blender `4.5.10 LTS`、headless Chrome + SwiftShader WebGL、Three.js r160（本地 bundle）
> TASK-06 独立审核修正：修正前 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a`；本任务不启动新阶段，GAP-201～207 全部保持 OPEN。
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**；以下均为规则化 DEM/流向/体积账本与可视化读取实验，不是水文/侵蚀物理实验。

## 1. 实验矩阵

| 组 | 实验文件/脚本 | 覆盖内容 | 结果文件 |
|---|---|---|---|
| 算法与负向测试 | `tests/test_terrain_algorithms.mjs` | T-01～T-22：契约、非等距、坡度/坡向、D8、填洼、汇流、NoData、平坦区、异常值、环流、确定性、输入不变、账本、ASCII、真实 DEM | `validation/stage29_algorithm_tests.json`（22/22 PASS） |
| 真实 DEM 运行 | 同上 T-22 + `scripts/export_stage29_assets.mjs` | Stage 27 只读接入、精确面积、坡度/填洼/汇流、哈希保护、导出分析/可视化 payload（节点控制面积口径） | `validation/stage29_real_dem_run.json`、`data/stage29_real_dem_analysis.json` |
| **TASK-06 节点权重/汇流** | `tests/test_node_area_weights.mjs` | NAW-01～04：3×3/17×17 节点控制面积、cell_centered 400 m³、NoData 角/边/内；NAF-01～04：节点汇流解析、dx/dy 缩放、NoData 上游、真实 DEM | `validation/stage29_node_area_weights.json`（8/8 PASS） |
| **TASK-06 节点体积账本** | 同上 | NAV-01～07：常数/线性平面解析积分、填高角/边/内、填洼算法与账本一致、真实 DEM 修正前后、掩膜不一致、质量回归 | `validation/stage29_node_volume_ledger.json`（7/7 PASS） |
| **TASK-06 几何负向** | `tests/test_geometry_mismatch.mjs` | GM-01～15：原点/CRS/基准/布局/cellCount/dx/dy/单位/边界策略不一致拒绝、15 字段完备、掩膜不一致拒绝守恒 | `validation/stage29_geometry_mismatch_tests.json`（15/15 PASS） |
| Landlab 实际对照 | `scripts/compare_landlab.py` | 填洼（5×5 pit）、方网格 D8（5×5）、非等距 D8（4×4 dx=100/dy=200）、**LL-04 节点控制面积解析 + `cell_area_at_node` 语义核对** | `validation/landlab_comparison.json`（4/4 PASS） |
| WhiteboxTools 实际对照 | `scripts/compare_whitebox.py` | `FillDepressions`、`D8Pointer`/`D8FlowAccumulation`、`BreachDepressions` 异常检测；方网格 | `validation/whitebox_comparison.json`（3/3 PASS，含 1 项异常拒绝） |
| Blender 同源读取 | `scripts/verify_blender.py`（Blender background） | 读取同一 payload，构建科学坐标 17×17 网格、写入标量属性、5×5 填洼前后 fixture、源哈希核对 | `validation/blender_report.json`（4/4 PASS）、`renders/stage29_terrain_verified.blend` |
| Three.js 同源读取 + 跨引擎 | `three/stage29_scene.html`/`.js` + `tests/test_browser_qa.mjs` | 真实 DEM 4 模式截图、5×5 填洼 before/after/diff 截图、负向 API、Blender/Three 一致性 | `validation/threejs_report.json`（10/10 PASS）、`renders/views/stage29_01～07*.png` |
| 文档/引用/保护一致性 | `tests/test_documents.mjs` | 必需文档、章节引用、GAP、索引、保护、证据数值一致性（仅结构检查） | `validation/stage29_docs_check.json` |
| 全量汇总 | `tests/run_all.mjs` | 依次执行算法/真实 DEM/浏览器/文档检查并汇总 | `validation/stage29_test_summary.json` |

## 2. 参数与夹具

### 2.1 合成测试夹具

- **方网格契约夹具**：`dx=dy=10 m`，`5×5` 中心洼地 z=0、边界/周边溢出 z 4/9 等；`cellArea=100 m²`；填洼后中心 4 m、体积 400 m³。
- **非等距解析夹具**：`dx=100 m, dy=200 m`（面积 20,000 m²），平面坡面公式测试（dzdx=0.01、dzdy=0.02 等）；`dx=100,dy=300` 汇流面积 2 单元=60,000 m²。
- **Stage 27 真实 DEM 只读**：17×17 节点，`dx=190.332348 m`、`dy=276.35 m`、`cellArea=52,598.3443698 m²`；高程 2882–4399 m；`open_edge`；不修改原文件。
- **ASCII 夹具**：`data/compare_square_5x5.asc`、`data/compare_slope_5x5.asc`（给 Landlab/WhiteboxTools；Whitebox 输出头部需清洗）；`data/compare_nonuniform_4x4.json` 给 Landlab tuple spacing 对照。
- **可视化 payload**：`data/stage29_visualization_payload.json`（真实 DEM，同源供 Blender/Three.js）与 `data/compare_square_5x5.json`（填洼差异 fixture）。

### 2.2 确定性/输入保护

- 同一非等距输入重复运行：坡度、D8、填洼、填洼后汇流结果 `JSON.stringify` 完全一致（T-17，6178 bytes 对比）。
- 运行前后原始 grid 快照/哈希逐字节一致（T-18）；Stage 27 源文件 SHA-256 前后均为 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`（T-22），elevations 内容哈希 `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3`。

## 3. 算法实验 T-01～T-22（22/22 PASS）

| ID | 主题 | 关键期望/实际（详见 JSON） | 结果 |
|---|---|---|---|
| T-01 | 方网格契约 | `dx=dy=10`, `cellArea=100`；非法 `cellArea` 被拒绝（`cellArea_m2_must_equal_dx_times_dy`） | PASS |
| T-02 | 非等距契约 | `dx=190.332348`, `dy=276.35`, `cellArea=52598.3443698`；不以平均 cellSize 合并 | PASS |
| T-03 | 非等距解析坡度/坡向 | `dzdx=0.01,dzdy=0.02`→`slope=1.280959°`、`aspect=206.565051°` | PASS |
| T-04 | dx/dy 交换 | 交换后 `slope=2.308417°`、`aspect=187.125016°`，确实不同，不强行相等 | PASS |
| T-05 | D8 物理坡降选向 | `dx=100,dy=200`：E 坡降 0.01 > N 高程差对应坡降，选 E（code 1） | PASS |
| T-06 | 对角距离 | 对角坡降用 `hypot(dx,dy)`：E 0.01 vs 对角 0.00997286 | PASS |
| T-07 | 平面坡面汇流 | 8 边界 outlet；中心 E；出口 count=2、area=40000（2×20000） | PASS |
| T-08 | 多支流汇流 | 10 outlet、南边界中心出口 count=10、面积 200000；分区守恒 | PASS |
| T-09 | 内部洼地填洼 | 中心 0→4、depth=4、changed=1、volume=400；原网格中心仍 0；账本守恒 | PASS |
| T-10 | 边界低点 | 边界 z=0 保持、中心 z=5 不填、fillVolume=0、边界 outlet | PASS |
| T-11 | NoData 隔离 | 5 个 NoData→-1；无有效单元指向 NoData；20 有效单元汇流分区守恒；NoData 不入体积 | PASS |
| T-12 | 无有效下游孤立单元 | D8 标记 `-2`，sinkCount=1，无环，汇流=1 且面积守恒；填洼记录 unprocessed=1 | PASS |
| T-13 | 全平坦 4×4 | BFS 后 4 个未解析全部定向、sink=0、无环、边界全 outlet、面积守恒、重复运行一致 | PASS |
| T-14 | 1e6 m 异常高程尖峰 | 不崩溃/无环；尖峰向低处流出；无邻居流向尖峰；体积账本如实纳入（100,009,600 m³） | PASS |
| T-15 | 环流检测（负向） | 互指 2 单元：`acyclic=false`、cycles=[[5,6]]；`flowAccumulation` 抛错拒绝 | PASS |
| T-16 | 非等距面积汇流 | `dx=100,dy=300`：cellArea=30000、2 单元面积 60000 | PASS |
| T-17 | 确定性 | 重复运行非等距全链路结果完全一致（6178 bytes） | PASS |
| T-18 | 输入保护 | 全部算法运行后原始 grid 元数据/哈希逐字节不变（`3cbcc0a9…`） | PASS |
| T-19 | 体积/NoData/质量账本 | 含 1 NoData 5×5：changed=1、volume=400、included=24、conserved；ρs=2650,λ=0.4→ρb=1590、mass=636000 kg，代数一致 | PASS |
| T-20 | 契约负向（10 类） | width/dx0/dyNeg/areaBad/rowOrderBad/nodataBad/lenBad/nonFinite/hashBad/boundaryBad 全部 `ok=false` | PASS |
| T-21 | ASCII 适配 | north→south 翻转为 south→north，row0=[3,4,null], row1=[9,8,7]；缺数据行抛错 | PASS |
| T-22 | Stage27 真实 DEM 只读全链路 | 17×17、精确 dx/dy/cellArea、bounds 0–3045.317568×0–4421.6、哈希一致、坡度/填洼/汇流无环且分区守恒、源 SHA 不变 | PASS |

**负向测试结论**：本阶段不只测成功场景；非法契约（T-20）、越界/指向 NoData/环流（T-15 + analyzeFlowGraph）、无下游孤立单元（T-12）、极端高程尖峰（T-14）、ASCII 缺行（T-21）、浏览器非法 dataset/mode（TH-07）均有负向断言，失败不通过修改预期/跳过用例制造 PASS。

### 3.1 TASK-06 新增独立解析算例（不修改 T-01～T-22 期望值）

| ID | 解析算例 | 手工期望 | 实测 | 结果 |
|---|---|---|---|---|
| NAW-01 | 3×3 grid_nodes，dx=10/dy=20 | 角 50、边 100、中心 200 m²，总和 800 = 4A | 一致 | PASS |
| NAW-02 | 17×17 grid_nodes，Stage27 dx/dy | 总和 16×16×A=13,465,176.1586688 m²，≠17×17×A | 一致 | PASS |
| NAW-03 | 5×5 cell_centered 洼地 | 每样本 A=100 m²，填洼 400 m³ | 一致 | PASS |
| NAW-04 | 5×5 节点网格角/边/内各 1 NoData | 有效控制面积 1600−25−50−100=1425 m² | 一致 | PASS |
| NAF-01 | 3×3 节点平面，中心→E 出口 | 中心 200、出口 300、终端和 800 m² | 一致 | PASS |
| NAF-02 | dx/dy=10×20 与 10×30 | 出口 1.5A、终端 4A，随 A 缩放 | 300/800 与 450/1200 | PASS |
| NAF-03 | 4×4 上游内部节点 NoData | 下游出口 250→150 m²，差 100；终端 900→800 | 一致 | PASS |
| NAF-04 | 真实 17×17 节点 | 终端面积 = 13,465,176.1586688 m²（物理足迹） | 一致 | PASS |
| NAV-01 | 3×3 常数高程 z=10 | V=10×800=8000 m³（非 9 单元 18000） | 一致 | PASS |
| NAV-02 | 线性平面 z=0.05x+0.1y | 解析积分 V=800×2.5=2000 m³ | 一致 | PASS |
| NAV-03 | 填高角/边/内节点 Δz=4 | ΔV=200/400/800 m³ | 一致 | PASS |
| NAV-04 | 5×5 节点洼地填洼 | 算法/手工加权/fillLedger 三者体积一致 | 一致 | PASS |
| NAV-05 | 真实 17×17 体积 | 修正后 50,332,052,655.52453 m³；修正前 56,065,785,025.69032 m³ | 一致 | PASS |
| NAV-06 | 中心节点 NoData 掩膜不一致 | mismatch=1、不守恒、有效 300+错配 100=400 m² | 一致 | PASS |
| NAV-07 | massLedger 400 m³ 回归 | 1590 kg/m³、636,000 kg、代数一致 | 一致 | PASS |
| GM-01～15 | 15 类几何/基准/掩膜负向（含 GM-14 掩膜不一致拒绝守恒） | 不一致必须拒绝输入或拒绝守恒声明 | 全部拒绝 | PASS |

## 4. 真实 DEM 实验结果（Stage 27 只读接入）

| 指标 | 数值 |
|---|---:|
| 源文件 | `experiments/TerrainFoundation02/data/real_dem_mount_rainier.json`（只读） |
| 源文件 SHA-256（前/后） | `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194` / 同前（未变） |
| elevation hash | `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3` |
| 尺寸/采样布局 | 17×17 nodes；`grid_nodes`；16×16 物理单元；`dx=190.332348 m`, `dy=276.35 m` |
| 单格面积 | 52,598.3443698 m² |
| 节点控制面积 = 物理网格足迹 / 等权包络（仅对照） | 13,465,176.1586688 m² / 15,200,921.5228722 m² |
| 水平范围 | X 0–3045.317568 m；Y 0–4421.6 m |
| 高程范围 | 2882–4399 m（relief 1517 m） |
| 坡度（289 有效） | min 3.620896° / max 50.751918° / mean 32.528385°；无平地 |
| D8 原始/填洼后 | 289 有效、64 outlet、225 downhill、0 flatResolved、0 sink；无环 |
| Priority-Flood（open_edge） | processed 289、changed 0、maxDepth 0、filledVolume 0 m³；账本残差 0、守恒 |
| 汇流累积（raw/filled 相同，节点控制面积） | maxUpstreamCells 32；maxContributingArea **1,656,847.8476487002 m²**；outletTerminalArea **13,465,176.158668797 m²**；totalValidArea **13,465,176.158668835 m²**；残差 3.725290298461914e-8 m²、分区守恒。修正前等权 1,683,147.0198336004 / 15,200,921.522872208 / 15,200,921.522872202 m² 仅作对照 |
| 填洼账本（节点控制面积） | before=after=**50,332,052,655.52453 m³**；tolerance≈0.0503320527 m³；residual=0；conserved。修正前等权 56,065,785,025.69032 m³ 仅作对照 |

**解释边界**：真实窗口的 0 填洼体积只说明该 17×17 开放边界小窗口没有内部闭合洼地；不说明整个 Mount Rainier/真实流域无洼地。采样计费包络与物理网格足迹必须分开报告，不能混用面积；所有结果未做绝对高程精度/水文校准验证。

## 5. 成熟工具对照实验

### 5.1 Landlab（4/4 PASS）

| 检查 | 夹具 | 结果 |
|---|---|---|
| LL-01 | 5×5 pit（dx=dy=10） | `PriorityFloodFlowRouter(depression_handler='fill', epsilon=False)` 填后高程逐格一致；仅中心 1 格变化；体积 400 m³ |
| LL-02 | 5×5 方网格坡面 | `FlowAccumulator(flow_director='D8')` 内部 3×3 上游单元数与 drainage area 逐格一致 |
| LL-03 | 4×4 `dx=100,dy=200` | `RasterModelGrid(xy_spacing=(100,200))` 内部 2×2 汇流累积与面积一致（如 40000/20000 m²） |
| LL-04（TASK-06） | 3×3 节点控制面积手工解析 | 本阶段角 50/边 100/内 200 m²、总和 800=4A；Landlab `cell_area_at_node` 仅 core 节点得 200 m²、边界为 0、总和 200=(3−2)²A。**内部节点定义相同但整体不同**，显式记录差异，不宣布一致 |

**Landlab 口径**：LL-01～03 是三项实际数值逐格对照；LL-04 是节点控制面积与 Landlab `cell_area_at_node` 的语义差异核对，不是同类逐格数值对照。Landlab core-node area 只覆盖内部单元、边界面积为 0，不能与本阶段含边界的完整节点控制面积宣称总和一致；综合结果 4/4 PASS。

### 5.2 WhiteboxTools（3/3 PASS，含异常检测）

| 检查 | 操作 | 结果/边界 |
|---|---|---|
| WB-01 | 二进制 CLI `FillDepressions`（输入清洗头部后的 5×5 ASC） | 填后高程逐格一致、changed=1、volume=400 m³ |
| WB-02 | 二进制 CLI `D8Pointer` + `D8FlowAccumulation`（5×5 ASC） | 运行成功；WBT 西南角总累积 25，不强制全部边界为 outlet；与我们的 `open_edge` 内部累积不同，记录为边界策略差异，不伪造相等 |
| WB-03 | 二进制 CLI `BreachDepressions`（5×5 ASC） | 输出 `-4.499e15` 量级非物理异常值，`plausible=false`，检测并拒绝采纳；破洼未进入数值算法实现 |

### 5.3 异常与对比边界

- `whitebox` Python wrapper 2.3.6 调用 `FillDepressions` 输出异常大数（`4.5e12` 量级），因此改用同一安装内二进制 `whitebox_tools.exe` 直接 CLI；输出 ASC 头部尾随空格导致下游工具解析 panic，对照脚本清洗 ASCII 头部后读取。
- WhiteboxTools 仅支持单一 cellsize 方网格，因此不对 `dx=100/dy=200` 做 WBT 对照；非等距验证用我们的 Node 实现 + Landlab tuple spacing LL-03 + 负向/解析测试完成。
- GDAL/GRASS/TauDEM/RichDEM 本阶段未实际运行（原因见 `STAGE29_TOOLS.md`）；不把未运行工具写成已对照。

## 6. Blender / Three.js 同源一致性实验

### 6.1 Blender 4.5.10 LTS（`scripts/verify_blender.py`，4/4 PASS）

| 检查 | 结果 |
|---|---|
| BL-01 | 读取 `data/stage29_visualization_payload.json`；17×17=289 顶点、16×16=256 四边形（512 三角面）；bounds `x 0–3045.317568, y 0–4421.6, z 2882–4399`；`max_z_diff=0`、`max_x_diff=0`、`max_y_diff=0` |
| BL-02 | 顶点属性写入 `slope_deg`、`aspect_deg`、`d8_direction_code`、`upstream_cell_count`、`contributing_area_m2`、`fill_depth_m`；样例 slope 26.8920879°（差 3.7e-7）、area 1,025,667.6875 m²（差 0.0277 m²，节点控制面积口径），符合 Blender FLOAT float32 属性容差 |
| BL-03 | 由 Blender 顶点重建 elevation 的 SHA-256 与源哈希 `75db0881…` 相同；`scientific_data_modified_by_display=false` |
| BL-04 | 5×5 pit before/after：中心 z 0→4 m、depth=4 m、填高体积 400 m³；bounds x/y 0–40 m |

### 6.2 Three.js r160 + headless Chrome（`validation/threejs_report.json`，10/10 PASS）

- **TH-01**：加载真实 DEM payload，289 顶点/512 三角形、`dx=190.332348/dy=276.35`、`display_vertical_scale=1.0`、`scientific_data_modified=false`，GL 错误 0，非背景像素比例 0.140。
- **TH-02～TH-05**：真实 DEM 模式 `elevation`、`slope`、`flow`（含 450 顶点 D8 流向线段）、`accumulation` 全部渲染成功，非背景比例约 0.1396–0.1400，GL 错误 0；截图分别 `renders/views/stage29_01_elevation.png`、`02_slope.png`、`03_flow_d8.png`、`04_accumulation.png`。
- **TH-06**：5×5 填洼 fixture before/after/diff：显示中心 z 0→4 m，diff 模式 fill_depth=4 并显示原始 wireframe；截图 `stage29_05_fill_before.png`、`06_fill_after.png`、`07_fill_diff.png`（58–91 KB）。**真实 DEM 填洼深度为 0，故填洼差异用合成 fixture 显示，不伪造真实 DEM 差异。**
- **TH-07**：未知 dataset、错误 mode 均抛错拒绝，不静默渲染。
- **TH-08**：页面运行期间 JS 异常/console.error 0。
- **INT-01**：Blender 与 Three.js 使用同一 payload，真实 DEM 水平/垂直范围、顶点/面数、源哈希一致（X 3045.317568 m、Y 4421.6 m、z 2882–4399 m、289v/512t、hash `75db0881…`）。
- **INT-02**：Blender 与 Three.js 的 5×5 填洼前后中心值 0→4 m、体积 400 m³ 一致。

### 6.3 显示缩放与科学数据保护

- 两端均使用科学米制：水平 1:1，垂直 1:1（`display_vertical_scale=1.0`）；相机位置/颜色映射/线框只影响渲染层，不改输入数组；`scientific_data_modified_by_display=false` 在 Blender 与 Three.js 报告中均有记录。
- Three.js 世界坐标：`X=x_m, Y=elevation_m, Z=y_m`（Y-up）；Blender 科学坐标：`X=x_m, Y=y_m, Z=elevation_m`（Z-up）；这是坐标系轴向约定差异，换算关系固定并在报告中记录，不把不同轴向误判为数据不一致。
- Blender 网格已保存为 `renders/stage29_terrain_verified.blend`（重建证据；不声称材质/UV/渲染成片质量）。
- 视觉截图仅证明同源数据可读取并显示坡度/流向/汇流面积/填洼前后差异，不证明 GIS 投影正确性、水文物理真实性或成片质量。

### 6.4 Remotion / HyperFrames 未来时间轴接口（仅记录，不开发）

- 未来若进入视频展示阶段，建议只读取**冻结的** `stage29_visualization_payload.json` + 其 `source.data_hash_sha256`，将时间轴状态（相机、图层模式、显示缩放）作为独立参数，禁止在 Remotion/HyperFrames 层重新计算或修改科学高程。
- 本阶段不创建 Remotion/HyperFrames 工程、不生成展示性长样片；仅保留此接口约定与数据哈希绑定要求（GAP-206）。

## 7. 失败/回归处理记录

- **实现阶段发现并修正**：`gridBounds` 对 `grid_nodes` 原先按 cell-centered 扩展半格，导致 `xMin/xMax` 范围多算 1 个间距；已修正为 `grid_nodes` 的 0–3045.317568×0–4421.6 m，并在 T-22 增加边界断言；Stage 27 原始数据/资产未改。
- **Blender 属性精度**：最初以绝对 1e-6 比较 float32 顶点属性失败；改为按 float32 相对容差（1e-6）比较并记录实际差值，不修改科学数据/不降低标准到造假。
- **Three.js probe**：最初 `fill-before` 仍报告底层的 fixture depth=4 导致测试断言混淆；已把显示态字段拆为 `displayed_center_z`/`displayed_fill_depth_m` 与 `fixture_center_depth_m`，区分“显示前/后”与“fixture 完整结果”，不修改实际数值。
- **Whitebox 异常**：wrapper 异常、ASCII 头空格、BreachDepressions 非物理输出均被记录并隔离，未通过修改期望值制造 PASS。
- **TASK-06 独立审核修正（本次）**：修正前等权节点面积把 17×17 节点当作 289 个完整单元，导致汇流终端面积 15,200,921.522872208 m²（等权包络）被当作物理贡献面积、体积基准 56,065,785,025.69032 m³ 偏大；改为节点控制面积后终端面积 13,465,176.158668797 m²（16×16 物理足迹）、体积 50,332,052,655.52453 m³。`volumeLedger` 由 5 字段检查扩展到 15 字段并新增 NoData 错配面积；新增 30 项独立解析/负向算例（NAW/NAF/NAV/GM）。修正前证据保留在 Git 历史 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a` 与各 JSON 的“修正前/历史对照”字段，不通过降低标准制造 PASS。
- 其余未解决问题记录于 `STAGE29_GAP.md` GAP-201～207（全部保持 OPEN）。