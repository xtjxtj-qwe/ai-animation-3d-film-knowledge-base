# TASK-A 真实 DEM 数据源调查与小规模接入报告

> 状态：开发完成，等待独立审核；真实性：**真实 DEM 采样读取/坐标/网格/可视化管线已运行，但不是测绘精度验证，不代表工程适用**  
> 数据：`data/real_dem_mount_rainier.json` / `.asc`；内嵌浏览器：`src/scenes/dem_data.js`

## 1. 数据源调查

| 项 | 记录 |
|---|---|
| 数据提供 API | Open-Meteo Elevation API（`https://open-meteo.com/en/docs/elevation-api`） |
| 底层 DEM | Copernicus DEM GLO-90（COP-DEM GLO-90） |
| 官方数据集页 | `https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM` |
| 分辨率 | 3 arcsec（约 90 m 原始格网；采样网格经 API 重采样/坐标换算后实际 cell 约 233.3 m） |
| CRS | EPSG:4326（WGS84 经纬度） |
| 垂直基准 | EGM2008（大地水准面高程） |
| 产品类型 | DSM（数字表面模型，包含植被/建筑等表面；**不等于裸地 DTM**） |
| 许可 | Copernicus DEM GLO-90: Free & Open licence（EU/ESA/Eurogeographics 条款）；Open-Meteo API 服务条款同时适用（仅记录，未做法务审核） |
| 访问方式 | HTTPS JSON API（`fetch_real_dem.mjs` 通过 `curl.exe` 调用；Node `fetch`/PowerShell `Invoke-RestMethod` 曾超时） |
| 获取时间 | 2026-12-16T18:47:23.319Z（文档整理日期 2026-12-17） |
| 校验 | 数据 JSON 含完整 SHA256（前缀 `75db08811f2b4005`），`checksum_scope` 明确覆盖范围 |

## 2. 采样区域与数据

- 区域：Mount Rainier area, Washington, USA（sample window）；lat 46.83～46.87，lon −121.78～−121.74。
- 采样：17×17 = 289 点；纬度/经度步长各 0.0025°；中心附近约 190.3 m（x/经度）与 276.3 m（y/纬度），实际局部格距 `cell_size_m=233.3 m`（教学局部等距圆柱近似）。
- 高程统计（原始米）：min 2882 m、max 4399 m、relief 1517 m、mean 3688.315 m、有效点 289、nodata 0。
- 校验：`validateDemDataset` ok（schema/元数据/来源/日期/CRS/基准/分辨率/长度/有限值/范围/真实性/scope 检查）。
- 请求记录：`data/real_dem_mount_rainier.json` 保存 5 个请求 URL 与 `retrieval.note`，可追溯。

## 3. 处理管线与验证范围

1. `scripts/fetch_real_dem.mjs`：抓取 5 批 API 点高程，生成 `data/real_dem_mount_rainier.json` 与 `.asc` 导出、`src/scenes/dem_data.js`（`window.TF27_REAL_DEM`）。
2. `src/core/dem_adapter.js`：
   - `parseEsriAsciiGrid` / `parseAscToDataset`：ASCII 栅格读写；
   - `validateDemDataset`：严格校验；
   - `localMetersFromLatLon`：以区域中心为原点做局部等距圆柱近似（仅教学近似，非 UTM/基准转换）；
   - `buildRealDemGrid` / `buildDemMesh`：289 顶点/512 三角形，法线为格网梯度解析法线；`validateMesh` ok；
   - `statsOf` / `compareWithSynthetic` / `provenanceReport`。
3. `scripts/export_stage27_assets.mjs`：导出真实 DEM 数据集摘要、网格、统计与对照到 `assets/stage27_assets.json` 与 `validation/stage27_mesh_metrics.json`。
4. Blender：对象 `TASKA_Real_DEM_Mount_Rainier_GLO90_17x17` 含来源/CRS/基准/获取时间/校验前缀/验证范围自定义属性；真实高程比例（未做垂直夸张写入资产）。
5. Three.js：`setCourse('DEM')` 加载 `dem_data.js`，显示层做 `−minZ` 平移与 0.35× 垂直显示缩放（仅显示，不改变统计）；QA WEB-05 验证 289v/512t、来源、17×17、validation ok。

## 4. 与 Stage 26 合成地形对照

| 项 | 真实 DEM 采样 | Stage 26/27 合成教学（river grid） |
|---|---|---|
| id | `DEM-MT-RAINIER-GLO90-17x17` | `TERR05-RIVER` |
| 数据类型 | `real_dem_sampled_dsm` | `synthetic_parametric_teaching` |
| 尺寸/格距 | 17×17，233.3 m | 49×49，10 m |
| 高程 min/max | 2882 / 4399 m | −1.1 / 105 m |
| relief | 1517 m | 106.1 m |
| mean | 3688.315 m | 79.612 m |
| 垂直基准 | EGM2008 | 教学局部假定 |
| 真实性等级 | GEOMETRY_VALIDATED（scope 限采样/显示管线） | GEOMETRY_VALIDATED（教学） |

对照差异：relief 差 1410.9 m、格距比 23.33×；仅证明真实数据管线可接入并与合成数据区分，**不证明**真实 DEM 的绝对高程/定位精度或工程适用性。

## 5. 明确限制与未解决项（GAP-189 保持 OPEN）

- 未下载/核验原始 GeoTIFF/DTED 瓦片；依赖 Open-Meteo API 重采样结果，原始瓦片版本/瓦片编号/获取哈希未独立核验。
- 未验证绝对高程/水平定位精度，未与基准转换（EGM2008→正高/局部基准）或同区域实测对比；未做同区域真实-教学误差评估。
- 产品为 DSM 非 DTM；局部米制为等距圆柱近似而非 UTM/投影库正算。
- 许可仅记录，未做法务审核。
- 不关闭 GAP-189；不提升真实性等级；不将真实 DEM 采样标记为工程/测绘成果。