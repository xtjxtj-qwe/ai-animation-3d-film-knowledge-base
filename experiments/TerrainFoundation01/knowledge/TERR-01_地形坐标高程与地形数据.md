# TERR-01 地形坐标、高程与地形数据

> Stage 26 · 性质：教学内容 + 可运行模块 + 自动化验证  
> 真实性等级：**GEOMETRY_VALIDATED**（教学合成高程样例，非真实 DEM/GIS 数据）  
> 对应实现：`config/terrain_params.js`（teaching）、`src/core/geo_reference.js`、`src/core/teaching_data.js`、`src/core/elevation_grid.js`、`src/core/terrain_analysis.js`；测试 `tests/test_terrain01.mjs`

## 1. 学习目标

理解并亲手验证“真实地形数据如何转化为三维空间中的地形表达”：

1. 区分三维坐标系、地理坐标系与投影坐标系；
2. 掌握经度、纬度、高程的含义，理解水平坐标、垂直基准与单位；
3. 区分 DEM / DSM / DTM，理解高程栅格、分辨率、像元大小；
4. 掌握等高线/等高距、坡度、坡向、地形起伏度的计算与含义；
5. 掌握地形数据裁剪/重采样/坐标转换、缺失值/异常值/边界处理；
6. 建立地理数据进入 Blender 与 Three.js 的基本流程，并明确每一步的真实性边界。

## 2. 三维坐标系与地理坐标系

### 2.1 三维局部坐标

本阶段统一采用右手局部工程坐标：**X = 东向 (m)，Y = 北向 (m)，Z = 高程向上 (m)**。与 Blender 默认 Z-up 一致；Three.js 中默认 Y-up，展示时在场景层做轴向映射，不改变源数据（数据与资产始终按 X/Y 平面 + Z 高程保存）。

### 2.2 经纬度与高程

- **经度（Longitude, λ）**：本初子午线向东/向西的角度，东经为正、西经为负，范围 [-180°, 180°]。
- **纬度（Latitude, φ）**：赤道向北/向南的角度，北纬为正、南纬为负，范围 [-90°, 90°]。
- **高程（Elevation / Height）**：某点高于选定**垂直基准面**的垂直距离，单位为米；必须说明基准（如大地水准面/似大地水准面/工程假定基准/椭球高），否则数值没有工程意义。

课堂样例：教学锚点 `(118.10°E, 24.45°N)` 仅用于演示经纬度→投影→局部 EN 转换，**不指代真实地点**。`geo_reference.js` 提供 `dmsToDecimal/decimalToDMS`、`haversineDistanceM`。

### 2.3 地理坐标与投影坐标

| 类型 | 表示 | 单位 | 特点 |
|---|---|---|---|
| 地理坐标 | 经纬度 `(lon, lat)` | 度 | 球面角度坐标；经线随纬度收敛，不能把 1° 经度直接当固定米数 |
| 投影坐标 | 平面直角坐标 `(E, N)` | 米 | 将椭球面展开到平面，引入变形；适合测距、建模与 GIS 叠加 |

**Web Mercator（EPSG:3857）**：`x = R·λ(rad)`，`y = R·ln(tan(π/4 + φ/2))`，`R = 6378137 m`。保角、形状局部不变，但高纬面积/距离变形显著；在两极（±90°）发散，代码对 `|lat| >= 90` 抛错。适合瓦片底图，**不适合作为高精度量测/坡度面积的投影依据**。

**UTM（WGS84 椭球，6° 分带）**：本阶段实现标准横轴墨卡托正反算（`lonLatToUTM/utmToLonLat`），含椭球曲率半径、经差、k0=0.9996、假东 500000 m、南北半球假北（北半球 0 m / 南半球 10000000 m）。教学锚点位于 UTM Zone 50N。UTM 不支持 `|lat| >= 84°` 的极区，代码对 `lat<-84` 等越界抛错。

**局部切平面 EN（East–North）**：以参考点 `(lon0, lat0)` 为原点，用子午圈曲率半径 `M`、卯酉圈曲率半径 `N` 近似：

```
east  ≈ (λ - λ0) · N(φ0) · cos(φ0)
north ≈ (φ - φ0) · M(φ0)
```

