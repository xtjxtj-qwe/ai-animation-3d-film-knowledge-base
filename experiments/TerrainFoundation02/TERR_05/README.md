# TERR-05 交付清单 · 河流、湖泊与海岸

> 课程状态：独立审核通过，正式归档完成（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核）；真实性等级 GEOMETRY_VALIDATED（教学形态表达）

## 交付物

| 交付项 | 路径 |
|---|---|
| 完整知识文档 | `knowledge/TERR-05_河流湖泊与海岸.md` |
| 课程导读 | `lessons/TERR-05.md` |
| 河道与河谷/湖泊/海岸生成模块 | `src/core/water_system.js`（`TF27.water`） |
| 水体材质预设与表达 | `water_system.js` → `waterMaterialPreset` / `validateWaterMaterial` / `flowField`；参数 `config/terrain_params.js` `water.materials` |
| Blender 水系场景资产 | `assets/TERRAIN02_stage27_library.blend` → collection `TERR05_Water_River_Lake_Coast`（6 对象：3 地形 + 3 水面）+ 3 个水体材质 |
| Three.js 水体与地形组合验证 | `src/scenes/terrain27.html` → TERR-05 模式；截图 `stage27_04_terr05_river.png`、`stage27_05_terr05_lake.png`、`stage27_06_terr05_coast.png` |
| 典型案例与测试 | river/lake/coast 3 案例；`tests/test_terr05.mjs` → `validation/terr05_tests.json`（10/10 PASS） |
| 跨模块组合 | `reports/TASK_C_CROSS_MODULE_REPORT.md`（河流栅格 + 道路 + 地形 + 组合器） |

## 实践验收

- A 河流：上游→下游水位 36→8 m、宽 37.44→66.04 m、深 4.9→9.1 m；河谷切入且两岸高于水位；水面 98v/96t。
- B 湖泊：湖心 18 m、水位 42 m、最大水深 24 m、岸线 122 段、几何容量代理 850836.8 m³；水面 49v/48t。
- C 海岸：岸线 45 段；沙滩最大坡度 8.03°、崖带最大坡度 74.691°；水面 170v/288t。
- D 水体材质：3 个预设通过 `validateWaterMaterial`。
- E 负例：非法场景/材质/缺失水面网格被拒绝。

## 边界

河流/湖泊/海岸为可解释教学形态模拟，**不做真实水文汇流、冲刷、淹没、库容或水力分析**；GAP-184/185 保持 OPEN。