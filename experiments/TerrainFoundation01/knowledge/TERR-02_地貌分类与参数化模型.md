# TERR-02 地貌学基础与地貌分类（参数化教学模型）

> Stage 26 · 性质：地貌学基础教学 + 参数化形态模型 + 自动化特征检查  
> 真实性等级：**GEOMETRY_VALIDATED**（参数化教学地貌形态；**不是**成因/演化物理模拟，不是真实地质/测绘模型）  
> 对应实现：`src/core/landforms.js`、`config/terrain_params.js`（landforms）、`assets/terrain_meshes.json`、`data/landforms_metrics.json`、`drawings/TERR-02_landform_profiles.svg`；测试 `tests/test_terrain02.mjs`  
> 关联：TERR-01（栅格高程、坡度/粗糙度指标）、TERR-03（这些地貌栅格进一步生成三角网格并检查法线/拓扑）

## 1. 学习目标

理解地貌形成机制、基本分类与形态特征，为后续地貌建模/大场景地形建立知识基础，并能：

1. 区分内营力与外营力，理解构造运动、风化、侵蚀、搬运、沉积对地貌形态的作用；
2. 区分山地、平原、丘陵、高原、盆地，以及河流、冰川、风成、喀斯特、海岸等主要地貌类型；
3. 把“地貌分类”转成可检查的三维形态特征（高差、坡度、峰数、顶部/谷底比例、宽深比等）；
4. 明确教学参数化模型与真实地貌成因模拟、真实测绘之间的边界。

> 注意：不能只靠随机噪声生成 8 个外观不同的山包就称为 8 种地貌。本阶段的 9 个模型均使用**确定性参数函数**并配套**形态特征规则**检查其关键差异（`feature_validation`）。

## 2. 地貌学基础概念

- **地貌（Landform）**：地球表面由内、外营力共同塑造的形态单元，具有特定形态、物质组成与演化过程。
- **地形（Terrain / Topography）**：地表起伏的几何形态总称；三维建模中通常以高程场/网格表达。
- **内营力（Endogenic processes）**：来自地球内部的能量与作用，包括地壳运动（隆起、沉降、褶皱、断裂）、岩浆活动、变质作用等，总体趋向增大地表起伏。
- **外营力（Exogenic processes）**：来自太阳能、重力、流水、冰川、风、波浪、生物与风化等，总体趋向削平地表起伏（夷平），但在局部通过搬运/沉积塑造堆积地貌。
- **构造运动与地貌**：区域抬升使河流下切增强，形成峡谷/阶地；断陷/沉降形成盆地；宽缓抬升区可形成高原；岩性与构造线控制山脊、河谷与海岸走向。
- **风化（Weathering）**：岩石在原地被物理/化学/生物作用破碎分解（不搬运）；产物为崩积物、风化壳。
- **侵蚀（Erosion）**：流水、冰川、风、波浪等将风化物质剥离搬运；按动力分为水力、冰川、风成、海岸侵蚀等。
- **搬运（Transportation）**：河流/冰川/风/波浪携带碎屑向下游/下游或下坡方向移动。
- **沉积（Deposition）**：搬运能力下降时堆积形成冲积扇、河漫滩、三角洲、沙丘、冰碛等。
- **地貌形成时间与演化**：地貌不是静态的，经历幼年期（高差大、V 形谷/陡坡多）→ 壮年期（起伏仍大、河谷展宽）→ 老年期（起伏小、平原化）或受构造抬升重新复活；本阶段模型仅表达某类地貌的**形态瞬间**，不进行时间演化模拟。
- **地貌形态与地质构造的关系**：背斜/向斜、断层崖、单斜山、水平岩层（方山/桌状高原）、可溶岩（喀斯特）等控制基础轮廓；模型仅用参数近似形态，不表达真实地层与构造。

## 3. 主要地貌类型与区分

### 3.1 五大基本地形

