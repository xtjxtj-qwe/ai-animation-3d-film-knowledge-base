# STAGE 30 研究报告：成熟工具与开源项目调研（ERO-02 / TASK-04）

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 真实性等级：**R0_RESEARCH**（官方资料与仓库核对；本阶段未安装/运行任何工具，除 Landlab 源码 docstring 阅读）
> 核验日期：2026-12-17（Asia/Shanghai）
> 来源记录见 `STAGE30_REFERENCES.md`（`O-30-xx`）

## 0. 调研方法与边界

1. 来源优先级：官方 GitHub 仓库 README、官方文档、官方模型条目（CSDMS）、原始论文摘要页。
2. 本阶段**仅做资料核对**，未安装、未运行任何工具（除阅读 Landlab `StreamPowerEroder` 源码 docstring）；不得写成"已实测"。
3. 明确区分 **GIS 水文分析工具**（WhiteboxTools/GRASS 水文模块）与**地貌演化模型 LEM**（CHILD/Badlands/FastScape/CAESAR-Lisflood），二者不是一类。
4. 许可证与维护状态按官方仓库当前页面记录；法律合规性未做审查（见 GAP）。

---

## 1. 工具总览对照表

| 工具 | 类型 | 核心模型 | 语言 | 许可 | 时间演化 | 导出高度场 | 维护状态 | 本阶段核验 |
|---|---|---|---|---|---|---|---|---|
| Landlab | 地表动力学建模框架 | 过程组件库（流路由、SPL、扩散、降水等） | Python | MIT | 是（组件驱动） | 是（网格字段） | 活跃（v2.12.0，2026-12 有提交） | GitHub README + SPL 源码 |
| CAESAR-Lisflood | 地貌演化模型 LEM | LISFLOOD-FP 2D 水动力 + CAESAR 侵蚀/沉积 | C++（原 CAESAR） | 需核对 | 是（小时—千年） | 是 | 需核对 | CSDMS 条目 + 论文线索 |
| CHILD | 地貌演化模型 LEM | 河流侵蚀 + 坡面 + 泥沙输运 | C++ | 需核对 | 是 | 是（可转 VTK） | 历史模型（2010 版） | CSDMS 官方条目 |
| Badlands | 地貌演化模型 LEM | 坡面扩散、SPL/输运容量、泥沙输运沉积、构造、海平面 | Python | LGPL-3.0+ | 是（长期） | 是 | 活跃（v2.3.1，2026-04/05 有提交） | GitHub README |
| FastScape | 地貌演化模型 LEM 框架 | xarray-simlab 组件 + fastscapelib | Python | BSD-3-Clause | 是 | 是 | 较新（v0.1.0，2023-09） | GitHub README |
| GRASS GIS（r.sim.water 等） | GIS/水文分析 | 2D Saint Venant 坡面流（SIMWE） | C/Python | GPL | 是（事件尺度） | 是（栅格） | 活跃 | 官方模块手册 |
| WhiteboxTools | GIS 分析工具集 | 流向/汇流/流域/洼地等（非 LEM） | Rust | MIT（旧仓库） | 否（静态水文地形分析） | 是（栅格） | 已标记 legacy，迁移 Next Gen | GitHub README |
| Whitebox Next Gen | 新一代 GIS 平台 | 700+ 工具（含 D8/D∞/FD8/Rho8/MD∞ 等） | Rust | open-core（MIT/Apache + 商业扩展） | 否 | 是 | 活跃 | GitHub README |

---

## 2. Landlab

- **官方仓库**：https://github.com/landlab/landlab（O-30-02）
- **定位**：开源 Python 地表动力学数值建模包。README 原文："Landlab is an open-source Python-language package for numerical modeling of Earth surface dynamics." "A library of process components, each of which represents a physical process (e.g., generation of rain, erosion by flowing water)."
- **网格**：支持规则与不规则网格（"Regular and irregular grids are supported."）。
- **许可**：MIT License。
- **维护状态**：活跃（2026-12 仍有提交，v2.12.0）。
- **核心组件（官方源码核对）**：
  - `StreamPowerEroder`：实现 \(E = K A^m S^n - sp_{crit}\)，\(E<0\) 取 0；可选单位河宽形式 \(E=KA^mS^n/W\)；参数 `K_sp`、`m_sp`、`n_sp`、`threshold_sp`、`sp_type`（`set_mn`/`Total`/`Unit`/`Shear_stress`，按 Whipple & Tucker 推导 m,n）。**docstring 未提 detachment-limited，也未提 sediment flux/transport limit**——纯下切关系（O-30-02 源码核对 2026-12-17）。
  - 另有 `FlowAccumulator`、`PriorityFloodFlowRouter`、`FastscapeEroder`、扩散组件等（Stage 28 已列，本阶段未逐一核对源码）。
