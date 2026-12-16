# TERR-03 地形网格、拓扑与三维表达

> Stage 26 · 性质：地形网格技术教学 + 可运行网格库 + 资产/性能/QA 证据  
> 真实性等级：**GEOMETRY_VALIDATED**（教学高程栅格 → 三角网格；非真实工程/测绘验证）  
> 对应实现：`src/core/terrain_mesh.js`、`scripts/export_terrain_assets.mjs`、`scripts/build_blender_asset.py`、`src/scenes/terrain_scene.js`；测试 `tests/test_terrain03.mjs`  
> 关联：TERR-01（高程栅格、清洗、双线性查询）、TERR-02（9 类地貌栅格同样经本模块网格化）

## 1. 学习目标

掌握地形从高程数据到三维网格的基本构建方式，理解后续大范围地形系统的技术基础：

1. 高程栅格 → 规则网格 / 不规则三角网（TIN）的转换；
2. 顶点、边、面、法线与网格拓扑连续性；
3. 地形边缘与接缝处理；
4. 网格密度对细节/质量/数据量影响，LOD 基础；
5. 地形分块与分区组织；
6. 法线与地表光照表现、UV 与材质映射基础；
7. Blender 与 Three.js 间资产转换与性能/内存记录。

## 2. 高程栅格到三角网格

输入：TERR-01 清洗后的 33×33 高程栅格 `terrain-grid-v1`（`cell_size_m=30 m`，覆盖 960 m × 960 m）。  
坐标：顶点 `(x, y, z) = (i·cell, j·cell, elevation(j,i)·height_scale)`，Z 向上；默认 `height_scale=1`。

### 2.1 规则网格（Regular Grid）

- 顶点：采样索引 `iIdx = 0, step, ..., W-1`，`jIdx = 0, step, ..., H-1`；
- 三角剖分：每单元两三角形 `(v00, v10, v11)` 与 `(v00, v11, v01)`（逆时针/朝上绕序）；
- 规模（step=1）：`33×33=1089` 顶点，`32×32×2=2048` 三角形，边界边 `4×32=128`；
- 密度：step=1/2/4 → 1089v/2048t、289v/512t、81v/128t。

### 2.2 不规则三角网（TIN，Delaunay）

- `buildTINMesh(grid, { sampleStep / step })` 对采样点做 **Bowyer–Watson** Delaunay 三角剖分（教学实现）；
- 与规则网格使用同组 1089 点（step=1）→ 同为 1089v/2048t，但三角形状/对角线方向不同；边界边同为 128；
- 适合后续表达断裂线/河道约束与不规则采样（当前未实现约束 Delaunay，见 GAP-186）；
- 性能提示：Bowyer–Watson 约 O(n²) 最坏情形，本机 1089 点实测 200.417 ms（`validation/mesh_metrics.json` `timings.tin_step1_ms`）；大点集需空间索引/分治或约束三角剖分（记录于 GAP-186）。

## 3. 网格拓扑与质量

`validateMesh(mesh)` 输出：`vertices`、`triangles`、`index_out_of_range`、`degenerate_triangles`、`duplicate_triangles`、`normal_invalid`、`boundary_edges`、`non_manifold_edges`、`area_m2`、`min_z_m`、`max_z_m`、`bounds_m`、`estimated_memory_bytes`。

检查项及负例：

| 检查 | 规则 | 负例（测试） |
|---|---|---|
| 顶点/索引合法性 | 所有 `indices` 为整数且 `0 ≤ idx < vertex_count`；位置有限 | `indices[0]=99999` → `index_out_of_range` |
| 退化/重复三角形 | 面积 ≤1e-12 记退化；同 3 顶点集合记重复 | NaN 顶点 → `position_non_finite` + 退化 |
| 法线 | 所有法线有限、单位长度（±1e-3）、nz>0 | 缺失/非单位 → `normal_invalid` |
| 边界/非流形 | 边界边应为网格外周边；非流形边=0 | 统计验证 |
| 面积/包围盒 | 与解析范围一致（面积约 1.068×10⁶ m²；bounds [0,0,18.34]–[960,960,378.72]） | 见 `mesh_metrics.json` |
| 估算内存 | 按相关数组字节估算（step1 约 94 KB） | 仅数组粗估，不含 GPU/引擎开销 |

### 3.1 法线

