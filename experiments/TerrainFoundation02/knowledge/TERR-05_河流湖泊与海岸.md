# TERR-05 河流、湖泊与海岸

> 阶段：Stage 27 · 课程 TERR-05  
> 模块：`experiments/TerrainFoundation02/src/core/water_system.js`（`TF27.water`）  
> 参数源：`config/terrain_params.js` → `water`  
> 真实性等级：**GEOMETRY_VALIDATED**（教学形态表达；**不是**真实水文计算、汇流模拟、库容评估或工程水力分析）

## 1. 基础概念

- **河流**：沿河道流动的水体；地貌上分为源头、上游、中游、下游，河道宽度、深度、比降和弯曲程度沿程变化。
- **河谷**：河流侵蚀形成的槽形负地形，由河床（riverbed）、河岸/谷坡（bank/valley slope）与谷缘组成；河道切入河谷的程度称为**下切/切入（incision）**。
- **河网与汇流**：支流汇入干流的网络结构；本课程只做教学层面的“单河道 + 河谷形态”，不实现真实汇流演算。
- **湖泊**：陆地内部洼地积水形成的水体；关注湖盆（basin）、水位（water level）、岸线（shoreline）与容量近似。
- **水库**：人工蓄水水体，岸线与水位变化常由调度决定；本课程仅以湖泊/岸线参数化表达视觉关系，不做调度或淹没演算。
- **海岸**：海陆交界带，包括海岸线、沙滩/潮间带（beach/intertidal）、岩石海岸、海岸悬崖（coastal cliff）与海面。
- **水体可视化**：水面网格（water surface mesh）、水体材质（透明度/粗糙度/反射/折射 IOR）、水面与地形交界、流向视觉表达。

## 2. 结构与形态分类

| 对象 | 教学分类/分区 | 本课程预设 | 主要指标 |
|---|---|---|---|
| 河流 | 上游窄浅 → 下游宽深；河道 + 两岸谷坡 | 49×49，10 m 格距；water_level 22 m，depth 7 m，channel_half_width 26 m，valley_half_width 120 m，downstream_drop 28 m，曲流 amp 34 m/wavelength 380 m | 上游/下游水位 36→8 m、河道宽 37.44→66.04 m、水深 4.9→9.1 m；水面网格 98v/96t |
| 湖泊 | 湖心深、向岸变浅；岸线由水位与地形交线形成 | 49×49；water_level 42 m，radius 150 m，max_depth 24 m，rim_z 86 m，shoreline_radius_jitter 0.08 | 湖心 18 m、水位 42 m、最大水深 24 m、岸线 122 段、`capacity_proxy_m3` 850836.8；水面 49v/48t |
| 海岸 | 陆→沙滩/潮间带→海岸崖带/海面；离岸岩礁/海面分区 | 49×49；water_level 0 m，land_z 32 m，sea_z −18 m，slope_width 280 m，beach_width 80 m，cliff_band_x_frac 0.62，cliff_height 38 m | 岸线 45 段；beach_intertidal 240、coastal_cliff 20、tidal 53、sea 432；沙滩最大坡度 8.03°、崖带最大坡度 74.691°；水面 170v/288t |

水体材质预设（`water.materials`，教学参数，不是真实光学测量）：

| 预设 | base_color | roughness | metalness | transmission | opacity | normal_scale | flow_speed_m_s | ior |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| river | `#2f7fa3` | 0.18 | 0.0 | 0.35 | 0.84 | 0.35 | 1.6 | 1.333 |
| lake | `#2a7895` | 0.12 | 0.0 | 0.28 | 0.88 | 0.18 | 0.05 | 1.333 |
| coast | `#24789a` | 0.22 | 0.0 | 0.20 | 0.90 | 0.40 | 0.35 | 1.333 |

## 3. 关键几何原理

