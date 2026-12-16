# TERR-03 课程导读 · 地形网格、拓扑与三维表达

> Stage 26 · 分支 `learning/terrain-foundation-01` · 状态：独立审核通过，正式归档完成（2026-12-17）  
> 完整知识：[../knowledge/TERR-03_地形网格拓扑与三维表达.md](../knowledge/TERR-03_地形网格拓扑与三维表达.md)  
> 对应模块：`src/core/terrain_mesh.js`、`src/generic/gen_terrain_02.js`、`scripts/export_terrain_assets.mjs`、`scripts/build_blender_asset.py`、`src/scenes/terrain_scene.js`  
> 自动化测试：`tests/test_terrain03.mjs` → `validation/terrain03_tests.json`（14/14 PASS）；Blender 报告 `validation/blender_geometry_report.json`；浏览器 QA `validation/browser_qa_report.json`（12/12 PASS）

## 1. 学习目标

- 掌握高程栅格 → 规则网格与 TIN 的转换；
- 理解顶点、边、面、索引、法线、拓扑与连续性；
- 能检查网格质量（越界索引、退化/重复三角形、法线、边界、接缝）；
- 理解网格密度与 LOD、地形分块与分区加载；
- 理解地形 UV、材质/光照基础及 Blender↔Three.js 资产转换；
- 建立性能/内存指标与测试边界的意识。

## 2. 必须学习的知识（自查点）

- [ ] 高程栅格到三角网格：规则网格（每格 2 三角形） vs 不规则三角网（Delaunay / Bowyer–Watson）；
- [ ] 顶点、边、面、绕序、法线与单位法线；
- [ ] 网格拓扑：边界边、非流形边、退化三角形、重复三角形、索引越界；
- [ ] 地形边缘与接缝：共享边界顶点、法线一致性；
- [ ] 网格密度与细节：step=1/2/4 → 1089/289/81 顶点；
- [ ] 地形 LOD 基础与距离阈值；
- [ ] 地形切块/分区组织与跨块接缝；
- [ ] 法线/光照表现、地形 UV 与纹理/材质混合基础；
- [ ] Blender 与 Three.js 资产转换流程；
- [ ] 大型地形性能与内存问题（流式、四叉树、原点偏移等概念）。

## 3. 必须完成的实践

| 实践 | 操作 | 验收证据 |
|---|---|---|
| A 同一高程生成规则网格和三角网 | `buildRegularMesh(clean,{step:1})` 与 `buildTINMesh(clean,{step:1})` | 均 1089v/2048t；MESH-01/02 |
| B 不同网格密度质量对比 | step=1/2/4、页面 LOD 或分辨率切换 | 1089/289/81 顶点；2048/512/128 三角形；截图/报告 |
| C 至少一种地形 LOD 演示 | `selectLOD` + `buildLODMesh` + 页面 `setLodLevel` | 阈值→[0,0,1,1,2]；WEB-08 |
| D 地形分块示例 | `buildTiles(clean,{tilesX:2,tilesY:2})` | 4 块 ×289v/512t；Blender 4 tile 对象 |
| E 验证相邻块边界连续性 | `tileSeamReport(tiles)` + 负例（Z+5 m 扰动、X/Y 边界法线篡改） | 4 接缝，max_position_diff=0、max_normal_diff=0；法线容差 1e-4；位置/法线负例均 ok=false（MESH-07/10） |
| F Blender↔Three.js 转换流程 | 运行 `node scripts/export_terrain_assets.mjs` → Blender 脚本 → `node tests/test_browser_qa.mjs` | 16 对象/12416v/23168t 与 Three.js 显示计数一致；MESH-08/09 |
| G 网格/顶点/面/加载时间指标 | 查看 `validation/mesh_metrics.json` | timings、lod、tiles、landforms、assets sha256；PERF-01 |
| H 线框/法线/材质展示 | Three.js 页面显示方式：线框/法线/高程设色/坡度/坡向 | `renders/views/terrain_03_*.png`；`drawings/TERR-03_lod_wireframes.svg`；WEB-04/07/08 |

## 4. 网格质量检查清单

- 所有位置/法线有限（无 NaN/Infinity）；
- `indices` 全部整数且在 `[0, vertex_count)`；
- 无退化三角形（面积 ≤1e-12）、无重复三角形（同 3 顶点集合）；
- 法线单位长度（±1e-3）且朝上（nz>0）；
- 边界边数符合规则网格（step=1 为 128）；
- 分块接缝：共享顶点位置差 ≤1e-5 m、法线逐分量差 ≤1e-4；
- 网格入口：高程必须全部为有限数值（拒绝 null/NaN/Infinity），step/heightScale/tilesX/tilesY 必须合法；
- Blender 导入后顶点/面数量、包围盒与资产一致，对象可重开；
- Three.js：页面加载无异常、glError=0、非背景像素比例合理、各模式/视图可切换。

## 5. 逐步练习

1. 在 Node 中构造 `bad = JSON.parse(JSON.stringify(reg1)); bad.indices[0] = 99999`，运行 `validateMesh(bad)`，观察 `index_out_of_range`。
2. 读取 `validation/mesh_metrics.json`，解释为什么 TIN step1 比规则网格慢（200.417 ms vs 3.89 ms）但面数相同。
3. 修改分块中 `T1_0` 一个接缝顶点 Z 值，观察 `tileSeamReport` 如何报告不连续。
4. 观察 `drawings/TERR-03_lod_wireframes.svg`：对比 LOD0/1/2 网格密度减少但大形态仍保留。
5. 运行浏览器 QA 并打开 `renders/views/terrain_03_tiles.png`、`terrain_03_tin_wireframe.png`、`terrain_03_lod2.png`，对照指标理解显示模式。
6. 思考扩展到百万顶点地形需要解决的问题：流式分块、四叉树 LOD 选择、跨块裂缝裙边或约束 TIN、法线平滑、GPU 位移、原点偏移。

## 6. 常见错误

- 索引越界/重复三角形/退化面未被校验就入库；
- 法线不是单位向量或朝下，导致光照错误；
- 分块时各块独立重算法线导致接缝法线跳变（本阶段用全网格解析梯度避免）；
- 认为 LOD 只是“少画点”而忽略跨块/跨级接缝与误差度量；
- 把单机 headless 浏览器通过当作跨 GPU/生产性能验证；
- 陡峰解析法线不连续（karst 3/2048 三角形；最终审核收尾已核实它们是正常朝上 CCW 绕序、不是 winding 错误，而是解析顶点法线与面法线不一致）；
- 把 `sampleStep` 与 `step` 选项混用造成静默降级（已兼容别名）。

## 7. 交付与边界

- 输出：完整知识文档、网格生成程序（规则/TIN/LOD/分块）、Blender 模型资产 `.blend` + 几何报告、Three.js 地形模块与页面、LOD 演示、分块示例、网格质量检测脚本、性能记录、测试报告、失败案例与 GAP（GAP-186/188）。
- 真实性：**GEOMETRY_VALIDATED**。测试通过仅证明拓扑/索引/法线/接缝/资产计数与单机渲染一致性，**不能证明**真实 DEM 几何精度、生产级引擎性能、跨 GPU/移动端兼容或工程验算。