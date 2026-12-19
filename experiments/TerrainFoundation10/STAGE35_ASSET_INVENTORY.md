# Stage35 · WP-00 上游资产盘点（Stage29～34）

> 只读盘点；下列 SHA256 为盘点时实际读取值。Stage35 不修改上游文件，不重写求解器。

## 1. Stage29 / ERO-01（TerrainFoundation04）

| 项目 | 内容 |
|---|---|
| 分支/基线 | `learning/terrain-foundation-04`；归档提交 `890cd583d6dbf4b588059095983915e24bcc10f2` |
| 真实性 | `P1_KINEMATIC_MASS_TRANSFER` |
| 可读输出 | `data/stage29_visualization_payload.json`（SHA256 `7102ed417d5048314112314882fd6b226a7ad5694ddebbff3186a69c550ba451`） |
| Schema | `terrain-erosion-grid-v1`（网格契约）＋ `terrain-stage29-visualization-payload-v1`（表现载荷） |
| 网格 | 17×17 **grid_nodes**，非等距 `dx_m=190.332348`、`dy_m=276.35`，`cellArea_m2=52598.3443698`，`rowOrder=south_to_north` |
| 关键字段 | `elevation_m`（289 节点）、`slope_deg`、`aspect_deg`、`d8_direction_code`、`upstream_cell_count`、`contributing_area_m2`、`filled_elevation_m`、`fill_depth_m` 等 10 个标量场 |
| 面积口径 | 节点控制面积（角 1/4、边 1/2、内 1）；物理足迹 `13465176.158668801 m²`；等权采样包络 `15200921.5228722 m²` 仅历史对照 |
| 已有可视化 | `data/stage29_visualization_payload.json`、`validation/threejs_report.json`、`validation/blender_report.json` |
| 可复用 | 非等距网格描述、节点控制面积、高度场与标量场；适配为静态/多通道表现层（无时间演化） |
| 限制/GAP | 真实 DEM 仅采样/可视化管线验证；无侵蚀时间演化；GAP-182～207 等历史 GAP 保持 OPEN |

## 2. Stage30 / ERO-02（TerrainFoundation05）

| 项目 | 内容 |
|---|---|
| 分支/基线 | `learning/terrain-foundation-05`；归档提交 `ac61dabbaf710233470267dbb91a32dc57e4b43f` |
| 真实性 | `R0_RESEARCH`（研究资料） |
| 可读输出 | `STAGE30_RUNOFF_RESEARCH.md`、`STAGE30_RIVER_GEOMORPHOLOGY.md`、`STAGE30_EROSION_MODELS.md`、`STAGE30_TOOLS_RESEARCH.md`、`STAGE30_3D_VISUALIZATION_DESIGN.md`、`STAGE30_TECHNICAL_ASSESSMENT.md`、`STAGE30_GAP.md`、`validation/stage30_docs_check.json` |
| 是否有求解器输出 | **无**；不得制造高度场序列 |
| Stage35 处理 | `stage30_research_adapter` 仅输出研究目录、算法说明、工具能力与 GAP 元数据（`available=false` 的数值通道显式标记 unavailable） |

## 3. Stage31 / ERO-03（TerrainFoundation06）

| 项目 | 内容 |
|---|---|
| 分支/基线 | `learning/terrain-foundation-06`；归档基线 `65f7b7cabfef39196e46a517c771879da3529188` |
| 真实性 | P1/P2 分项：休止角松弛 `P1_KINEMATIC_MASS_TRANSFER`；线性扩散 `P2_EMPIRICAL_PROCESS`；非线性扩散 `P2_SEMI_EMPIRICAL`；无限斜坡 FS `P2_LIMIT_EQUILIBRIUM_CRITERION`；滑移—堆积 `P2_KINEMATIC_MASS_TRANSFER` |
| 可读输出 | `data/stage31_visualization_payload.json`（SHA256 `84b6cff6c0f760d2ce01414f1484b4288258a1e3775b57b491488d15eb9402f3`）；`validation/stage31_*_ledger.json`、`stage31_cross_engine_report.json` |
| Schema | `stage31-visualization-payload-v1` |
| 网格 | 6×5，`cell_centered`，dx=10 m，dy=20 m，`terrain-erosion-grid-v1` 内嵌 |
| 关键字段 | `fields.elevation_before_m`、`elevation_after_m`、`fs`、`depositVolume_m3`、`sourceMask`、`pathIndices`；`ledgers.relaxation`、`ledgers.slide`；`profiles` 2 条 |
| 已有可视化 | `src/visualization_export.js`、`data/stage31_visualization_payload.json`、`renders/README.md` |
| 可复用 | 单步前后高度场、FS、滑移/扩散账本与剖面；适配为两帧（before/after）表现载荷，不虚构连续时间步 |
| 限制 | 物理模型验证未完成、参数未标定、多过程耦合未完成；P1/P2 不升级 |

## 4. Stage32 / ERO-04（TerrainFoundation07）— WP-03 主验证案例

