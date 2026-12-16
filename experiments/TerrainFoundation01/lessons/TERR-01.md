# TERR-01 课程导读 · 地形坐标、高程与地形数据

> Stage 26 · 分支 `learning/terrain-foundation-01` · 状态：独立审核通过，正式归档完成（2026-12-17）  
> 完整知识：[../knowledge/TERR-01_地形坐标高程与地形数据.md](../knowledge/TERR-01_地形坐标高程与地形数据.md)  
> 对应模块：`src/core/geo_reference.js`、`src/core/teaching_data.js`、`src/core/elevation_grid.js`、`src/core/terrain_analysis.js`  
> 自动化测试：`tests/test_terrain01.mjs` → `validation/terrain01_tests.json`（18/18 PASS）

## 1. 学习目标

- 能解释三维局部坐标、地理坐标（WGS84 经纬度）与投影坐标（Web Mercator / UTM / 局部 EN）的差异与变形；
- 能说明高程、水平/垂直基准与单位的重要性；
- 能区分 DEM/DSM/DTM、高程栅格/分辨率/像元大小；
- 能计算或检查等高线/等高距、坡度、坡向、起伏度；
- 能对高程栅格做缺失值/异常值处理、重采样、坐标转换；
- 能把数据送入 Blender 与 Three.js 并说明每步的真实性边界。

## 2. 必须学习的知识（自查点）

- [ ] 三维坐标系与地理坐标系；右手系 X东/Y北/Z高；
- [ ] 经度/纬度/高程含义；DMS ↔ 十进制度；
- [ ] 地理坐标 vs 投影坐标；投影变形四不可兼；Web Mercator 与 UTM 用途；
- [ ] 水平坐标、垂直基准、m/mm/ft 单位；
- [ ] DEM / DSM / DTM 区别（裸地 vs 地表含地物）；
- [ ] 高程栅格 `data[j*width+i]`、分辨率与格距、范围 `(N-1)*cell`；
- [ ] 等高线与等高距；平坡/陡坡/山谷/山脊等高线特征；
- [ ] 坡度、坡向（方位角/8 方位）、起伏度、粗糙度；
- [ ] 裁剪、重采样（1/2/4/8）、坐标转换流程；
- [ ] 缺失值、异常值、边界效应处理；
- [ ] 地理数据进入 Blender/Three.js 的流程与元数据。

## 3. 必须完成的实践

| 实践 | 操作 | 验收证据 |
|---|---|---|
| A 教学地形数据样例 | 运行 `node scripts/generate_teaching_data.mjs` | `data/teaching_terrain.json`：33×33、cell=30 m、EPSG:4326 锚点、3 nodata + 1 个 9999 异常、单位和垂直基准齐全 |
| B 高程读取与转换示例 | 查看/调用 `elevation_grid.js`、`geo_reference.js` | 节点读取、双线性查询、WebMercator/UTM/EN 正反算测试通过 |
| C 不同高程比例视觉差异 | Three.js 页面拖 Z 夸张 1–3× 或调用 `TERRAIN26.setVerticalScale(2)` | `renders/views/terrain_01_exag_2x.png`；`browser_qa_report.json` WEB-03；`display_only=true` |
| D 不同分辨率影响 | `resampleGrid(clean, 1/2/4/8)` 或页面分辨率下拉 | 33→17→9→5、格距 30→60→120→240 m；平均坡度与标准差下降；WEB-02 |
| E 等高线/坡度/坡向可视化 | `terrain_analysis.js` + SVG + 页面显示模式 | `drawings/TERR-01_contours.svg`、`TERR-01_slope_aspect.svg`；ANALYSIS-01～04；WEB-04/05 |
| F 坐标/单位检查程序 | `validateGeoref` + `geo_reference.js` | GEO-01～06；非法 CRS/越界纬度抛错或判不合格 |

## 4. 逐步练习

1. **生成并检查数据**：运行脚本后打开 `data/teaching_terrain_cleaning_report.json`，确认 `outliers_removed=1`、`nodata_initial=4`、`cells_filled=4`，解释为什么 k=3 会误删峰顶而 k=8 不会。
2. **坐标转换手算**：取 `(118.10, 24.45)`，调用 `lonLatToUTM` 记录 zone/ hemisphere/ easting/ northing，再用 `utmToLonLat` 往返检查误差。
3. **坡度验证**：使用测试中平面 `z=100+x·tan(10°)` 的结论，解释为什么坡向是 270°（向西下坡）。
4. **等高线观察**：打开 `drawings/TERR-01_contours.svg`，数出 50 m 等高距下共有多少级（教学样例 7 级），说明等高线密处与坡度关系。
5. **垂直夸张**：将 Z 放大 2×，记录 Z 范围变化；说明为什么不能用夸张后的地形算坡度/面积/体积。
6. **错误排查**：用 Node 试传非法经纬度 `lat=90` 给 `lonLatToWebMercator`，观察抛错。

## 5. 常见错误

- 把经纬度当平面米坐标直接量距；
- 把 Web Mercator 当等面积/等距投影；
- 把 nodata 当 0 参与坡度/等高线计算；
- 混淆 DEM/DSM/DTM，或把合成数据标注为真实 DEM；
- 异常值阈值过严误删峰顶；
- 把垂直夸张用于计算；
- 忽略垂直基准与单位。

## 6. 交付与边界

- 输出：`knowledge/TERR-01_*.md`、教学数据样例、数据转换脚本（`geo_reference/elevation_grid/terrain_analysis`）、Blender 资产中的教学网格、Three.js 展示、SVG 可视化、自动化测试、失败案例（见知识文档 §8）。
- 真实性：**GEOMETRY_VALIDATED**（合成教学数据）。测试通过仅证明公式、数据结构和渲染链一致，**不能证明**真实测绘精度、基准转换精度或工程适用性（GAP-182/183/184/189/190）。