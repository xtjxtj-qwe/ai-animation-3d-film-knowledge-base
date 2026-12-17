# STAGE 29 研究文档：DEM、地貌基础、流域与水文地形学原理

> 阶段：Stage 29 / ERO-01（地貌侵蚀基本原理与高度场守恒）
> 分支：`learning/terrain-foundation-04`；实验目录：`experiments/TerrainFoundation04/`
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**（仅限 DEM 数据结构、非等距网格几何、D8 拓扑、填洼与体积账本的规则化/可核算实现）
> **不是**：真实水文模拟、真实河流侵蚀、真实泥沙输运、PHYSICS_VALIDATED、ENGINEERING_VALIDATED
> 引用编号对应 `STAGE29_REFERENCES.md`；算法实现细节见 `STAGE29_ALGORITHMS.md`。

## 1. 学习目标与本阶段边界

ERO-01 是后续水力侵蚀、河流冲刷、山体滑坡、泥石流与沉积模拟共同依赖的**地形计算基础**。本阶段要回答：计算机如何以可复核的几何与拓扑方式理解一块地形，而不是生成一张“看起来像地形”的图片。

**数字高程模型（DEM）** 在此指规则格网上记录高程的离散表面；本阶段只处理其数据契约、几何导数、流向拓扑、洼地填充与体积账本，并明确其**概念边界**：DEM 处理是地形计算，不是真实水文/侵蚀物理模拟。

本阶段实际完成：

- 建立统一 DEM 数据契约与只读适配层，保留 Stage 27 真实 DEM 的独立 `dx`、`dy`；
- 实现坡度/坡向（中心差分）、D8 流向、流向图环流/非法流检测、Priority-Flood 填洼、拓扑汇流累积、高度场体积差与填洼/质量代数账本；
- 用 Landlab 与 WhiteboxTools 对小型夹具做实际数值对照，并明确差异与异常；
- 让 Blender 4.5 与 Three.js r160 从**同一份**可视化 payload 读取真实 DEM 与填洼差异夹具，检查科学坐标与尺寸；
- 建立自动化测试与文档/引用结构检查。

本阶段**明确未做**：D∞/MFD 数值实现、Depression Breaching 数值实现、真实水文/侵蚀/泥沙求解器、完整 GIS 投影转换、完整河网矢量/Strahler 分级、植被/道路/桥梁/建筑/隧道耦合、Stage 30 侵蚀引擎、Stage 29 正式归档。

## 2. DEM 与高度场数据结构

### 2.1 栅格 DEM、DSM 与 DTM

- **DEM（Digital Elevation Model）**：对地表高程的离散数字表达，通常以规则栅格存储；是否表达裸地取决于数据源。
- **DSM（Digital Surface Model）**：包含植被冠层、建筑等表面高程；Stage 27 接入的 Copernicus GLO-90 采样是 DSM，不是裸地 DTM。
- **DTM（Digital Terrain Model）**：通常指去除植被/人工表面的裸地高程模型。
- **高度场（heightfield）**：数学上可写为定义在二维平面域上的标量场 \(z(x,y)\)；规则栅格是其离散样本。高度场只描述高程，不自动包含水文流量、泥沙、地层或物理参数。

本阶段把 DEM 视为“**高程样本 + 网格几何 + 元数据 + 哈希**”的契约对象，而不只是一个数值数组。缺少 `dx`/`dy`、行列方向、NoData 哨兵、高程基准或来源的记录，会直接导致面积、体积和流向错误。

### 2.2 采样布局：单元中心栅格与节点网格

同一串 \(W\times H\) 高程值有两种常见语义，必须在契约层明确：

