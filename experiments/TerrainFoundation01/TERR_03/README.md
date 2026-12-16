# TERR-03 交付清单 · 地形网格、拓扑与三维表达

> 课程状态：独立审核通过，正式归档完成（2026-12-17）；真实性等级 GEOMETRY_VALIDATED

## 交付物

| 交付项 | 路径 |
|---|---|
| 完整知识文档 | `knowledge/TERR-03_地形网格拓扑与三维表达.md` |
| 课程导读 | `lessons/TERR-03.md` |
| 地形网格生成程序 | `src/core/terrain_mesh.js`（规则网格 / Delaunay TIN / LOD / 分块 / 校验）|
| 通用扩展模块 | `src/generic/gen_terrain_02.js`（GEN-TER-02，向后兼容 GEN-TER-01） |
| Blender 模型资产 | `assets/TERRAIN01_stage26_library.blend`（16 对象 / 4 collection / 12416 顶点 / 23168 三角形） |
| Three.js 地形模块 | `src/scenes/terrain.html` + `src/scenes/terrain_scene.js`（`window.TERRAIN26`） |
| LOD 演示 | `buildLODMesh/selectLOD`、`setLodLevel`、`drawings/TERR-03_lod_wireframes.svg`、截图 `terrain_03_lod2.png` |
| 地形分块示例 | `buildTiles(2×2)`、`tileSeamReport`、Blender 4 tile 对象、截图 `terrain_03_tiles.png` |
| 网格质量检测脚本 | `validateMesh`、`tileSeamReport`、`tests/test_terrain03.mjs` |
| 性能记录 | `validation/mesh_metrics.json`（构建耗时、规模、估算内存、资产 SHA256） |
| 测试报告 | `validation/terrain03_tests.json`（14/14 PASS）、`validation/blender_geometry_report.json`（16/16 ok）、`validation/browser_qa_report.json`（12/12 PASS） |
| 失败案例及 GAP | 知识文档 §9；`reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`、`validation/karst_normal_anomaly_report.json`；`GAPS/STAGE26_GAPS.md`（GAP-186/187/188） |

## 实践验收

- A 同一高程 → 规则网格与 TIN：均 1089v/2048t，有效；
- B 密度对比：step 1/2/4 → 1089/289/81 顶点；
- C LOD：selectLOD 阈值 [0,0,1,1,2]；LOD0/1/2 计数与画面切换；
- D 分块：2×2 共 4 块，覆盖全域；
- E 接缝：4 条接缝 max_position_diff=0、max_normal_diff=0、法线分量容差 1e-4；位置扰动与 X/Y 法线篡改负例均检出（MESH-07/10）；tile bounds X/Y/Z 与 positions 一致（MESH-11）；入口非法高程/参数显式拒绝（MESH-12）；
- F Blender↔Three.js：报告计数/边界/资产 SHA 一致；
- G 性能指标：`mesh_metrics.json` 记录所有构建耗时、顶点/面数、资产字节数/SHA256；
- H 线框/法线/材质展示：Three.js 5 种显示模式 + 截图 + SVG。

## 边界

无自适应四叉树/流式加载/简化误差界/GPU 位移/约束 Delaunay；陡峰 3 个解析法线不连续三角形已记录，最终审核收尾确认其 XY 有向面积均为 +450 m²、面法线 nz>0，属解析顶点法线不匹配而非 winding 错误；仅单机 Blender 后台与 headless SwiftShader 浏览器验证（GAP-186/188，全部 OPEN）。