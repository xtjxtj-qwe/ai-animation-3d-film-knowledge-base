# STAGE 29 学术参考与官方技术资料（ERO-01 地形计算基础）

> 阶段：Stage 29 · ERO-01 地貌侵蚀基本原理与高度场守恒
> 分支：`learning/terrain-foundation-04`；真实性：**P1_KINEMATIC_MASS_TRANSFER**（仅 DEM 几何、流向拓扑与体积账本；不是水文/侵蚀物理验证）
> 核验日期：2026-12-17（Asia/Shanghai）
> 关联文档：`STAGE29_RESEARCH.md`、`STAGE29_ALGORITHMS.md`、`STAGE29_TOOLS.md`、`STAGE29_MASS_LEDGER.md`、`STAGE29_DATA_CONTRACT.md`

## 1. 引用规则

1. 优先原始论文、官方手册/文档与教材；不把普通博客当作关键理论来源。
2. 每条记录包含：名称、作者、年份、DOI/官方链接、支持的公式/概念、适用范围与限制、本项目对应文档章节。
3. `R29-xx` 为学术参考，`O-xx` 为官方文档/手册/数据来源；**“文献支持某公式”不等于本项目已验证该物理过程**。
4. DOI 于 2026-12-17 通过 Crossref API 元数据核对；无条件核验全文，不编造页码/系数/结论。

## 2. 学术参考索引

| 编号 | 主题 | 对应本项目文档章节 |
|---|---|---|
| R29-01 | D8 流向与排水网络提取 | `STAGE29_RESEARCH.md` §4.3；`STAGE29_ALGORITHMS.md` §3 |
| R29-02 | D∞ 多方向连续坡向流向 | `STAGE29_RESEARCH.md` §4.3；`STAGE29_ALGORITHMS.md` §3.3（仅研究，未数值实现） |
| R29-03 | MFD 多向分流 | `STAGE29_RESEARCH.md` §4.3；`STAGE29_ALGORITHMS.md` §3.4（仅研究，未数值实现） |
| R29-04 | Priority-Flood 洼地填充与流域标记 | `STAGE29_RESEARCH.md` §4.4；`STAGE29_ALGORITHMS.md` §4.2；`STAGE29_EXPERIMENTS.md` §4 |
| R29-05 | DEM 内插与伪洼地/洼地处理 | `STAGE29_RESEARCH.md` §2、§4.4；`STAGE29_TOOLS.md` §2/§4 |
| R29-06 | 有限差分坡度/坡向与山体阴影 | `STAGE29_RESEARCH.md` §4.2；`STAGE29_ALGORITHMS.md` §2 |

### R29-01 · O'Callaghan & Mark (1984)

- **名称**：The extraction of drainage networks from digital elevation data
- **作者**：John F. O'Callaghan, David M. Mark
- **年份**：1984
- **出处**：Computer Vision, Graphics, and Image Processing, 28(3), 323–344
- **DOI**：https://doi.org/10.1016/S0734-189X(84)80047-X（Crossref DOI `10.1016/s0734-189x(84)80047-x`）
- **支持的公式/方法**：D8 单流向——每个网格单元流向 8 邻域中坡度最陡的下坡邻居；用于本阶段 D8 方向码与流向图设计。
- **适用范围与限制**：网格 DEM 的离散流向近似；对平坦区、洼地、边界处理和阻力各向异性敏感；不能表达坡面分流，不能当作真实水流路径测量。
- **本项目关联章节**：`STAGE29_ALGORITHMS.md` §3.1～3.2；`STAGE29_EXPERIMENTS.md` §3；`tests/test_terrain_algorithms.mjs` T-05/T-06/T-15。

### R29-02 · Tarboton (1997)

- **名称**：A new method for the determination of flow directions and upslope areas in grid digital elevation models
- **作者**：David G. Tarboton
- **年份**：1997
- **出处**：Water Resources Research, 33(2), 309–319
- **DOI**：https://doi.org/10.1029/96WR03137
- **支持的公式/方法**：D∞ 将每个单元坡面分解到 8 个三角面并求最陡连续坡向，按角度把流量分配到相邻两个单元；用于本阶段对 D∞ 原理、与 D8 差异和对照实验设计的说明。
- **适用范围与限制**：比 D8 更连续的流向/上坡面积近似，但仍受 DEM 分辨率、噪声、平坦区与洼地处理影响；本阶段**只研究原理，未数值实现 D∞**。
- **本项目关联章节**：`STAGE29_RESEARCH.md` §4.3；`STAGE29_ALGORITHMS.md` §3.3；GAP-201。