- 采用高程栅格梯度解析法线（`normalAtGrid`），边界使用单侧差分；法线朝上；
- 优势：相邻分块在接缝处可得到**一致法线**（不依赖各块局部三角形平均）；
- 限制：在喀斯特峰林等极陡尖峰处，解析法线与三角形面法线可能不连续：Blender 检查发现 3 个三角形（该对象 2048 面的 0.15%）解析顶点法线均值与面法线点积 ≤0（`winding_negative_total=3`），已在 GAP-186/失败案例中记录；若要平滑着色/无裂缝高光，需要法线滤波或统一间接法线（后续扩展）。

### 3.2 边界与接缝

- 网格外边界：顶点数 128、边界边 128（规则网格与 TIN 一致）；
- 分块接缝：2×2 分块在 X 向/ Y 向相邻块共享整条边上的顶点（17 顶点/条），逐点检查位置差与法线各分量差；
- 容差：位置 `tolerance_m = 1e-5` m；法线 `normal_tolerance_component = 1e-4`（单位法线逐分量最大绝对差；`normal_tolerance_rule` 写入报告）；X/Y 两方向接缝均要求位置与法线同时满足容差，任一超差即 `ok=false`；
- 当前结果：4 条接缝全部匹配，`max_position_diff_m = 0`、`max_normal_component_diff = 0`；
- 负例：① 把 `T1_0` 接缝顶点 Z 抬高 5 m 后，`tileSeamReport` 判定 `ok=false`；② 仅篡改 `T0_1` 左边界（X 接缝）顶点法线或 `T1_0` 下边界（Y 接缝）顶点法线，位置差保持 0，但对应接缝 `ok=false` 且 `seam.ok=false`、`max_normal_component_diff > 1e-4`（MESH-10）；
- 分块 `metadata.bounds` 的 X/Y/Z 三轴均按该块实际 `positions` 极值计算，Z 考虑 `heightScale`；非零高程、负高程与垂直夸张场景均校验与 positions 一致（MESH-11）。

## 4. LOD 基础与分块组织

### 4.1 LOD

配置在 `config/terrain_params.js`：

| level | step | 网格尺寸 | 顶点 | 三角形 | 选择阈值 max_dist_m |
|---|---|---|---|---|---|
| 0 | 1 | 33×33 | 1089 | 2048 | ≤400 m |
| 1 | 2 | 17×17 | 289 | 512 | ≤900 m |
| 2 | 4 | 9×9 | 81 | 128 | >900 m |

`selectLOD(distanceM)` 依据距离返回 LOD 级别；`buildLODMesh(grid, level)` 按级别生成对应网格；LOD1 与 step=2 规则网格位置序列完全一致，LOD2 与 step=4 一致（见测试 MESH-06）。

注意：本阶段仅做 LOD 切换演示与计数/视觉检查，未实现跨 LOD 接缝消除、屏幕误差度量或流式加载（GAP-186）。

### 4.2 分块（Tiling）

- `buildTiles(grid, { tilesX: 2, tilesY: 2, step: 1 })`：按行列边界 `colBound/rowBound` 切分，每块包含共享边界顶点（不删缝，便于接缝校验）；
- 2×2 结果：`T0_0/T0_1/T1_0/T1_1`，每块 17×17=289 顶点、512 三角形；四块总顶点 1156（含重复接缝顶点）、总三角形 2048；覆盖全域 [0,960]²；
- 生产级大范围地形通常需要：块索引/四叉树/流式加载、原点偏移（floating origin）避免浮点抖动、跨块 LOD 裙边或约束三角剖分——均未实现，记录为 GAP-186。

## 5. 地形 UV、材质与光照基础

- 当前规则网格/TIN/分块均生成 `uvs`：`u = x / maxX`，`v = y / maxY`（归一化到 0–1）；仅作坐标式 UV，未做多材质混合、贴图/法线贴图/细节纹理防拉伸；
- Three.js 展示使用顶点高程设色（绿→黄→棕→白灰）、坡度/坡向/法线/线框显示模式；高程设色是教学可视化，不是 PBR 材质；
- 光照：Three.js 使用环境光 + 方向光；几何法线提供基础明暗，未做阴影贴图/环境遮蔽；
- 地表纹理混合（按坡度/高度/噪声混合多材质）列入后续“岩石、土壤与地表材质”课程（GAP-186、路线图）。