| 布局 | 样本含义 | 物理网格单元数 | 节点/单元中心坐标 | 适用例子 |
|---|---|---|---|---|
| `cell_centered` | 每个值代表一个栅格单元的平均/中心高程 | \(W\times H\) | \(x_i=x_0+i\,dx\)，\(y_j=y_0+j\,dy\) | 常见规则 DEM 栅格 |
| `grid_nodes` | 每个值是一个网格节点高程 | \((W-1)\times(H-1)\) | 节点 \(i=0\ldots W-1\)，\(j=0\ldots H-1\) | Stage 27 的 17×17 采样点阵、TIN/Blender 网格节点 |

两种布局不能混用：Stage 27 的 17×17 是节点阵，Blender/Three.js 网格为 16×16 四边形单元（289 顶点、512 三角形）；本阶段在 `grid_nodes` 下分别报告物理网格足迹与逐样本 D8/填洼计算的采样单元计费包络，避免把“节点数”和“面积单元数”混为一谈（见 §3 与 `STAGE29_MASS_LEDGER.md`）。

### 2.3 坐标、NoData 与数据哈希

- 统一采用右手局部笛卡尔米制：X 向东、Y 向北、Z 为高程；行序 **`south_to_north`**（`j=0` 为最南行，`j` 增大向北）；数组索引 `k = j*W + i`。
- 水平与垂直单位均为 `m`；`nodata` 在契约层固定为 `null`，禁止用 `-9999`、`NaN` 等隐式写法混入计算；JSON 序列化与 ESRI ASCII 的 `NODATA_value` 只在适配层转换。
- `dataHash = sha256(JSON.stringify(elevation))`，用于数据完整性保护与“算法不修改输入”的自动化断言；**哈希一致只证明数据未变，不证明数据科学正确**。
- 数据来源、许可、精度/适用范围、真实性等级、过程范围（`processScope`）必须随网格保存；详见 `STAGE29_DATA_CONTRACT.md`。

## 3. 网格坐标、物理尺度与非等距网格

对于规则非等距网格，单元面积必须为

\[
A_{\text{cell}} = dx \times dy,
\]

而不是把 \(dx\)、\(dy\) 平均成单一 `cellSize`。本阶段强制分别保存 `dx_m`、`dy_m` 与 `cellArea_m2`，契约校验 `cellArea_m2 == dx_m*dy_m`（相对容差 \(10^{-12}\)）。

### 3.1 Stage 27 真实 DEM 只读接入数值

Stage 27（`experiments/TerrainFoundation02/data/real_dem_mount_rainier.json`）是 Mount Rainier 小窗口的 17×17 节点采样，原始数据不修改：

| 量 | 数值 | 说明 |
|---|---:|---|
| `width × height` | 17 × 17 | 289 个高程节点 |
| `dx_m` | 190.332348 m | 经度方向局部米制换算，保留原值 |
| `dy_m` | 276.35 m | 纬度方向局部米制换算，保留原值 |
| `cellArea_m2` | 52,598.3443698 m² | \(dx \times dy\) |
| 物理网格足迹 | 13,465,176.1586688 m² | 16×16 个 `grid_nodes` 网格单元 |
| X 方向范围 | 3,045.317568 m | \(16 \times dx\) |
| Y 方向范围 | 4,421.6 m | \(16 \times dy\) |
| 高程范围 | 2,882–4,399 m | 只读原始 elevations |
| 采样计费包络 | 15,200,921.5228722 m² | 289 个采样节点 × 单格面积；仅用于 D8/填洼逐样本计算口径，不冒充物理网格面积 |

这一换算来自 Stage 27 DEM-XY-01 的**局部等距圆柱近似**，只适用于该 small window 的教学分析，不是标准 GIS 投影转换，也不代表测绘/工程精度。Stage 27 原数据、网格、报告与验证资产不被修改；Stage 29 通过 `loadStage27RealDem()` 独立读取源 JSON 并复核 elevations 哈希与 `dx/dy` 常量。

## 4. 地形局部几何与水文地形基础

### 4.1 局部邻域与梯度

坡度与坡向来自高程场的空间梯度。对规则网格，采用中心差分（内部）和单侧差分（边界/NoData 邻域），且 X/Y 分别除以 `dx`、`dy`：

