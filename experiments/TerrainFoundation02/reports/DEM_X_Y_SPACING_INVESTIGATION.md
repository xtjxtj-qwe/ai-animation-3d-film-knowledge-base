# DEM-XY-01 真实 DEM 局部米制网格 X/Y 间距修正调查报告

> 分支：`learning/terrain-foundation-02` · 目录：`experiments/TerrainFoundation02/` · 修正提交：`5d88328115614d081682db2452724bd7885617aa`  
> 性质：独立审核修正（DEM-XY-01）；修正时归档前状态为开发完成、等待审核；2026-12-17 已随 Stage 27 独立审核通过，正式归档完成（归档日期 2026-12-17；归档不改变本修正的技术边界，不关闭 GAP-183/189）。  
> 真实性等级：仍为 **GEOMETRY_VALIDATED**，仅证明真实 DEM 采样/坐标换算（局部教学近似）/非等距网格/可视化管线；不提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED，不代表测绘或工程精度。

## 1. 问题核实（修正前）

修正前 `src/core/dem_adapter.js` 的 `buildRealDemGrid` 虽然已按经纬度分别算出 X/Y 近似间距，却把二者平均后写入 `cell_size_m`：

- `grid.georef.dx_m = 190.332`、`grid.georef.dy_m = 276.35`；
- 但 `grid.cell_size_m = 233.3`（`approx_cell_size_m` 或 `(dx+dy)/2`）；
- `buildDemMesh` 调用 Stage 26 的 `buildRegularMesh(grid)`，使 X、Y 顶点都按 `233.3 m` 步进。

修正前实测证据（已归档保留）：

- `validation/pre_fix_dem_geometry_snapshot.json`：旧 `metrics.dem`、旧 `assets.task_a_dem` 网格/元数据、旧 Blender DEM 对象 bounds、数据集 checksum/region。
- `reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md`：修正前 TASK-A 报告副本。

| 项 | 修正前（平均格距） | 物理含义 / 修正后目标 |
|---|---|---|
| 单一格距 | `cell_size_m = 233.3 m`（网格用 233.3；精确平均 233.341174） | 不允许把 X/Y 平均格距当作两个方向的实际格距 |
| X 方向 | 16 × 233.3 = 3732.8 m | 实际 dx = 190.332348 m → 16 × dx = 3045.3176 m（精确 3045.317568） |
| Y 方向 | 16 × 233.3 = 3732.8 m | 实际 dy = 276.35 m → 16 × dy = 4421.6 m |
| 正方形平面 | 3732.8 × 3732.8 m（错误） | 3045.3176 × 4421.6 m（非等距，Y/X ≈ 1.451934） |
| 末列/末行误差 | 用平均值相对正确范围误差约 ±688.141216 m | 修正后 0 m（网格顶点误差 0） |

结论：X/Y 间距明显不等（dx/dy ≈ 0.688737），用统一平均格距会使地形在 X 方向拉伸、Y 方向压缩，水平尺度错误。

## 2. 坐标换算与适用边界

保留原始 EPSG:4326 经纬度与原始高程数据（`data/real_dem_mount_rainier.json` / `.asc` 未修改，SHA256 不变）。局部米制换算为教学用**局部等距圆柱近似**：

\[
dx = \Delta lon \times 111320 \times \cos(lat_c),\quad dy = \Delta lat \times 110540
\]

其中区域中心纬度 `lat_c = 46.85°`、`Δlon = Δlat = 0.0025°`，得：

- `dx_m = 190.332348`（6 位小数）
- `dy_m = 276.35`
- `extent_x_m = (17−1) × dx = 3045.3176` m（网格顶点末列 `3045.317568`）
- `extent_y_m = (17−1) × dy = 4421.6` m

网格坐标满足：

\[
x(i) = i \times dx,\quad y(j) = j \times dy,\quad z(i,j) = \text{原始高程}(i,j)
\]

**适用边界**：仅适用于 lat 46.83～46.87、lon −121.78～−121.74 的小教学窗口及局部近似；不是标准地图投影（无 UTM 正算/跨带/投影变形分级/基准七参数/格网改正/EGM2008→正高转换）。真实 DEM 仍只标记为采样/坐标/网格/可视化管线验证，不能提升为测绘或工程验证；GAP-183、GAP-189 保持 OPEN。

## 3. 修正实现