逆变换用一阶展开回到经纬度；仅适合小范围教学/游戏场景，距离稍远会累积误差（GAP-183）。

### 2.4 地图投影变形

投影不可同时保持角度、面积、距离与形状（“四不可兼”），常见类型：

- 保角（正形）投影：Web Mercator、UTM —— 局部角度/形状保持，面积随纬度/经差放大；
- 等面积投影：Albers、Mollweide —— 面积保持，角度/形状变形；
- 等距投影：Equidistant —— 特定方向距离保持；
- 任意/折中投影。

工程上应记录 CRS、投影参数、中央经线与变形量级，不在投影坐标上随意量算真实面积/距离而不做说明。

## 3. 高程数据模型：DEM、DSM、DTM 与栅格

### 3.1 DEM / DSM / DTM

| 缩写 | 全称 | 含义 | 是否含地物 |
|---|---|---|---|
| DEM | Digital Elevation Model | 数字高程模型总称/通用概念 | 视具体定义 |
| DSM | Digital Surface Model | 数字表面模型：含植被、建筑、桥梁上部表面 | 是 |
| DTM | Digital Terrain Model | 数字地形模型/裸地面高程（经滤波剔除植被建筑） | 否（裸地） |

教学样例 `data/teaching_terrain.json` 是**教学概念性的 DTM 高程栅格**（`kind: "DTM"`），但它是确定性合成函数，不含真实地面、植被或建筑信息。

### 3.2 高程栅格、分辨率与像元大小

高程栅格（heightfield / grid）由规则网格节点组成：

- `width × height = 33 × 33 = 1089` 个节点；
- `cell_size_m = 30 m`，覆盖范围 `(width-1)×cell = 32×30 = 960 m`（X、Y 各 960 m）；
- 像元大小/网格间距 = 30 m（表示相邻节点间隔，不是面积像元）；分辨率越低，细节越少；
- 行序 `row_order = "south_to_north"`，`data[j * width + i]`，`i` 向东、`j` 向北。

### 3.3 等高线与等高距

- 等高线：将高程相等的地形点连接成线，用于在二维图纸/地图上表达三维起伏；
- 等高距（contour interval）：相邻等高线的高程差；教学样例 `contour_interval = 50 m`；
- 等高线密→坡陡，疏→坡缓；山谷等高线向高处凸，山脊向低处凸；悬崖/陡壁处等高线重合或极密。

### 3.4 坡度、坡向、地形起伏度

- **坡度（slope）**：地表某点切平面与水平面的夹角，单位度/百分比/弧度；
- **坡向（aspect）**：坡面最大下坡方向的方位角（正北为 0°，顺时针：N=0/360, E=90, S=180, W=270），平地无坡向（`null` / `flat`）；
- **地形起伏度（relief）**：一定区域内 max(z)-min(z)，样例中 `relief_m = max - min = 360.4 m`；
- 粗糙度在本实现中定义为 3×3 邻域高程极差均值 `mean_range_m`。

## 4. 数据清洗、重采样与坐标转换

### 4.1 缺失值、异常值与边界处理

教学样例注入：3 个 `null`（nodata）+ 1 个 `9999 m` 异常值（`teaching_data.js` 确定性生成 seed=2601）。

`elevation_grid.js::cleanGrid(grid, { outlier_k = 8 })` 流程：

1. 先清理缺失值与非法值；
2. 计算有效值四分位 Q1/Q3 与 IQR，剔除 `z < Q1 - k·IQR` 或 `z > Q3 + k·IQR` 的异常值（本阶段 `k=8`：避免把尖峰误判为异常；最初 `k=3` 误删 10 个峰顶值，`outliers_removed=11`，已修正并记录为失败案例）；
3. 对缺失节点用 8 邻域有效值均值迭代填补（最多 4 轮），仍无法填补填 0 并报 warning；
4. 返回清洗报告：`outliers_removed`、`nodata_initial`、`cells_filled`、`remaining_nodata`、`clean_min_m`、`clean_max_m` 等。

边界处理注意：网格边缘无法使用完整 3×3 邻域（坡度/坡向计算在边缘返回 null 或使用可用的单侧差分）；外插到范围外通常返回 `null`，不默认补 0；空/全 null 网格应返回 `ok=false, error="no_valid_values"`。

