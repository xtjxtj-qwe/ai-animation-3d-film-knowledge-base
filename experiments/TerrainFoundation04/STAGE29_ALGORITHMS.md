# STAGE 29 算法文档：地形计算基础（ERO-01）

> 阶段：Stage 29 / ERO-01；分支：`learning/terrain-foundation-04`
> 源文件：`src/grid_contract.js`、`src/terrain_algorithms.js`
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**（规则化 DEM 几何、D8 拓扑与体积/质量代数账本；不是水文/侵蚀物理模型）
> 引用编号见 `STAGE29_REFERENCES.md`：D8 [R29-01]、D∞ [R29-02]、MFD [R29-03]、Priority-Flood [R29-04]、伪洼地/内插 [R29-05]、有限差分 [R29-06]。

## 1. 统一约定与输入契约

所有算法输入都必须是 `terrain-erosion-grid-v1` 契约网格（详见 `STAGE29_DATA_CONTRACT.md`）：

- 网格尺寸 `W × H`，数组长度 `W*H`；`rowOrder = south_to_north`，`j=0` 为最南行，`j` 增大向北；索引 \(k=j\,W+i\)；X 向东、Y 向北。
- 间距 `dx_m`、`dy_m` 为独立正有限数，**单格面积 \(A=dx\cdot dy\)**；禁止平均成单一 `cellSize`。水平/高程单位 `m`。
- `nodata = null`；高程必须是有限数或 `null`。边界策略目前唯一允许 `open_edge`；采样布局为 `cell_centered` 或 `grid_nodes`。
- **TASK-06**：每个样本的贡献面积由 `getSampleAreaWeights(grid)[k]=w_k` 给出。`cell_centered`：\(w_k=A\)；`grid_nodes`：角 \(A/4\)、边 \(A/2\)、内 \(A\)，无 NoData 时 \(\sum w_k=(W-1)(H-1)A\)。原始 `cellArea_m2=A` 字段保留为单格面积，不再直接作为每个节点的贡献面积。
- 每个输出都是**新对象/新数组**，不修改输入 `grid.elevation`、元数据或哈希；测试 T-18/T-22 用逐字节快照与源文件 SHA-256 验证。

算法实现边界：本文件只覆盖坡度/坡向、D8、流向图检查、Priority-Flood 填洼、汇流累积、体积/质量账本；不包含 D∞/MFD 数值实现、侵蚀、泥沙输运、水文动力学或破洼求解器。

## 2. 坡度与坡向（`slopeAspect`）

### 2.1 公式

对有效内部单元 \((i,j)\)，令 \(z_{i,j}\) 为高程。中心差分：

\[
g_x=\frac{z_{i+1,j}-z_{i-1,j}}{2\,dx},\qquad
g_y=\frac{z_{i,j+1}-z_{i,j-1}}{2\,dy}.
\]

X 或 Y 方向上少一个有效邻居时（边界或邻格为 `null`），该轴采用可用单侧差分：

\[
g_x=\frac{z_{i+1,j}-z_{i,j}}{dx}\quad(\text{仅右邻有效}),\qquad
g_x=\frac{z_{i,j}-z_{i-1,j}}{dx}\quad(\text{仅左邻有效}),
\]

\(g_y\) 在 Y 方向同理（上邻 \(+dy\)，下邻 \(-dy\)）。如果两轴之一没有任何有效邻居，则 `dzdx`/`dzdy`/`slope_deg`/`aspect_deg` 返回 `null`，不猜测梯度。

坡度与坡向：

\[
|g|=\sqrt{g_x^2+g_y^2},\qquad
\text{slope\_rad}=\arctan|g|,\qquad
\text{slope\_deg}=\frac{180}{\pi}\arctan|g|,
\]

下坡向量 \((-g_x,-g_y)\)，坡向为从正北顺时针的方位角：

