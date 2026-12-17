# TERR-04 峡谷、悬崖与陡坡

> 阶段：Stage 27 · 课程 TERR-04  
> 模块：`experiments/TerrainFoundation02/src/core/canyon_cliff.js`（`TF27.canyonCliff`）  
> 参数源：`config/terrain_params.js` → `canyon` / `cliff`  
> 真实性等级：**GEOMETRY_VALIDATED**（教学合成参数化形态；非真实地质演化、边坡稳定或工程地质模型）

## 1. 基础概念

- **峡谷**：由河流长期下切/侵蚀形成、两侧有陡坡或崖壁、谷底相对狭窄的负地形。地形表达上关注谷底宽度、谷坡坡度、谷缘（rim）、深度、横断面形态与平面弯曲。
- **峡谷横断面**：垂直河谷走向的剖面，描述谷底、谷坡与台地的宽度和高程变化；**纵断面**：沿河谷方向的剖面，描述谷底/谷缘高程随下游的变化。
- **悬崖**：坡度极陡、接近垂直的岩壁；分为**崖顶（cliff top）**、**崖壁（cliff face）**、**崖脚（cliff foot）**。
- **陡坡**：坡度较大但仍可用高度场斜三角形表达（本课程定义为约 40°～65° 的教学陡坡）。
- **崩积坡/碎石堆（talus apron）**：崖脚下方由崩落岩块/碎石堆积形成的坡面，坡度通常介于陡崖与谷底之间。
- **高度场局限**：规则高度场一个 XY 位置只有一个 Z，无法表达悬挑、凹腔或真正垂直的双侧壁；近垂直崖壁在高度场上只能以相邻节点的陡斜弦线近似。

## 2. 结构与形态分类

| 形态 | 特征 | 本课程预设 | 教学判别规则（`validateCanyon` / `validateCliff`） |
|---|---|---|---|
| V 形峡谷 | 谷底窄、两壁较陡、坡面连续 | `v_canyon`：floor_half_width 12 m，rim_half_width 105 m，depth 115 m，plateau 130 m，exponent 1.15 | `flat_floor_fraction ∈ [0, 0.22]`，max slope ≥ 45° |
| U 形峡谷 | 谷底较宽、两侧坡面较缓（冰川/宽谷常见形态） | `u_canyon`：floor 38 m，rim 125 m，depth 105 m，plateau 125 m | `flat_floor_fraction ∈ [0.18, 0.62]` |
| 箱形峡谷 | 谷底宽阔、两侧崖壁近直立 | `box_canyon`：floor 58 m，rim 72 m，depth 120 m，plateau 135 m | `flat_floor_fraction ∈ [0.6, 1.0]` |
| 近垂直岩壁 | 顶部台地—窄崖壁—底部坡/谷 | `vertical_cliff`：top 150 m，foot 45 m，cliff_x_frac 0.52，cliff_width 4 m | max slope ≥ 75° 且 cliff_face > 0 |
| 陡坡 | 连续陡斜面 | `steep_slope`：cliff_width 88 m | 40° ≤ max slope ≤ 65° 且 cliff_top > 0 |
| 崩积坡/碎石堆 | 崖脚下缓倾碎石坡 | `talus_apron`：foot 52 m，talus_width 120 m | talus zone > 0 且 cliff_face > 0 |

分区（`classifyCliffZones`）：按相对高程与坡度划分 `cliff_top`、`cliff_face`、`cliff_foot`、`talus`、`valley`；阈值为 `top_min_frac 0.82`、`foot_max_frac 0.18`、`cliff_min_slope_deg 55`、`talus_slope_deg [20,55]`。

## 3. 关键几何原理

1. **横断面到高度场的映射**：给定沿 X 的断面函数 `z = f(x − 弯曲中心(y))`，沿 Y 方向按曲流函数平移即可形成峡谷平面弯曲；`meander_amplitude_m` 与 `meander_wavelength_m` 控制平面形态。
2. **峡谷剖面形状**：以谷底半宽 `floor_half_width_m`、谷缘半宽 `rim_half_width_m`、深度 `depth_m` 与台地高程 `plateau_z_m` 构造归一化横坐标，经 `exponent` 幂函数平滑连接谷底与台地；箱形峡谷相当于窄过渡带 + 宽平底。
3. **陡坡与崖壁的坡度**：坡度 `atan(|∇z|)`；`cliff_width_m` 越窄、高差 `top_z_m − foot_z_m` 越大，坡度越大。`vertical_cliff` 的 4 m 宽度与 105 m 高差在离散格距 8 m 下只能形成约 81° 的弦线坡，而不是严格 90°。
4. **网格三角形拉伸**：高度场规则网格在近垂直崖壁处，单个格网的相邻顶点高差接近崖高，三角形边长在空间上被拉长；`steepSlopeDiagnostics` 统计 `max_slope_deg`、`steep_triangles`（>32°）、`very_steep_triangles`（>60°）、`max_edge_aspect_ratio` 与解析法线-面法线失配数。
5. **法线与阴影断裂**：陡崖处相邻顶点法线方向突变会造成高光/阴影不连续；独立崖面网格可提供近水平法线（硬边），但需与高度场顶/脚边界精确衔接（见 TASK-B）。