\[
g_x=\frac{\partial z}{\partial x},\qquad g_y=\frac{\partial z}{\partial y},\qquad
S=\sqrt{g_x^2+g_y^2},\qquad
\text{slope}=\arctan(S).
\]

坡向按北=0°、顺时针增加（东=90°、南=180°、西=270°），本阶段实现在 `STAGE29_ALGORITHMS.md` §2 给出完整公式与边界规则。关键测试：当 \(dx\ne dy\) 时交换 `dx`/`dy` 会改变坡度与坡向；不能错误地把两者都除以同一个平均间距。有限差分方法参考 Horn (1981) 的经典思想 [R29-06]，但本阶段只实现自己的中心/单侧差分约定，不是完整 Horn 反射模型。

### 4.2 坡度、坡向的物理含义与限制

- 坡度是局地高程梯度角；它本身不表示土壤、岩性、粗糙度或水流阻力。
- DEM 噪声、分辨率与垂直基准会放大或压缩坡度；边界和 NoData 邻域必须显式定义，不能静默当作零梯度或零高程。
- 平面坡面上的解析测试用于验证公式与网格间距，不代表真实山坡的稳态过程。

### 4.3 Flow Routing：D8、D∞、MFD

| 方法 | 核心思想 | 本阶段状态 | 参考 |
|---|---|---|---|
| D8 | 每个单元流向 8 邻域中**按实际物理距离计算**坡降最大的下游邻居 | **已数值实现并测试** | O'Callaghan & Mark (1984) [R29-01] |
| D∞ | 将坡面分解到 8 个三角面，求最陡连续方向并把流量按角度分配给相邻两个单元 | 已研究原理，**未数值实现** | Tarboton (1997) [R29-02] |
| MFD | 按坡度权重把出流分配到多个下坡邻居 | 已研究原理，**未数值实现** | Quinn et al. (1991) [R29-03] |

D8 的坡降必须用 \((z_k-z_n)/L_{k\to n}\)，其中正交邻居 \(L=dx\) 或 \(dy\)，对角邻居 \(L=\sqrt{dx^2+dy^2}\)；只比较高程差会在 \(dx\ne dy\) 时选错方向。D8 在平坦区、边界、NoData 和孤立无有效下游单元处需要显式策略（本阶段详见 `STAGE29_ALGORITHMS.md` §3）。D8 只产生单一离散排水路径，不能代表真实坡面分流或连续流向；D∞/MFD 的数值实现留作后续学习，登记为 GAP-201。

### 4.4 洼地填充与地形预处理

DEM 中低洼闭合单元会使 D8 无法排水。常见处理：

1. **填洼（depression filling）**：把洼地抬升到最低溢出高程；保留所有原始高程不低于填充后的地方。本阶段实现 **Priority-Flood** [R29-04]：从全部有效边缘单元作为种子放入最小堆，按高程由低到高向内扩展，将未处理邻居至少抬到当前溢出高程。
2. **破洼（depression breaching）**：沿下坡方向开挖通道/降低壅水点；本阶段只做原理与工具调研（WhiteboxTools `BreachDepressions` 实际运行出现非物理异常值，已拒绝采纳），**未在本阶段算法中实现破洼**，登记 GAP-202。
3. 伪洼地（spurious pits）可能与 DEM 内插/噪声有关 [R29-05]；Priority-Flood 只改变高程使排水连通，不诊断洼地成因。

**边界策略**：本阶段唯一允许 `boundaryPolicy = open_edge`——所有有效边界单元视为开放出口并保持不变；NoData 不作为排水出口，且填充不修改 NoData。对于 Stage 27 的 17×17 真实 DEM 小窗口，在这个开放边界策略下 `changedCells=0`、`filledVolume_m3=0`；这只说明**该小窗口在当前边界策略下没有内部闭合洼地**，不说明整个 Mount Rainier 无洼地。5×5 合成内部洼地夹具用于验证非零填洼：中心 0→4 m，`fill_depth=4 m`，填高体积 \(4\times100=400\ \text{m}^3\)。填洼结果绝不覆盖原始 DEM；契约对象与账本保留前后两份。