| 类型 | 主要特征 | 相对高差/坡度 | 形成机制（概要） |
|---|---|---|---|
| 山地 Mountain | 明显山峰、山脊、陡坡，起伏大 | 相对高差大、平均坡度较陡、常多峰 | 构造抬升为主，叠加河流下切与坡面侵蚀 |
| 丘陵 Hills | 顶部浑圆、坡缓、起伏较小 | 低—中等高差，坡度缓，少陡崖 | 长期风化与流水侵蚀降低、展宽山体 |
| 平原 Plain | 广阔平坦低地，起伏很小 | 高程/起伏小、坡度极低 | 河流/湖泊/海相沉积填平，或准平原化 |
| 高原 Plateau | 大范围高海拔平坦顶面 + 边缘陡坡/崖 | 顶部宽平、边缘高差大 | 大面积抬升或熔岩堆积，边缘受侵蚀切割 |
| 盆地 Basin | 四周高、中部低，封闭/半封闭 | 边缘高、中心低，盆底平缓 | 构造沉降/断陷，中部沉积充填 |

### 3.2 主要外营力地貌

| 类型 | 核心形态 | 典型形成过程 | 易混淆概念 |
|---|---|---|---|
| 河谷 River Valley | 河床 + 谷坡，可呈 V 形或宽谷；谷底有河道/河漫滩 | 流水下切侵蚀、侧蚀与堆积 | 与“峡谷”混淆：河谷范围更广，坡度可缓可陡；V 形谷是下切阶段 |
| 峡谷 Canyon/Gorge | 窄而深、谷坡陡峻、谷壁近直立 | 地壳抬升 + 河流强烈下切 | 与“冰川 U 形谷”混淆：峡谷谷底窄、V/陡壁多；U 形谷底宽平 |
| 冰川谷 Glacial Valley | 横剖面 U 形：宽平谷底 + 陡峭谷壁，可有过深槽 | 冰川刨蚀、侧蚀改造原有河谷 | 与河谷混淆：U 形宽底是冰川谷关键形态 |
| 喀斯特峰林 Karst Peak Forest | 平坦可溶岩基面上散布多个陡峭孤峰/峰丛 | 碳酸盐岩溶蚀、崩塌与残积 | 与普通丘陵混淆：峰林峰体陡、基面平；丘陵坡缓浑圆 |
| 风成地貌（沙丘/雅丹） | 沙丘垄脊/新月形、雅丹垄槽 | 风力搬运与沉积/风蚀 | 本阶段未单独建模，列入后续扩展 |
| 海岸地貌（海滩/海蚀崖） | 海滩、沙嘴、海蚀崖、潮间带 | 波浪/潮汐侵蚀与沉积 | 本阶段未建模，列入后续扩展 |

## 4. 教学分类体系（9 类）

配置唯一源：`config/terrain_params.js` → `landforms`。每类包含：`id`、`zh`、`en`、`color`、`mechanism`（形成机制说明）、`section`（剖面/结构特征）、`params`（参数化控制量）。

| id | 中文 | English | 核心形态（section） | 教学控制参数（params） | 特征规则（FEATURE_RULES） |
|---|---|---|---|---|---|
| `mountain` | 山地 | Mountain | 中—陡坡山脊剖面，多峰与连续起伏 | `base_m:480, peak1_m:340, peak2_m:300, peak3_m:190, ridge_m:85, roughness_m:22` | relief≥400 m，mean_slope≥12°，steep_fraction≥0.15，peaks≥2 |
| `hills` | 丘陵 | Hills | 浑圆波状起伏，无陡峭山脊 | `base_m:110, amp1_m:45, amp2_m:35, bump1_m:25, bump2_m:18` | 60≤relief≤420 m，2°≤mean_slope≤15°，steep_fraction<0.05 |
| `plain` | 平原 | Plain | 近水平微起伏，浅河道 | `base_m:12, tilt_x_m:4, tilt_y_m:3, wave_m:2, channel_depth_m:3` | relief≤60 m，mean_slope≤3°，flat_fraction≥0.8 |
| `plateau` | 高原 | Plateau | 顶部平坦、边缘陡降的桌状剖面 | `base_m:220, top_m:600, half_width_u:0.72, half_width_v:0.65, edge_start:0.82, edge_end:1.0` | high_fraction≥0.25，steep_fraction≥0.05，edge_mean−center<−100 m |
| `basin` | 盆地 | Basin | 四周高、中部低的盆状剖面 | `floor_m:160, rim_rise_m:460, floor_radius:0.25, rim_radius:0.95` | center−mean<−60 m，edge−center≥150 m，relief≥300 m |
| `river_valley` | 河谷 | River Valley | V 形谷：窄河床与两侧对称谷坡 | `floor_m:90, wall_rise_m:330, meander_amp:0.12, floor_halfwidth:0.16, channel_depth_m:20` | edge−center≥120 m，0.15≤floor_frac≤0.75，relief≥200 m |
| `canyon` | 峡谷 | Canyon / Gorge | 窄深谷底 + 近垂直峡壁 | `floor_m:120, wall_rise_m:380, meander_amp:0.06, floor_halfwidth:0.055, wall_width:0.045` | floor_frac≤0.35，steep_fraction≥0.12，relief≥250 m，edge_mean−min≥250 m |
| `karst_peak_forest` | 喀斯特峰林 | Karst Peak Forest | 平坦基面 + 多个孤立陡峰 | `base_m:60, peak_count:12, peak_height_min_m:280, peak_height_max_m:460, peak_radius_u:0.115` | peaks≥7，base_flat≥0.35，steep≥0.10，relief≥250 m，max_slope≥45° |
| `glacier_valley` | 冰川谷（U 形谷） | Glacial Valley | 宽平谷底 + 陡峭 U 形谷壁 | `floor_m:120, wall_rise_m:360, floor_halfwidth:0.26, wall_end:0.82, downslope_m:30` | low_floor_flat≥0.20，floor_frac≥0.35，edge−center≥120 m，relief≥200 m |

