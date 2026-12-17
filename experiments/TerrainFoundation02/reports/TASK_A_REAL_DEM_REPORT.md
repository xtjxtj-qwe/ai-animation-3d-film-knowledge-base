# TASK-A 真实 DEM 数据源调查与小规模接入报告

> 状态：独立审核通过，正式归档完成（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核，已按 DEM-XY-01 修正非等距 X/Y 网格）；真实性：**真实 DEM 采样读取/坐标/网格/可视化管线已运行，但不是测绘精度验证，不代表工程适用**  
> 数据：`data/real_dem_mount_rainier.json` / `.asc`；内嵌浏览器：`src/scenes/dem_data.js`

## 1. 数据源调查

| 项 | 记录 |
|---|---|
| 数据提供 API | Open-Meteo Elevation API（`https://open-meteo.com/en/docs/elevation-api`） |
| 底层 DEM | Copernicus DEM GLO-90（COP-DEM GLO-90） |
| 官方数据集页 | `https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM` |
| 分辨率 | 3 arcsec（约 90 m 原始格网；采样网格 17×17 在区域中心的局部米制格距为 dx=190.332348 m（经度向）、dy=276.35 m（纬度向），非等距；旧历史元数据字段 `approx_cell_size_m=233.3` 仅为 X/Y 平均参考，不用于网格格距，见 §2 与 `reports/DEM_X_Y_SPACING_INVESTIGATION.md`） |
| CRS | EPSG:4326（WGS84 经纬度） |
| 垂直基准 | EGM2008（大地水准面高程） |
| 产品类型 | DSM（数字表面模型，包含植被/建筑等表面；**不等于裸地 DTM**） |
| 许可 | Copernicus DEM GLO-90: Free & Open licence（EU/ESA/Eurogeographics 条款）；Open-Meteo API 服务条款同时适用（仅记录，未做法务审核） |
| 访问方式 | HTTPS JSON API（`fetch_real_dem.mjs` 通过 `curl.exe` 调用；Node `fetch`/PowerShell `Invoke-RestMethod` 曾超时） |
| 获取时间 | 2026-12-16T18:47:23.319Z（文档整理日期 2026-12-17） |
| 校验 | 数据 JSON 含完整 SHA256（前缀 `75db08811f2b4005`），`checksum_scope` 明确覆盖范围 |

## 2. 采样区域与数据

- 区域：Mount Rainier area, Washington, USA（sample window）；lat 46.83～46.87，lon −121.78～−121.74。
- 采样：17×17 = 289 点；纬度/经度步长各 0.0025°。**DEM-XY-01 修正**：X/Y 分别使用正确局部米制距离，`dx_m = 190.332348 m`、`dy_m = 276.35 m`（非等距，dx/dy ≈ 0.688737）；网格物理范围 `extent_x_m = 3045.3176 m`、`extent_y_m = 4421.6 m`（宽高比 Y/X ≈ 1.451934），网格 `cell_size_m = null`、`non_uniform_grid = true`。不再把两方向平均格距 233.3 m（精确平均 233.341174 m）当作网格格距；修正前错误平面范围为 3732.8×3732.8 m，若用平均格距末列/末行误差约 ±688.141216 m。局部换算仅适用于当前教学小窗口 lat 46.83～46.87 / lon −121.78～−121.74，不是严格投影/GIS/测绘/工程坐标。
- 高程统计（原始米）：min 2882 m、max 4399 m、relief 1517 m、mean 3688.315 m、有效点 289、nodata 0。
- 校验：`validateDemDataset` ok（schema/元数据/来源/日期/CRS/基准/分辨率/长度/有限值/范围/真实性/scope 检查）。
- 请求记录：`data/real_dem_mount_rainier.json` 保存 6 个请求 URL 与 `retrieval.note`，可追溯。
- 修正前证据保留：`validation/pre_fix_dem_geometry_snapshot.json`（旧 bounds 3732.8×3732.8、旧 `cell_size_m=233.3` 等）与 `reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md`；原始 JSON/ASC 文件未改动，SHA256 保持 `3a7199f5…` / `d301d2b9…`。

## 3. 处理管线与验证范围