### R29-03 · Quinn, Beven, Chevallier & Planchon (1991)

- **名称**：The prediction of hillslope flow paths for distributed hydrological modelling using digital terrain models
- **作者**：P. F. Quinn, K. J. Beven, P. Chevallier, O. Planchon
- **年份**：1991
- **出处**：Hydrological Processes, 5(1), 59–79
- **DOI**：https://doi.org/10.1002/hyp.3360050106
- **支持的公式/方法**：MFD（multiple flow direction）按坡面坡度因子将单元出流分配到全部/多个下坡邻居；用于本阶段说明多向分流与 D8 的差异及未来验证方向。
- **适用范围与限制**：分布式水文模型坡面流路径近似；权重/指数与 DEM 噪声敏感；本阶段**只研究原理，未数值实现 MFD**。
- **本项目关联章节**：`STAGE29_RESEARCH.md` §4.3；`STAGE29_ALGORITHMS.md` §3.4；GAP-201。

### R29-04 · Barnes, Lehman & Mulla (2014)

- **名称**：Priority-flood: An optimal depression-filling and watershed-labeling algorithm for digital elevation models
- **作者**：Richard Barnes, Clarence Lehman, David Mulla
- **年份**：2014
- **出处**：Computers & Geosciences, 62, 117–127
- **DOI**：https://doi.org/10.1016/j.cageo.2013.04.024
- **支持的公式/方法**：Priority-Flood 优先队列填洼算法（从边界种子由低到高扩展，保证每个洼地填至最低溢出高程）及流域标记变体；用于本阶段 Priority-Flood 实现依据。
- **适用范围与限制**：DEM 预处理/conditioning；填高体积与填洼深度是几何账本，不是水文侵蚀模拟；无 epsilon 时可能产生平坦填洼面，需单独记录平坦区处理；不能修复所有伪洼地成因或替代质量检查。
- **本项目关联章节**：`STAGE29_ALGORITHMS.md` §4.2；`STAGE29_EXPERIMENTS.md` §4；`STAGE29_MASS_LEDGER.md` §3；`tests/test_terrain_algorithms.mjs` T-09/T-10/T-11/T-12。

### R29-05 · Hutchinson (1989)

- **名称**：A new procedure for gridding elevation and stream line data with automatic removal of spurious pits
- **作者**：M. F. Hutchinson
- **年份**：1989
- **出处**：Journal of Hydrology, 106(3–4), 211–232
- **DOI**：https://doi.org/10.1016/0022-1694(89)90073-5
- **支持的公式/方法**：DEM 网格化与伪洼地（spurious pits）识别/去除思想；用于说明填洼之前需区分真实洼地与数据/内插伪洼地，以及教育窗口尺度限制。
- **适用范围与限制**：地形分析/内插方法论文；本阶段未实现其 ANUDEM 网格化算法，不把 Priority-Flood 等同于伪洼地成因诊断。
- **本项目关联章节**：`STAGE29_RESEARCH.md` §2、§4.4；`STAGE29_ALGORITHMS.md` §4；GAP-202/GAP-203。

### R29-06 · Horn (1981)

- **名称**：Hill shading and the reflectance map
- **作者**：Berthold K. P. Horn
- **年份**：1981
- **出处**：Proceedings of the IEEE, 69(1), 14–47
- **DOI**：https://doi.org/10.1109/PROC.1981.11918
- **支持的公式/方法**：3×3 有限差分梯度用于山体阴影/坡度坡向的经典形式；本阶段中心差分与单侧边界差分参考该有限差分思想，但明确写出本阶段自己的公式与边界策略。
- **适用范围与限制**：栅格高程梯度近似；结果依赖网格间距、平滑/噪声、边界策略与垂直基准；本阶段不宣称实现 Horn 的完整反射模型。
- **本项目关联章节**：`STAGE29_RESEARCH.md` §4.2；`STAGE29_ALGORITHMS.md` §2；`tests/test_terrain_algorithms.mjs` T-03/T-04。