1. **河道横断面参数化**：以 `centerline_x(y)` 为河道中心（可叠加正弦曲流），在横向距离 `|x−cx|` 上构造河床（最深处 `water_level_m − depth_m`）、河岸/谷坡抬升至阳台地 `valley_z_m`；沿 Y 线性叠加 `downstream_drop_m` 形成纵向下坡，得到“上游高下游低”的河谷。
2. **河道宽度/深度变化**：`channel_half_width` 和 `depth` 可随下游距离线性插值，从而产生上游窄浅、下游宽深的视觉变化；本课程只保证几何形态一致，不计算流量守恒。
3. **河道切入与岸高关系**：检查谷底中心地形低于水位（`channel_incised`）且两岸地形高于水位一定安全余量（`banks_above_water`）；这是几何关系检查，不是淹没模拟。
4. **湖盆与岸线**：以湖心为中心构造盆状洼地（中心 `center_terrain_z_m` 低于 `water_level_m`，向外抬升至 `rim_z_m`）；岸线是地形高程等于水位处的地形网格边交点；`capacity_proxy_m3` 是所有低于水位的格网单元按 `(water_level−z)·cell_area` 累加的几何代理量，**不是真实库容**。
5. **湖泊汇入地形**：湖面圆盘网格（中心 + 48 边环）位于水位高程，湖岸地形环绕；`water_mesh.metadata.bounds` 由实际圆盘顶点计算，与 positions 一致（Blender 18/18 包裹包围盒校验通过）。
6. **海岸剖面与分区**：沿离岸方向（X）从陆侧高程 `land_z_m` 过渡到海侧 `sea_z_m`；中间构造宽 `beach_width_m` 的缓坡沙滩（目标约 4°），外侧抬升为海岸崖带或过渡到海面；按地形与水位关系划分 sea/tidal/beach_intertidal/coastal_cliff/land 等教学分区。
7. **水面网格**：河流为带状双排顶点沿中心线挤出（98v/96t）；湖泊为 48 边圆盘（49v/48t）；海岸为矩形海面平面（170v/288t）；均为水平或随水位变化的教学水面，不含波浪/流体模拟。
8. **水体材质**：使用 PBR 基础参数（Base Color/Roughness/Transmission/Opacity/IOR/Normal scale）表达水体的透明、反射与粗糙度差异；河流流向由 `flowField` 输出教学示意方向/速度参数，不做流体求解。

## 4. 程序化生成方法

- `generateRiverScene(opts)`：返回 `{schema:'terrain-water-scene-v1', scene_kind:'river', grid, centerline, water_mesh, water_level_m}`，默认 49×49、10 m 格距。
- `generateLakeScene(opts)`：返回 `grid`、`lake`（湖心/水位/岸线/容量代理）、`water_mesh`。
- `generateCoastScene(opts)`：返回 `grid`、`coast`（岸线/分区/范围）、`water_mesh`。
- `waterMaterialPreset(kind)` / `validateWaterMaterial(mat)` / `flowField(scene)`。
- 水系地形网格统一由 Stage 26 `buildRegularMesh(grid,{step:1})` 生成；未修改 Stage 26 `terrain_mesh.js`。
- 浏览器端与 Node 端共用同一 `water_system.js`（UMD 风格 `global.TF27.water`），保证测试与 Three.js 同源。

## 5. 参数说明（摘要）

| 参数 | 作用 | 默认 |
|---|---|---|
| `water_level_m` | 河流基准水位/湖面/海平面 | river 22 / lake 42 / coast 0 |
| `depth_m`, `channel_half_width_m`, `valley_half_width_m`, `valley_z_m` | 河道深度、半宽、河谷半宽、谷缘高程 | 7 / 26 / 120 / 105 |
| `meander_amplitude_m`, `meander_wavelength_m` | 河道弯曲幅度/波长 | 34 / 380 |
| `downstream_drop_m` | 上下游水位落差 | 28 |
| `radius_m`, `max_depth_m`, `rim_z_m`, `shoreline_radius_jitter` | 湖盆半径、最大水深、湖缘高程、岸线扰动 | 150 / 24 / 86 / 0.08 |
| `land_z_m`, `sea_z_m`, `slope_width_m`, `beach_width_m`, `cliff_band_x_frac`, `cliff_height_m` | 海岸陆/海高程、坡宽、沙滩宽、崖带位置/高度 | 32 / −18 / 280 / 80 / 0.62 / 38 |
| 水体材质参数 | base_color/roughness/metalness/transmission/opacity/normal_scale/flow_speed_m_s/ior | 见上表 |

## 6. Blender 实现方法

- 资产：`assets/TERRAIN02_stage27_library.blend` 的 collection `TERR05_Water_River_Lake_Coast`：河流、湖泊、海岸各 1 个地形对象 + 1 个水面对象（共 6 对象）。
- 水体材质：`TERR05_Water_river/lake/coast`，Principled BSDF 设置 Base Color/Roughness/Metallic/Transmission/IOR/Alpha，并记录 `water_kind`、`opacity` 等自定义属性；仅教学材质近似。
- 湖泊水面圆盘与地形一起通过对象/包围盒/法线/零面积/绕序检查；`winding_negative_total=0`。
- 若做视觉渲染：可将水面对象设为半透明/高光，岸线附近可叠加泡沫/湿润带（本阶段未做纹理/渲染）。

