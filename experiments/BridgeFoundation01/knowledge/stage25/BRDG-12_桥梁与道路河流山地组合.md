# BRDG-12 桥梁与道路、河流、山地的组合

> Stage 25 · Bridge Foundation 03 ｜ 课程编号 BRDG-12 ｜ 场景前缀 `ENVP`（平原河流）/ `ENVV`（山谷跨越）/ `ENVU`（城市道路衔接） ｜ 真实性等级 **STRUCTURE_VALIDATED**（空间定位与几何关系已验证；地形/水文/道路均为教学近似，未做工程验算）。

## 1. 学习目标

让桥梁不再是孤立模型，而是融入完整的自然与人工环境三维场景：

- 实现道路系统（车道、路肩、标线、中央分隔带、纵坡、横坡、桥头引道、与桥面过渡）的参数化生成；
- 实现河流及水域（河道形态、河床、河岸、水面体、桥墩与水面空间关系）；
- 实现山地与地形（平原阶地、山谷、山坡、山脊、地形起伏、桥梁跨谷、隧道洞门与边坡衔接基础）；
- 实现周边环境（河岸植被、道路边坡防护、桥头地形、建筑体块、路灯、交叉道路、滨河步道）；
- 构建至少三种环境场景并验证桥梁与道路、河流、地形之间的**空间定位与组合关系**；不得用平面背景图充当环境融合；
- 提炼可复用于未来地形、城市、建筑领域的通用模块（`GEN-ROAD-01 / GEN-WAT-01 / GEN-TER-01 / GEN-CMP-01`）。

## 2. 基础概念

- **地形实体分块（terrain patch）**：每个 patch 是有厚度（`thickness_mm`）的三维实体盒体，具有 `x_min_mm / x_max_mm / top_z_mm`，相邻段 x 向连续、存在起伏（`E01` 要求 ≥3 段且非平面背景）。
- **河道—河床—河岸—水面**：河床（`riverbed`）为低于岸坡的平底；河岸（`river_bank`）为连接岸顶与河床的斜坡段；水面（`water_surface`）为半透明三维体，水位介于河床与岸顶之间（`E02`）。
- **道路横断面**：`roadCrossSection` 按车道/路肩/标线生成横向组成；`roadZAtX` 按纵坡 `road_grade` 计算中心高程；横坡 `cross_slope` 用于横断面排水表达（`E05` 检查 >0 与纵坡边界）。
- **空间衔接（interface）**：引道内端与桥面板/桥台衔接、外端落在地形上；`spatial` 摘要（`bridge_deck_level_mm / terrain_top_level_mm / water_level_mm / river_center_x_mm / bridge_total_length_mm / left_road_length_mm / right_road_length_mm / left_road_grade / right_road_grade / pier_in_water`）是环境组合的“空间对位台账”。
- **地形—结构融合检查**：`fitStructuresToTerrain(terrain, structures)` 校验基础底 ≤ 地表（嵌入/不悬空）、桥面板底 > 地表（不穿地）；水域内基础以河床顶面为参照（`E04`）。

## 3. 结构组成

| 场景 | 构件/关系 | 地形 | 河流 | 道路 | 周边环境 | 说明 |
|------|-----------|------|------|------|----------|------|
| **ENVP** 平原河流 | 219 / 125 | 9 段（含河槽中段） | 4（河床/两岸/水面） | 48（左右引道各 24） | 11（树 4/侧、建筑 3 等） | 两岸平坦地形 `top=-1500`，河槽中心 x=12000，河床宽 3200，河岸宽 1200，水位 -2600，河床 -3600；P1 墩位于水中（`pier_in_water: P1 in_water=true`） |
| **ENVV** 山谷跨越 | 301 / 190 | 17 段起伏剖面（谷底 -9600，山顶 +2000） | 4（谷底） | 48 | 17（树 5/侧、边坡防护 4、隧道洞门等） | 三跨 3×12000，谷底河中心 x=16500，水位 -8800，河床 -9600；`pile_cap_top_level_mm=-9200`、`pile_length_mm=6000`；隧道洞门 x=-15000；墩高约 6.9 m；`pier_in_water` 全部 false |
| **ENVU** 城市道路衔接 | 248 / 125 | 9 段 | 4 | 56（主线引道 + 两条横向交叉道路） | 32 图层 + 路灯 6/建筑 8/步道等（`environment` 101 构件） | 平原河道 + 两岸城市主线引道 + 交叉道路（x=-10000、34000，宽 8000）+ 街区建筑 + 路灯 + 滨河步道 + 行道树 |

