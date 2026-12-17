# Stage 32 数据契约与质量守恒账本

> 版本：`terrain-erosion-grid-v1`（**只读沿用 Stage 29 原契约**，未新建不兼容网格定义）+ Stage32 风沙派生字段 v1。
> 真实性：P2_EMPIRICAL_PROCESS（连续模型）；CA 对照为 P0/P1 教学近似。所有字段名与 SI 单位以本文件与 `src/grid32.js`、`src/exner1d.js`、`src/exner2d.js`、`src/ca_compare.js` 实际输出为准。

## 1. 网格契约（复用 Stage 29，不改定义）

实现：`experiments/TerrainFoundation04/src/grid_contract.js`（只读）→ `experiments/TerrainFoundation07/src/grid32.js`（适配再导出，`WIND_GRID_SCHEMA='terrain-erosion-grid-v1'`）。

| 字段 | 类型/单位 | 说明 |
|---|---|---|
| `schema` | 字符串 | 必须 `terrain-erosion-grid-v1` |
| `id`, `name` | 字符串 | 网格标识 |
| `width`, `height` | 整数 | 样本列数/行数；Stage32 风场要求 `width>=2`、`height>=2` |
| `dx_m`, `dy_m` | m | 非等距网格间距，可不同 |
| `rowOrder` | 字符串 | 固定 `south_to_north`：`j=0` 最南行，`j` 增大向北 |
| `samplingLayout` | 字符串 | `cell_centered` 或 `grid_nodes` |
| `xOrigin_m`, `yOrigin_m` | m | 原点；`x(i)=xOrigin+i·dx`，`y(j)=yOrigin+j·dy` |
| `horizontalCrs` | 字符串 | 水平坐标参考（测试默认 `local_cartesian_meters`） |
| `verticalDatum` | 字符串 | 高程基准（测试默认 `local_reference_zero`） |
| `horizontalUnit`, `verticalUnit` | 字符串 | `m` |
| `cellCountX`, `cellCountY` | 整数 | `grid_nodes` 为 `width-1`/`height-1`，`cell_centered` 同 width/height |
| `boundaryPolicy` | 字符串 | Stage32 仅支持 `open_edge`，其他值抛 `RangeError` |
| `elevation` | 长度 `width*height` 数组 | 床面高程 m（`south_to_north` 行序，`k=j*width+i`）；**NoData = `null`** |
| `dataHash` | 对象 | `{algorithm:'sha256', scope:'JSON.stringify(elevation)', value}` |
| `truthfulness_level`, `processScope`, `source`, `accuracyScope` | 元数据 | 合成/教学来源与真实性标签随网格传递 |

### 1.1 面积加权与控制跨度

- `getSampleAreaWeights(grid)`（Stage29）：`cell_centered` 每样本 `dx*dy`；`grid_nodes` 角点 `dx*dy/4`、边点 `dx*dy/2`、内点 `dx*dy`。
- `controlSpans32(grid,k)`：`cell_centered` 所有样本 `xSpan=dx, ySpan=dy`；`grid_nodes` 左右边界节点 `xSpan=dx/2`、上下边界节点 `ySpan=dy/2`，其余 `dx`/`dy`。
- 面长：东西法向面（x 方向通量面）长 `ySpan_m=Ly`；南北法向面（y 方向通量面）长 `xSpan_m=Lx`。禁止用 `min(dx,dy)/2` 或统一平均格距代替。
- `validateWindGrid(grid)`：调用 `validateGridContract` 后追加 `width/height>=2`、`boundaryPolicy==='open_edge'`。
- `validMask(grid, sandThickness_m)`：NoData 处厚度必须为 `null`、`undefined` 或有限数值 `0`；有效处厚度必须有限且 `>=0`，否则 `RangeError`。

### 1.2 NoData 规则

- `elevation[k]` 为 `null` 的样本不参与计算；2D 输出厚度/床面高程在 NoData 处为 `null`；NoData 单元不存储面通量，邻格流向 NoData 的沙量记入 `boundaryOutflow`（视为离开计算域，不虚构质量汇/源）。