## 3. 官方文档、工具与数据来源

| 编号 | 名称 / 版本 | 官方链接 | 用途 / 核验内容 | 许可 |
|---|---|---|---|---|
| O-01 | GDAL 官方文档（latest v3.13.4 核验） | https://gdal.org/ ；https://github.com/OSGeo/gdal | GIS 栅格/DEM 读取、坐标参考、NoData 与格式适配调研；本地未能安装 GDAL CLI/pip | MIT（仓库核验） |
| O-02 | Landlab 2.12.0 官方文档 | https://landlab.readthedocs.io/ ；https://github.com/landlab/landlab | 填写与 D8 流向/汇流实际对照；`PriorityFloodFlowRouter`、`FlowAccumulator` | MIT |
| O-03 | WhiteboxTools（open core）v2.4.0 二进制 / Python wrapper `whitebox` 2.3.6 | https://www.whiteboxgeo.com/products-wbw.html ；https://github.com/jblindsay/whitebox-tools | `FillDepressions`、`D8Pointer`、`D8FlowAccumulation`、`BreachDepressions` 实际运行与异常记录 | MIT（旧仓库/发行版核验） |
| O-04 | Whitebox Next Gen（Rust） | https://github.com/jblindsay/whitebox_next_gen | 维护状态/许可调研；未运行 | 仓库含 `LICENSE-MIT` 与 `LICENSE-APACHE`（GitHub API 显示 NOASSERTION，需逐文件核对） |
| O-05 | RichDEM v2.3.1 / `richdem-rs` 0.2.1 | https://github.com/r-barnes/richdem ；https://richdem.readthedocs.io/ | 许可/算法调研；`richdem-rs` 安装在对照 venv，但本阶段数值对照采用 Landlab/Whitebox；未把 RichDEM 写成已运行结果 | GPL-3.0（官方仓库核验；不得当 MIT/BSD 使用） |
| O-06 | TauDEM v5.5.0 | https://hydrology.usu.edu/taudem/taudem5/ ；https://github.com/dtarb/TauDEM | 许可/算法/批处理调研；本地未安装运行；`license.txt` 指向 GPL v3 | GPL v3 |
| O-07 | GRASS GIS 8.6.0 | https://grass.osgeo.org/ ；https://grass.osgeo.org/license ；https://grass.osgeo.org/grass-devel/manuals/r.watershed.html ；https://github.com/OSGeo/grass | `r.watershed`、`r.fill.dir` 等模块/许可调研；本地未安装运行 | GPL |
| O-08 | Stage 27 真实 DEM 数据（Copernicus GLO-90 经 Open-Meteo Elevation API，Mount Rainier 17×17） | 本地只读源：`experiments/TerrainFoundation02/data/real_dem_mount_rainier.json` | 只读接入真实高度场、非等距 dx/dy 与源文件/高程哈希保护；许可/凭据记录见 Stage 27 数据源字段 | Copernicus DEM GLO-90 Free & Open（具体条款按 Stage 27 记录） |

## 4. 核验与未决边界

- **已核验**：R29-01～R29-06 的 DOI 于 2026-12-17 通过 Crossref API 元数据核对；工具链接/许可/版本来自官方仓库、官方文档与 PyPI/本地安装信息（详见 `STAGE29_TOOLS.md` 与 `evidence/EVIDENCE_INDEX.md`）。
- **未做**：未逐篇下载/精读全文；未做领域专家审阅；未验证所有工具许可的法律合规性（尤其 GPL 工具的二次分发/集成影响）。
- **未数值实现**：D∞、MFD、Depression Breaching、GDAL/GRASS/TauDEM/RichDEM 本地对照；不得把研究说明写成“已运行/已验证”。
- **自动化检查**：`tests/test_documents.mjs` 检查本文件必备 `R29-01`～`R29-06`、官方条目与各算法/研究章节引用是否存在；仅结构与引用检查，不代表物理正确性。