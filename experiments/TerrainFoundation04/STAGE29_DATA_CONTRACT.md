# STAGE 29 数据契约：统一 DEM / 高度场结构

> 阶段：Stage 29 / ERO-01；分支：`learning/terrain-foundation-04`
> 实现：`src/grid_contract.js`；schema：`terrain-erosion-grid-v1`
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**（数据结构与规则化不变量，不代表测绘/工程精度）

## 1. 契约目标

Stage 29 起，后续 DEM 处理/填洼/流向/汇流/体积账本与 Stage 30 侵蚀求解都必须通过统一契约交换数据。契约解决：

1. **X/Y 非等距网格**：分别保存 `dx_m`、`dy_m` 与 `cellArea_m2=dx_m*dy_m`，禁止合并成平均 `cellSize`。
2. **采样语义**：区分 `cell_centered`（每个值是一个栅格单元）与 `grid_nodes`（每个值是网格节点，Stage 27 17×17 真实 DEM 属于此布局）。
3. **单位/行序/NoData 明确化**：`m`、`south_to_north`、`nodata=null`，杜绝隐式 -9999/NaN/南北镜像错误。
4. **数据来源与真实性可追溯**：来源、许可、精度、过程范围、真实性等级随网格保存。
5. **不可变保护**：每次算法输出新对象，数据哈希校验输入未被篡改。
6. **TASK-06 修正：节点面积权重**：每个采样节点的贡献面积由 `getSampleAreaWeights(grid)` 显式给出；`grid_nodes` 按节点控制面积（角 1/4、边 1/2、内 1）而不是把每个节点当作一个完整 `dx*dy` 单元。采样节点数量、节点控制面积、物理网格足迹与等权采样包络必须分列报告。

## 2. 字段定义

| 字段 | 类型 | 约束/含义 | 单位 |
|---|---|---|---|
| `schema` | string | 必须为 `"terrain-erosion-grid-v1"` | — |
| `id`, `name` | string | 网格标识/人类可读名称（派生网格加 `::tag`） | — |
| `width`, `height` | integer | \(W\ge2, H\ge2\)；样本点数（不是网格单元数，尤其 `grid_nodes`） | 样本 |
| `rowOrder` | string | 固定 `"south_to_north"`：`j=0` 最南，`j` 增大向北；`k=j*W+i`；X 向东 | — |
| `elevation` | array | 长度 `W*H`；元素为有限 number 或 `null`（NoData）；不就地修改 | m |
| `dx_m`, `dy_m` | number | 各自 > 0 的有限间距；X/Y 可不同（Stage 27：190.332348 / 276.35） | m |
| `cellArea_m2` | number | 必须等于 `dx_m*dy_m`（容差 \(\max(10^{-9},10^{-12}|dx\cdot dy|)\)）；非等距不可用平均格距。**它是单个完整单元面积，不再等于 `grid_nodes` 每个节点的贡献面积** | m² |
| `samplingLayout` | enum | `"cell_centered"` 或 `"grid_nodes"` | — |
| `cellCountX`, `cellCountY` | integer | `cell_centered`：等于 `width`,`height`；`grid_nodes`：等于 `width-1`,`height-1` | 单元 |
| `xOrigin_m`, `yOrigin_m` | number | 局部坐标原点；具体坐标范围见 §3 | m |
| `horizontalCrs` | string | 非空；如 `local_cartesian_meters` 或 Stage 27 局部等距圆柱说明 | — |
| `horizontalUnit`, `verticalUnit` | string | 必须为 `"m"`，强制米制 | — |
| `verticalDatum` | string | 非空；明确高程基准（局部参考零或 EGM2008 等源记录） | — |
| `nodata` | null | 必须存在且严格等于 `null`；`-9999` 等只允许在适配层转换 | — |
| `boundaryPolicy` | enum | 当前仅允许 `"open_edge"`（所有有效边界单元格看作开放出口） | — |
| `source` | object | 必须有 `kind`、`name`、`license`；可含 `provider`, `providerUrl`, `underlyingDem`, `officialDatasetUrl`, `resolutionArcsec`, `approxResolutionM`, `sourceChecksum`, `sourceFile`, `stage27DatasetPath` 等 | — |
| `accuracyScope` | non-empty string | 数据精度/适用范围/非测绘声明 | — |
| `processScope` | non-empty string | 过程范围；`P1` 必须明确不是侵蚀/水文预测 | — |
| `dataHash` | object | `{algorithm:"sha256", scope:"JSON.stringify(elevation)", value: hex}`；值按 JSON 数组无空格序列化计算 | — |
| `truthfulness_level` | enum | `R0_RESEARCH` / `P1_KINEMATIC_MASS_TRANSFER` / `P2_EMPIRICAL_PROCESS` / `P3_PROCESS_BASED_RESEARCH`；本阶段实现统一为 `P1_KINEMATIC_MASS_TRANSFER` | — |
| `provenance` | object (可选) | 派生时记录 `derivedBy`、`parentDataHash`、`parentId` 等 | — |