说明：

- 所有模型在 33×33 网格（30 m 格距、960 m 范围）生成，输出 `terrain-grid-v1`、`landform_id`、`source.type = synthetic_parametric_landform`、`truthfulness_level = GEOMETRY_VALIDATED`、`teaching_assumption = true`。
- 参数函数在 `src/core/landforms.js` 中显式定义（高斯峰、山脊带、正弦起伏、平台/陡崖 smoothstep、盆缘抬升、V 谷、窄峡壁、确定性峰林分布、U 形谷壁等），**不使用随机噪声**。
- `landformMetrics(grid)` 统一计算：`relief_m`、`mean_slope_deg`、`max_slope_deg`、`flat_fraction`、`steep_fraction`、`roughness_mean_m`、`peak_count`、`base_flat_fraction`、`high_fraction`、`low_floor_flat_fraction`、`center_row_floor_fraction`、`center_mean_minus_mean_m`、`edge_mean_minus_center_m`、`edge_mean_minus_min_m`、`hypsometric_integral` 等。
- `FEATURE_RULES` 是**教学形态侧写阈值**，不是地貌分类国标/学术分类标准；用于防止“随机山包冒充地貌”，其阈值均在文档与报告公开，可复现。

## 5. 地貌剖面与结构示意

- 示意图：`drawings/TERR-02_landform_profiles.svg`（中心行/列剖面序列 + 参数说明）；
- 数据：`assets/terrain_meshes.json` 中每类 `profile_center_row`、`profile_center_col`（各 33 点，等于网格中心行/列）；
- 指标：`data/landforms_metrics.json` 记录每类指标与 `feature_validation`。
- 关键剖面识别要点：
  - 山地：中心剖面多峰、高差大、坡陡；
  - 丘陵：波状起伏、峰顶浑圆、起伏中等偏低；
  - 平原：近水平，浅河道仅局部凹槽；
  - 高原：中央 wide 平顶 + 两侧陡降；
  - 盆地：两侧高、中部低，呈 U/盆形；
  - 河谷：窄谷底 + 两侧展开的 V 形谷坡；
  - 峡谷：极窄谷底 + 近直立峡壁（窄深比高）；
  - 喀斯特峰林：平基面上多个尖峰，峰间基面平坦；
  - 冰川谷：宽平谷底 + 陡峭 U 形谷壁（谷底宽度明显大于河谷/峡谷）。

## 6. 三维建模关键形态控制参数