\[
\text{aspect\_deg}=\operatorname{atan2}(-g_x,-g_y)\cdot\frac{180}{\pi}\pmod{360^\circ}
\]

（0°=N，90°=E，180°=S，270°=W）。当 \(|g|\le 10^{-12}\) 时判定为平地：`flat=true`、`aspect=null`、坡度 0°。公式依据有限差分/山体阴影经典形式 [R29-06]，但本阶段不实现 Horn 反射模型。

### 2.2 边界、NoData 与验证

- `dx`、`dy` 分别进入分母（T-03：\(dx=100, dy=200\) 平面解析坡度/坡向；T-04：交换 `dx`/`dy` 后坡度与坡向确实改变，**不强行相等**）。
- 边界用单侧差分而不是把缺邻居当作 0 高程；NoData 邻域不参与差分。
- 返回 `dzdx`、`dzdy`、`slope_rad`、`slope_deg`、`aspect_deg`、`flat` 与 `stats`（有效单元、已计算、平地数、min/max/mean 坡度；单位度）。
- 限制：离散梯度对 DEM 噪声/分辨率敏感；坡向平地/近零梯度无定义；`meanSlope_deg` 只对已计算单元平均。不得把该结果直接称为土壤/岩体力学参数。

## 3. Flow Routing（D8；D∞/MFD 仅研究）

### 3.1 D8 方向码与物理坡降

方向编码（`rowOrder=south_to_north`）：

| 代码 | 方向 | \((di,dj)\) | 水平距离 \(L\) |
|---:|---|---|---|
| 0 | outlet（开放边界出口） | — | — |
| -1 | NoData | — | — |
| -2 | unresolved sink（无有效下游） | — | — |
| 1 | E | (1,0) | \(dx\) |
| 2 | NE | (1,1) | \(\sqrt{dx^2+dy^2}\) |
| 3 | N | (0,1) | \(dy\) |
| 4 | NW | (-1,1) | \(\sqrt{dx^2+dy^2}\) |
| 5 | W | (-1,0) | \(dx\) |
| 6 | SW | (-1,-1) | \(\sqrt{dx^2+dy^2}\) |
| 7 | S | (0,-1) | \(dy\) |
| 8 | SE | (1,-1) | \(\sqrt{dx^2+dy^2}\) |

对内部有效单元，遍历 8 邻域中有效邻居，仅当 \(dz=z_k-z_n>0\) 时计算坡降

\[
s_{k\to n}=\frac{z_k-z_n}{L_{k\to n}},
\]

选最大 \(s\) 的方向（比较使用 \(10^{-15}\) 的增量容差，避免浮点相等抖动改变顺序）。**不能只比高程差**：当 \(dx\ne dy\) 时，北向高差更大也可能物理坡降更小（T-05：\(dx=100,dy=200\) 选择 E 而非 N；T-06：对角使用 `hypot(dx,dy)`，避免把对角距离误当 dx/dy）[R29-01]。

### 3.2 边界、NoData、平坦区与无下游

- **边界**：有效边界单元强制 `code=0`（outlet），不向内计算方向；这是 `open_edge` 策略，意味着边界水/流向视为离域，与把边界视作普通栅格的工具内部累积结果可能不同。
- **NoData**：`code=-1`，不分配流向；任何有效单元都不能指向 NoData（`analyzeFlowGraph` 报 `points_to_nodata`）。
- **下坡邻居**：有严格更低邻居时选择最大坡降，记录 `drop_m`、`slope`（非负）。
- **平坦/无更低邻居**：默认 `flatPolicy='bfs_to_outlet'`：
  1. 先标记未解析单元；把同高程（`===`）且邻接已解析出口或下坡/已定向邻居的单元作为种子，按 `D8_DIRS` 顺序扫描；
  2. 以 BFS 波浪从种子向内扩散，每个未解析同高程邻居指向已解析邻居（反向方向码），`drop_m=0`、`slope=0`；
  3. 无法连到出口/已解析路径的孤立区域保持 `code=-2`（`unresolved_sink`），不伪造下游。
  `flatPolicy='sink_marker'` 可显式关闭平坦区 BFS（全部未解析标记为 -2）。T-13 验证全平坦 4×4 全部被 BFS 定向到边界出口、无环、确定性一致；T-12 验证孤立有效单元保留 -2、无环、汇流账本自洽。