## 4. 程序化生成方法

- `generateCanyon(key, opts)`：`key ∈ {v_canyon, u_canyon, box_canyon}` 或 `{type:'V'|'U'|'BOX'}`；返回 `terrain-grid-v1`（默认 49×49，cell_size_m=10，范围 480 m×480 m），`canyon_meta` 记录参数。
- `generateCliff(key, opts)`：`key ∈ {vertical_cliff, steep_slope, talus_apron}`；默认 49×41，cell_size_m=8，范围 384 m×320 m，`cliff_meta` 记录参数。
- `canyonCrossSection(grid, row)` / `canyonLongProfile(grid, col)`：提取横/纵断面数组。
- `classifyCliffZones(grid)` / `validateCanyon(grid)` / `validateCliff(grid)`：分区、形态规则与统计。
- `steepSlopeDiagnostics(grid, mesh?)`：陡坡三角形统计与高度场局限说明。
- 网格由 Stage 26 `buildRegularMesh(grid,{step:1})` 生成，保持与已有网格/Blender/Three.js 工具链一致。

### 4.1 本阶段实测概要（来自 `validation/stage27_mesh_metrics.json`）

> **坐标补充（DEM-XY-01，真实 DEM 网格）**：高度场规则网格可假定统一 `cell_size_m`；但由 EPSG:4326 经纬度转换而来的真实 DEM（TASK-A，17×17 Mount Rainier）X/Y 实际间距不等，必须采用非等距网格：`dx=190.332348 m`、`dy=276.35 m`，`x(i)=i*dx, y(j)=j*dy, z(i,j)=原始高程`，物理范围 `3045.3176 × 4421.6 m`（Y/X≈1.451934），不得用平均 `cell_size_m=233.3 m`（旧做法错误平面范围 3732.8×3732.8 m，末列/末行误差约 ±688.141216 m）。局部米制换算为等距圆柱近似，仅适用于当前教学小窗口（lat 46.83～46.87 / lon −121.78～−121.74），不是标准投影/测绘/工程坐标（GAP-183 OPEN）；法线按 `dz/dx` 与 `dz/dy` 独立计算。详见 `reports/DEM_X_Y_SPACING_INVESTIGATION.md` 与 `validation/dem_nonuniform_geometry_report.json`。

| 案例 | 网格 | 顶点/三角形 | max slope | 形态指标 |
|---|---|---|---:|---|
| v_canyon | 49×49，10 m | 2401 / 4608 | 58.967° | `flat_floor_fraction` 0.10 |
| u_canyon | 49×49，10 m | 2401 / 4608 | 63.345° | `flat_floor_fraction` 0.364 |
| box_canyon | 49×49，10 m | 2401 / 4608 | 81.415° | `flat_floor_fraction` 0.714 |
| vertical_cliff | 49×41，8 m | 2009 / 3840 | 81.336° | `cliff_face` 存在；陡坡诊断 mismatch 0、`max_edge_aspect_ratio` 1.414 |
| steep_slope | 49×41，8 m | 2009 / 3840 | 50.034° | `cliff_top` 存在 |
| talus_apron | 49×41，8 m | 2009 / 3840 | 81.155° | `talus` 存在 |

## 5. 参数说明（摘要）

| 参数 | 作用 | 默认/范围 |
|---|---|---|
| `width`, `height`, `cell_size_m` | 栅格尺寸与格距 | canyon 49×49/10 m；cliff 49×41/8 m |
| `floor_half_width_m`, `rim_half_width_m` | 谷底/谷缘半宽 | 预设见上表；必须 floor < rim |
| `depth_m`, `plateau_z_m` | 下切深度与台地高程 | 105–120 m / 125–135 m |
| `meander_amplitude_m`, `meander_wavelength_m` | 平面曲流幅度/波长 | 18–38 m / 360–480 m |
| `exponent` | 谷坡过渡曲率 | 1.0–1.15 |
| `top_z_m`, `foot_z_m`, `valley_z_m` | 崖顶/崖脚/谷底高程 | 150 / 45–52 / 15–20 m |
| `cliff_x_frac`, `cliff_width_m`, `talus_width_m` | 崖壁位置比例、崖坡宽度、崩积坡宽度 | 见各预设 |

## 6. Blender 实现方法

