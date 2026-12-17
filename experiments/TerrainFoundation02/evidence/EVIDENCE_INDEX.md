# Stage 27 证据索引（EVIDENCE_INDEX）

> 分支 `learning/terrain-foundation-02`；基线 `bb775ff7ad267064d7d2550829d5de1f02264aad`；内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`（DEM-XY-01 修正与 SHA 回填完成后的提交，技术内容与资产自此冻结）；前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90`（仅文档）；归档前审核基线 `c92749bbccf69908a203692b51ff462eae37dca1`；最终 HEAD 以最后一次提交完成后的 GitHub 分支实际 SHA 为准，由交付报告记录；状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档不修改技术内容、测试证据或资产）。所有证据为实际运行的机器输出或截图；文档检查与技术测试分开记录，测试通过不替代独立审核。

## 1. 自动化测试报告（`validation/`）

| 证据 | 路径 | 结果 |
|---|---|---|
| Stage 27 全量测试汇总 | `validation/stage27_test_summary.json` | 9/9 套件 92/92 PASS（机器可读权威汇总；DEM 19/19） |
| TERR-04 | `validation/terr04_tests.json` | 10/10 PASS |
| TERR-05 | `validation/terr05_tests.json` | 10/10 PASS |
| TERR-06 | `validation/terr06_tests.json` | 10/10 PASS |
| TASK-A 真实 DEM（含 DEM-XY-01 非等距 X/Y 检查） | `validation/dem_tests.json` | 19/19 PASS（DEM-01～09 + 新增 DEM-10～19） |
| TASK-B 网格进阶 | `validation/mesh_advanced_tests.json` | 9/9 PASS |
| GEN-TER 回归（原模块只读） | `validation/generic_regression.json` | 6/6 PASS（含 GR-01 原模块 SHA256） |
| TASK-C 跨模块 | `validation/cross_module_tests.json` | 6/6 PASS |
| Three.js 浏览器 QA | `validation/browser_qa_report.json` | 11/11 PASS，12 截图，`page_errors=[]` |
| 文档与索引一致性 | `validation/document_check_report.json` | 11/11 PASS（**归档前文档检查快照，保留不覆盖**；含 DOC-11 TERR-03 性能同步） |
| 归档一致性独立审计 | `validation/archive_consistency_report.json` | 由 `tests/check_stage27_archive.mjs` 生成；检查归档状态、SHA 语义、92/92 与 Blender/Three.js/DEM 证据引用、GAP/真实性、main 与 Stage 23～26 保护；与归档前文档检查及技术测试分开记录 |
| 归档审计报告 | `reports/STAGE27_ARCHIVE_REPORT.md` | 归档前审核基线、归档前后状态、归档提交/最终 HEAD 记录规则、技术结果引用、保护检查与修改文件清单 |

## 2. 几何 / 资产 / 跨工具证据

| 证据 | 路径 | 说明 |
|---|---|---|
| Stage 27 网格指标 | `validation/stage27_mesh_metrics.json` | TERR-04/05/06、ADV、CROSS、DEM 的顶点/三角形/坡度/权重/耗时等；文档数字的唯一数据源 |
| Stage 27 资产数据 | `assets/stage27_assets.json` | 18 对象网格/元数据/材质/DEM/跨模块摘要（约 5.26 MB；SHA256 以 `validation/stage27_mesh_metrics.json` 的 `assets.stage27_assets` 及 Blender 报告 `source_asset_sha256` 为准） |
| Blender 资产库 | `assets/TERRAIN02_stage27_library.blend` | 18 对象/28933 顶点/54976 三角形/10 材质；重开验证通过；DEM bounds `[0, 0, 2882, 3045.3176, 4421.6, 4399]` |
| Blender 几何报告 | `validation/stage27_blender_report.json` | 18/18 对象 ok，`winding_negative_total=0`，10 材质含 Principled BSDF，5 PBR 材质节点完整，DEM 来源属性与 `dem_spacing_check`（dx/dy/extents/aspect/bounds） |
| DEM-XY-01 非等距几何检查报告 | `validation/dem_nonuniform_geometry_report.json` | 可读几何报告：dx=190.332348、dy=276.35、范围 3045.3176×4421.6、间距误差 0、CCW 512/512、validateMesh ok、法线 invalid 0、平均格距误差对照 ±688.141216 |
| DEM-XY-01 修正前证据快照 | `validation/pre_fix_dem_geometry_snapshot.json` | 保留修正前旧网格 bounds 3732.8×3732.8、旧 `cell_size_m=233.3`、旧 Blender DEM 对象 bounds 等（不删除） |
| DEM-XY-01 修正前报告副本 | `reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md` | 修正前 TASK-A 报告归档副本（不覆盖历史证据） |
| Three.js 截图（12 张） | `renders/views/stage27_01_terr04_v_canyon.png` … `stage27_12_taskB_cliff_wall.png` | 由 `tests/test_browser_qa.mjs` 实际渲染保存（1280×720） |
| TERR-03 §7 性能同步核对 | `validation/terr03_perf_sync.json` | DOC-11 基线：TERR-03 §7 数字与 Stage 26 `mesh_metrics.json` timings 一致 |
| 日志 | `logs/*.log` | 各测试套件逐项 PASS/FAIL 日志 |

