# STAGE 29 体积与质量账本

> 阶段：Stage 29 / ERO-01；分支：`learning/terrain-foundation-04`
> 实现：`src/terrain_algorithms.js` 的 `computeVolume`、`volumeLedger`、`fillLedger`、`massLedger`
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**（几何体积差与代数质量换算；不是侵蚀/泥沙输运/水文模拟）
> 关联算法：`STAGE29_ALGORITHMS.md` §6；数据口径：`STAGE29_DATA_CONTRACT.md` §3

## 1. 为什么必须做机器可检查账本

视觉上“看起来一样”不是守恒证据。本阶段要求每个高度场变化（特别是填洼）同时给出可机器检查的数值账本：

- 改变前后使用同一高程基准、同一网格几何和共同有效掩膜；
- NoData 明确排除；
- 体积变化等于逐格高程差乘单元面积的总和，并与算法报告的体积对账；
- 边界/NoData/非负深度等不变量显式检查；
- 质量换算参数必须明确、可追溯，不能把教学参数说成现场测量。

## 2. 高度场体积公式与口径

### 2.1 相对基准体积与差分体积

对契约网格 `dx_m`、`dy_m`，单格面积 \(A_{\text{cell}}=dx\,dy\) 仍是**单个完整单元**面积；但 TASK-06 起每个样本的实际贡献面积为 `getSampleAreaWeights(grid)[k]=w_k`：

\[
w_k=\begin{cases}
dx\,dy & \texttt{cell_centered}\\
\frac{dx\,dy}{4}\ (\text{角}),\ \frac{dx\,dy}{2}\ (\text{边}),\ dx\,dy\ (\text{内}) & \texttt{grid_nodes}
\end{cases}
\]

单期“高于垂直基准零”的几何体积（仅用于同一契约内对账，不是绝对大地测量体积）：

\[
V_{\text{datum}}=\sum_{k\in\text{valid}} z_k\,w_k\quad[\mathrm{m^3}].
\]

两期高度差体积：

\[
\Delta V=\sum_{k\in\text{valid}_b\cap\text{valid}_a}(z_{a,k}-z_{b,k})\,w_k\quad[\mathrm{m^3}].
\]

**依赖条件（缺一不可）**：

1. 高程基准一致（`verticalDatum` 相同；投影/坐标原点一致）；
2. 网格几何一致：`assertSameGridGeometry()` 强制检查 15 字段（width/height/dx_m/dy_m/rowOrder/samplingLayout/cellCountX/cellCountY/xOrigin_m/yOrigin_m/horizontalCrs/horizontalUnit/verticalUnit/verticalDatum/boundaryPolicy），任一不一致抛错；
3. 有效掩膜一致（NoData 位置相同）；掩膜不同必须报告 `nodataMaskMismatchCells` 与 `nodataMaskMismatchArea_m2` 并判不守恒；
4. 明确范围：`grid_nodes` 的有效控制面积 = 物理网格足迹 `(W-1)*(H-1)*A`，17×17 等权包络 `W*H*A` 仅作历史对照，不能混加（见 §3）。

### 2.2 容差与残差

`volumeLedger(before, after, opts)` 默认容差：

\[
\mathrm{tol}=\max\left(10^{-9},\ 10^{-12}\,|V_{\text{before}}|\right)\quad[\mathrm{m^3}],
\]

可由 `opts.tolerance_m3` 覆盖；如给出 `expectedDeltaVolume_m3`，计算

\[
\text{residual}=\Delta V - \Delta V_{\text{expected}},\qquad
\text{ledgerConsistent}=(\text{maskMismatch}=0)\land(|\text{residual}|\le \mathrm{tol}).
\]

账本输出字段：`cellArea_m2`、`samplingLayout`、`areaBasis`、`checkedGeometryFields`、`physicalFootprintArea_m2`、`fullGridEqualWeightArea_m2`、`includedControlArea_m2`、`nodataMaskMismatchArea_m2`、`includedCells`、`excludedOnlyBefore`、`excludedOnlyAfter`、`nodataMaskMismatchCells`、`beforeVolume_m3`、`afterVolume_m3`、`deltaVolume_m3`、`raisedCells`、`loweredCells`、`maxAbsElevationChange_m`、`tolerance_m3`、`expectedDeltaVolume_m3`、`residual_m3`、`ledgerConsistent`。

## 3. 非等距与节点网格的两种面积口径

Stage 27 真实 DEM 为 `grid_nodes`：17×17=289 采样节点，实际网格单元 16×16=256，`dx=190.332348 m`、`dy=276.35 m`：