- 资产：`assets/TERRAIN02_stage27_library.blend` 的 collection `TERR04_Canyon_Cliff_SteepSlope`，包含 6 个对象（`TERR04_v_canyon`、`u_canyon`、`box_canyon`、`vertical_cliff`、`steep_slope`、`talus_apron`），每个对象来自 `assets/stage27_assets.json` 的网格，`from_pydata` 后 `validate`，并检查顶点/面计数、有限坐标、法线有效性、零面积、包围盒与绕序。
- 近垂直崖壁建议：Blender 中可用独立崖面网格（如 TASK-B 的 `TASKB_cliff_wall_vertical_cliff`）补足垂直面，或用 Solidify/Displace 做教学展示；不要用高度场强行拉伸出垂直悬挑。
- 材质仅使用通用展示材质；本课程不做地质岩性渲染或 UV 展开（GAP-188）。

## 7. Three.js 实现方法

- 场景：`src/scenes/terrain27.html`，API `window.TERRAIN27.setCourse('TERR-04')` + `setFeature(id)`；`setDisplayMode('elevation'|'slope'|'wireframe'|'normals')`。
- 渲染：`buildRegularMesh` 生成 position/normal/uv/index，顶点色按高程或坡度强调，`MeshStandardMaterial` 双面；相机按网格范围适配。
- 浏览器 QA：6 个案例全部渲染并通过形态校验（WEB-02），`glError=0`、非背景像素比 >0.05。

## 8. 常见错误及解决思路

1. **把箱形峡谷做得像 U 形/宽谷**：`flat_floor_fraction` 误用整幅宽度计算会把台地也算入谷底；应以谷底两侧最近台地节点计算 `rim_span`。本阶段已修正并保留 U=0.364、BOX=0.714 的判别。
2. **近垂直崖壁看起来“不够陡”**：高度场格距 8 m 时，4 m 宽度只能形成弦线坡（约 81°），这是离散采样限制，不是参数错误；需要独立崖面网格或更细局部网格。
3. **陡坡三角形被拉长/出现高光撕裂**：检查 `max_edge_aspect_ratio`、`analytic_normal_face_mismatch_triangles`；优先局部细分（TASK-B 红绿细分）或独立崖面，而不是仅调材质掩盖。
4. **高度场无法做悬挑/凹腔**：不要试图在单值高度场上叠加载荷/凹洞；需非高度场网格/布尔/体素等方案，本课程明确不覆盖。
5. **把教学形态误当真实地质**：峡谷 V/U/箱形与崖壁形态是参数化教学模板，不是侵蚀/构造演化模拟，也不含边坡稳定验算。

## 9. 适用场景与不适用场景

- **适用**：教学演示、程序化地形原型、影视/游戏背景峡谷与崖壁概念、网格拓扑/法线/细分实验、Blender↔Three.js 地形表达验证。
- **不适用**：真实地质调查、边坡稳定性/落石风险评估、工程开挖/支护设计、精确水文下切模拟、需要悬挑/洞穴/非高度场地形的场景。

## 10. 标准化知识（可供未来 Agent 调用）

- **输入规范**：预设名或参数对象；`grid` 为 `terrain-grid-v1`，`width≥3, height≥3, cell_size_m>0`，有限高程。
- **输出规范**：`terrain-grid-v1`（含 `canyon_meta`/`cliff_meta`）+ Stage 26 网格 `terrain-mesh-v1`；校验结果 `{ok, errors, metrics}`；诊断 `{max_slope_deg, steep_triangles, very_steep_triangles, max_edge_aspect_ratio, analytic_normal_face_mismatch_triangles}`。
- **API**：`generateCanyon(key, opts)`、`generateCliff(key, opts)`、`canyonCrossSection(grid,row)`、`canyonLongProfile(grid,col)`、`classifyCliffZones(grid)`、`validateCanyon(grid)`、`validateCliff(grid)`、`steepSlopeDiagnostics(grid,mesh?)`、`canyonHeight`、`cliffHeight`。
- **单元测试**：`tests/test_terr04.mjs` → `validation/terr04_tests.json`（10/10 PASS；覆盖 3 峡谷、3 悬崖/陡坡、断面、分区、诊断、非法参数负例）。
- **失败案例**：U/BOX `flat_floor_fraction` 宽度口径错误（已修）；近垂直崖壁高度场弦线限制；凸包/陡崖法线不连续风险。

## 11. 跨领域迁移

- **建筑**：基坑放坡/挡土墙/台地场地可复用“台地—陡坡—坡脚”剖面参数化与坡度分区；不可当作支护设计。
- **桥梁**：桥台/桥墩位于峡谷或陡坡时的地形背景、桥头引道放坡示意；桥位地形可用同套高程网格表达。
- **道路**：路堑/路堤边坡、垭口/峡谷选线背景与坡度统计可复用；不替代平纵横设计。
- **城市**：城市台地/下沉空间/河岸崖带的概念体量；可复用崖顶/崖壁/坡脚分区。
- **自然场景**：峡谷、瀑布崖口、山间台地等影视场景程序化原型；作为更大场景的几何基础。