三个场景都在 `bridge_environment.js` 中通过“结构（`buildBridgeStructure`）+ 桥面系（`buildDeckAccessories`）+ 环境几何（`buildEnvironmentGeometry`）”组合，并输出 `environment` 对象（`env_type / terrain / terrain_ids / river / river_ids / roads / surrounding_ids / structure_refs / spatial`）。标准/加宽哈希：ENVP `a2c21364`/`180c4c37`（219/237 构件）；ENVV `7efd2cbf`/`e009f81c`（301/320）；ENVU `f8223d27`/`3a30db12`（248/266）。

## 4. 常见类型

- **平原河流桥梁场景**（`plain_river`）：平坦阶地 + 河道 + 两岸引道 + 滨河建筑/植被；教学地形采用“左右平坦 patch + 中间河槽 patch”的近似表达（见 §6）。
- **山谷跨越桥梁场景**（`valley`）：17 段线性起伏剖面（`valley_profile_mm`），中间为谷底河道与高墩三跨桥，两端山坡衔接隧道洞门与边坡防护。
- **城市道路与桥梁衔接场景**（`urban`）：平原河道 + 主线引道 + 两条横向交叉道路 + 街区建筑体块 + 路灯 + 滨河步道。
- **其他类型（未实现）**：跨海/跨江大跨、隧道—桥梁连续线路、山区盘山公路、城市高架立体交叉等（GAP-177）。

## 5. 三维建模方法

- **地形**：`generic/terrain.js` 的 `createTerrain({segments, thickness_mm, y_half_mm})` 生成分段剖面并由 `buildTerrain` 生成 `terrain_patch` 盒体；`terrainHeightAt(terrain, x)` 为后续坡度/落位查询接口。
- **河流**：`generic/water_river.js` 的 `createRiver / buildRiver` 生成 `riverbed`（盒体）、`river_bank`（左右斜段，使用定向段或盒体，`bank_slope_width_mm`）、`water_surface`（半透明体）；`riverClearance / pierInWater` 提供净空与水中墩查询。
- **道路**：`generic/road_generator.js` 的 `createRoad` 记录 `x_from_mm / x_to_mm / z_from_mm / z_to_mm / length_mm / width_mm / grade / cross_slope`；`buildRoad` 生成 `road_base / road_lane / road_shoulder / road_marking` 等盒体；引道为左右各一段，纵坡 ±0.075（由桥面向外下降/上升）。
- **周边环境**：`bridge_environment.js` 生成树（`tree_placeholder`）、建筑（`building_block`）、路灯（`street_light_pole / street_light_fixture`）、交叉道路、隧道洞门（`tunnel_portal_wall / tunnel_portal_roof`）、边坡防护（`slope_protection`）、滨河步道（`riverside_walkway`）。
- **空间对位**：`buildEnvironment` 生成 `out.environment` 与 `out.bridge_info`（`prefix / z / supports / piers / abutments / ids`）；基础清单 `structure_refs.foundations` 排除盖梁，避免在河槽地形上被误判悬空。

## 6. 参数化设计方法

- **地形参数**：`terrain_top_level_mm / terrain_thickness_mm / terrain_y_half_mm / terrain_x_min_mm / terrain_x_max_mm / terrain_patch_count_per_side`（ENVP/ENVU：-36000～60000；ENVV：-36000～72000；ANIM：-30000～54000，patch 3）。
- **河流参数**：`river_center_x_mm / river_bed_width_mm / bank_slope_width_mm / water_level_mm / riverbed_level_mm / river_y_half_mm`。
- **山谷参数**：`valley_profile_mm`（17 段，谷底 -9600、两侧至 +2000）、`valley_floor_x_mm / tunnel_portal_x_mm / pile_cap_top_level_mm / pile_length_mm`、`abutment_ground_level_mm`。
- **道路参数**：`road_grade`（`B25.bounds.road_grade ∈ [0, 0.12]`）、`road_surface_offset_mm`、`cross_street_x_mm / cross_street_width_mm`（城市）、`cross_slope`（>0，教学值）。
- **教学近似声明**：平原/城市地形为“平坦阶地 + 中间河槽 patch（`top_z = riverbed_level - 600`）”以满足通用 `validateTerrain` 的连续性与起伏要求；这是**教学近似**，不是真实 DEM/测绘数据（GAP-177）。
- **边界校验**：`river_bed_width_mm ∈ [1000, 12000]`、`water_level_mm` 范围校验等由 `validateParams` 与 `validateRiver/validateTerrain/validateRoad` 联合完成（`tests/stage25_extra_tests.mjs` 中 `ENVP river_bed_width_mm=0`、`water_level_mm=999999` 被拒绝）。