- **输入/输出**：网格字段（高度、流量、面积等），可导出为栅格/numpy 数组。
- **是否支持真实 DEM**：支持（规则/不规则网格可载入 DEM）。
- **时间演化**：支持（组件 + 时间步循环）。
- **Blender/Three.js 集成**：Python 离线计算 → 导出高度场/标量场 JSON → Blender/Three.js 读取（不进入 JS 运行时）。
- **适配性**：最适合后续 ERO-02 最小实验的基准工具（MIT 许可、活跃、与 Stage 29 已有 Landlab 2.12.0 对照环境）。

---

## 3. CAESAR-Lisflood

- **来源**：CSDMS Model download portal（O-30-03）："Caesar Lisflood is a morphodynamic / Landscape evolution model that simulates erosion and deposition in river catchments and reaches over time scales from hours to 1000's of years." 作者 T. Coulthard。
- **论文线索**：Coulthard et al. (2013), "Integrating the LISFLOOD-FP 2D hydrodynamic model with the CAESAR model: implications for modelling landscape evolution"（R-30-16，语义学者/期刊检索线索；DOI 待核验）。
- **核心模型**：将 LISFLOOD-FP 2D 浅水/水动力模型与 CAESAR 流域侵蚀—沉积模型结合；模拟流域与河段尺度侵蚀沉积，时间尺度小时—数千年（O-30-03）。
- **状态说明**：原 GitHub 仓库 URL（`github.com/coulthard/CAESAR-Lisflood` 及其变体）当前返回 404，官方仓库地址需进一步核实；CSDMS 条目为当前可核验的官方线索。许可证、语言版本、精确输入输出格式待后续实测阶段核实 → 记录为 GAP。
- **适配性**：适合研究"长期流域演化 + 洪水事件耦合"的参考；运行复杂、依赖多，暂不建议作为最小实验首选。

---

## 4. CHILD（Channel-Hillslope Integrated Landscape Development）

- **来源**：CSDMS Model:CHILD（O-30-04）。原文："CHILD computes the time evolution of a topographic surface z(x,y,t) by fluvial and hillslope erosion and sediment transport."
- **定位**：地貌演化模型（LEM），1997 年由 Nicole Gasparini、Stephen Lancaster、Greg Tucker 在 MIT（Rafael Bras 组）开发，后续多人贡献。
- **核心**：河流侵蚀 + 坡面过程 + 泥沙输运；使用 TIN（三角不规则网）离散（Tucker et al. 2001，R-30-17）。
- **许可/版本**：CSDMS 提供 v2010.07.06 源码包（DOI 10.1594/IEDA/100102）；许可未在页面明确列出，需核对（记 GAP）。
- **输入/输出**：DEM/TIN 初始地形、抬升/气候边界；可导出高度场，社区提供 `child2vtk` 转 VTK 供 Paraview 可视化（O-30-04）。
- **时间演化**：是（长期地貌演化）。
- **适配性**：经典 LEM，适合学习河流—坡面耦合与 TIN 方法；但模型较老、编译维护需注意（页面有 2009 年编译问题记录），非首选。

---

## 5. Badlands

- **官方仓库**：https://github.com/badlands-model/badlands（O-30-05）
- **定位**：长期地表演化模型（Basin and Landscape Dynamics），"built to simulate landscape development, sediment transport and sedimentary basins formation from upstream regions down to marine environments."
- **核心过程**（README 原文列举）：
  - hillslope processes（线性与非线性扩散）
  - fluvial incision（Stream Power Law、Transport Capacity Law）
  - sediment transport and deposition
  - wave-induced longshore drift transport
  - reef growth / carbonate platform
  - submarine gravity currents
  - 时空变化构造（水平+垂直位移）
  - 气候（降雨）与海平面变化效应