## 7. Three.js 实现方法

- 场景 `window.TERRAIN27.setCourse('TERR-05')`，`setFeature('river'|'lake'|'coast')`。
- 地形使用 Stage 26 网格 + 高程顶点色；水面使用 `water_mesh` + `MeshStandardMaterial`（颜色/透明度/粗糙度来自 `waterMaterialPreset`）；海岸水面显示时抬高 2 m 仅避免与地形共面闪烁（显示用途，资产中不抬高）。
- 浏览器 QA（WEB-03）：3 个案例均 `validation.ok=true`、mesh_count≥2、水体材质存在、非背景比 >0.05、glError=0；截图 `renders/views/stage27_04_terr05_river.png` 等 3 张。

## 8. 常见错误及解决思路

1. **把 null/缺失水体网格当有效**：`validateRiverScene`/`validateLakeScene`/`validateCoastScene` 会检查水面网格 `validateMesh`；缺失/非法 mesh 直接 ok=false，不应继续走渲染。
2. **河道没有切入地形**：检查河床最低点与水位关系；若中心地形高于水位，应下调河床参数或调整水位。
3. **湖泊岸线不闭合/水面与地形穿插**：确认湖心低于水位、`rim_z_m` 高于水位、岸线交点来自地形网格边与水位等值线；避免仅用固定圆代替岸线判断。
4. **海岸沙滩坡度统计被崖带污染**：统计沙滩坡时应限制在沙滩/潮间带区域（本阶段将统计限制在 `xFrac<0.55`，并将 `slope_width_m` 调为 280 m）；否则会把海岸崖带算入沙滩导致 max beach 74° 的误判。
5. **水体材质参数误当真实光学/水文**：`roughness/transmission/IOR/flow_speed` 是教学预设；不得据此声称真实水体光学/流速/流量验证。
6. **湖泊水面元数据包围盒与实际顶点不一致**：已按实际顶点重算 `water_mesh.metadata.bounds`；导出和 Blender 包围盒校验可发现此类错误。

## 9. 适用场景与不适用场景

- **适用**：教学演示、地形与水系几何组合、影视/游戏场景中的河道/湖面/海岸概念设计、材质参数对比、网格与接缝验证。
- **不适用**：真实水文测验/洪水淹没/汇流演算、水库调度与真实库容、河床冲刷/泥沙输运、海岸动力/潮汐模型、水质/生态模拟、工程水力学设计。

## 10. 标准化知识（可供未来 Agent 调用）

- **输入规范**：可选参数覆盖对象；栅格尺寸/格距/有限值；生成场景后应调用对应 `validate*Scene`。
- **输出规范**：`terrain-water-scene-v1` 场景对象；`grid`（`terrain-grid-v1`）；`water_mesh`（`terrain-mesh-v1`，`kind` 为 water_surface_*）；校验 `{ok, errors, metrics}`；材质 `{kind, base_color, roughness, metalness, transmission, opacity, normal_scale, flow_speed_m_s, ior}`。
- **API**：`generateRiverScene`、`validateRiverScene`、`generateLakeScene`、`validateLakeScene`、`generateCoastScene`、`validateCoastScene`、`waterMaterialPreset`、`validateWaterMaterial`、`flowField`、`coastProfile`。
- **单元测试**：`tests/test_terr05.mjs` → `validation/terr05_tests.json`（10/10 PASS；覆盖河流/湖泊/海岸参数化、校验、材质、流向、负例等）。
- **失败案例**：海岸沙滩坡度统计口径错误（已修）；湖泊水面 bounds 占位不一致（已修）；河道/湖泊/海岸均只为教学形态，不提供流量/淹没/库容真值。

## 11. 跨领域迁移

- **建筑**：场地雨水/景观水体概念布置、下沉绿地/蓄水池形态（不做真实排水计算）；水景边缘与场地高差衔接。
- **桥梁**：桥位河流形态、河岸/河床与桥墩基础背景、桥头岸坡概念；可作为桥梁环境几何参考（不替代水文/冲刷）。
- **道路**：沿河道路/滨水道路选线背景、河谷横断面与桥涵位置示意；不替代道路排水或桥涵水力设计。
- **城市**：城市河道/湖泊/滨水公园/海岸带概念规划与可视化；可复用岸线/水体材质参数与地形组合。
- **自然场景**：江河湖海地形场景程序化生成，作为生态/风光/地理科普影视场景基础。