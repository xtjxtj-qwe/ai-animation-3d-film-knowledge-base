# TerrainFoundation02 约定（Stage 27）

## 1. 坐标、单位与绕序

- 坐标：X=East(m)，Y=North(m)，Z=Elevation(m)；地形网格在 XY 平面为规则栅格或三角化，Z 为高程。
- 三角形绕序：从 +Z 俯视逆时针（CCW），面法线朝上（合成高度场）；独立悬崖垂直面网格按外侧可见面方向定义，并在报告中记录硬边。
- 单位：参数与几何默认 SI 米；通用模块（Stage 25 GEN-*）使用毫米（mm），适配器负责换算。
- 垂直夸张：仅用于显示（`display_only`）；导出资产/Blender `.blend` 使用真实高程比例；Three.js DEM 显示层 `0.35×` 仅作显示缩放，统计仍用原始绝对高程。

## 2. 真实性、标注与边界

- 阶段真实性上限：`GEOMETRY_VALIDATED`；不得标记 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- TERR-04～06 所有数据/网格/材质 `teaching_assumption: true`；不得把合成高程写成真实 DEM。
- TASK-A 真实 DEM：`data_kind: real_dem_sampled_dsm`、`teaching_assumption: false`，但 `validation_scope: real_dem_sampling_pipeline_and_visualization_only_not_survey_or_engineering`；PSM/DSM 不等于裸地 DTM，未做绝对精度/基准转换/原始瓦片下载。
- TERR-05 河流/湖泊/海岸：只能描述为教学形态表达；严禁写成真实水文、汇流、库容、水力或海岸动力计算结果。
- 知识文档中“适用范围/不适用范围”必须成对出现；失败/限制记录不得删除或隐藏。

## 3. 模块与命名

- 唯一参数源：`config/terrain_params.js`（`window.TERRAIN_PARAMS27` / CommonJS）。
- 核心模块：`src/core/canyon_cliff.js` → `TF27.canyonCliff`；`water_system.js` → `TF27.water`；`surface_material.js` → `TF27.surface`；`dem_adapter.js` → `TF27.dem`；`mesh_advanced.js` → `TF27.meshAdvanced`。
- 适配模块：`src/generic/terrain27_cross_modules.js` → `TF27.crossModules`；原始 Stage 25 通用模块与 Stage 26 模块只读复用，禁止修改原文件。
- 网格 schema：`terrain-mesh-v1`（`positions/normals/uvs/indices/metadata`）；栅格 schema：`terrain-grid-v1`；DEM 数据集 schema：`terrain-dem-dataset-v1`。
- 文档命名：课程知识 `knowledge/TERR-0X_*.md`；课程导读 `lessons/TERR-0X.md`；交付清单 `TERR_0X/README.md`；报告 `reports/STAGE27_*.md` 与 `TASK_X_*.md`。

## 4. 测试与证据

- 测试脚本位于 `tests/`，输出 JSON 到 `validation/`（schema 前缀 `terrain-stage27-*`）和日志到 `logs/`。
- 新增负例必须实际执行并出现在测试 JSON；不得为通过测试降低阈值或删除失败案例。
- 权威机器可读指标：`validation/stage27_mesh_metrics.json`；资产：`assets/stage27_assets.json`；Blender 报告：`validation/stage27_blender_report.json`；浏览器 QA：`validation/browser_qa_report.json`。
- 全量汇总：`node tests/run_all.mjs` → `validation/stage27_test_summary.json`。
- DOC-11 性能一致性：`validation/terr03_perf_sync.json` 提取自 Stage 26 `validation/mesh_metrics.json`，与 `knowledge/TERR-03` §7 逐项比对；不得修改 Stage 26 测试数据来迁就文档。

## 5. Git 与保护

- 仅在 `learning/terrain-foundation-02` 分支提交；不修改 `main`；不新建仓库；不覆盖 Stage 23～25 与 Stage 26 归档成果。
- 用户原有未跟踪 `.miora` 文件不提交。
- 最终报告/索引中的提交 SHA 必须来自真实 `git commit` / `git rev-parse HEAD`，不得预先猜测；统一区分“内容冻结提交”（技术内容最后变更的提交）、“文档收尾提交”（仅文档同步）与“最终分支 HEAD”（以最后一次提交后 GitHub 分支实际 SHA 为准，由交付报告记录，不在提交自身文件中自引用）。
- 阶段状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核）；归档后不再扩展技术内容，不启动 Stage 28；后续任何技术变更须重新独立审核。
- 归档后一致性由独立审计 `tests/check_stage27_archive.mjs` → `validation/archive_consistency_report.json` 检查；归档前 `tests/test_documents.mjs` 与 `validation/document_check_report.json`（11/11）保留为归档前文档检查快照，不改写其口径冒充归档后检查。文档检查 PASS 与技术测试 PASS 分开记录，不互相替代。