### 4.5 Flow Accumulation、流域与河网基础知识

- **Flow Accumulation（汇流累积）**：沿流向拓扑把每个单元的上游贡献累加到下游。相邻两单元，下游接收上游累计值再加自身；必须按拓扑序（上游先于下游）计算，环流图必须拒绝而不是静默输出。
- **上游单元数与贡献面积**：本阶段同时输出 `upstreamCellCount` 与 `contributingArea = upstreamCellCount × cellArea_m2`。在非等距网格上必须乘实际 `cellArea_m2`，不能把单元数当真实面积。因为本阶段契约采用统一 `dx×dy`，同一网格内面积权重为常数；跨网格/变分辨率时不能直接相加。
- **流域/出口与分区守恒**：在 `open_edge` 下，所有有效单元沿流向最终到达某个边界 outlet 或未解析 sink；所有终端出口贡献面积之和应等于有效单元总面积（在统一矩形容器口径下；Stage 29 对 289 样本节点采用计费包络面积口径并显式记录，详见 `STAGE29_MASS_LEDGER.md`）。本阶段验证了分区守恒、环流检测、无有效下游 `unresolved_sink=-2` 标记、NoData 隔离与全平坦区 BFS 出口策略。
- **河网结构尚未完成的部分**：本阶段只提供流向与上游累积标量，未提取完整河网矢量折线、Strahler/Shreve 分级、沟谷链路、分水岭流域面或河网密度；也未支持 D∞/MFD 的分数汇流。相关边界记入 GAP-201/GAP-207，不能把 `flow accumulation` 图直接宣称为真实河网水文模型。

## 5. 高度场体积与质量守恒

对具有统一高程基准、统一网格几何和共同有效掩膜的高度场，两期高程差体积为

\[
\Delta V = \sum_{k\in \text{valid}} (z_{\text{after},k}-z_{\text{before},k})\,A_{\text{cell}},
\qquad A_{\text{cell}}=dx\,dy.
\]

本阶段实际注意事项：

- **高程基准**：绝对体积 \(\sum z_k A\) 依赖高程基准面，不是绝对大地测量体积；只有差值在相同基准下才有明确的相对意义。
- **NoData 排除与掩膜一致**：NoData 单元不参与体积求和；若前后有效掩膜不同，`volumeLedger` 报告 `excludedOnlyBefore`、`excludedOnlyAfter`、`nodataMaskMismatchCells`，不把掩膜不一致当作守恒。
- **容差与残差**：默认体积容差 \(\max(10^{-9}, 10^{-12}|\text{beforeVolume}|)\)（单位 m³）；可由调用者显式传入 `tolerance_m3`。账本同时报告残差和 `ledgerConsistent`。
- **填洼账本**：`fillLedger` 检查 `fillVolume` 与通用差分体积账本一致、边界单元不变、NoData 不变、填高深度非负；5×5 夹具 `filledVolume=400 m³` 且 NoData 场景守恒。
- **质量接口**：`massLedger(volumeDelta_m3, {rho_s_kg_m3, porosity})` 只做代数换算：
  \[
  \rho_b=\rho_s(1-\lambda),\qquad m_b=\rho_b\,\Delta V,\qquad V_s=(1-\lambda)\Delta V.
  \]
  \(\rho_s=2650\ \text{kg/m}^3,\ \lambda=0.4\) 的教学算例得到 \(\rho_b=1590\ \text{kg/m}^3\)、固体质量示例 636,000 kg（对应 400 m³ 的固体体积 240 m³）。这些是**明确输入的教学参数**，未标定，不是现场测量或侵蚀模拟结论；Stage 30 若使用 Exner/MPM，须按 Stage 28 的固体体积口径统一 `D_v/E_v` 与输沙通量。