1. `scripts/fetch_real_dem.mjs`：抓取 6 批 API 点高程，生成 `data/real_dem_mount_rainier.json` 与 `.asc` 导出、`src/scenes/dem_data.js`（`window.TF27_REAL_DEM`）。
2. `src/core/dem_adapter.js`：
   - `parseEsriAsciiGrid` / `parseAscToDataset`：ASCII 栅格读写；
   - `validateDemDataset`：严格校验；
   - `localMetersFromLatLon` / `gridSpacingMeters`：以区域中心做局部等距圆柱近似（仅教学近似，非 UTM/基准转换），得到独立 `dx_m=190.332348`、`dy_m=276.35`；
   - `buildRealDemGrid`：保留原始经纬度与高程；输出 `non_uniform_grid=true`、`cell_size_m=null`、`dx_m/dy_m/extent_x_m/extent_y_m` 与适用边界；
   - `buildNonUniformDemMesh` / `buildDemMesh`：新增独立非等距网格生成函数（不修改 Stage 26 核心源码）；`x(i)=i*dx, y(j)=j*dy, z(i,j)=raw elevation`；289 顶点/512 三角形，CCW 朝上；法线按 `dz/dx`（dx）与 `dz/dy`（dy）独立梯度计算；`validateMesh` ok；
   - `nonUniformGeometryReport`：输出可读几何报告 `validation/dem_nonuniform_geometry_report.json`（实际 X/Y 间距误差 0、首末行列范围、bounds、拓扑、法线、平均格距误差对照）；
   - `statsOf` / `compareWithSynthetic` / `provenanceReport`：记录 `dx_m/dy_m/extent`、`non_uniform_grid`，对照仅保留等效格距比例参考。
3. `scripts/export_stage27_assets.mjs`：导出真实 DEM 数据集摘要、非等距网格、统计、几何报告与对照到 `assets/stage27_assets.json`、`validation/stage27_mesh_metrics.json` 与 `validation/dem_nonuniform_geometry_report.json`。
4. Blender：对象 `TASKA_Real_DEM_Mount_Rainier_GLO90_17x17` 含来源/CRS/基准/获取时间/校验前缀/验证范围及 `dem_dx_m/dem_dy_m/dem_extent_x_m/dem_extent_y_m/dem_spacing_mode` 自定义属性；真实高程比例（未做垂直夸张写入资产）；重开 bounds `[0, 0, 2882, 3045.3176, 4421.6, 4399]`（报告 `dem_spacing_check`）。
5. Three.js：`setCourse('DEM')` 加载 `dem_data.js`，显示层做 `−minZ` 平移与 0.35× 垂直显示缩放（仅显示，不改变统计与水平尺度；`horizontal_scale_modified=false`）；QA WEB-05 验证 289v/512t、来源、17×17、validation ok，以及 dx/dy/extents/aspect/non_uniform_grid/geometry_report。

## 4. 与 Stage 26 合成地形对照

| 项 | 真实 DEM 采样 | Stage 26/27 合成教学（river grid） |
|---|---|---|
| id | `DEM-MT-RAINIER-GLO90-17x17` | `TERR05-RIVER` |
| 数据类型 | `real_dem_sampled_dsm` | `synthetic_parametric_teaching` |
| 尺寸/格距 | 17×17，非等距 dx=190.332348 m / dy=276.35 m；平面范围 3045.3176 × 4421.6 m | 49×49，10 m |
| 高程 min/max | 2882 / 4399 m | −1.1 / 105 m |
| relief | 1517 m | 106.1 m |
| mean | 3688.315 m | 79.612 m |
| 垂直基准 | EGM2008 | 教学局部假定 |
| 真实性等级 | GEOMETRY_VALIDATED（scope 限采样/显示管线） | GEOMETRY_VALIDATED（教学） |

对照差异：relief 差 1410.9 m；分辨率对照：dx/dy 与合成 10 m 的等效格距比约 22.93×（`sqrt(dx*dy)` 等效格距 229.3433 m 仅作比例参考，非实际格距）；仅证明真实数据管线可接入并与合成数据区分，**不证明**真实 DEM 的绝对高程/定位精度或工程适用性。

## 5. 明确限制与未解决项（GAP-189 保持 OPEN）

- 未下载/核验原始 GeoTIFF/DTED 瓦片；依赖 Open-Meteo API 重采样结果，原始瓦片版本/瓦片编号/获取哈希未独立核验。
- 未验证绝对高程/水平定位精度，未与基准转换（EGM2008→正高/局部基准）或同区域实测对比；未做同区域真实-教学误差评估。
- 产品为 DSM 非 DTM；局部米制为等距圆柱近似（`dx_m/dy_m` 独立、非等距网格）而非 UTM/标准投影库正算，仅适用于当前小教学窗口，未做投影变形分级/基准格网改正（GAP-183 保持 OPEN）。
- 真实 DEM 仍只标记为采样/坐标/网格/可视化管线验证，不得提升为测绘或工程验证；GAP-183 与 GAP-189 保持 OPEN。
- 许可仅记录，未做法务审核。
- 不关闭 GAP-189；不提升真实性等级；不将真实 DEM 采样标记为工程/测绘成果。