## 6. Blender 与 Three.js 资产转换

### 6.1 数据流

```
terrain_params.js + teaching_data.js
  → elevation_grid.cleanGrid → terrain_analysis.slopeAspect/contours
  → terrain_mesh.buildRegularMesh / buildTINMesh / buildLODMesh / buildTiles
  → scripts/export_terrain_assets.mjs → assets/terrain_meshes.json
       ├─ scripts/build_blender_asset.py → assets/TERRAIN01_stage26_library.blend
       │      └─ validation/blender_geometry_report.json
       └─ src/scenes/terrain.html + terrain_scene.js → Three.js 运行
              └─ validation/browser_qa_report.json + renders/views/*.png
```

### 6.2 Blender 资产

`scripts/build_blender_asset.py`（Blender 4.5 LTS 后台）读取 `assets/terrain_meshes.json`：

- 单位：`METRIC`、`scale_length=1.0`、`length_unit=METERS`；坐标 X 东 / Y 北 / Z 高程（m）；场景自定义属性记录分支、基线、真实性、数据来源与垂直夸张政策；
- 4 个 collection：`TERRAIN_STAGE26_LIBRARY`、`TERR01_Teaching_Data`（规则网格 + LOD1 + LOD2）、`TERR02_Landforms_9`（9 地貌）、`TERR03_Tiles_2x2`（4 块）；
- 共 **16 个对象 / 12416 顶点 / 23168 三角形**（1×1089 + 289 + 81 + 4×289 + 9×1089 顶点；1×2048 + 512 + 128 + 4×512 + 9×2048 三角形）；
- 所有对象计数/位置/面法线有效/零退化面/边界与资产元数据一致（X/Y/Z 三轴 bounds 均与资产元数据一致，tile 的 Z 已按实际顶点高程与 heightScale 计算）；`reopen_verified = true`（保存后 `open_mainfile` 重开，对象与集合一致）；
- 已知限制：陡峰 3 个三角形法线方向不连续（见 §3.1）；无 UV 展开（有 uvs 属性但未保存到 Blender UV layer）、无材质节点导入、无动画。

### 6.3 Three.js 场景

`src/scenes/terrain.html` 引入共享 `three.min.js`（复用 Stage 17 资产，不升级版本）与核心 JS；`terrain_scene.js` 暴露 `window.TERRAIN26`：

- `setCourse('TERR-01'|'TERR-02'|'TERR-03')`
- `setLandform(id)`（9 类）
- `setResolution(1|2|4|8)`、`setVerticalScale(1..3)`
- `setDisplayMode('elevation'|'wireframe'|'normals'|'slope'|'aspect')`
- `setContours(bool)`、`setWireframe(bool)`
- `setTerrainMeshMode('regular'|'tin'|'lod'|'tiles')`、`setLodLevel(0|1|2)`、`setView('iso'|'top'|'front'|'side')`
- `getInfo()`、`probe()`（readPixels 非背景像素比例、glError、meshCount、triangles、calls）

`tests/test_browser_qa.mjs` 在 headless Chrome（SwiftShader）验证：页面加载、9 地貌逐一、分辨率 1/2/4/8（1089/289/81/25 顶点）、夸张 2× 线性放大、5 种显示模式、等高线 359 段、regular/TIN/LOD/tiles 模式、LOD 0/1/2、4 视图、7 项非法参数抛错、0 页面异常、9 张截图。  
**边界**：headless SwiftShader 单机通过只证明当前环境可加载渲染；不证明跨 GPU/移动端兼容、视觉成片质量、帧率稳定性。

## 7. 性能与内存指标

来自 `validation/mesh_metrics.json`（Node v22，单机计时，仅作回归基线）。下表逐项采用该报告顶层 `timings.*` 的精确值：

| 项 | 构建耗时 (ms) | 顶点 | 三角形 |
|---|---:|---:|---:|
| regular step1 | 3.89 | 1089 | 2048 |
| regular step2 | 1.039 | 289 | 512 |
| regular step4 | 0.26 | 81 | 128 |
| TIN step1 | 200.417 | 1089 | 2048 |
| TIN step2 | 28.836 | 289 | 512 |
| LOD0 | 1.746 | 1089 | 2048 |
| LOD1 | 0.456 | 289 | 512 |
| LOD2 | 0.194 | 81 | 128 |
| 2×2 tiles | 3.002 | 4×289（总计 1156） | 4×512（总计 2048） |