## 2. Stage32 风沙派生字段

### 2.1 风场与起动（`src/wind.js`）

| 字段 | 单位 | 说明 |
|---|---|---|
| `windFromDeg` | 度 | **来向**，顺时针自北（气象约定）；`0`=北风（自北吹向南）、`270`=西风（自西吹向东） |
| `windTowardDeg` | 度 | 输沙去向 `(fromDeg+180) mod 360` |
| `x`, `y` | 无量纲 | 去向单位向量：`x=sin(towardDeg)`, `y=cos(towardDeg)`；`fromDeg=270 → (1,0)`，`fromDeg=0 → (0,-1)` |
| `windSpeed_m_s` | m/s | 参考高度 `referenceHeight_m` 处水平风速（中性对数风廓线换算） |
| `frictionVelocity_m_s` | m/s | 摩阻速度 `u*`；必须与某高度风速区分，禁止混用 |
| `thresholdFrictionVelocity_m_s` | m/s | 临界起动摩阻速度 `u*t` |
| `qSat_kg_m_s` | kg m⁻¹ s⁻¹ | 单宽质量输沙饱和通量（`u*>u*t` 时 Bagnold 型，否则 0） |
| `saturationLength_m` | m | 饱和长度 `L_s` |
| `slopeWindFeedbackBeta` | 无量纲 | 坡度—风速反馈合成教学系数（默认 0.5，未标定） |

### 2.2 1D 输入/输出（`simulateDune1D`）

- 输入：`sandThickness_m[]`（m，非负有限）、`dx_m`、`width_m`、`xOrigin_m`、`substrate_m[]?`（默认 `0`，即 `z=h` 或给定固定基底）、`windDirection`（`+1`：向 `+x` 即西风向东；`-1`：向 `-x`）、`windSpeed_m_s`/`referenceHeight_m`/`roughnessLength_m` 或直接 `frictionVelocity_m_s`、`grainDiameter_m`、`grainDensity_kg_m3`、`airDensity_kg_m3`、`thresholdA`、`C_B`、`bulkDensity_kg_m3`、`saturationLength_m`、`dt_s`、`steps`、`upstreamInflow_kg_m_s`（上游边界输入，kg/s，默认 0）、`slopeWindFeedbackBeta`、`sampleEvery`、`enforceStability`、`cfl`。
- 输出：`x_m[]`、`dx_m`、`windDirection`、`initialThickness_m[]`、`sandThickness_m[]`、`substrate_m[]`、`bedElevation_m[]`（=基底+沙层厚度）、`snapshots[]`、`transport{...}`、`migration{...}`、`ledger{...}`、`stepLedgers[]`、`numerical{dt_s,steps,totalTime_s,dtMax_s,cfl,enforceStability,dtMaxBasis,dtMaxGuarantee,providesLocalTurnoverGuarantee,sourceSupplyTruncationPreventsNegativeThickness,hRef_m,minPositiveThickness_m,zeroThicknessCellCount,maxNominalTurnoverRatio_initial,cellsExceedingCflTurnover_initial,maxNominalTurnoverRatio,cellsEverExceedingCflTurnover,timeIntegration}`、`params{...}`、`truthfulness`、`processScope`。
- `numerical.dtMaxBasis='teaching_reference_step_heuristic_global_max_thickness'`；`dtMaxGuarantee='none_reference_heuristic_only'`；`providesLocalTurnoverGuarantee=false`。`hRef_m` 为全局最大沙层厚度（参考启发式用），诊断字段（`maxNominalTurnoverRatio_initial` 等）如实记录名义单步周转比可超过 `cfl` 的单元数（TASK-STAGE32-FIX-02）。
- `ledger` 字段（FIX-01）：`initialVolume_m3, finalVolume_m3, boundaryInflowVolume_m3, boundaryOutflowVolume_m3, erosionVolume_m3, depositionVolume_m3, clampedVolume_m3（非负夹零诊断量）, clampedEvents, residual_m3, balanceError_m3, sourceExhaustedEvents`。

