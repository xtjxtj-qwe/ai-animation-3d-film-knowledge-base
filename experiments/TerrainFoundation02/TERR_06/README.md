# TERR-06 交付清单 · 岩石、土壤与地表材质

> 课程状态：独立审核通过，正式归档完成（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核）；真实性等级 GEOMETRY_VALIDATED（教学材质参数与权重公式）

## 交付物

| 交付项 | 路径 |
|---|---|
| 完整知识文档 | `knowledge/TERR-06_岩石土壤与地表材质.md` |
| 课程导读 | `lessons/TERR-06.md` |
| 材质库/混合/三平面模块 | `src/core/surface_material.js`（`TF27.surface`） |
| 参数源 | `config/terrain_params.js`（`material`） |
| 岩石/土壤/草地/沙地/碎石材质资产 | `assets/TERRAIN02_stage27_library.blend` → collection `TERR06_Surface_Materials`；5 个 `TERR06_PBR_*` 材质节点 |
| Blender 材质验证场景 | `validation/stage27_blender_report.json`：10 材质全部含 Principled BSDF；5 个 PBR 材质含 TexCoord→Mapping→Noise/Voronoi→Bump 节点 |
| Three.js 材质验证场景 | `src/scenes/terrain27.html` → TERR-06 模式（combined/height_slope/triplanar）；截图 `stage27_07_terr06_combined.png` |
| 材质参数与使用说明 | 知识文档 §2/§5/§6/§7 与 `validation/stage27_mesh_metrics.json` `courses.terr06` |
| 自动化测试 | `tests/test_terr06.mjs` → `validation/terr06_tests.json`（10/10 PASS） |

## 实践验收

- A 五种材质：rock/soil/grass/sand/gravel 参数完整、`pbrParameters` 提供 Three.js/Blender 字段映射。
- B 五种混合模式：elevation/slope/aspect/height_slope/combined 权重归一、无负权重。
- C 接缝控制：`seamConsistencyCheck` 5 模式 `max_delta=0`。
- D 三平面投影：`triplanarSample` 权重和=1、`triplanarContinuityCheck` 通过。
- E 岩层/节理/裂隙：4 层、2 组节理、平均裂隙密度 0.295。
- F 负例：未知混合模式/材质名/含 null 网格被拒绝。

## 边界

材质参数与 Blender 节点为教学近似，不代表真实材质扫描、岩土力学、风化或地表覆盖调查；未实现真实世界坐标三平面 Shader、UV 展开与纹理烘焙；GAP-188/190 保持 OPEN。