九种地貌网格构建耗时（同一 `timings.landform_*_mesh_ms`；每种均为 1089 顶点 / 2048 三角形）：

| 地貌 | 构建耗时 (ms) | 顶点 | 三角形 |
|---|---:|---:|---:|
| mountain（山地） | 2.008 | 1089 | 2048 |
| hills（丘陵） | 1.953 | 1089 | 2048 |
| plain（平原） | 1.977 | 1089 | 2048 |
| plateau（高原） | 1.412 | 1089 | 2048 |
| basin（盆地） | 1.116 | 1089 | 2048 |
| river_valley（河谷） | 0.421 | 1089 | 2048 |
| canyon（峡谷） | 0.801 | 1089 | 2048 |
| karst_peak_forest（喀斯特峰林） | 0.259 | 1089 | 2048 |
| glacier_valley（冰川谷） | 0.716 | 1089 | 2048 |

- 计时口径：本表使用 `mesh_metrics.json` 顶层 `timings.*`（`timed()` 包装耗时）；同文件 `lod[].build_ms`、`tiles.build_ms`、`landforms[].build_ms` 是函数内部计时（如 LOD0 1.5572 ms、2×2 tiles 2.3716 ms），属另一口径，不与本表混用；
- 资产 `assets/terrain_meshes.json` 1,243,897 字节（约 1.24 MB，JSON 文本，含全部网格/数据），`mesh_metrics.json` 记录其 SHA256 `df651134697e1dadd2ccef4c986d67de86ed36e2eb0db799910675bd1f375516`；
- 估算 GPU/顶点数据内存：regular step1 94,272 字节（约 94 KB；positions/normals/uvs/indices 原始数组），LOD1 24,640 字节、LOD2 6,720 字节；实际 GPU 上传、材质/着色器开销未测；
- 大数据性能/流式加载/内存峰值/GPGPU/WebGL 兼容性未验证（GAP-186）。

## 8. 必须完成的实践与产出对应

| 实践 | 产出/实现 | 验证 |
|---|---|---|
| A 同一高程生成规则网格和三角网 | `buildRegularMesh`、`buildTINMesh`（Bowyer–Watson） | test_terrain03 MESH-01/02 |
| B 不同网格密度质量对比 | step 1/2/4 + LOD 0/1/2 | MESH-01、MESH-06 |
| C 至少一种地形 LOD 演示 | `selectLOD`、`buildLODMesh`、Three.js `setLodLevel` | MESH-06、WEB-08 |
| D 地形分块/分区组织示例 | `buildTiles(2×2)`、`TERR03_Tile_*` | MESH-07、Blender 4 tiles |
| E 相邻块边界连续性验证 | `tileSeamReport`（4 接缝；负例扰动） | MESH-07 |
| F Blender↔Three.js 转换流程 | `.blend` 资产 + Three.js 场景 + 两份报告 | MESH-08、MESH-09 |
| G 网格/顶点/面/加载时间指标 | `validation/mesh_metrics.json` | PERF-01 |
| H 线框、法线、材质展示 | Three.js display modes、`drawings/TERR-03_lod_wireframes.svg`、截图 | WEB-04、WEB-07/08 |

## 9. 常见错误与失败案例（已知限制）

