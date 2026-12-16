# TERR-02 交付清单 · 地貌学基础与地貌分类

> 课程状态：独立审核通过，正式归档完成（2026-12-17）；真实性等级 GEOMETRY_VALIDATED（参数化教学地貌模型，非成因/演化模拟）

## 交付物

| 交付项 | 路径 |
|---|---|
| 完整知识文档 | `knowledge/TERR-02_地貌分类与参数化模型.md` |
| 课程导读 | `lessons/TERR-02.md` |
| 地貌分类表 | `config/terrain_params.js`（landforms 9 类）+ 知识文档 §4 |
| 9 种地貌模型 | `src/core/landforms.js`、`assets/terrain_meshes.json`（9 个 1089v/2048t 网格 + 剖面 + 指标） |
| 地貌剖面图 | `drawings/TERR-02_landform_profiles.svg`；资产 `profile_center_row/col` |
| 地貌形成机制说明 | 配置 `mechanism` + 知识文档 §2/§3/§4 |
| 建模参数说明 | 配置 `params` + 知识文档 §4/§6 |
| 自动化检查 | `tests/test_terrain02.mjs` → `validation/terrain02_tests.json`（10/10 PASS） |
| 失败案例和 GAP | 知识文档 §8；`GAPS/STAGE26_GAPS.md`（GAP-185 等） |

## 9 类模型清单

山地 `mountain`、丘陵 `hills`、平原 `plain`、高原 `plateau`、盆地 `basin`、河谷 `river_valley`、峡谷 `canyon`、喀斯特峰林 `karst_peak_forest`、冰川谷 `glacier_valley`。

每类均满足：`terrain-grid-v1`、`source.type=synthetic_parametric_landform`、`truthfulness_level=GEOMETRY_VALIDATED`、`teaching_assumption=true`、确定性生成（无随机噪声）、`validateLandform` 关键形态特征规则 PASS。

## 边界

模型是形态参数函数，不是真实地貌成因/演化模拟；未覆盖风成、海岸、火山、冰碛、构造地貌等；规则阈值为教学侧写非国标；陡峰法线存在 3 个不连续三角形记录（GAP-185/186/190，全部 OPEN）。