### 2.3 2D 输入/输出（`simulateDune2D`）

- 输入：`grid`（`terrain-erosion-grid-v1`）、`sandThickness_m[]`（与 `elevation` 等长，NoData 为 `null`/0）、`windFromDeg` 或 `windSequence=[{fromDeg, steps, frictionVelocity_m_s|windSpeed_m_s?}]`、其余风沙/数值参数同上。
- 输出：
  - `grid`（元数据子集）、`initialThickness_m[]`、`sandThickness_m[]`、`substrate_m[]`（=输入 `elevation - initialThickness`）、`bedElevation_m[]`。
  - `snapshots[]`：`step, time_s, windFromDeg, windTowardDeg, sandThickness_m[], bedElevation_m[], centroid, fluxMagnitude_kg_m_s[]`（面通量大小场，kg m⁻¹ s⁻¹，按 `sampleEvery` 记录）。
  - `finalFlux{fluxMagnitude_kg_m_s[], windFromDegLastStep, windTowardDegLastStep}`。
  - `wind{base, uniqueWinds[]}`。
  - `transport{qSat_kg_m_s, qSatLocalMeanLast_kg_m_s, frictionVelocity_m_s, thresholdFrictionVelocity_m_s, saturationLength_m, slopeWindFeedbackBeta, qSatBound_kg_m_s, thresholdExceededAny}`。
  - `migration{initialCentroid, finalCentroid, centroidDisplacementX_m, centroidDisplacementY_m, centroidVelocityX_m_s, centroidVelocityY_m_s}`。
  - `ledger{...}`、`stepLedgers[]`、`numerical{dt_s,steps,totalTime_s,dtMax_s,cfl,enforceStability,dtMaxBasis,dtMaxGuarantee,providesLocalTurnoverGuarantee,sourceSupplyTruncationPreventsNegativeThickness,hRef_m,minPositiveThickness_m,zeroThicknessCellCount,maxNominalTurnoverRatio_initial,cellsExceedingCflTurnover_initial,maxNominalTurnoverRatio,cellsEverExceedingCflTurnover,minEffectiveTransportDistance_m,minSpan_m,dtMaxByWind[],scheme}`、`params{...}`、`truthfulness`、`processScope`。
  - `ledger` 字段（FIX-01）：同 1D，含 `clampedVolume_m3`（非负）、`clampedEvents`、`externalSourceInputVolume_m3`、`residual_m3`、`balanceError_m3`、`sourceExhaustedEvents`。
  - `numerical.dtMaxBasis='teaching_reference_step_heuristic_effective_transport_distance_global_max_thickness'`、`dtMaxGuarantee='none_reference_heuristic_only'`、`providesLocalTurnoverGuarantee=false`；`minEffectiveTransportDistance_m` 为所有风向/有效控制体最小 `ds=A_k/(|cx|Ly+|cy|Lx)`；`dtMaxByWind[]` 每项 `{fromDeg, towardDeg, frictionVelocity_m_s, minEffectiveTransportDistance_m, limitingCellIndex, qSatBound_kg_m_s, dtMax_s}`（FIX-02）。`minSpan_m` 仅作参考，不用于上限。**该上限不保证所有控制体单步周转 ≤ cfl**（薄层/零厚度单元名义周转比必然超限，见诊断字段）；负厚度由有限沙源截断防止（`sourceSupplyTruncationPreventsNegativeThickness=true`）。
- 面通量内部量：`Qx[H*(W-1)]`（x 面，带符号 kg/s）、`Qy[(H-1)*W]`（y 面，带符号 kg/s），仅用于单步计算；对外暴露 `fluxMagnitude_kg_m_s[k]=Q_out/W_eff`。

### 2.4 CA 对照字段（`simulateSlabCA`）

