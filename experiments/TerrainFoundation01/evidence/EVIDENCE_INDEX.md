# Stage 26 证据索引（Evidence）

> 所有报告均为真实运行后写入；检查项含 `method / expected / actual / pass / cannot_prove`。权威数值以 `validation/*.json` 为准。

| 证据 | 对应课程/模块 | 文件 | 摘要 |
|---|---|---|---|
| TERR-01 测试 | TERR-01 | `validation/terrain01_tests.json`、`logs/terrain01_tests.log` | 18/18 PASS（坐标、单位、高程读取、缺失/异常、重采样、坡度/坡向、等高线、夸张） |
| TERR-02 测试 | TERR-02 | `validation/terrain02_tests.json`、`logs/terrain02_tests.log` | 10/10 PASS（分类体系、9 地貌特征规则、资产对应、参数异常） |
| TERR-03 测试 | TERR-03 | `validation/terrain03_tests.json`、`logs/terrain03_tests.log` | 14/14 PASS（规则/TIN、法线、边界、LOD、分块接缝、Blender/Three 一致性、性能） |
| 通用模块回归 | GEN-TER-01/02 | `validation/generic_regression.json`、`logs/generic_regression.log` | 12/12 PASS（GEN-TER-01 原文件未改 + 原 API 回归；GEN-TER-02 适配/网格） |
| Blender 几何 | TERR-03 | `validation/blender_geometry_report.json` | 16/16 对象 ok、重开验证、16 对象/12416 顶点/23168 三角形；3 个陡峰法线异常三角形保留并记录 polygon 索引 `[361,1135,1686]`、XY 有向面积 +450 m²、nz>0、`winding_negative_kind=analytic_vertex_normal_mismatch_not_winding_order` |
| 喀斯特法线异常调查 | TERR-02/03 | `validation/karst_normal_anomaly_report.json`、`validation/karst_original_blender_geometry_report.json`、`reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md` | 3 个异常三角形均正常朝上 CCW 绕序（+450 m²、nz>0），不是 winding 错误；保留原始快照与前后对照 |
| 浏览器 QA | TERR-01/02/03 | `validation/browser_qa_report.json`、`logs/browser_qa_report.log`、`renders/views/terrain_*.png` | 12/12 PASS；9 张截图；0 页面异常 |
| 网格指标/性能 | TERR-03 | `validation/mesh_metrics.json` | 构建耗时、规模、估算内存、资产 SHA256；TERR-03 §7 与阶段报告 §8 已按顶层 `timings.*` 精确同步（DOC-11） |
| 文档检查 | 文档/索引 | `validation/document_check_report.json`、`logs/document_check_report.log` | 11/11 PASS（文件存在、交叉引用、真实性标签、GAP/索引/别名/CHANGELOG、DOC-11 性能数字一致性） |
| 综合汇总 | 全阶段 | `validation/stage26_test_summary.json`、`reports/STAGE26_TEST_REPORT.md` | `run_all.mjs` 汇总 |

## 示意图

- `drawings/TERR-01_contours.svg` — 50 m 等高线示意
- `drawings/TERR-01_slope_aspect.svg` — 坡度/坡向示意
- `drawings/TERR-02_landform_profiles.svg` — 9 地貌剖面示意
- `drawings/TERR-03_lod_wireframes.svg` — LOD0/1/2 线框示意

> 所有 SVG 为教学示意，不是测绘成果/施工图；所有截图与报告均标注教学数据与真实性上限 `GEOMETRY_VALIDATED`。