| 口径 | 公式 | 数值 | 用途/边界 |
|---|---|---:|---|
| 单格面积 \(A_{\text{cell}}\) | \(dx\cdot dy\) | 52,598.3443698 m² | 完整单元的基本面积（仍是 `cellArea_m2` 字段，不再等于每个节点贡献面积） |
| 节点控制面积 | \(4\cdot A/4+60\cdot A/2+225\cdot A\) | 13,465,176.1586688 m² | 289 节点的实际贡献面积总和 = 物理网格足迹；汇流/填洼/体积账本使用 |
| 物理网格足迹 | \(16\times16\times A_{\text{cell}}\) | 13,465,176.1586688 m² | Blender/Three.js 16×16 四边形物理网格面积 |
| 等权采样包络（历史对照） | \(17\times17\times A_{\text{cell}}\) | 15,200,921.5228722 m² | 修正前每节点按一个完整单元计费的包络，**不再是贡献面积或守恒基准** |

- 填洼体积/差分体积在 `grid_nodes` 下按 `depth[k] * w_k` 累加（真实窗口为 0）；修正后它对应节点控制面积/16×16 物理网格足迹，不再对应 289 节点等权包络。
- 汇流累积输出 `contributingArea_m2[k] = w_k + Σ contributingArea_m2[upstream]`；`open_edge` 下出口终端面积之和校验使用节点控制面积 13,465,176.1586688 m²（修正后实测残差 \(3.73\times10^{-8}\ \text{m}^2\)，修正前等权残差 \(-5.5879\times10^{-9}\ \text{m}^2\) 仅作历史对照）。`upstreamCellCount` 仍为节点数量，不再乘以 `cellArea_m2` 充当面积。
- 有 NoData 时有效控制面积 = 剩余节点权重之和，小于完整物理足迹；缺失节点的控制面积既不重复计入也不被其他节点吸收，`sampleAreaLedger` 与账本明确报告，不得冒充完整物理面积。
- 非等距网格上绝不能把 `dx`、`dy` 平均成 `233.3 m` 或把单元数量直接当 m²；本阶段强校验 `cellArea_m2==dx*dy`。

## 4. 填洼专项账本（`fillLedger`）

`fillLedger(originalGrid, fillResult, opts)` 调用通用 `volumeLedger`，令 expected = `fillResult.filledVolume_m3`，并额外检查：

- `boundaryUnchanged`：所有有效边界单元高程不变（`open_edge`）；
- `nodataUnchanged`：NoData 仍为 `null`，不会被填成数值；
- `nonNegativeDepth`：所有有效单元填后高程不低于 original，即 `depth>=0`；
- `conserved = ledgerConsistent && boundaryUnchanged && nodataUnchanged && nonNegativeDepth`。

### 4.1 已验证账本算例

| 算例 | 输入/变化 | 账本结果 | 证据 |
|---|---|---|---|
| 合成 5×5 内部洼地（dx=dy=10 m，A=100 m²） | 中心 z 0→4 m；仅 1 格变化；`maxDepth=4 m` | `fillVolume=400 m³`、`ledgerDelta=400 m³`、残差 0、`conserved=true`、原网格不变 | T-09；`data/compare_square_5x5.json` |
| 5×5 含 1 NoData（dx=dy=10 m） | 中心 0→4 m；1 NoData 排除；有效 24 格 | `fillVolume=400 m³`、`includedCells=24`、`nodataMaskMismatch=0`、`conserved=true` | T-19 |
| 边界低点 z=0 + 内部 z=5 | 边界为开放出口，内部更高无需填 | `fillVolume=0`、边界保持 0、`conserved=true` | T-10 |
| Stage 27 真实 DEM 17×17（open_edge，节点控制面积） | 289 有效节点、边界种子 64；该小窗口无内部闭合洼地 | `changedCells=0`、`maxDepth=0`、`filledVolume=0`、`beforeVolume=afterVolume=50,332,052,655.52453 m³`、`residual=0`、`tolerance≈0.05033 m³`、`conserved=true`；修正前等权 56,065,785,025.69032 m³（TOL≈0.05607）仅作历史对照 | `validation/stage29_real_dem_run.json`、`validation/stage29_node_volume_ledger.json` |
| Landlab 对照 5×5（LL-01） | `PriorityFloodFlowRouter(fill, epsilon=False)` | 填洼高程逐格一致；体积 400 m³ | `validation/landlab_comparison.json` |
| WhiteboxTools 对照 5×5（WB-01） | CLI `FillDepressions`（清洗 ASCII 头） | 填洼高程逐格一致；体积 400 m³；变化 1 格 | `validation/whitebox_comparison.json` |
| WhiteboxTools `BreachDepressions`（WB-03） | 破洼尝试 | 输出 `-4.499e15` 量级非物理异常，检测并拒绝；不进入账本 | `validation/whitebox_comparison.json` |

