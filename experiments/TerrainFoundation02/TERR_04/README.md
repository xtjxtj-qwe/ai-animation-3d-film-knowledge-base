# TERR-04 交付清单 · 峡谷、悬崖与陡坡

> 课程状态：独立审核通过，正式归档完成（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核）；真实性等级 GEOMETRY_VALIDATED（教学合成参数化形态）

## 交付物

| 交付项 | 路径 |
|---|---|
| 完整知识文档 | `knowledge/TERR-04_峡谷悬崖与陡坡.md` |
| 课程导读 | `lessons/TERR-04.md` |
| 程序化生成模块 | `src/core/canyon_cliff.js`（`TF27.canyonCliff`） |
| 参数源 | `config/terrain_params.js`（`canyon` / `cliff`） |
| 典型峡谷/悬崖/陡坡 Blender 资产 | `assets/TERRAIN02_stage27_library.blend` → collection `TERR04_Canyon_Cliff_SteepSlope`（6 对象） |
| Three.js 可视化验证 | `src/scenes/terrain27.html` + `terrain27_scene.js` → TERR-04 模式；截图 `renders/views/stage27_01_terr04_v_canyon.png`、`stage27_02_terr04_u_canyon.png`、`stage27_03_terr04_vertical_cliff.png` |
| 几何测试及异常案例 | `tests/test_terr04.mjs` → `validation/terr04_tests.json`（10/10 PASS）；异常/限制见知识文档 §8 与 `reports/STAGE27_REPORT.md` |
| 网格/指标资产 | `assets/stage27_assets.json`、`validation/stage27_mesh_metrics.json`、`validation/stage27_blender_report.json` |

## 实践验收

- A 峡谷形态：V/U/箱形 3 案例均通过 `validateCanyon`；`flat_floor_fraction` 0.10/0.364/0.714。
- B 悬崖与陡坡：近垂直崖壁/陡坡/崩积坡 3 案例通过 `validateCliff` 与 `classifyCliffZones`。
- C 网格问题：`steepSlopeDiagnostics` 统计陡坡三角形与高度场局限。
- D 断面/纵断面：`canyonCrossSection` / `canyonLongProfile` 可输出。
- E 负例：非法预设/参数/网格输入被明确拒绝。

## 边界

高度场不能表达悬挑/凹腔/严格垂直双侧壁；未做真实地质演化/边坡稳定/工程验算；GAP-185/186 等保持 OPEN。