## 3. 网格几何计算约定

`gridBounds(grid)` 按采样布局返回不同物理范围，不能混用：

- **`cell_centered`**（`W×H` 单元）：样本位于单元中心，\(x_i=x_0+i\,dx\), \(y_j=y_0+j\,dy\)。包围范围 `xMin=x0-dx/2`、`xMax=x0+(W-0.5)dx`，`footprintX=W*dx`；`planarArea_m2 = W*H*dx*dy`。
- **`grid_nodes`**（`W×H` 节点，`(W-1)×(H-1)` 单元）：节点坐标 \(x_i=x_0+i\,dx\), \(y_j=y_0+j\,dy\)。包围范围 `xMin=x0`、`xMax=x0+(W-1)dx`，`footprintX=(W-1)*dx`；`planarArea_m2 = (W-1)*(H-1)*dx*dy`。
- 对 `grid_nodes`，`gridBounds` 同时返回 `extentX_m=(W-1)*dx`、`extentY_m=(H-1)*dy`、`footprintX_m`/`footprintY_m`、`sampleControlArea_m2=(W-1)*(H-1)*dx*dy` 与 `cellAccountingEnvelopeArea_m2 = W*H*dx*dy`（历史等权包络，仅作对照，不再是贡献面积口径）。

### 3.1 节点控制面积权重 `getSampleAreaWeights(grid)`（TASK-06）

统一面积权重函数返回长度等于 `elevation`（`W*H`）的数组，NoData 节点权重恒为 0。记 \(A=dx\cdot dy\)：

| 采样布局 | 位置 | 权重 \(w_k\) |
|---|---|---:|
| `cell_centered` | 任意有效样本 | \(A\) |
| `grid_nodes` | 四角节点 | \(A/4\) |
| `grid_nodes` | 边缘非角节点 | \(A/2\) |
| `grid_nodes` | 内部节点 | \(A\) |

数学依据：把 `(W-1)×(H-1)` 个物理单元面积均分给其顶点（每个单元贡献 \(A/4\) 给四个角节点）。对无 NoData 的完整 `grid_nodes` 网格：

\[
\sum_{k=0}^{WH-1} w_k = 4\cdot\frac{A}{4} + 4(W-2)\cdot\frac{A}{2} + (W-2)(H-2)\cdot A = (W-1)(H-1)A,
\]

即等于物理网格足迹，而不是 \(W H A\) 的等权采样包络。`sampleAreaLedger(grid)` 返回 `sampleControlArea_m2`、`physicalFootprintArea_m2`、`fullGridEqualWeightArea_m2`、`nodataSampleCount` 与 `weights`，并明确标注 NoData 时的有效控制面积不得冒充完整物理面积。所有有效权重必须为有限非负数。

Stage 27 真实 DEM（只读）示例：