| 项目 | 内容 |
|---|---|
| 分支/基线 | `learning/terrain-foundation-07`；技术验收基线 `d264a6674a28d0bae95123f46d2e1d4a3e102282` |
| 真实性 | 连续模型 `P2_EMPIRICAL_PROCESS`；CA 对照 `P0/P1` 教学近似（分通道记录） |
| 可读输出 | `data/stage32_visualization_payload.json`（SHA256 `4f1378680f91fc3f5c67210f05d9b3755c0aa821ef077642311e5376fe73757b`） |
| Schema | `stage32-aeolian-visualization-v1` |
| 网格 | 20×20，`cell_centered`，dx=10 m，dy=30 m，`terrain-erosion-grid-v1` 内嵌；`dimensions.extentX_m=190`、`extentY_m=570`、`verticalExaggeration=1` |
| 时间步 | 7 个真实快照：step 0/20/40/60/80/100/120，time_s 0/6000/12000/18000/24000/30000/36000（严格递增）；不插值伪造求解器步 |
| 关键字段 | `snapshots[].sandThickness_m`、`bedElevation_m`、`windFromDeg/windTowardDeg`、`centroid`、`fluxMagnitude_kg_m_s`；`profiles.alongWind/crossWind`；`migration`；`ledger`（initial/final/boundaryInflow/boundaryOutflow/externalSourceInput/erosion/deposition/clamped/residual/balanceError） |
| 已有可视化 | `renders/stage32_dune_3d.html`（Canvas 2D 几何投影，非 WebGL）、`tests/test_visualization.mjs`、`validation/stage32_cross_engine_report.json` |
| 可复用 | 完整动态地形主案例：高度场、沙层厚度、基底、侵蚀/沉积、风向/输沙、质心、剖面、逐步账本 |
| 限制 | 合成教学沙丘、参数未标定；`renders` 为 Canvas 2D 非 WebGL；P2 不升级 |

## 5. Stage33 / ERO-05（TerrainFoundation08）

| 项目 | 内容 |
|---|---|
| 分支/基线 | `learning/terrain-foundation-08`；归档提交 `aa18371ac9c8e5e337bd9c74988d6278c521f034` |
| 真实性 | `P2_TEACHING_APPROXIMATION` |
| 可读输出 | `outputs/visualization/m6_demo_visualization.json`（SHA256 `c08f08d8d2cecd0a67b9a7c37509009c3d5b17c8227a5e5d2a4288013161167f`）、`example_full_viz.json` |
| Schema | `stage33-visualization-v1` |
| 网格 | 1D `n=61`，x∈[-3025,2875] m；`physical_time` 200～12000 s；`animation_time` 60 帧×0.2 s=12 s；`time_scale.acceleration_ratio=2400` |
| 关键字段 | 13 个声明通道：`z_b/s/H/q_def/q_slide/u_b/SMB/z_ELA/erosion_rate/delta_z_b/V_transit/V_deposit/V_export`（另有帧内 `V_ice`）；布局 cell/face/scalar/categories；truth 标记 PHYSICS/DERIVED/CONCEPTUAL_LEDGER |
| 已有可视化 | `outputs/visualization/viewer_evidence/`（浏览器烟测、PNG、MP4 帧步进）；`tests/m6_visualization.mjs` |
| 可复用 | 60 帧、13 通道、物理/动画时间分离、`interpolated` 标记、来源字段；适配为统一表现层 |
| 限制 | 1D 教学模型；P2；非物理验证；不把概念沉积账本当作真实沉积量 |

## 6. Stage34 / ERO-06（TerrainFoundation09）

| 项目 | 内容 |
|---|---|
| 分支/基线 | `learning/terrain-foundation-09`；归档分支 `archive/stage34-ero-06`，归档 HEAD `e7b162db3f4c109bdf2e70613b036bd52eaf1685` |
| 真实性 | `P2_EMPIRICAL_PROCESS`；V14 保持 `PARTIAL` |
| 可读输出 | `outputs/example_viz_short.json`（SHA256 `a9d75666e6c1e70fa7074becb43d4733de9b860630ab99dc9116a43a43c754ed`）、`example_viz_flux.json`（`616c37df1080b47433f743079b4d61dd755163c092c751b317a58ccf0adcb2ae`）、`example_full.json` 等 |
| Schema | `stage34-coastal-v1` |
| 网格 | 1D 岸线 `n=41`，`y0=0`，`dy=25 m`（short）或 `dy=100 m`（full）；20 帧 |
| 关键字段 | `shoreline.xs/xs_initial/erosion/deposition/dxs`；`beach_profile.xc/z/zones/shoreline_shift_m`；`wave_conditions`；`transport.Q_bulk`；`sediment_ledger`（bulk/solid/mass） |
| 已有可视化 | `visualization/viewer/` Three.js 数据驱动页面（WebGL 实跑）、`visualization/blender/import_stage34.py`（实际导入+重开+Cycles）、`evidence/` |
| 可复用 | 岸线时间序列、剖面、波向、输沙、侵蚀/沉积、逐帧账本；适配为统一表现层 |
| 限制 | 1D 一线模型、未标定、合成波浪；V14 PARTIAL；P2 不升级 |

## 7. 上游资产汇总

| 阶段 | 可复用原始输出 | 时间序列 | 质量账本 | 已有三维/可视化 | 真实性 |
|---|---|---|---|---|---|
| Stage29 | 有（静态 DEM 载荷） | 无 | 节点体积账本（validation） | Three.js/Blender 报告（历史） | P1 |
| Stage30 | 无求解输出 | 无 | 无 | 仅设计文档 | R0 |
| Stage31 | 有（前后场+FS+路径） | 单步 before/after | relaxation/slide 账本 | 几何投影 | P1/P2 |
| Stage32 | 有（7 快照） | 7 真实步 | 逐帧/总账本 | Canvas 2D 几何投影 | P2（CA P0/P1） |
| Stage33 | 有（60 帧） | 60 帧（物理/动画时间分离） | 概念沉积账本 | 浏览器 viewer + MP4 帧步进 | P2_TEACHING |
| Stage34 | 有（20 帧） | 20 帧 | bulk/solid/mass 账本 | Three.js WebGL + Blender/Cycles | P2，V14 PARTIAL |