- `src/core/dem_adapter.js`
  - 新增 `gridSpacingMeters(region)`：显式返回 `dx_m`、`dy_m`、`spacing_mode='non_uniform_equirectangular_xy'` 与适用边界。
  - `buildRealDemGrid`：保留原始数据与高程数组/行序；写入 `dx_m/dy_m/extent_x_m/extent_y_m/aspect_ratio_y_over_x`、`non_uniform_grid: true`、`cell_size_m: null`、`validity_scope` 与近似说明，不再将平均格距写入 `cell_size_m`。
  - 新增 `buildNonUniformDemMesh(grid, opts)`：非等距网格构建；顶点 `x=i*dx, y=j*dy, z=raw*heightScale`；索引 `(v00,v10,v11)`、`(v00,v11,v01)`（从 +Z 看 CCW）；法线按独立梯度 `dz/dx`（除以 dx）与 `dz/dy`（除以 dy）；metadata 标注 `kind='nonuniform_dem_grid'`、`grid_mesh_mode='nonuniform_xy'`、`cell_size_m=null`、dx/dy/extents/aspect。
  - 新增 `nonUniformGeometryReport(grid, mesh, validation)`：输出可读几何检查报告（实际 X/Y 间距、最大误差、首末行列范围、包围盒、拓扑 CCW、法线有效数、平均格距误差对照）。
  - `buildDemMesh(dataset, opts)` 改为调用 `buildNonUniformDemMesh`，保持返回 `{ grid, mesh, mesh_validation, stats, geometry_report }`；`compareWithSynthetic` / `provenanceReport` 更新为 `dx_m/dy_m`，保留 `non_uniform_grid` 与 `cell_size_m: null`；新增导出 API `gridSpacingMeters`、`buildNonUniformDemMesh`、`nonUniformGeometryReport`。
  - 未修改 Stage 26 的 `terrain_mesh.js` / `elevation_grid.js` 等核心源码；Stage 26 `buildRegularMesh` 遇到 `cell_size_m=null` 会明确抛错，从而阻止静默回退平均格距。
- `scripts/export_stage27_assets.mjs`：导出 DEM 非等距指标/几何报告，写入 `validation/dem_nonuniform_geometry_report.json`；`assets/stage27_assets.json` 与 `validation/stage27_mesh_metrics.json` 已重新生成。
- `scripts/build_blender_assets.py`：DEM 对象写入 `dem_dx_m/dem_dy_m/dem_extent_x_m/dem_extent_y_m/dem_spacing_mode` 属性，报告新增 `dem_spacing_check`（期望/实际 bounds、dx/dy/extents/aspect）。
- `src/scenes/terrain27_scene.js`：颜色查值使用独立 `dx_m/dy_m`；DEM 统计与信息展示 dx/dy/物理范围/aspect；显示层仅对 Z−minZ 后乘 0.35 做垂直显示缩放（`display_vertical_scale=0.35`），X/Y 水平尺度不修改（`horizontal_scale_modified=false`），资产本身不含垂直夸张（`geometry_vertical_scale_unmodified=true`）。
- `scripts/fetch_real_dem.mjs`：为历史字段 `approx_cell_size_m` 增加注释，明确仅为历史数据集元数据、不得用于三维网格格距（不重新抓取数据）。
- `data/real_dem_mount_rainier.json` / `.asc`：未修改（JSON SHA256 `3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`；ASC SHA256 `d301d2b987bd518358bd936f9efd619df82bb02c460f040997b4bff5ce89c9f0`）。

## 4. 修正后验证结果

### 4.1 几何报告（`validation/dem_nonuniform_geometry_report.json`）

- `ok = true`；公式 `x(i)=i*dx, y(j)=j*dy, z=raw*heightScale`，法线 `dz/dx` 用 dx、`dz/dy` 用 dy。
- 网格：17×17，289 顶点 / 512 三角形；dx = 190.332348 m，dy = 276.35 m；extent_x = 3045.317568 m（metadata 3045.3176），extent_y = 4421.6 m；`cell_size_m = null`，`non_uniform_grid = true`。
- 实际顶点间距：X 最小/最大 190.332348 m、最大误差 0；Y 最小/最大 276.35 m、最大误差 0；首末列 X 范围 [0, 3045.317568]、首末行 Y 范围 [0, 4421.6]。
- bounding box：min [0, 0, 2882]，max [3045.3176, 4421.6, 4399]。
- 拓扑：289v/512t，CCW 朝上 512/512，非 CCW/退化 0；`validateMesh ok=true`，`errors=[]`，非流形边 0，退化/重复三角形 0。
- 法线：289 个全部有效单位法线且 nz>0，invalid 0；独立按 dx/dy 重算参考法线最大分量差 < 1e-5；若误用平均格距则与参考法线差异 > 1e-3（测试 DEM-14 证明法线对间距敏感）。
- 平均格距对照：`unequal_xy=true`，平均 `233.341174 m`；若 X 用平均值，末列误差 +688.141216 m；若 Y 用平均值，末行误差 −688.141216 m。
- 高程统计不变：min 2882、max 4399、relief 1517、mean 3688.315、有效点 289、nodata 0；`data` 逐点等于原始 elevations，checksum 前缀 `75db08811f2b4005`。

### 4.2 自动化测试（`tests/test_dem.mjs` 新增 DEM-10～19）