```text
samplingLayout = "grid_nodes"
width=17, height=17, cellCountX=16, cellCountY=16
dx_m=190.332348, dy_m=276.35
cellArea_m2=52598.3443698
xMin=0, xMax=3045.317568, yMin=0, yMax=4421.6
sampleControlArea_m2 = planarArea_m2 = 16*16*52598.3443698 = 13465176.1586688
fullGridEqualWeightArea_m2 = cellAccountingEnvelopeArea_m2 = 17*17*52598.3443698 = 15200921.5228722（仅历史对照）
getSampleAreaWeights: 4 角 × 13149.58609245 + 60 边 × 26299.1721849 + 225 内 × 52598.3443698 = 13465176.1586688 m²
```

**局部米制换算边界**：Stage 27 的 `dx/dy` 来自该小窗口（lat 约 46.83–46.87°、lon 约 -121.78–-121.74°）的局部等距圆柱教学近似；不能把它推广到全球/高山大范围，也不代表标准 GIS 投影/基准转换结果（GAP-203）。

## 4. 校验失败行为与负向契约测试

`validateGridContract(grid, opts)` 返回 `{ok, errors[]}`；`assertValidGrid`/算法入口失败时抛错。`opts.expectedDx`/`expectedDy` 可强制检查预期非等距值（Stage 27 适配使用）。

已覆盖 10 类非法输入（T-20，全部拒绝且 `ok=false`）：

| 负向用例 | 触发错误示例 |
|---|---|
| `width=1` | `width_invalid`、`cell_centered_cellCount_must_equal_width_height`、`elevation_length_mismatch` |
| `dx=0` / `dy<0` | `dx_m_invalid` / `dy_m_invalid`、`cellArea_m2_must_equal_dx_times_dy` |
| `cellArea_m2` 不等于 `dx*dy` | `cellArea_m2_must_equal_dx_times_dy` |
| `rowOrder` 非 `south_to_north` | `rowOrder_must_be_south_to_north` |
| `nodata` 非 null | `nodata_must_be_null_sentinel` |
| `elevation` 长度不匹配 | `elevation_length_mismatch`、`dataHash_mismatch` |
| `elevation` 含 NaN/Infinity | `elevation_non_finite_at:k`、`dataHash_mismatch` |
| `dataHash` 与数组不符 | `dataHash_mismatch` |
| `boundaryPolicy` 非法 | `boundaryPolicy_invalid` |

此外 `samplingLayout` 非法、`grid_nodes` 的 `cellCount` 与 `width-1` 不一致、`horizontalCrs`/`verticalDatum`/`accuracyScope`/`processScope` 缺失、`source` 字段不完整、`truthfulness_level` 非法也会被拒绝。

`getSampleAreaWeights(grid)` 对无效网格/错误 `samplingLayout`/`dx_m` 或 `dy_m` 非正/数组长度不符抛错；对 NoData 返回 0 权重。`assertSameGridGeometry(a,b)` 逐项检查 15 个字段（见 `STAGE29_ALGORITHMS.md` §6），任一不一致即抛错，供 `volumeLedger` 等算法复用。

## 5. 读入适配层

### 5.1 ESRI ASCII（`parseEsriAsciiGrid` / `esriAsciiToGrid`）

- 解析头部 `ncols/nrows/xllcorner/yllcorner`（或 `xllcenter/yllcenter`）、`cellsize`、`NODATA_value`（默认 -9999）；数据按行 north-to-south。
- `esriAsciiToGrid` 必须把行翻转成 `south_to_north`，否则 D8/坡向会南北镜像错误；NoData 转 `null`；只支持单一 `cellsize`，默认 `dx=dy=cellsize`（除非显式传入 `dx_m`/`dy_m`）。
- 行数/数值总数不等于 `ncols*nrows` 抛错；缺数据行被拒绝（T-21：row0(south)=[3,4,null], row1(north)=[9,8,7]）。
- 工具注意事项：WhiteboxTools 输出 ASCII 头部可能带尾随空格，比较脚本需在读取前清理；这不是契约层允许的畸形格式。