## 7. 空间关系

- **桥—路衔接**（`E05`）：左右引道内端中心高程与桥面（0 mm）对齐，行车道宽度与桥面车道一致，纵坡/横坡在允许范围；引道外端 `x_from_mm / x_to_mm` 落在地形范围内（`E06`）。
- **桥—河**（`E02/E03`）：河床 < 水位 < 河岸顶；桥梁底面高于水面（净空），桥墩 `pier_in_water` 由 `pierInWater` 计算（ENVP P1 位于水中，ENVV 沟谷河位于墩间）。
- **桥—地形**（`E04`）：陆上基础 `z_bottom ≤ terrainHeightAt(x)`；河槽范围内基础底 ≤ 河床顶面；桥面板底 > 地形顶面（不穿地）。
- **周边环境**（`E07/E08`）：全部为三维实体（无图片/平面背景）；`street_light` 等类为 `environment/surrounding`；`wide` 变体会增加引道车道数/附属设施数量（ENVP 237、ENVV 320、ENVU 266 构件）。

## 8. 动画或交互方法

- 环境场景本身为静态；在 `ANIM`（BRDG-13）中同一套环境以分组轨道参与展示（树木/建筑随镜头环绕、桥面构件分层抬升）；`CMP` 中环境作为综合场景组成部分。
- 浏览器交互：`stage25.html` 选择 ENVP/ENVV/ENVU，可切换轴测/平面/立面/侧视、按图层显示/隐藏（如 `terrain / river / road / surrounding` 单独显隐以观察空间关系）、拆解因子（环境构件大多拆解向量为 0）。
- `probe()` 用于确认非背景像素比例（ENVP 0.3092、ENVV 0.2713、ENVU 0.3119）。

## 9. Blender 实现方法

- `tests/stage25_blender_check.py` 为 `STAGE25_ENVP / STAGE25_ENVV / STAGE25_ENVU` 建 collection（219 / 301 / 248 对象），所有地形/河流/道路/周边构件均为闭合网格（8 顶点 6 面）并写入自定义属性；几何失败 0、bbox 误差 ≤ 0.0019 mm。
- 资产 `assets/BRIDGE01_stage25_library.blend` 可直接打开查看三环境场景；材质保留透明水面色（`water_surface` 不受非结构透明上限覆盖）。
- 说明：Blender 侧未做地形曲面细分或水域渲染材质（仅几何/语义验证）。

## 10. Three.js 实现方法

- `stage25_scene.js` 将全部构件转为盒体网格（`water_surface` 使用较低透明度）；`setLayer('terrain', false)` 等可直接隐藏地形以检查桥墩—河床关系。
- `stage25_browser_qa.mjs` 对三场景验证：加载网格数=构件数、非背景像素比 > 0.01、`glError=0`、分层显隐/拆解/变体切换 PASS（`validation/stage25_browser_qa_report.json`）。
- 截图：`renders/stage25/views/ENVP_standard_overview.png`、`ENVV_standard_overview.png`、`ENVU_standard_overview.png`。

## 11. 常见错误

1. **用背景图片/平面贴图冒充环境**：`E01/E08` 要求地形 ≥3 段实体、起伏存在、环境构件全部三维实体。
2. **水面高于岸顶或低于河床**：`E02` 校验水位区间。
3. **桥墩悬空在河槽上方**：河槽内地表应参考河床顶面而非两岸阶地；`E04` 对河槽内基础用 `river.riverbed_level_mm` 检查；曾因基础清单包含盖梁导致误报，已修正为仅真实基础。
4. **引道与桥面标高/宽度不一致**：`E05` 校验中心高程、车道宽度、纵坡/横坡；`road.cross_slope` 字段读取错误曾导致误报，已修正。
5. **引道外端落在地形之外**：`E06` 使用道路 `x_from_mm/x_to_mm` 与 `terrainHeightAt` 核对；山谷隧道侧外端以 `tunnel_portal_x_mm=-15000` 为界。
6. **把教学地形近似当作真实 DEM/测绘**：平原/城市地形的河槽中段与平坦阶地均为示意。
7. **把道路纵坡/横坡参数当作设计值**：全部为教学假设（0.075 等），无排水/行车/视距验算。