- **语言/许可**：Python；LGPL-3.0 或更高（README 明确）。
- **维护状态**：活跃（v2.3.1，2026-04/05 有提交）。
- **文档**：https://badlands.readthedocs.io/
- **适配性**：适合研究长期流域—沉积盆地演化与海平面/构造耦合；对 ERO-02 的河流侵蚀/泥沙输运是重要参考，但功能远超本阶段，依赖较多（meshplex 等），非最小实验首选。

---

## 6. FastScape

- **官方仓库**：https://github.com/fastscape-lem/fastscape（O-30-06）
- **定位**：快速、通用、易用的地貌演化模型（LEM）。"Fastscape is a Python package that provides a lot a small model components (i.e., processes) to use with the xarray-simlab modeling framework." 组件可组合成自定义 LEM；底层用 fastscapelib 库加速。
- **许可**：BSD-3-Clause（README 明确）。
- **维护状态**：v0.1.0（2023-09），相对较新、提交较少；GFZ Potsdam 地表过程建模组开发。
- **开发注意**：Stage 28 课程设计提示"Fastscape 注意组件 GPL"——顶层 BSD，但底层 `fastscapelib` 可能有不同许可，需逐组件核对（记 GAP）。
- **输入/输出**：xarray 数据集（高度场、时间序列），可导出栅格。
- **时间演化**：是。
- **适配性**：与 Landlab 并列为 ERO-02 主要学习/基准工具；组件化设计适合做最小 SPL/扩散基准。

---

## 7. GRASS GIS（r.sim.water 等水文模块）

- **官方手册**：https://grass.osgeo.org/grass-stable/manuals/r.sim.water.html（O-30-01）
- **定位**：开源 GIS，含水文/地形分析模块；许可 GPL（Stage 29 已核验）。
- **`r.sim.water`**（官方文档核对）：
  - 功能："Overland flow hydrologic simulation using path sampling method (SIMWE)."
  - 物理模型：二元 Saint Venant 方程（连续 + 动量），Manning 关系闭合；运动波近似 + 扩散项处理小洼地/坡度突变。
  - 求解：Green's function Monte Carlo 路径采样（随机方法）。
  - 输入：`elevation`（必需）、`dx`/`dy`（可选坡度导数）、`rain`/`rain_value`（降雨盈余 mm/hr，默认 50）、`infil`/`infil_value`（入渗 mm/hr，默认 0）、`man`/`man_value`（Manning n，默认 0.1）等。
  - 输出：`depth`（水深 m）、`discharge`（流量 m³/s）、`error`（RMSE）。
  - **结论**：这是带物理过程的分布式坡面流模型，**不是简单 flow accumulation**；可作为 ERO-02 水流计算的可核验范例。
- **其他模块**：`r.watershed`、`r.fill.dir` 等（Stage 29 已调研，未运行）。
- **适配性**：适合"水流（深度/流量）"的独立参照；GIS 栅格工作流，与 Blender/Three.js 需导出栅格/JSON。

---

## 8. WhiteboxTools / Whitebox Next Gen

### 8.1 WhiteboxTools（旧版）

- **官方仓库**：https://github.com/jblindsay/whitebox-tools（O-30-07）
- **定位**：Prof. John Lindsay（University of Guelph）开发的高级地理空间数据分析平台；"meant to serve as an analytical backend for other data visualization software, mainly GIS."
- **核心能力**：空间水文分析（flow-accumulation、watershed delineation、stream network analysis、sink removal）、地形分析（坡度/曲率/湿度指数/山体阴影）、LiDAR 处理等。
- **语言/许可**：Rust（纯 Rust）；旧仓库 MIT（Stage 29 已核验）。
- **重要维护状态**：旧仓库已 **标记为 legacy**，Whitebox 开发迁移到 **Whitebox Workflows Next Gen**（README 明确："Please note this repo is marked as legacy. Whitebox development has moved on to Whitebox Workflows Next Gen"）。
- **类型判定**：**GIS 水文/地形分析工具，不是地貌演化模型**（无时间演化侵蚀过程）。

### 8.2 Whitebox Next Gen

