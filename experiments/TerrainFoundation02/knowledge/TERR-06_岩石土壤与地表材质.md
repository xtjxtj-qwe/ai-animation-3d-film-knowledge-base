# TERR-06 岩石、土壤与地表材质

> 阶段：Stage 27 · 课程 TERR-06  
> 模块：`experiments/TerrainFoundation02/src/core/surface_material.js`（`TF27.surface`）  
> 参数源：`config/terrain_params.js` → `material`  
> 真实性等级：**GEOMETRY_VALIDATED**（教学材质参数与权重公式；非真实材质扫描、岩土力学、风化或地表覆盖调查）

## 1. 基础概念

- **PBR（Physically Based Rendering）基础参数**：Base Color（基础色）、Roughness（粗糙度）、Metalness（金属度）、Normal（法线强度/贴图）、Displacement（位移尺度）等；本课程用于建立可比较的地表材质参数库。
- **岩石形态**：岩层（strata，层状构造）、节理（joint，岩体中规则裂隙组）、裂隙（fracture，随机/构造破裂）、岩块与碎石（block/talus）、岩壁与裸岩（bare rock）。
- **土壤与地表**：裸土（soil）、草地（grass）、沙地/沙滩（sand）、碎石地表（gravel），以及岩石—土壤/植被之间的过渡。
- **地表材质混合**：按高程（elevation）、坡度（slope）、朝向（aspect）、高度+坡度联合（height_slope）或综合（combined）计算多种材质权重。
- **三平面投影（Triplanar Mapping）**：不依赖传统 UV，直接在世界坐标 X/Y/Z 三个平面投影纹理并按法线权重混合，避免大面积地形 UV 拉伸和 tile 接缝。
- **材质过渡与接缝控制**：同一世界坐标在不同 tile/不同索引下应产生相同权重；过渡带宽度/锐度需受控，避免突变或负权重。

## 2. 结构与形态分类

### 2.1 材质库（`material.materials`）

| 名称 | 中文 | Base Color | Roughness | Metalness | Normal Strength | Displacement (m) | UV scale (m) | Triplanar scale |
|---|---|---|---:|---:|---:|---:|---:|---:|
| rock | 岩石/裸岩 | `#7d7a72` | 0.82 | 0.0 | 0.9 | 0.12 | 8 | 0.12 |
| soil | 裸土 | `#7a5d42` | 0.94 | 0.0 | 0.45 | 0.04 | 6 | 0.16 |
| grass | 草地 | `#5e7f4a` | 0.97 | 0.0 | 0.3 | 0.03 | 5 | 0.20 |
| sand | 沙地/沙滩 | `#c9b88d` | 0.90 | 0.0 | 0.25 | 0.02 | 7 | 0.14 |
| gravel | 碎石地表 | `#8c877d` | 0.93 | 0.0 | 0.6 | 0.05 | 4 | 0.20 |

### 2.2 混合规则阈值（`material.blending`）

- `elevation_grass_max_m = 160`、`elevation_rock_min_m = 260`：低海拔偏草地、高海拔偏裸岩。
- `slope_rock_min_deg = 38`、`slope_soil_max_deg = 26`：陡坡偏岩石、缓坡偏土壤。
- `aspect_south_bonus = 0.12`：南坡（向阳坡）增加土壤/岩石权重、降低草地权重（教学假设）。
- `transition_sharpness = 3.2`：平滑过渡曲率。
- `height_slope_rock_bias = 0.35`：高度+坡度联合时岩石权重偏置。
- `gravel_slope_range_deg = [24, 42]`：碎石带坡度区间。

### 2.3 岩层、节理、裂隙（教学表达）

- `rockStructureAt(ctx)`：按世界坐标/高程/坡度给出 `strata_index`（岩层编号）、`joint_set`（节理组）、`fracture_density`（裂隙密度）、`block_size_proxy_m`（岩块尺度代理）。
- `rockStructureSummary(grid)`：统计岩层数、节理组数、平均裂隙密度、高裂隙单元数；本阶段 talus_apron 结果：4 个岩层索引、2 组节理、平均裂隙密度 0.295、高裂隙单元 82。

## 3. 关键几何原理

1. **坡度/坡向**：`slopeAspectAt(grid,i,j)` 用中心差分计算 `dz/dx`、`dz/dy`，`slope_deg = atan(hypot(dzdx,dzdy))`，`aspect_deg = atan2(-dzdx,-dzdy)`（下坡方向，0°=N，90°=E），按 45° 分箱为 N/NE/E/SE/S/SW/W/NW。
2. **权重归一**：每种模式构造若干材质分数（模糊隶属度），经平滑函数后归一化为和为 1 的非负权重；`normalizeWeights` 修正四舍五入误差时只调整最大权重，避免产生负权重。
3. **混合模式**：
   - `elevation`：按高程在草地/土壤/岩石间过渡。
   - `slope`（坡度混合）：缓坡土壤/草地、陡坡岩石，`gravel` 在 24°–42° 区间增强。
   - `aspect`：按坡向调整草地与土壤/岩石比例（南坡偏干、北坡偏湿的教学假设）。
   - `height_slope`：高程与坡度联合评分。
   - `combined`：综合高程、坡度、朝向与细小噪声/规则偏置。
