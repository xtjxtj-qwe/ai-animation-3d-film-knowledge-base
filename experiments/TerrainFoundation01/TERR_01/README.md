# TERR-01 交付清单 · 地形坐标、高程与地形数据

> 课程状态：独立审核通过，正式归档完成（2026-12-17）；真实性等级 GEOMETRY_VALIDATED（教学合成数据）

## 交付物

| 交付项 | 路径 |
|---|---|
| 完整知识文档 | `knowledge/TERR-01_地形坐标高程与地形数据.md` |
| 课程导读 | `lessons/TERR-01.md` |
| 教学地形数据样例 | `data/teaching_terrain.json`、`data/teaching_terrain_clean.json`、`data/teaching_terrain_cleaning_report.json` |
| 数据生成/转换脚本 | `scripts/generate_teaching_data.mjs`、`src/core/teaching_data.js`、`src/core/geo_reference.js`、`src/core/elevation_grid.js` |
| 地形分析模块 | `src/core/terrain_analysis.js` |
| Blender 教学地形示例 | `assets/TERRAIN01_stage26_library.blend`（collection `TERR01_Teaching_Data`：规则网格 + LOD1/2） |
| Three.js 地形展示示例 | `src/scenes/terrain.html` + `src/scenes/terrain_scene.js`（TERR-01 模式） |
| 等高线/坡度/坡向可视化 | `drawings/TERR-01_contours.svg`、`drawings/TERR-01_slope_aspect.svg`、Three.js 显示模式、截图 `renders/views/terrain_01_*.png` |
| 自动化测试 | `tests/test_terrain01.mjs` → `validation/terrain01_tests.json`（18/18 PASS） |
| 常见错误及失败案例 | 知识文档 §8；`TERRAIN_TOTAL_INDEX.md` §6 |

## 实践验收

- A 数据样例：33×33、30 m 格距、0.01 m 小数、`source.type=synthetic_teaching_sample`、3 nodata + 1 异常；
- B 读取与转换：WebMercator/UTM/local EN/单位换算/双线性查询/清洗/重采样；
- C 垂直夸张：`applyVerticalExaggeration`（display_only）+ Three.js `setVerticalScale` 1–3×；
- D 分辨率：1/2/4/8 → 33/17/9/5；
- E 等高线/坡度/坡向：Horn 3×3 + marching squares + SVG/Three.js；
- F 坐标/单位检查：`validateGeoref` + 非法输入抛错/判不合格。

## 边界

未接入真实 DEM；投影/基准有限；分析算法未与第三方 GIS 交叉验证；知识未逐条核对规范（GAP-182/183/184/189/190，全部 OPEN）。