- **说明**：BFS 平坦区定向是确定性的**拓扑启发式**，不表示平坦区真实微坡或唯一物理流路；不生成真实水面/坡度，也不应被当作水文预报。

### 3.3 流向图检查（`analyzeFlowGraph`）

检查 `directions` 长度与数组类型；逐单元检测：

- 合法码：0、-1、-2、1～8；
- NoData 单元必须是 -1；有效单元方向码必须合法；
- 1～8 指向必须在界内且目标有效（不能指向 NoData）；
- 三色遍历（0 未访问/1 当前路径/2 完成）检测任意有向环，返回 `cycles`（环上索引列表）、`cycleCellCount`、`invalidDirections` 与 `acyclic`。

`acyclic = cycles.length===0 && invalid.length===0`。T-15 用互指 2 单元验证 `acyclic=false`，且 `flowAccumulation` 对循环图**抛错拒绝**而不是静默产出。

### 3.4 D∞ 与 MFD：原理与对照（未数值实现）

- **D∞** [R29-02]：将 8 邻域划成 8 个三角面，在每个三角面求坡面法向/最大坡向角，取全局最陡方向，并按角度把流量分配给相邻两单元。优点是方向连续、上坡面积更平滑；对 DEM 噪声、平坦区、洼地以及分配权重敏感。本阶段未实现数值版本；后续必须增加解析坡面、与 D8 对照和边界策略测试，登记 GAP-201。
- **MFD** [R29-03]：把出流按坡度因子分配到多个下坡邻居（指数/权重依实现而异），适合模拟坡面分流；权重参数未经标定会产生弥散或集中差异。本阶段未实现，登记 GAP-201。
- 工具调研层面：Landlab 的 `FlowAccumulator(flow_director='D8')` 仅用于 D8 对照；WhiteboxTools 的 D8 仅方网格；GRASS `r.watershed` 支持多流向选项但本地未安装；这些均不等于本阶段已数值实现 D∞/MFD。

## 4. Depression Filling（Priority-Flood）

### 4.1 算法步骤（`fillDepressionsPriorityFlood`）

依据 Priority-Flood [R29-04]，本阶段用 8 邻域、最小堆、无 epsilon：