| 目标形态 | 关键控制量 | 调整方向与副作用 |
|---|---|---|
| 山地起伏/陡度 | `base_m`、峰高 `peak*_m`、`ridge_m`、`roughness_m` | 峰高↑→relief↑、mean_slope↑；roughness 过大会制造高频噪声，降低可读性 |
| 丘陵缓坡浑圆 | `amp*_m`、`bump*_m`、`base_m` | 振幅↓→起伏小；频率高会显碎；需保持 steep_fraction 低 |
| 平原微起伏 | `base_m`、`tilt_*`、`wave_m`、`channel_depth_m` | 倾斜/波浪过大会失去平原特征；浅河道仅表意 |
| 高原顶面与边缘 | `top_m`、`half_width_u/v`、`edge_start/end` | 顶面宽度↓或 edge 区间变窄→崖更陡更窄；edge_start≥half_width 防冲突 |
| 盆地中心低/边缘高 | `floor_m`、`rim_rise_m`、`floor_radius`、`rim_radius` | rim 高度/半径决定边缘高与盆底范围；过小盆底会不明显 |
| 河谷 V 形 | `wall_rise_m`、`floor_halfwidth`、`meander_amp`、`channel_depth_m` | floor_halfwidth 越小谷越窄；meander 仅作弯曲示意，非真实河道 |
| 峡谷窄深陡壁 | `wall_rise_m`、`floor_halfwidth`、`wall_width` | floor_halfwidth 极小 + wall_width 小→窄深陡壁；过小会采样不足 |
| 喀斯特峰林 | `peak_count`、`peak_height_min/max_m`、`peak_radius_u`、`base_m` | 峰数/高度/半径决定峰数指标与基面平坦占比；半径小到接近格距会法线不连续 |
| 冰川谷 U 形 | `floor_halfwidth`、`wall_end`、`wall_rise_m`、`downslope_m` | floor_halfwidth 增大→宽平谷底；wall_end 小则谷壁更窄峻；过深槽仅教学示意 |

## 7. 建模参数说明与复现方式

1. 修改或新增地貌：在 `config/terrain_params.js` 的 `landforms` 中添加定义与参数（唯一参数源），在 `src/core/landforms.js` 中编写确定性 `shapeX(u,v,p)` 函数并加入 `SHAPES` 与 `FEATURE_RULES`；
2. 运行 `node scripts/export_terrain_assets.mjs` 重新生成 `assets/terrain_meshes.json`、`validation/mesh_metrics.json`、`data/landforms_metrics.json`；
3. 运行 `node scripts/generate_drawings.mjs` 更新剖面 SVG；
4. 运行 `node tests/test_terrain02.mjs`（分类↔资产 9↔9、特征规则 9/9、参数边界、剖面）；
5. 重新运行 Blender 资产脚本和浏览器 QA，保证 9 类地貌资产一致（`tests/run_all.mjs` 汇总）。

## 7.1 必须完成的实践与产出对应

| 任务书实践 | 本阶段产出/做法 | 验证证据 |
|---|---|---|
| A 建立自然地貌分类体系 | 9 类 `config.landforms`（山地/丘陵/平原/高原/盆地/河谷/峡谷/喀斯特峰林/冰川谷），含机制、剖面、颜色、参数 | CLS-01、CLS-02 |
| B 至少 8 种代表性地貌教学模型 | 9 种确定性参数函数 `src/core/landforms.js`，输出 33×33 网格与 2048 三角形网格 | MODEL-01、ASSET-01 |
| C 每种地貌建立形态特征说明 | `FEATURE_RULES` 与本文 §3/§4 的形态指标、取值与混淆区分 | MODEL-02、MODEL-03 |
| D 制作地貌剖面或结构示意 | `drawings/TERR-02_landform_profiles.svg` + 资产 `profile_center_row/col` | MODEL-05、DOC-04 |
| E 记录三维建模关键形态控制参数 | 本文 §6 参数表与 `config.landforms[].params` | CLS-01、MODEL-04 |
| F 建立与后续课程的关联索引 | 本文 §9 关联 TERR-01/TERR-03 与路线图方向 | DOC-03 |

## 7.2 复现方式（摘要）

`node scripts/export_terrain_assets.mjs` → `node scripts/generate_drawings.mjs` → `node tests/test_terrain02.mjs`；完整流程见 §7。

## 8. 常见错误与失败案例