DEM 套件 19/19 PASS（原 DEM-01～09 继续通过）：

| 编号 | 检查 | 结果 |
|---|---|---|
| DEM-10 | X 方向间距与预期 dx 一致（每列步长 = 190.332348，末列 = 3045.317568） | PASS |
| DEM-11 | Y 方向间距与预期 dy 一致（每行步长 = 276.35，末行 = 4421.6） | PASS |
| DEM-12 | X/Y 不等时不得用平均格距；首末行列范围与经纬度换算一致；记录平均方案 ±688.141 m 误差 | PASS |
| DEM-13 | 非等距网格拓扑有效（512 CCW、validateMesh ok、平均三角形 XY 面积 = dx×dy/2 = 26299.1722 m²） | PASS |
| DEM-14 | 法线有效且梯度法线分别使用 dx/dy；与错误平均格距参考差异 >1e-3 | PASS |
| DEM-15 | 修正前后原始高程数组与统计一致 | PASS |
| DEM-16 | 可读几何报告与修正前证据（快照旧 bounds 3732.8×3732.8 / 233.3、旧报告副本）存在 | PASS |
| DEM-17 | 非法 heightScale/dx/缺失非等距声明被拒绝；Stage 26 `buildRegularMesh` 拒绝 `cell_size_m=null` | PASS |
| DEM-18 | 原始 EPSG:4326 数据文件 JSON/ASC SHA256 与修正前一致 | PASS |
| DEM-19 | Stage 26 原始源码与资产 7 个 SHA256 哈希不变 | PASS |

### 4.3 Blender 重开验证（`validation/stage27_blender_report.json`）

- 18/18 对象 ok（28933 顶点/54976 三角形），`winding_negative_total=0`，重开验证 `reopen_verified=true`，10 材质。
- `dem_spacing_check`：对象 `TASKA_Real_DEM_Mount_Rainier_GLO90_17x17`；期望 bounds `[0, 0, 2882, 3045.3176, 4421.6, 4399]`；Blender 重开实测 `[0, 0, 2882, 3045.3176, 4421.6001, 4399]`（Y 为浮点显示 0.0001 m 级差异）；dx=190.332348、dy=276.35、aspect=1.451934。修正前快照中该对象 bounds 为 `[0, 0, 2882, 3732.8, 3732.8, 4399]`。

### 4.4 Three.js 浏览器 QA（`validation/browser_qa_report.json`）

- WEB-05 增强断言：DEM `dx_m=190.332348`、`dy_m=276.35`、`extent_x_m=3045.3176`、`extent_y_m=4421.6`、`aspect_ratio_y_over_x=1.451934`、`non_uniform_grid=true`、`spacing_mode='non_uniform_equirectangular_xy'`、`dx≠dy`、`horizontal_scale_modified=false`、`geometry_vertical_scale_unmodified=true`、`display_vertical_scale=0.35`、`geometry_report.ok=true` 及 bounds X/Y；289v/512t、来源 Copernicus、validation.ok、非背景比 >0.05、glError=0 保持。
- 显示层 0.35 垂直缩放仅用于显示（`z_range` 0～530.95），不修改资产几何高度与 X/Y 尺度；未用垂直夸张或镜头透视掩盖水平尺度。

### 4.5 全量回归

- 9 套件 **92/92 PASS**：TERR-04 10/10、TERR-05 10/10、TERR-06 10/10、DEM 19/19、TASK-B 网格进阶 9/9、GEN-TER 回归 6/6、TASK-C 跨模块 6/6、Three.js 浏览器 QA 11/11、文档/索引/证据检查 11/11。机器可读汇总：`validation/stage27_test_summary.json`；测试报告：`reports/STAGE27_TEST_REPORT.md`。
- 保护约束：分支仅 `learning/terrain-foundation-02`；`main`/`origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage 23～26 原成果未修改（Stage 26 7 个哈希由 DEM-19 校验，Stage 25/26 目录零差异由 DOC-09 校验）；3 个用户未跟踪 `.miora` 文件未提交。

## 5. 未关闭项与边界

- **GAP-183 保持 OPEN**：本次仅修正局部等距圆柱近似下 X/Y 独立 dx/dy 与非等距网格表达，仍无标准投影库/UTM 正算/跨带/基准七参数/格网改正/EGM2008→正高转换。
- **GAP-189 保持 OPEN**：仍为 Open-Meteo API 采样（底层 Copernicus GLO-90），未下载/核验原始 GeoTIFF/DTED 瓦片，未做绝对高程/定位精度与同区域真实-教学误差评估。
- 不删除历史问题记录与修正前证据；不弱化测试预期；不提升真实性等级；归档前状态为等待再次独立审核，2026-12-17 已随 Stage 27 独立审核通过，正式归档完成（归档不改动本报告技术内容与修正前证据）。