1. 复制输入高程到 `filled`；所有有效边界单元入堆、标记 visited；边界种子高程保持原值。
2. 弹出堆中当前最低高程 \(z\) 的单元，遍历其 8 邻域未访问有效单元：
   - 标记 visited；新高程 \(z'_n=\max(z_n,z)\)；
   - 填高深度 \(d_n=z'_n-z_n\ge0\)；若 \(d_n>0\) 计 `changedCells` 并更新 `maxDepth`；
   - 以 \(z'_n\) 入堆。
3. 弹出直至堆空；此时每个可从边界到达的有效单元都被访问，洼地被抬到最低溢出高程。
4. 计算 \(V_{\text{fill}}=\sum_{k\in\text{valid}} \max(0,z'_k-z_k)\,w_k\)，其中 \(w_k= \) `getSampleAreaWeights(grid)[k]`（TASK-06：`grid_nodes` 用节点控制面积，`cell_centered` 用 \(A=dx\cdot dy\)）。`stats` 同时记录 `areaBasis` 与 `sampleControlArea_m2`。
5. 生成**新 grid**（`id::priority-flood-filled`，新 `dataHash`，记录 `parentDataHash`）；原 grid 不变。NoData 保持 `null`，边界单元不变。
6. 与边界不连通的有效单元（例如被 NoData 完全隔离）不会被堆访问：保留原高程，不计入填高体积，`stats.unprocessedCells`/`unprocessedIndices` 明确报告（T-12 验证 1 个未处理）。

复杂度 \(O(N\log N)\)（\(N=W H\)），空间 \(O(N)\)。堆以高程优先、索引次序稳定处理相等值，结果确定性（T-17 重复运行一致）。

### 4.2 平坦区、边界与填洼深度

- **边界排水**：`open_edge` 下所有有效边界均为种子/出口，边界高程不变；T-10 验证边界低点 z=0 保持 0、内部 z=5 不被误填。
- **平坦区**：本实现不添加 epsilon 微坡；填后可能产生等高的平坦洼底面，后续 D8 通过平坦区 BFS 定向；若需严格梯度排水需改用 epsilon 变体或后续破洼/微坡处理（登记 GAP-202）。不得把无 epsilon 的平坦面称为“真实平湖水面”。
- **填高体积/深度**：`depth_m` 与 `filledVolume_m3` 是几何账本，必须由 `fillLedger` 交叉核对；不是侵蚀/沉积体积或水文库容。
- **真实 DEM 结果**：Stage 27 17×17 窗口在当前 `open_edge` 下 `changedCells=0`、`filledVolume=0`、`processed/valid=289`；合成 5×5 内部洼地中心 0→4 m、体积 400 m³；含 1 NoData 的 5×5 体积 400 m³ 且掩膜一致（T-09/T-19）。

### 4.3 填洼 vs 破洼（Breaching）与研究记录

- **填洼**：抬高低洼单元，保持边界/原始高处不变，体积非负；算法简单、可验证，但会改变原地形/增加高程。
- **破洼**：沿下坡开挖通道降低局部高地以连通出口；可能更少改变水位形态但会修改原高程、产生负体积变化，需避免破坏地形与 NoData。本阶段**未实现破洼**（GAP-202）。
- 工具实际运行：WhiteboxTools `BreachDepressions` 在 5×5 夹具上输出 `-4.499e15` 量级非物理异常值，比较脚本按“检测异常并拒绝采纳”记录为 WB-03；不宣称已得到可用破洼结果。Landlab `PriorityFloodFlowRouter(depression_handler='fill', epsilon=False)` 与我们的填洼高程一致（LL-01）；WhiteboxTools `FillDepressions` 经直接 CLI（清洗 ASCII 头部尾随空格后）与我们的结果一致（WB-01，400 m³）。
- 伪洼地识别/内插成因不在本阶段处理范围内 [R29-05]；不把 Priority-Flood 填洼当作数据质量诊断。

## 5. Flow Accumulation（汇流累积）

### 5.1 拓扑算法

输入为合法 grid + 合法无环 D8 `directions`；`flowAccumulation` 先调用 `analyzeFlowGraph`，若非法/有环则**抛出错误**（T-15），不静默纠正。

对每个有效单元初始化（TASK-06 修正）

\[
C_k=1,\qquad A_k=w_k=\texttt{getSampleAreaWeights(grid)}[k].
\]

建立出边 `k -> down[k]`（仅 1～8 方向）与入度 `indeg`；用 Kahn 拓扑排序：所有有效入度 0 单元先入队，弹出时将 \(C_k,A_k\) 累加到下游并递减下游入度；全部有效单元必须被处理（`processed===validCells`），否则抛错。每个节点只把自己的 \(w_k\) 计入一次：

\[
A_k^{\text{terminal}} = w_k + \sum_{u\to^* k} A_u^{\text{terminal}}.
\]

输出：

- `upstreamCellCount[k]`：包含自身在内的上游**节点数量**（NoData 为 `null`）；
- `contributingArea_m2[k]`：按节点控制面积累加的贡献面积（`cell_centered` 退化为 `upstreamCellCount[k]*dx*dy`；`grid_nodes` 不再等于节点数乘 `cellArea_m2`）；
- `stats`：`areaBasis`、`nodeControlAreaTotal_m2`、最大上游节点/面积、出口数、出口终端面积和、未解析 sink 终端面积和、有效总面积、分区残差与 `partitionConserved`。

分区守恒检查：

\[
\text{residual}=A_{\text{total valid}}-\left(\sum_{\text{outlet}}A^{\text{terminal}}+\sum_{\text{sink}}A^{\text{terminal}}\right),
\]

容差 \(\max(10^{-7},10^{-12}A_{\text{total valid}})\)（单位 m²）。因为每个有效单元沿无环图最终到达唯一 outlet 或 unresolved sink，理论上残差应为 0；Stage 27 真实 DEM 结果残差约 \(-5.59\times10^{-9}\ \text{m}^2\)（浮点舍入），判定守恒。

### 5.2 验证与限制

- T-07 平面坡面（cell_centered）：边界全 outlet，中心指向 E，出口累积 2 单元、面积 \(2A\)；T-08 多支流：南边界中心出口累积 10 单元；T-16 \(dx=100,dy=300\) 两单元出口面积 60,000 m²；T-11 NoData 隔离后 20 有效单元面积分区守恒；T-12 孤立 sink 面积 1 单元且守恒。这些合成算例均为 `cell_centered`，口径保持不变。
- **NAF-01～04（TASK-06 新增节点汇流解析算例）**：3×3 节点平面中心权重 200 → E 出口 300 m²、终端和 800 m² = 4 单元物理足迹；\(dx=10,dy=30\) 时按 \(A=300\) 缩放为 450/1200 m²；4×4 上游内部节点置 NoData 后其 100 m² 不再计入下游出口；真实 17×17 节点终端面积 = 13,465,176.1586688 m² 物理足迹。
- 真实 DEM（修正后）：289 有效节点、64 边界 outlet、最大上游 32 节点、最大贡献面积 **1,656,847.8476487002 m²**；`outletTerminalArea_m2=13,465,176.158668797 m²`、`totalValidArea_m2=13,465,176.158668835 m²`（节点控制面积 = 16×16 物理足迹）。修正前等权值分别为 1,683,147.0198336004 / 15,200,921.522872208 / 15,200,921.522872202 m²（17×17 采样包络），仅作历史对照，不再作为物理贡献面积。
- **尚未做**：D∞/MFD 分数累积、完整河网矢量/Strahler 分级、实际流域面/分水岭分割、汇流单位转换（流量 m³/s 需要降水/径流参数，本阶段没有）、边界闭合/无限外部汇策略对照（GAP-201/GAP-207）。
- 与 WhiteboxTools 的差异：WBT `D8FlowAccumulation` 不把全部边界单元强制为 outlet，内部累积包含边界来水；本阶段 `open_edge` 策略不同，WB-02 明确记录为策略差异而不伪造相等。

## 6. 体积与质量账本

### 6.1 体积公式与实现

单期“高于基准面”体积（仅作账本接口）：

\[
V_{\text{above datum}}=\sum_{k\in\text{valid}} z_k\,w_k,\qquad w_k=\texttt{getSampleAreaWeights(grid)}[k]\ \text{(m}^2\text{)},\quad z\ \text{(m)},\quad V\ \text{(m}^3\text{)}.
\]

两期差分体积：

\[
\Delta V=\sum_{k\in\text{valid before}\cap\text{valid after}} (z_{\text{after},k}-z_{\text{before},k})\,w_k.
\]

TASK-06 修正：`cell_centered` 的 \(w_k=dx\,dy\) 保持原口径；`grid_nodes` 用节点控制面积，使完整 17×17 节点网格的积分等效于 16×16 个物理单元，而不是 289 个完整单元。

`volumeLedger` 先调用 `assertSameGridGeometry(before, after)`，逐项强制检查以下 15 个字段，任一不一致即**抛错拒绝**，不静默计算：

```text
width, height, dx_m, dy_m, rowOrder, samplingLayout, cellCountX, cellCountY,
xOrigin_m, yOrigin_m, horizontalCrs, horizontalUnit, verticalUnit, verticalDatum, boundaryPolicy
```

NoData 排除；若前后有效掩膜不同，记录 `nodataMaskMismatchCells` 与 `nodataMaskMismatchArea_m2` 并令 `ledgerConsistent=false`，绝不把缺失节点面积重复计入或漏计后仍声称守恒。默认容差 \(\max(10^{-9},10^{-12}|V_{\text{before}}|)\)（m³），可传入 `expectedDeltaVolume_m3` 与 `tolerance_m3` 计算 `residual_m3`。绝对体积依赖高程基准；不得把不同基准/不同范围/不同网格的面积直接相减。

### 6.2 填洼与质量账本

- `fillLedger(originalGrid, fillResult)`：令 expected = `filledVolume_m3`，核对通用差分账本、边界不变、NoData 不变、深度非负；`conserved` 为所有条件合取。真实 DEM（节点控制面积）填高体积 0、账本 before=after=50,332,052,655.52453 m³、残差 0、容差约 0.05033 m³；5×5 cell_centered 含 NoData 夹具体积 400 m³、守恒。修正前等权基准体积 56,065,785,025.69032 m³ 仅作历史对照。
- `massLedger(volumeDelta_m3, {rho_s_kg_m3, porosity})`：
  \[
  \rho_b=\rho_s(1-\lambda),\qquad V_s=(1-\lambda)\Delta V,\qquad m_b=\rho_b\Delta V=\rho_s V_s.
  \]
  T-19 教学算例：\(\Delta V=400\ \text{m}^3\)、\(\rho_s=2650\ \text{kg/m}^3\)、\(\lambda=0.4\) → \(\rho_b=1590\ \text{kg/m}^3\)、\(V_s=240\ \text{m}^3\)、\(m_b=m_s=636{,}000\ \text{kg}\)；校验 `dryBulkMass == solidMass`（代数一致）。
- **口径**：\(\Delta V\) 是含孔隙的总体积变化；Stage 30 若使用 Exner/MPM 的固体体积通量（Stage 28 §1.2 已明确 \(D_v/E_v\) 为固体颗粒体积通量），必须显式乘/除 \((1-\lambda)\) 换算，不得把总体积直接与固体输沙通量相加。本阶段只提供代数接口与单位说明，不执行侵蚀或泥沙输运，也不把教学密度当现场参数。

## 7. 数据适配与三维表达约定

- **ESRI ASCII**：`parseEsriAsciiGrid` 解析 `ncols/nrows/xllcorner/yllcorner/cellsize/NODATA_value`，数据为 north-to-south；`esriAsciiToGrid` 翻转为契约 `south_to_north`（否则 D8/流向会南北镜像错误），NoData 转 `null`，缺行/长度不符抛错（T-21）。ASCII 头部工具间存在格式怪异（WBT 尾随空格触发 Whitebox 解析异常），脚本中做了头部清洗并记录。
- **Stage 27 接入**：`loadStage27RealDem` 独立读取 `experiments/TerrainFoundation02/data/real_dem_mount_rainier.json`，检查 schema、elevations SHA-256、`dx=190.332348/dy=276.35`、`rowOrder=south_to_north`，以 `samplingLayout='grid_nodes'` 生成契约网格并保留源元数据/许可/精度/来源；不导入 Stage 27 代码、不写回其文件。
- **Blender/Three.js**：`scripts/export_stage29_assets.mjs` 生成同一 `data/stage29_visualization_payload.json`；Blender `scripts/verify_blender.py` 以 `(i*dx, j*dy, elevation_m)` 建网格并写顶点属性；Three.js `three/stage29_scene.js` 以 `X=x_m, Y=elevation_m, Z=y_m`（Y-up）建网格，显示缩放 1.0。Blender FLOAT 顶点属性为 float32（坡度/汇流值存在约 \(10^{-7}\) 相对差异，已在 `validation/blender_report.json` 记录容差），顶点高程保持 double，源哈希重建一致；显示颜色/相机/线框不修改 payload 科学数据（`scientific_data_modified_by_display=false`）。
- **Remotion/HyperFrames**：不开发完整视频；仅约定未来以冻结 payload 哈希 + 相机/图层状态作为时间轴输入，避免渲染层修改科学数组（详见 `STAGE29_EXPERIMENTS.md` §5）。

## 8. 复杂度、负向边界与真实性总结

| 算法 | 主要复杂度 | 关键负向/边界测试 |
|---|---|---|
| 坡度/坡向 | \(O(WH)\) | 非等距、dx/dy 交换、解析平面、边界/NoData 单侧差分（T-03/04） |
| D8 | \(O(WH)\) + 平坦 BFS \(O(WH)\) | NoData 隔离、孤立 sink、全平坦、1e6 异常峰、非法/环流图（T-05～08/11～15） |
| Priority-Flood | \(O(WH\log(WH))\) | 边界低点、内部洼地、NoData 隔离、未处理孤立单元、输入不变（T-09/10/12/17/18/19） |
| Flow Accumulation | \(O(WH)\) 拓扑 | 循环图拒算、NoData 面积守恒、非等距 cellArea（T-11/15/16）、节点控制面积解析（NAF-01～04） |
| 体积/质量账本 | \(O(WH)\) | 掩膜不一致、NoData 排除、残差/容差、质量代数一致（T-19）、节点控制面积积分（NAV-01～07） |
| 几何一致性 | \(O(1)\) × 15 字段 | 原点/CRS/基准/布局/cellCount/dx/dy/单位/边界策略不一致均拒绝（GM-01～15） |
| 数据适配 | \(O(WH)\) | 10 类非法契约、ASCII 翻转/缺行、Stage27 源哈希（T-20/21/22） |

## 9. TASK-06 修正小结（独立审核定点修正，不启动新阶段）

1. 面积权重统一为 `getSampleAreaWeights(grid)`，节点网格用角 \(A/4\)、边 \(A/2\)、内 \(A\) 的节点控制面积；`flowAccumulation` 改为 \(A_k=w_k+\sum A_{\text{up}}\)，每个节点只计入自身一次，保留 `upstreamCellCount`。
2. `computeVolume`、`volumeLedger`、`fillLedger`、`fillDepressionsPriorityFlood` 的填高体积统一使用 \(w_k\)；`cell_centered` 的 400 m³ 合成算例保持不变。
3. `volumeLedger` 前置 `assertSameGridGeometry()` 检查 15 个几何/基准字段；不同原点、坐标参考、高程基准、采样布局、cellCount、dx/dy 等明确抛错。
4. NoData 掩膜不一致显式记录 `nodataMaskMismatchCells`/`nodataMaskMismatchArea_m2` 并判不守恒，不重复计入也不漏计后错误守恒。
5. 独立解析算例：NAW-01～04、NAF-01～04、NAV-01～07、GM-01～15；Landlab LL-04 核对 `cell_area_at_node` 语义差异（Landlab 仅 core 节点得完整单元面积，边界为 0；本阶段为含边界的节点控制分区），不冒充定义一致。

**真实性边界**：以上全部为 **P1_KINEMATIC_MASS_TRANSFER** 的规则化几何/拓扑/代数实现；D8 与 Priority-Flood 是 DEM conditioning 与地形分析算法，不是完整水文模型；不得声称“已实现真实水文模拟”“真实河流侵蚀”“真实泥沙输运”或 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。D∞、MFD、破洼与真实侵蚀仍为未实现/未验证研究项（GAP-201～207）。