1. **随机噪声山包冒充地貌**：仅改随机种子得到 8 个起伏不同的山包，无法体现高原平顶、盆地中心低、峡谷窄深、U 形谷宽底、峰林多孤峰等关键特征——本阶段用 `FEATURE_RULES` 强制检查，9/9 PASS。
2. **规则过严/过松**：初版喀斯特规则含 `high_fraction` 导致 0 通过；调整为峰数≥7、基面平坦≥0.35、陡坡≥0.10、relief≥250、max_slope≥45° 后通过。规则必须与形态目标匹配，不能为了通过随意放水（阈值与理由公开在代码和文档中）。
3. **峡谷与河谷特征重叠**：峡谷需强调“窄深 + 陡壁 + 周边高地”，仅加深谷底不够；最终采用 `center_row_floor_fraction≤0.35` + `edge_mean_minus_min≥250 m` 区分。
4. **U 形谷与 V 形谷混淆**：冰川谷必须宽平谷底 + 陡壁；用 `low_floor_flat_fraction≥0.20` 与 `center_row_floor_fraction≥0.35`（显著大于峡谷/河谷）检查。
5. **把参数化模型当真实地貌演化**：这些模型是某一形态瞬间的几何近似，不含侵蚀/沉积速率、岩性差异、时间演化或构造历史（GAP-185）。
6. **坐标/比例误读**：模型网格虽用 EPSG:4326 元数据字段，但明确 `origin_note: 仅用于局部教学坐标，不指代真实地点`；所有高程为相对参数基准，不能当真实海拔。
7. **陡峰法线不连续**：喀斯特峰林等陡峰处有 3 个三角形解析顶点法线均值与面法线点积 ≤0（Blender 报告 `winding_negative_total=3`），记录为已知限制，不声称工程级表面法线。
8. **指标未与资产绑定**：必须保证 `config.landforms` id 集合 = `assets/terrain_meshes.json` landforms id 集合 = `data/landforms_metrics.json` id 集合，测试 ASSET-01 检查通过。

## 9. 地貌类型与后续课程关联索引

| 地貌 | TERR-01 关联（分析） | TERR-03 关联（网格） | 后续课程方向（路线图 TERR） |
|---|---|---|---|
| 山地 | 坡度/坡向、等高线、粗糙度 | 规则网格/TIN、法线、LOD | 山体/山脉/山谷（山脊线、鞍部） |
| 丘陵 | 缓坡、坡度分级 | LOD 简化对缓起伏影响 | 山体组合规则、景观地形 |
| 平原 | 平坦占比、浅河道 | 低细节 LOD、大格距 | 河流/湖泊/海岸、地表材质 |
| 高原 | 高海拔平坦占比、边缘坡度 | 陡边缘法线/边界接缝 | 峡谷/悬崖/陡坡 |
| 盆地 | 中心低、边缘高指标 | 分块边界连续 | 湖泊/水系、城市盆地场景 |
| 河谷 | V 形剖面、坡度 | 河谷网格密度与接缝 | 河流/水域（GEN-WAT-01 集成） |
| 峡谷 | 陡坡占比、谷底宽度 | 近垂直陡壁法线问题 | 峡谷/悬崖/陡坡 |
| 喀斯特峰林 | 峰数、坡度、基面平坦 | 陡峰法线不连续（已知限制） | 岩石/喀斯特地貌细化 |
| 冰川谷 | 宽平谷底、U 形剖面 | 宽谷 LOD/分块 | 冰川地貌、气候/地表材质 |

## 10. 自动化检查与边界

测试报告：`validation/terrain02_tests.json`（10/10 PASS）：

- CLS-01/02：9 类分类定义完整、字段齐全、与知识文档关联；
- MODEL-01：确定性参数函数，两次生成一致、网格有效、来源标注正确；
- MODEL-02：9/9 形态特征规则通过；
- MODEL-03：跨类型对比（平原<丘陵<山地的起伏/坡度、高原平顶、盆地中心低、峡谷谷底窄于河谷、冰川谷底宽于河谷、喀斯特多峰+平基面）；
- MODEL-04：非法 id 抛错、未知 `landform_id` 校验失败、被篡改平坦网格校验失败、参数有限非负；
- MODEL-05：剖面行/列与资产中 profile 一致；
- ASSET-01/02/03：9 类↔9 资产一一对应、mesh 有效（1089v/2048t）、文档交叉引用。

**不能证明**：这些测试只证明参数函数输出满足预设教学形态侧写与资产一致；不能证明真实地貌成因/演化、分类学完备性、地质构造准确性或测绘精度（GAP-185、GAP-182、GAP-190）。