### 4.2 重采样（resample）

`resampleGrid(grid, factor)` 使用双线性/邻域采样，将 33×33 降采样为：

| factor | 尺寸 | 格距 | 说明 |
|---|---|---|---|
| 1 | 33×33 | 30 m | 原始 |
| 2 | 17×17 | 60 m | 四角保持，局部细节被平滑 |
| 4 | 9×9 | 120 m | 平均坡度/高程标准差下降 |
| 8 | 5×5 | 240 m | 仅保留大尺度形态 |

重采样是有损过程；上采样不能恢复原细节，“分辨率越高越好”也会带来内存/三角形数量与噪声放大问题。

### 4.3 坐标转换与单位检查

`geo_reference.js` 提供：

- `lonLatToWebMercator / webMercatorToLonLat`
- `lonLatToUTM / utmToLonLat`
- `lonLatToLocalEN / localENToLonLat`（需显式原点）
- `haversineDistanceM`
- `dmsToDecimal / decimalToDMS`
- `metersToFeet / feetToMeters`
- `validateGeoref(georef)`：要求 `crs`、`origin_lon_deg`、`origin_lat_deg`、`cell_size_m`、`vertical_datum`，非法 CRS（本阶段仅接受 `EPSG:4326`）判不合格。

`scripts/generate_teaching_data.mjs` / `src/scenes/terrain_scene.js` 中的网格数据在 Node 以局部工程米使用；需要地理定位时先明确 CRS 与原点，再使用上述转换函数，并检查单位（m vs mm vs ft）与垂直基准。

## 5. 地形分析实现（教学级）

`terrain_analysis.js`：

- **坡度/坡向（Horn 3×3）**：对 3×3 邻域使用加权差分（Horn 1981 常用形式）求 dz/dx、dz/dy，`slope = atan(hypot(dzdx, dzdy))`，`aspect = atan2(dzdx, dzdy)` 转方位角；平地 `aspect=null`；`compassClass(aspect)` 给出 N/NE/E/SE/S/SW/W/NW/flat。
- **粗糙度**：`roughnessGrid` 计算每点 3×3 邻域 max-min，输出 `mean_range_m`、`max_range_m` 等。
- **等高线**：`contourSegments(grid, interval)` 使用 marching squares，在网格单元边上线性插值生成线段，按 level 分组并检查 level 为等高距整数倍；`contour_interval <= 0` 抛错。
- **山体阴影**：`hillshadeGrid` 按方位/高度角计算 [0,1] 亮度（仅教学展示）。
- **剖面**：`profileRow / profileCol` 返回中心行/列高程序列。
- **垂直夸张**：`applyVerticalExaggeration(grid, scale)` 仅缩放 Z 字段并设置 `display_only=true`，不改变 X/Y、坡度/面积等计算值。

## 6. Blender 与 Three.js 基本流程

1. **数据准备**：生成/读取栅格 → 校验 → 清洗（记录报告）→ 统计；
2. **可选重采样与显示夸张**：仅展示层使用夸张比例（UI 标注“仅显示”）；分析用原始高程；
3. **网格化**：规则网格或 TIN（见 TERR-03）；法线按高程梯度解析生成；坐标/单位写入元数据；
4. **Blender**：`scripts/build_blender_asset.py` 读取 `assets/terrain_meshes.json`，创建 4 个 collection、16 个对象，设置米制单位；保存 `assets/TERRAIN01_stage26_library.blend` 并重开验证；
5. **Three.js**：`src/scenes/terrain.html` + `terrain_scene.js` 加载核心模块，提供 `window.TERRAIN26`：课程切换、分辨率 1/2/4/8、垂直夸张 1–3×、显示方式（高程/线框/法线/坡度/坡向）、等高线叠加、视图（轴测/俯视/南立面/东立面）；渲染结果与 `probe()` 非背景像素、glError 记录到 `validation/browser_qa_report.json`；
6. **边界声明**：页面与资产均标注 `GEOMETRY_VALIDATED（教学合成数据，非真实 DEM/GIS）`。

## 7. 必须完成的实践与对应产出