- 输入：`n`, `dx_m`, `width_m`, `slabThickness_m`, `initialThickness_m[]` 或 `initialSlabs[]`（非负整数）, `windDirection` (±1), `shadowAngleDeg`, `hopLength_cells`, `maxHops`, `pDepositOnSand`, `pDepositOnBare`, `iterations`, `seed`, `sampleEvery`。
- 输出：`model`, `truthfulness='P0_P1_TEACHING_APPROXIMATION'`, `processScope`, `slabVolume_m3`, `params`, `initialSlabs[]`, `requestedInitialThickness_m[]`, `initialThickness_m[]`（= `initialSlabs[i] × slabThickness_m`）, `quantization{slabThickness_m, requestedInitialThicknessSource, requestedInitialVolume_m3, discretizedInitialVolume_m3, quantizationErrorVolume_m3, absQuantizationErrorVolume_m3, maxAbsThicknessError_m, note}`, `sandThickness_m[]`, `finalSlabs[]`, `snapshots[]`, `migration{initialCentroid_m, finalCentroid_m, centroidDisplacement_m}`, `ledger{initialSlabCount, finalSlabCount, erosionSlabs, depositionSlabs, outflowSlabs, initialVolume_m3, finalVolume_m3, boundaryOutflowVolume_m3, residual_m3, residualSlabs}`（FIX-03）。
- CA 无物理风速/通量/时间字段；`slabThickness_m` 只是体积换算尺度，不是真实活性层厚度。
- `quantization` 是初始条件离散化差异（请求剖面 vs 整数沙板），不得混入 `ledger`：`ledger.initialVolume_m3` 始终等于 `initialSlabCount × slabVolume_m3`，`ledger.residual_m3/residualSlabs` 只在离散状态上计算且为 0。

## 3. 质量守恒账本口径（TASK-06 强制区分）

连续模型（1D/2D）的守恒式统一为：

```
residual_m3 = 网格内沙量变化相关项 - 边界输入 - 边界输出 - 外部沙源输入
```

具体字段含义：

| 类别 | 字段 | 含义 | 1D | 2D |
|---|---|---|---|---|
| 网格内沙量变化 | `initialVolume_m3`、`finalVolume_m3` | 有效单元 `sum(h_k * A_k)`（m³） | 有 | 有 |
| 边界输入 | `boundaryInflowVolume_m3` | 通过上游开边界进入计算域的沙量（1D 由 `upstreamInflow_kg_m_s` 积分） | 可非零（测试 0.01 kg/s） | 固定 0（四周边界入流不虚构） |
| 边界输出 | `boundaryOutflowVolume_m3` | 通过开边界或流向 NoData 离开计算域的沙量 | 有 | 有 |
| 外部沙源输入 | `externalSourceInputVolume_m3` | 计算域外人为/点面源注入（不同于边界入流） | 固定 0 | 固定 0 |
| 过程量（非守恒项） | `erosionVolume_m3`、`depositionVolume_m3` | 累计被侵蚀/沉积的沙量，按 `|Δh|·A` 或通量差累计；可能大于净变化 | 有 | 有 |
| 数值夹零诊断量（非守恒项） | `clampedVolume_m3`、`clampedEvents` | **非负**夹零体积 `(|Δh|−h_before)·A`（m³）与触发次数；仅表示“请求侵蚀超出可用厚度”的诊断量，**不是**边界输入、边界输出、外部沙源或额外侵蚀，**不进入**闭合式；夹零造成的真实质量差留在 `residual_m3`。基准实验仅机器精度（1D ~1e−18、2D ~1e−17–1e−16 m³） | 有 | 有 |
| 残差 | `residual_m3`、`balanceError_m3` | 闭合误差；1D `initial + inflow - outflow - final`；2D `initial - outflow - final`（公式未因夹零改变） | 有 | 有 |
| 供给限制计数 | `sourceExhaustedEvents` | 侵蚀需求超过可用沙量的截断次数 | 有 | 有 |