4. **接缝控制**：权重函数只依赖世界坐标 `(x_m,y_m,elevation_m,slope_deg,aspect_deg)` 与参数，不依赖 tile ID 或局部 UV；`seamConsistencyCheck(mode)` 对同一世界坐标构造 3 个不同 `i,j,tile_id` 探针，比较权重最大差（本阶段所有模式 `max_delta=0`）。
5. **三平面投影**：`triplanarSample(position, normal, scale)` 取法线绝对值的幂权重归一化为 `{x,y,z}` 权重，并计算三组投影 UV `(y,z)/(x,z)/(x,y) × scale`；权重与 UV 不依赖 tile 边界；`triplanarContinuityCheck(scale)` 验证相同世界坐标重复采样一致。
6. **大面积纹理重复**：单组 UV 贴图会在辽阔地形上出现明显重复；三平面投影用世界坐标采样提供连续性基础，但仍需多尺度噪声/细节纹理/着色器混合来控制重复感（本阶段只验证权重与 UV 数学连续性）。

## 4. 程序化生成方法

- `materialWeightsAt(ctx, mode)`：单点权重计算（ctx 含 `elevation_m, slope_deg, aspect_deg, z_min_m, z_max_m` 等）。
- `classifySurface(grid, mode)`：对整幅网格逐点计算权重与主导材质（`counts`、`samples`）。
- `materialBlendReport(grid, mode)`：权重和误差、相邻顶点最大权重变化、负权重检查、过渡评估。
- `triplanarSample` / `triplanarContinuityCheck`：三平面权重/UV/连续性。
- `pbrParameters(name)`：输出 Three.js（MeshStandardMaterial 参数）与 Blender（Principled BSDF 参数）映射。
- `validateMaterialLibrary()`：校验 5 种材质字段完整/合法性。
- `rockStructureAt` / `rockStructureSummary`：岩层/节理/裂隙教学参数。

### 4.1 本阶段实测概要（来自 `validation/stage27_mesh_metrics.json`）

- 验证网格：`talus_apron`（49×41，8 m，2009 顶点/3840 三角形）。
- `combined`：主导材质 counts grass 1927 / rock 82；最大邻接权重差 `max_delta` 0.812（≤0.9，`neighbor_transition_ok=true`）。
- `height_slope`：最大邻接权重差 0.8386（≤0.9）。
- `slope`：离散陡崖处阶跃达 1.0（`neighbor_transition_ok=false`），报告 `ok` 仍为 true（仅表示有限值/权重和/非负），属几何阶跃，不是权重公式错误。
- 接缝一致性：5 种模式 `max_delta=0`；三平面权重和=1；`weight_sum_max_error=0`；`validation_ok=true`。
- 岩层/节理/裂隙：4 层、2 组节理、平均裂隙密度 0.295、高裂隙单元 82。

## 5. 参数说明

| 参数 | 含义 | 说明 |
|---|---|---|
| `base_color` | PBR 基础色 | 十六进制颜色，仅教学外观 |
| `roughness` | 粗糙度 0–1 | 越高越不反光；岩石/土壤/草地/沙地/碎石均高粗糙度 |
| `metalness` | 金属度 0–1 | 非金属地表均为 0 |
| `normal_strength` | 法线强度 | 岩石 0.9、碎石 0.6、土壤 0.45、草地 0.3、沙地 0.25 |
| `displacement_scale_m` | 位移尺度（米） | 教学量级，不代表真实微地形 |
| `uv_scale_m` | UV 尺度（米） | 世界空间下每个纹理周期对应米数 |
| `triplanar_scale` | 三平面缩放 | 用于 `triplanarSample` 的投影 UV 尺度 |
| 混合阈值 | 上述 blending 字段 | 阈值仅教学侧写，非国标/实测 |

## 6. Blender 实现方法

- 资产：`assets/TERRAIN02_stage27_library.blend` 的 collection `TERR06_Surface_Materials`，基础对象 `TERR06_talus_apron_material_base`；5 个 PBR 材质 `TERR06_PBR_rock/soil/grass/sand/gravel` 以 fake user 保留。
- 每个 PBR 材质节点图：`ShaderNodeTexCoord`（Generated）→ `ShaderNodeMapping`（Scale = 1/uv_scale_m）→ `ShaderNodeTexNoise` + `ShaderNodeTexVoronoi` → `ShaderNodeBump`（Strength = normal_strength，Distance = displacement_scale_m）→ `Principled BSDF` Normal；Base Color/Roughness/Metallic 直接写入 BSDF。
- 这是“程序化三平面教学近似”，不是真正的世界坐标三平面投影着色器；材质自定义属性记录 `pbr_base_color`、`pbr_roughness`、`pbr_normal_strength`、`pbr_uv_scale_m`。Blender 报告校验 10 个材质全部含 Principled BSDF（5 个 PBR 材质均含 Mapping/Noise/Voronoi/Bump/TexCoord 节点）。
- 未展开 UV、未烘焙贴图、未渲染成片（GAP-188）。