## 6. 三维表达与数据衔接基础

- **同源数据**：Blender 4.5 与 Three.js r160 都从 `data/stage29_visualization_payload.json` 读取同一份真实 DEM（17×17 节点、`dx=190.332348 m`、`dy=276.35 m`、高程 2882–4399 m、源哈希 `75db0881…`）；填洼前后差异使用同一份 `data/compare_square_5x5.json`（5×5 方形夹具）在两端的相同验证脚本/页面中读取。
- **科学坐标优先**：Blender 使用 `x=i*dx, y=j*dy, z=elevation_m` 的米制网格；Three.js 使用世界坐标 `X=x_m, Y=elevation_m, Z=y_m`（Y-up），显示缩放 `display_vertical_scale=1.0`。视觉颜色/相机/线框只是显示层，不修改 payload 科学数据（`scientific_data_modified_by_display=false`）；Blender 用 double 顶点坐标保存高度，`slope_deg` 等标量顶点属性为 float32，报告了相对容差并与原始 payload 核对。
- **真实 DEM 填洼差异为 0**：17×17 真实窗口的 `fillDepth` 全为 0；可视化不能伪造差异，所以 Three.js 单独加载 5×5 填洼夹具展示 before/after/diff（中心 0→4 m、体积 400 m³），并且 `evidence` 明确区分真实 DEM 与合成夹具。
- **Remotion/HyperFrames**：本阶段只记录未来时间轴接口方向（固定当前帧/场景/数据哈希绑定，先完成科学数据冻结再做镜头编排），不开发完整视频；不把截图展示当物理验证。

## 7. 与 Stage 26/27/28 的关系

- **Stage 26（TerrainFoundation01，已归档）**：提供地形坐标/单位/网格/参数化地貌基础；本阶段不修改其目录与资产。
- **Stage 27（TerrainFoundation02，已归档）**：提供真实 DEM 采样、非等距 `dx/dy` 与 DEM-XY-01 几何结论；本阶段只读接入其 JSON，保留 `dx=190.332348 m`、`dy=276.35 m`、单格面积 52,598.3443698 m²；不修改原始数据/算法/报告/验证资产。
- **Stage 28（TerrainFoundation03，已审核研究）**：提供侵蚀/沉积研究、公式与参考文献；本阶段 ERO-01 只做地形计算基础，不重写或修改其目录；Stage 30 的侵蚀/泥沙求解若启动，需继承其公式单位与固体体积口径，但本阶段不实现侵蚀引擎、不关闭 GAP-191～200。
- **GAP 管理**：Stage 28 的 GAP-191～200 与 Stage 27 的 GAP-182～190 全部保持 OPEN；本阶段新增 GAP-201～207（见 `STAGE29_GAP.md`），只记录进展，不关闭历史 GAP。

## 8. 事实、限制与引用入口

- 阶段实际测试：算法 **22/22 PASS**；Landlab 对照 **3/3 PASS**；WhiteboxTools 对照 **3/3 PASS**（含 1 项异常检测/拒绝）；Blender **4/4 PASS**；Three.js + 跨引擎 **10/10 PASS**；文档/引用检查与全量套件结果见 `STAGE29_REPORT.md` 与 `validation/`。
- 真实性等级：本阶段全链路实现标记为 **P1_KINEMATIC_MASS_TRANSFER**，仅指规则明确的 DEM 几何、D8 拓扑与体积/质量代数账本；**不是 P2/P3 经验/过程模型，更不是 PHYSICS_VALIDATED / ENGINEERING_VALIDATED**。
- 引用：D8 [R29-01]、D∞ [R29-02]、MFD [R29-03]、Priority-Flood [R29-04]、伪洼地/内插 [R29-05]、有限差分坡度 [R29-06]；工具与官方文档 [O-01]～[O-08]，完整条目见 `STAGE29_REFERENCES.md`。