- 逐步账本 `stepLedgers[]`：1D 字段 `step, time_s, initialVolume_m3, finalVolume_m3, boundaryInflowVolume_m3, boundaryOutflowVolume_m3, erosionVolume_m3, depositionVolume_m3, clampedVolume_m3, residual_m3`；2D 追加 `windFromDeg`、`externalSourceInputVolume_m3`。逐步残差在双精度舍入量级（≤~1e−11 m³）。每步 `clampedVolume_m3 >= 0`。
- 汇总一致：`sum(stepLedgers.boundaryOutflowVolume_m3) == ledger.boundaryOutflowVolume_m3` 等（测试 `D1-13`、`D2-13`）；`sum(stepLedgers.clampedVolume_m3) == ledger.clampedVolume_m3`（`D1-15`、`D2-21`）。
- 不能把 `erosionVolume_m3 - depositionVolume_m3` 当作 `initial - final` 的替代（开边界与边界入流存在时不成立）；也不能把 `clampedVolume_m3` 加入任何一侧来“凑平”残差；守恒结论只由 `residual_m3` 判定。

CA 账本：`initialSlabCount = finalSlabCount + outflowSlabs`，`erosionSlabs = depositionSlabs + outflowSlabs`，`residualSlabs = 0`，整数精确；`initialVolume_m3 = initialSlabCount × slabVolume_m3`、`finalVolume_m3 = finalSlabCount × slabVolume_m3`、`boundaryOutflowVolume_m3 = outflowSlabs × slabVolume_m3`。量化误差只存在于独立 `quantization` 块（FIX-03）。

## 4. 三维同源载荷（`stage32-aeolian-visualization-v1`）

文件：`data/stage32_visualization_payload.json`；字段：`schema, scenario, generated_at_utc, data_source, scientific_data_modified_by_display=false, truthfulness, limitation, grid{schema,id,name,width,height,dx_m,dy_m,rowOrder,samplingLayout,xOrigin_m,yOrigin_m,horizontalCrs,verticalDatum,cellArea_m2,dataHash,nodeAreaWeights}, dimensions{extentX_m,extentY_m,verticalExaggeration=1.0,scaleNote}, wind{fromDeg,towardDeg,x,y,frictionVelocity_m_s,thresholdFrictionVelocity_m_s,qSat_kg_m_s}, snapshots[], final{sandThickness_m,bedElevation_m,fluxMagnitude_kg_m_s}, profiles{alongWind[],crossWind[]}, migration, ledger, transport, numerical, parameters, sourceDataHash_sha256`。

- `sourceDataHash_sha256`：对去掉该字段后的载荷对象做 `sha256(JSON.stringify(payloadBase))`；HTML 内嵌同一完整哈希，渲染前重算核对（`P-03`）。
- 显示层不改写科学数据：`scientific_data_modified_by_display=false`；`verticalExaggeration=1.0`（水平/垂直均米制 1:1）。
- 渲染引擎记录：`validation/stage32_cross_engine_report.json`（Three.js 仅几何投影、Canvas 2D 绘制、`webgl_raster_executed=false`、`blender.executed=false`）。

## 5. 单位与符号约定

| 量 | 单位 | 备注 |
|---|---|---|
| 长度/高程/厚度/距离/饱和长度/网格间距 | m | 厚度与高程同一垂向基准；`z=substrate+h` |
| 时间 | s | `totalTime_s = steps * dt_s` |
| 速度/风速/摩阻速度 | m/s | `windSpeed_m_s` 仅在给定参考高度处有意义 |
| 切应力 | Pa (kg m⁻¹ s⁻²) | `tau = rho_a * u*^2` |
| 单宽质量通量 | kg m⁻¹ s⁻¹ | `q`、`q_sat`（沿单位宽度） |
| 总质量流率（面通量） | kg/s | 1D `qFace`、2D `Qx/Qy` |
| 体积通量 | m²/s | `q/rho_bulk` |
| 沙量/体积 | m³ | 账本全部体积量 |
| 密度/容重 | kg/m³ | `rho_a`, `rho_s`, `rho_bulk` |
| 角度 | 度（自北顺时针） | 风向；CA 阴影角为度（自水平） |
| 概率/系数 | 无量纲 | `A`, `C_B`, `beta`, `cfl`, `p_sand`, `p_bare` |
| 沙板数 | 整数个 | CA 专用，无物理单位 |