### 5.2 Stage 27 真实 DEM 只读适配（`loadStage27RealDem`）

- 直接只读 `experiments/TerrainFoundation02/data/real_dem_mount_rainier.json`（不 import/不写回 Stage 27 代码或资产）。
- 复核 `schema=terrain-dem-dataset-v1`、`row_order=south_to_north`、`sha256(JSON.stringify(dataset.elevations)) == dataset.checksum`，重算并断言 `dx=190.332348`、`dy=276.35`，任何漂移立即抛错。
- 生成契约网格：`samplingLayout='grid_nodes'`、`width=height=17`、`xOrigin=yOrigin=0`、`horizontalCrs` 明确写“local equirectangular meters … teaching approximation; not full GIS projection”、`verticalDatum=EGM2008`、来源/许可/精度/Stage 27 真实性/校验和/文件路径写入 `source` 与 `provenance`。
- `stage27MeshFootprint_m2=13465176.1586688`、`stage27RasterNodeCount=289` 记录在 provenance；源文件 SHA-256 运行前后不变（T-22，`3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`）。
- 等价可读写法：`cellArea=52,598.3443698 m²`（单个完整单元）；物理网格足迹 = 节点控制面积 `13,465,176.1586688 m²`（16×16 个物理单元）；`fullGridEqualWeightArea_m2`/历史采样计费包络 `15,200,921.5228722 m²`（17×17 等权包络，仅作对照，**不再**作为贡献面积或守恒校验基准）。TASK-06 修正后汇流终端面积与体积积分均使用节点控制面积口径。

## 6. 数据输出与衔接契约

- **分析输出**：`data/stage29_real_dem_analysis.json`（289 节点的 elevation/slope/aspect/D8/filled/accumulation/账本、`grid.nodeAreaWeights` 及完整元数据）；由 `scripts/export_stage29_assets.mjs` 生成，不手改。
- **可视化 payload**：`data/stage29_visualization_payload.json` 包含 `grid`、`elevation_m`、`scalar_fields`（slope/aspect/d8/upstream/contributing area/fill depth）、`source.data_hash_sha256`、`source.stage29_node_control_area_m2` / `source.stage29_sample_equal_weight_envelope_m2`、`scientific_data_modified_by_display=false`；Blender 与 Three.js 各自只读同一份，不复制两套互相矛盾的“美化数据”。`contributing_area_m2` 已是节点控制面积口径。
- **填洼展示夹具**：`data/compare_square_5x5.json`（5×5，dx=dy=10 m，中心 0→4 m，体积 400 m³）仅用于展示填洼前后差异与工具对照；真实 DEM 填洼深度全 0，不伪造差异。
- **工具夹具**：`compare_square_5x5.asc`、`compare_slope_5x5.asc` 为 ESRI ASCII；`compare_nonuniform_4x4.json` 给 Landlab tuple spacing 对照使用。
- **新增 GAP/数据保护**：所有本阶段数据放在 `experiments/TerrainFoundation04/data/`，不修改 Stage 26/27/28；派生网格 `id/name` 带 tag，且保留 `parentDataHash`。

## 7. 复现与验证入口

- 实现：`src/grid_contract.js`；算法：`src/terrain_algorithms.js`；生成资产：`scripts/export_stage29_assets.mjs`。
- 验证：`validation/stage29_algorithm_tests.json`（T-01/T-02/T-20/T-21/T-22）、`validation/stage29_real_dem_run.json`、`validation/threejs_report.json`、`validation/blender_report.json`；TASK-06 新增 `validation/stage29_node_area_weights.json`、`validation/stage29_node_volume_ledger.json`、`validation/stage29_geometry_mismatch_tests.json`、`validation/stage29_task06_summary.json`。
- 真实性边界：契约与哈希只证明数据结构和内容完整性；不证明高程精度、坐标系法定正确性或水文物理真实性。