真实 DEM 修正后的 `beforeVolume=50,332,052,655.52453 m³` 是相对 `yOrigin=0` 局部坐标/EGM2008 高程样本、按节点控制面积积分的“高于零基准”几何总量，不是绝对大地测量体积；它的意义在于前后一致性对账，不是工程土方量。修正前等权口径 56,065,785,025.69032 m³ 保留为历史证据，不混入新账本。

## 5. 质量账本（`massLedger`，面向 Stage 30 接口）

本阶段不做侵蚀/泥沙输运，但为 Stage 30 预留代数接口：

\[
\rho_b=\rho_s(1-\lambda),\qquad
V_s=(1-\lambda)\,\Delta V,\qquad
m_b=\rho_b\,\Delta V=\rho_s V_s,
\]

其中：

- \(\Delta V\)：高度差体积变化（m³，含孔隙总体积）；
- \(\rho_s\)：固体颗粒骨架密度（kg/m³）；
- \(\lambda\)：孔隙率（无量纲，\(0\le\lambda<1\)）；
- \(\rho_b\)：干容重（kg/m³）；\(V_s\)：固体体积（m³）；\(m_b\)：干质量（kg）。

接口 `massLedger(volumeDelta_m3, {rho_s_kg_m3, porosity})` 校验有限值、`rho_s>0`、`0<=porosity<1`，输出 `solidVolume_m3`、`dryBulkDensity_kg_m3`、`dryBulkMass_kg`、`solidMass_kg`、`algebraicConsistency` 与真实性标注。

**教学算例（T-19）**：\(\Delta V=400\ \text{m}^3\)、\(\rho_s=2650\ \text{kg/m}^3\)、\(\lambda=0.4\)：

\[
\rho_b=2650\times0.6=1590\ \text{kg/m}^3,\quad
V_s=0.6\times400=240\ \text{m}^3,\quad
m_b=1590\times400=636{,}000\ \text{kg}.
\]

`algebraicConsistency` 验证 `dryBulkMass == solidMass`。

**注意事项（Stage 30 强制接口口径）**：

1. \(\rho_s\)、\(\lambda\) 是明确输入的教学参数，未标定，不是现场测量；不得把 636,000 kg 当作真实场地结果。
2. Stage 28 §1.2 已明确 Exner 方程中 \((1-\lambda)\partial z_b/\partial t=-\nabla\cdot q_b+D_v-E_v\) 的 \(q_b,D_v,E_v\) 采用**固体颗粒体积通量**口径；Stage 30 若混用总体积与固体通量，必须显式用 \((1-\lambda)\) 换算，不能直接相加。
3. 本阶段没有侵蚀引擎、没有时间步、没有泥沙来源/汇项，账本只描述几何/代数一致性；不得声明“质量守恒验证侵蚀模拟”。

## 6. 边界、异常与未解决问题

- **掩膜不一致**：`volumeLedger` 标记 `nodataMaskMismatchCells` 与 `nodataMaskMismatchArea_m2` 且 `ledgerConsistent=false`；调用者不能忽略该字段继续声称守恒。`includedControlArea_m2 + nodataMaskMismatchArea_m2` 等于完整等权包络，但有效控制面积只含共同有效节点，缺失节点不被重计。
- **几何/基准不一致**：`assertSameGridGeometry()` 检查 15 字段，不同原点/水平 CRS/垂直基准/采样布局/cellCount/dx/dy 等一律抛错拒绝（GM-01～13），不静默计算；同几何的双向正向对照见 GM-15。
- **节点面积权重解析验证**：3×3 角/边/内权重 50/100/200 m²、总和 800 m²；17×17 权重总和 13,465,176.1586688 m²（≠15,200,921.5228722）；常数高程与线性平面解析积分、填高角/边/内节点的 ΔV 见 `validation/stage29_node_volume_ledger.json` NAV-01～07。
- **高程基准**：局部教学窗口的垂直基准/适用范围见 `STAGE29_DATA_CONTRACT.md`；跨区域/跨基准比较必须先做基准转换（本阶段未做，GAP-203）。
- **数值精度**：JavaScript 使用 IEEE-754 双精度；真实 DEM 填洼体积为 0 时残差 0；浮点累加容差按尺度设置；Blender 标量顶点属性为 float32，与 double 高程体积计算口径区分记录（不能把显示属性误差当体积误差）。
- **质量参数/FEP 等**：未做参数敏感性、压实、孔隙演化、粒径级配、干湿密度换算；登记 GAP-205。
- **证据关联**：`validation/stage29_real_dem_run.json`、`validation/stage29_algorithm_tests.json`（T-09/T-10/T-19）、`validation/stage29_node_volume_ledger.json`（NAV-01～07）、`validation/stage29_geometry_mismatch_tests.json`（GM-01～15）、`validation/landlab_comparison.json`（LL-04 节点面积语义差异）、`validation/whitebox_comparison.json`、`STAGE29_EXPERIMENTS.md` §4。