## 12. 验证方法

- **模型检查**：E01–E08（`src/validation/stage25_checks.js` → `validation/stage25_model_structure_checks.json`）：ENVP/ENVV/ENVU standard/wide 全部适用项 PASS（18 次运行 444 项 applicable 全 PASS）。
- **扩展测试**：`tests/stage25_extra_tests.mjs` 的 `REGR-ENV-ENVP/ENVV/ENVU`（地形/河流/道路/周边非空、`env_type` 匹配）、`REUSE-STRUCT-ENVP-ANIM`（环境构件被动画场景复用，结构几何 0 差异，地形 patch 因场景范围不同单独说明）。
- **浏览器**：`tests/stage25_browser_qa.mjs` → `validation/stage25_browser_qa_report.json`。
- **Blender**：`tests/stage25_blender_check.py` → `validation/stage25_blender_geometry_report.json`。
- **边界**：`stage25_extra_tests.json` boundary 29 项中的 ENVP/ENVV/ENVU 参数边界项。

## 13. 可复用模块

- **通用模块**（不依赖桥梁语义，可直接用于城市/地形/自然环境）：
  - `GEN-ROAD-01` `src/core/stage25/generic/road_generator.js`：`createRoad / validateRoad / buildRoad / roadCrossSection / markingPositions / roadZAtX`。
  - `GEN-WAT-01` `src/core/stage25/generic/water_river.js`：`createRiver / validateRiver / buildRiver / riverClearance / pierInWater`。
  - `GEN-TER-01` `src/core/stage25/generic/terrain.js`：`createTerrain / validateTerrain / terrainHeightAt / terrainZRange / buildTerrain / fitStructuresToTerrain`。
  - `GEN-CMP-01` `src/core/stage25/generic/scene_composer.js`：`createComposer / composeModule / finalizeComposer`（场景组合，CMP 使用）。
- **桥梁专用 `BRDG-M12`**：`src/core/stage25/bridge_environment.js`（`buildEnvironmentGeometry / buildEnvironment / validate`），负责把通用道路/河流/地形组合为桥梁环境并补周边构件。
- 契约：每个通用模块输出 `schema` 标识（`generic-road-v1 / generic-water-river-v1 / generic-terrain-v1`），可被未来领域直接调用。

## 14. 与其他课程的关联

- **BRDG-09**：环境场景的桥面系直接由 `bridge_deck.js` 复用（ENVP/ENVU/ANIM/CMP 123 个桥面构件 bbox 与 DECK 一致；ENVV 为三跨专用变体，含 12 块桥面板/12 片纵梁）。
- **BRDG-10**：结构构件在环境中保留装配语义（支座、上下部关系）；`CMP` 将环境与装配系统组合。
- **BRDG-11**：施工演示场景中的桥墩/基础尺寸与环境一致；环境场景为建成状态。
- **BRDG-13**：`ANIM` 复用 `plain_river` 环境参数（地形范围更小，x −30000～54000、patch 3），用于“桥梁跨越地形”的空间展示。
- **BRDG-14**：`CMP` 通过 `scene_composer` 组合 `BRDG-M12-ENVIRONMENT` 模块与结构模块；M05 校验 CMP 复用 ENVP 环境 ID 体系。
- **Stage 23/24**：桥梁下部结构、支座与引道概念沿用；地形/道路/河流为本阶段新增通用能力。

## 15. 尚未解决的问题

- **地形为教学近似**：无真实 DEM/GIS/等高线、无地质分层、无河谷冲刷/水文计算；平原/城市“阶地 + 河槽 patch”为满足地形校验的近似（GAP-177）。
- **道路为直段 + 纵/横坡示意**：无平曲线/竖曲线、超高、交叉口转角、交通组织、视距与排水验算；城市交叉道路仅为垂直相交的简化体块。
- **环境类型有限**：仅平原河流、山谷、城市三类；未做跨海、隧道群、山区盘山、城市高架等（GAP-177）。
- **无环境动态**：水流、车辆、行人、天气、植被季节变化均未实现。
- **工程验证边界**：桥梁与河流/地形的空间关系验证仅几何层（不穿地、不悬空、净空为正），未做洪水冲刷、基础冲刷深度、边坡稳定或道路规范验算。