| 实践 | 实现/产出 | 验证 |
|---|---|---|
| A 带真实坐标/高程信息的教学地形数据样例 | `data/teaching_terrain.json`（33×33、30 m、EPSG:4326 锚点、单位 m、垂直基准 synthetic） | `tests/test_terrain01.mjs` DATA-01/02/08 |
| B 高程读取与转换示例 | `src/core/elevation_grid.js`、`scripts/generate_teaching_data.mjs`、`geo_reference.js` | DATA-03/04、GEO-01～06 |
| C 同一地形不同高程比例视觉差异 | `setVerticalScale`（1–3×）+ 截图 `renders/views/terrain_01_exag_2x.png` | `browser_qa_report.json` WEB-03；`applyVerticalExaggeration` DATA-07 |
| D 不同数据分辨率对地形细节影响 | `resampleGrid` 1/2/4/8 → 33/17/9/5；Three.js `setResolution` | DATA-06、WEB-02 |
| E 等高线、坡度、坡向可视化 | `terrain_analysis.js` + SVG `drawings/TERR-01_contours.svg`、`TERR-01_slope_aspect.svg` + Three.js 显示模式 | ANALYSIS-01～04、WEB-04/05 |
| F 坐标转换和单位检查程序 | `geo_reference.js` `validateGeoref` + 单位换算 | GEO-01～06 |

## 8. 常见错误与失败案例

1. **把经纬度当米**：经度 1° 在赤道约 111 km，在 24.45°N 约 101 km；直接以度做格距会导致地形尺度错误。必须投影或换算为局部米。
2. **忽略投影变形**：用 Web Mercator 量算高纬面积/坡度会失真；Web Mercator 的 `lat=90` 发散，代码抛错。
3. **混淆 DEM/DSM/DTM**：把含建筑植被的表面模型当裸地面，或把教学合成栅格标为真实 DEM。
4. **异常值阈值过严**：本阶段初版 IQR k=3 把 10 个峰顶当异常误删（共删 11 个）；改为 k=8 后只删注入的 9999 m 异常。说明异常检测阈值必须结合地形分布并保留清洗报告。
5. **nodata 当 0 参与坡度**：0 会在数据边缘制造虚假陡崖；必须先填缺/掩膜，再计算坡度或等高线。
6. **边界效应**：3×3 坡度在网格边缘不可完整计算；等高线在边界可能不闭合。
7. **垂直夸张用于计算**：将 Z 放大 2 倍仅用于展示；若用于坡度/面积/体积会得到错误结论。
8. **忽略垂直基准**：两个高程栅格若基准不同（如大地高 vs 正常高 vs 假定基准），差值不能直接比较；教学样例基准为 `synthetic_local_datum`。
9. **分辨率越高越好**：降采样会平滑峰值与坡度；但高分辨率也会放大噪声与数据量，需记录重采样方法与参数。
10. **在剖面与栅格之间直接混用**：`createGridFromProfile` 在网格节点采样分段常值剖面，阶跃边界处存在半格中心采样混叠（20 m 量级），节点重建误差为 0；跨格式使用时需记录。

## 9. 自动化测试与不能证明的边界

测试报告：`validation/terrain01_tests.json`（18/18 PASS），每条检查含 `cannot_prove`：

- 坐标转换往返：不能证明基准七参数/格网改正/测绘合规精度；
- 教学高程：不能证明真实地点地理精度；
- 坡度/等高线：只能证明 Horn/marching squares 数学一致性，不能替代真实 GIS 水文/工程验算；
- 垂直夸张：仅显示层，不能用于工程计算；
- 重采样：未用第三方 GIS 交叉验证保真度。

## 10. 后续阅读

- 地貌分类与参数化模型：[TERR-02](./TERR-02_地貌分类与参数化模型.md)
- 网格拓扑与三维表达：[TERR-03](./TERR-03_地形网格拓扑与三维表达.md)
- GAP：`GAPS/STAGE26_GAPS.md` GAP-182（合成数据非真实 DEM）、GAP-183（投影/基准有限）、GAP-184（分析算法边界）、GAP-189（未接入真实公开 DEM）、GAP-190（知识未逐条核对现行标准）。