## 7. Three.js 实现方法

- 场景 `window.TERRAIN27.setCourse('TERR-06')`，`setFeature('combined'|'height_slope'|'triplanar')`。
- `combined` / `height_slope`：用 `classifySurface` 的逐点权重把 5 种材质 Base Color 线性混合为顶点色，`MeshStandardMaterial` 显示；`triplanar`：用 `triplanarSample` 的 x/y/z 权重着色演示（红/绿/蓝分量）并显示三平面权重连续性。
- 浏览器 QA（WEB-04）：3 个案例均渲染、`validation.ok=true`、非背景比 >0.05、glError=0；截图 `renders/views/stage27_07_terr06_combined.png`。
- 材质参数与 `validation/stage27_mesh_metrics.json` 的 `courses.terr06.materials` 同源。

## 8. 常见错误及解决思路

1. **归一化产生负权重**：早期实现把四舍五入余量加到最小权重，出现 `grass: -0.0001`；修正为只调整最大权重后无负权重（T6-06 检查）。
2. **陡崖处相邻权重突变被误判为公式错误**：`slope` 模式在离散近垂直崖壁的相邻节点坡度可从 0° 跳到 80°，权重变化约 1.0 属几何阶跃；报告将 `ok`（有限值/权重和/非负）与 `neighbor_transition_ok`（≤0.9 平滑过渡）分开；真正接缝一致性由 `seamConsistencyCheck` 验证 `max_delta=0`。
3. **把二值分类当作平滑过渡**：直接阈值切换会导致明显色块边界；应使用平滑/模糊隶属度过渡并控制 `transition_sharpness`。
4. **UV 拉伸/重复**：大范围地形用固定 UV 会导致崖壁拉伸和纹理重复；三平面投影按世界坐标三轴投影可缓解，但仍需多尺度纹理/随机旋转/宏观变化（未在本阶段着色器实现）。
5. **Blender 与 Three.js 外观不一致**：Blender Noise/Voronoi/Bump 节点与 Three.js 顶点色/无贴图显示只是近似一致；法线贴图方向、色彩空间（sRGB/Linear）、粗糙度/位移强度需分别校准，不能仅凭截图判断等价。
6. **把岩层/节理参数当真实地质数据**：`strata_index`/`joint_set`/`fracture_density` 为程序化教学表达，不是实测产状或岩体质量分级。

## 9. 适用场景与不适用场景

- **适用**：地形材质分层与混合算法教学、程序化纹理/三平面权重验证、Blender/Three.js 材质参数映射演示、场景概念材质调色。
- **不适用**：真实地质/土壤调查、岩土力学/风化/边坡稳定分析、精确光谱/材质扫描匹配、工程级纹理烘焙与 PBR 资产制作、需要真实位移/置换网格的成品渲染。

## 10. 标准化知识（可供未来 Agent 调用）

- **输入规范**：网格 `terrain-grid-v1`（有限高程、width/height/cell_size_m 一致）；`materialWeightsAt` 需要 `{elevation_m, slope_deg, aspect_deg, z_min_m, z_max_m}`；模式必须属于 5 种之一。
- **输出规范**：权重对象 `{rock, soil, grass, sand, gravel}`（非负、和≈1、4 位小数）；`classifySurface` 输出 `{counts, samples}`；`materialBlendReport` 输出 `{ok, neighbor_transition_ok, weight_sum_max_error, max_neighbor_weight_delta, counts}`；`triplanarSample` 输出 `{weights, dominant, uvs}`。
- **API**：`materialWeightsAt`、`classifySurface`、`materialBlendReport`、`seamConsistencyCheck`、`triplanarSample`、`triplanarContinuityCheck`、`rockStructureAt`、`rockStructureSummary`、`pbrParameters`、`validateMaterialLibrary`、`normalizeWeights`、`dominantOf`、`slopeAspectAt`。
- **单元测试**：`tests/test_terr06.mjs` → `validation/terr06_tests.json`（10/10 PASS；覆盖材质库、5 模式、坡度/高程/朝向混合、联合混合、接缝、三平面、岩层节理、负例）。
- **失败案例**：负权重归一化漏洞（已修）；slope 模式离散陡崖权重阶跃被误当失败（已拆分报告字段）；Blender 节点仅教学近似。

## 11. 跨领域迁移

- **建筑**：屋面/墙面/铺装材质混合、立面污渍/风化过渡、室内外地面材质分区；三平面/世界坐标映射可用于大尺度建筑表皮概念。
- **桥梁**：混凝土/钢/沥青/涂装材质 PBR 参数与高程/坡度/朝向混合（如桥面/护栏/墩台）；结构表面风化/水渍的教学近似。
- **道路**：路基边坡、挖填方、路肩/路面过渡材质；按坡度/高程混合裸土/碎石/植被，作为道路环境可视化基础。
- **城市**：城市地形/绿地/裸土/硬质铺装概念材质分区；大范围地表纹理重复控制与材质参数标准化。
- **自然场景**：岩石/土壤/草地/沙地/碎石地表程序化材质体系，可直接迁移到山地、河谷、海岸和其他自然景观概念设计。