- **官方仓库**：https://github.com/jblindsay/whitebox_next_gen（O-30-08）
- **定位**：从零重构的下一代地理空间分析平台（纯 Rust、全栈自研 I/O/投影/拓扑）；含 Python/R/QGIS 前端（`whitebox_workflows` / `whiteboxworkflows` / QGIS 插件）。
- **工具**：700+ 工具，含流向与汇流：D8 Pointer、D-Infinity Pointer、FD8 Pointer、Rho8 Pointer、MD-Infinity Flow Accumulation。
- **许可**：open-core——后端与多数工具开源（仓库含 LICENSE-MIT 与 LICENSE-APACHE），另有付费扩展 `wbtools_pro`（位于 OSS workspace 之外）。
- **专长**：明确包含 "spatial hydrology"、"geomorphometry"。
- **类型判定**：仍是 GIS 分析工具，不是 LEM。
- **适配性**：适合 ERO-02 的地形预处理/流向/汇流对照（如 D∞/MFD 等 Stage 29 未实现的流向算法可在后续用其做参照）。

---

## 9. 工具类型区分（关键）

| 类别 | 工具 | 能否回答"侵蚀如何随时间演化" |
|---|---|---|
| GIS 水文/地形分析 | WhiteboxTools、Whitebox Next Gen、GRASS GIS 水文模块 | 否（静态分析，除非用 r.sim.water 这类事件尺度模型） |
| 地表动力学组件框架 | Landlab | 是（组合组件 + 时间步） |
| 长期地貌演化模型 LEM | CHILD、Badlands、FastScape、CAESAR-Lisflood | 是（时间演化） |
| 事件尺度坡面流过程模型 | GRASS r.sim.water | 是（事件尺度水深/流量，但非长期地貌演化） |

**结论**：不要把 GIS 水文分析工具和真正的地貌演化模型混为一类；它们回答的问题不同。

---

## 10. 输入/输出格式与真实 DEM 支持

| 工具 | 输入格式 | 输出格式 | 真实 DEM | 时间序列导出 |
|---|---|---|---|---|
| Landlab | 网格字段/numpy/栅格 | 字段/数组/栅格 | 支持 | 支持（记录时间步） |
| CAESAR-Lisflood | DEM 栅格 + 降雨/参数 | 高度场/沉积栅格 | 支持 | 支持 |
| CHILD | TIN/DEM + 边界 | 高度场（可转 VTK） | 支持 | 支持 |
| Badlands | 网格/DEM + 构造/气候 | 高度场/沉积/层序 | 支持 | 支持 |
| FastScape | xarray 数据集 | xarray/栅格 | 支持 | 支持 |
| GRASS r.sim.water | 栅格（高程/降雨/糙率） | 栅格（水深/流量） | 支持 | 支持（多时间步输出） |
| Whitebox | 栅格 DEM | 栅格 | 支持 | 否（静态） |

---

## 11. 安装与运行难度（基于官方资料的定性判断，未实测）

- **Landlab**：pip/conda 易装；有 Stage 29 已用环境，**最容易**。
- **FastScape**：pip 可装，依赖 xarray-simlab + fastscapelib，**较易**。
- **Badlands**：Python + 较多依赖（meshplex 等），**中等偏难**。
- **GRASS GIS**：需装 GIS 软件或 Docker，**中等**。
- **WhiteboxTools**：单可执行文件 + Python wrapper，**易**。
- **CHILD**：C++ 源码编译，**较难**（有历史编译问题）。
- **CAESAR-Lisflood**：需核实官方仓库/编译，**较难**。

---

## 12. 与 Blender / Three.js / Remotion 的集成潜力

| 工具 | 集成路径 | 潜力 |
|---|---|---|
| Landlab / FastScape | Python 离线算 → 导出高度场/流量场 JSON → Blender/Three.js 读取 | 高 |
| Badlands / CHILD / CAESAR-Lisflood | 离线算 → 导出栅格/序列 → 转 JSON | 中（数据量大、依赖多） |
| GRASS r.sim.water | 栅格输出 → 导出 | 中高 |
| Whitebox / Whitebox Next Gen | 栅格预处理/对照 | 中（非演化，仅辅助） |

所有工具均**不进入 JS 运行时**；Three.js 只做预计算数据的受控展示（Stage 28 课程边界）。

---

## 13. 本阶段不能证明的内容

1. 未安装、未运行任何工具；仅官方仓库 README、官方文档、CSDMS 条目、Landlab 源码 docstring 核对。
2. CAESAR-Lisflood 官方仓库地址当前 404，许可/运行细节待后续核实。
3. 许可证法律合规性未审查（GPL/LGPL/open-core 的二次分发影响需法务确认）。
4. 所有"安装难度"为定性判断，未经实测。
5. 未做任何工具输出与本项目数据的数值对照。

真实性等级保持 **R0_RESEARCH**。