1. **TIN 选项名不一致**：初版 `buildTINMesh` 只接受 `sampleStep`，外部按规则网格习惯传 `step` 时会静默按 step=1 生成 1089v（测试捕获），已兼容 `step` 别名（默认仍 `sampleStep=1`）。
2. **陡峰解析法线不连续（最终审核已调查定性）**：`karst_peak_forest` 的 3/2048 个三角形（polygon 0-based 361/1135/1686）面法线与三个解析顶点法线均值点积 ≤0（最小 -0.1078）。逐三角形核查表明三者 XY 有向面积均为 +450 m²、面法线 nz 分别为 0.5861/0.1581/0.5639（均 >0），索引顺序全部符合“从 +Z 俯视逆时针朝上”约定，**不是 winding/索引顺序错误**；根因是陡峰处网格中心差分得到的解析顶点法线彼此方向相反、与局部面法线严重不一致，属于法线连续性限制。未翻转任何三角形；详见 `validation/karst_normal_anomaly_report.json` 与 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`。若用于高光/法线贴图，需面积/角度加权法线或峰顶拆分法线（GAP-186 保持 OPEN）。
3. **分块元数据 Z 为占位 0（独立审核后已修复）**：初版 tile 元数据 bounds 的 Z 为占位 0，Blender 校验曾只比较 XY；独立审核修正 TASK-02 后按每块实际顶点高程（含 heightScale）计算 minZ/maxZ，Blender 恢复三轴比较并与 positions 一致；MESH-11 覆盖非零/负高程/垂直夸张。历史记录保留，相关缺口仍未关闭部分见 GAP-186。
4. **法线检测阈值过严**：最初要求所有三角形面法线与顶点法线点积>0，导致 karst 对象失败；最终按“有效法线 + 面积非零 + ≥99% 绕序一致”且把 3 个异常三角形如实记录为限制，而不是修改资产伪装通过。
5. **剖面转换采样混叠**：GEN-TER-02 剖面→栅格在节点采样阶跃剖面，半格中心存在一格高差混叠；grid→profile 节点误差为 0，已在回归测试中记录。
6. **浏览器页面等待条件**：复用的 Stage 25 harness `waitReady` 只检查 `window.BRIDGE`，本阶段页面用 `window.TERRAIN26.ready`，QA 脚本改为轮询本阶段 API。
7. **Blender 法线/材质仅为几何检查**：未验证 UV 贴图、PBR 材质、动画关键帧、渲染输出。
8. **单机性能不可外推**：TIN 构建耗时 200.417 ms 仅针对 1089 点（`validation/mesh_metrics.json` `timings.tin_step1_ms`），不能代表百万级点云的浏览器/GPU 表现。
9. **接缝法线漏检（独立审核后已修复）**：初版 `tileSeamReport` 虽计算 `max_normal_component_diff`，但 `seamOk` 只判位置差；修正后定义法线分量容差 `1e-4`，X/Y 接缝同时检查位置与法线，MESH-10 的 X/Y 法线篡改负例均检出 `ok=false`。
10. **GEN-TER-02 适配器缺失值转 0（独立审核后已修复）**：初版 `profileTerrainFromGridRow` 对目标行 `null` 直接 `*1000` 得 0，且 `createGridFromProfile` 忽略 profile 校验失败；修正后显式拒绝非法剖面、非法行号/网格形状/数据长度与目标行 `null`/`NaN`/`Infinity`，G2-06/07/08 覆盖。
11. **网格入口未拦截 nodata/非法参数（独立审核后已修复）**：`buildRegularMesh`/`buildTINMesh`/`buildTiles`/`normalAtGrid` 明确拒绝 `null`/`NaN`/`Infinity` 高程与非法 step、heightScale、tilesX/tilesY，MESH-12 覆盖。

## 10. 测试报告与边界

`validation/terrain03_tests.json`（14/14 PASS）：

- MESH-01 规则网格密度与质量（1089/289/81 顶点；边界 128；无越界/退化/重复）；
- MESH-02 TIN 有效性（1089v/2048t，step2 289v/512t）；
- MESH-03 索引负例（越界/NaN）；
- MESH-04 法线单位长度/向上/有限；
- MESH-05 边界顶点数（128）；
- MESH-06 LOD 选择阈值与三档网格；
- MESH-07 分块 4 块、接缝 0 差、扰动负例；
- MESH-10 接缝法线容差（1e-4）与 X/Y 方向法线篡改负例（位置差为 0 仍判 fail）；
- MESH-11 分块 Z 轴包围盒（非零高程、负高程 3×3 网格、heightScale=2/1.5 与 positions 三轴一致）；
- MESH-12 网格入口边界与非法参数负例（nodata 邻域、null/NaN/Infinity、非法 step/heightScale/tilesX/tilesY）；
- MESH-08 Blender 报告（16 对象、12416v/23168t、reopen、3 个法线异常记录）；
- MESH-09 Three.js QA 与 Blender/资产一致性；
- PERF-01 性能指标与资产 SHA；
- ASSET-04 资产结构完整性和可读性。

每条测试的 `cannot_prove` 说明其不能证明：Delaunay 约束/大规模性能、跨 GPU 兼容、生产级地形引擎能力、真实 DEM 几何精度或工程验算。对应 GAP-186、GAP-188 保持 OPEN。