## 3. 真实 DEM 证据（TASK-A）

| 证据 | 路径 | 说明 |
|---|---|---|
| 采样数据集 JSON | `data/real_dem_mount_rainier.json` | 17×17=289 点；来源/请求 URL/获取时间 `2026-12-16T18:47:23.319Z`/校验和/CRS/基准/DSM/许可/scope |
| ASCII 栅格导出 | `data/real_dem_mount_rainier.asc` | ESRI ASCII 导出（17×17；原始经纬度格网 0.0025°，未修改；文件中旧 `cell 233.3 m` 说法仅历史参考，网格以 dx/dy 非等距为准） |
| 非等距几何报告（DEM-XY-01） | `validation/dem_nonuniform_geometry_report.json` | x(i)=i*dx, y(j)=j*dy；dx=190.332348 m、dy=276.35 m、extent 3045.3176×4421.6 m；bounds、拓扑、法线检查 |
| 修正前证据（DEM-XY-01） | `validation/pre_fix_dem_geometry_snapshot.json`、`reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md` | 保留旧 bounds 3732.8×3732.8、旧 `cell_size_m=233.3` 与旧 TASK-A 报告副本 |
| 浏览器内嵌数据 | `src/scenes/dem_data.js` | `window.TF27_REAL_DEM`，与 JSON 同源 |
| 抓取脚本 | `scripts/fetch_real_dem.mjs` | curl.exe 抓取 Open-Meteo Elevation API 并记录请求 |
| 适配模块 | `src/core/dem_adapter.js` | 校验/局部坐标/网格/对照/来源报告 |
| 报告 | `reports/TASK_A_REAL_DEM_REPORT.md`、`reports/DEM_X_Y_SPACING_INVESTIGATION.md` | 来源、许可、分辨率、CRS、基准、版本/日期/校验、DEM-XY-01 修正前后对照、非等距网格 dx/dy、对照、验证范围、限制 |

## 4. 报告与知识文档

- `reports/STAGE27_REPORT.md`、`reports/STAGE27_TEST_REPORT.md`、`reports/TASK_A_REAL_DEM_REPORT.md`、`reports/DEM_X_Y_SPACING_INVESTIGATION.md`、`reports/TASK_B_MESH_ADVANCED_REPORT.md`、`reports/TASK_C_CROSS_MODULE_REPORT.md`
- `knowledge/TERR-04_峡谷悬崖与陡坡.md`、`knowledge/TERR-05_河流湖泊与海岸.md`、`knowledge/TERR-06_岩石土壤与地表材质.md`
- `lessons/TERR-04.md`、`lessons/TERR-05.md`、`lessons/TERR-06.md`；`TERR_04/README.md`、`TERR_05/README.md`、`TERR_06/README.md`
- `README.md`、`CONVENTIONS.md`、`TERRAIN_TOTAL_INDEX.md`、`GENERIC_MODULES_EXTENSION.md`、`GAPS/STAGE27_GAPS.md`
- 根索引：`README.md`、`00_Overview/INDEX.md` §47、`00_Overview/CHANGELOG.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/GAPS.md`、`00_Overview/ALIASES.md`、`00_Overview/aliases.json`

## 5. 保护/未修改证据

- `main` 与 `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（`tests/test_documents.mjs` DOC-09 用 git 校验）。
- Stage 26 正式归档 HEAD `bb775ff7ad267064d7d2550829d5de1f02264aad` 为当前分支祖先，Stage 26 技术成果未被修改。
- 原通用模块 SHA256 在 `tests/test_generic_regression.mjs` GR-01 与 DOC-09 中校验：GEN-TER-01 `terrain.js`、`road_generator.js`、`water_river.js`、`scene_composer.js`、Stage 26 `gen_terrain_02.js` 均保持基线哈希。
- 3 个用户原有未跟踪 `.miora` 文件未加入暂存/提交。
- 历史问题记录：Stage 26 `validation/karst_normal_anomaly_report.json`、`validation/karst_original_blender_geometry_report.json` 保留未动；Stage 27 `TASK_B_MESH_ADVANCED_REPORT.md` 引用并保留其结论。

## 6. 说明

- 本索引只列出实际存在的文件；归档前证据完整性由 `tests/test_documents.mjs` DOC-08 检查（归档后保留原口径与 `validation/document_check_report.json` 11/11 快照，不改写为归档后检查）；归档后一致性由独立归档审计 `tests/check_stage27_archive.mjs` 检查。
- 归档后状态：**独立审核通过，正式归档完成**（2026-12-17）；GAP-182～190 全部保持 OPEN；真实性等级保持 `GEOMETRY_VALIDATED`；未解决的问题与 GAP 状态见 `GAPS/STAGE27_GAPS.md` 与 `reports/STAGE27_REPORT.md` §6/§7/§9。