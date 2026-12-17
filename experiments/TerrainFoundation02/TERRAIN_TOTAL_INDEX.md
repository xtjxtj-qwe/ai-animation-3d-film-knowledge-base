# 地形领域总索引（Stage 26 + Stage 27）

## 1. 阶段进度

| 阶段 | 分支 | 状态 | 课程/任务 | 真实性等级 | 入口 |
|---|---|---|---|---|---|
| Stage 26 | `learning/terrain-foundation-01` | 独立审核通过 / 正式归档完成（最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；归档提交 `0f21372096b13b66e6d1437b04a1af9ed14de572`） | TERR-01～03 地形数据/地貌/网格 | GEOMETRY_VALIDATED | `experiments/TerrainFoundation01/README.md` |
| Stage 27 | `learning/terrain-foundation-02` | 独立审核通过，正式归档完成（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档前审核基线 `c92749bbccf69908a203692b51ff462eae37dca1`；基线 `bb775ff7ad267064d7d2550829d5de1f02264aad`；内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`；前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90`；归档提交 SHA 与最终分支 HEAD 由交付报告记录） | TERR-04～06 + TASK-A DEM（DEM-XY-01）+ TASK-B 网格进阶 + TASK-C 跨模块 | GEOMETRY_VALIDATED | 本文件 / `experiments/TerrainFoundation02/README.md` |

## 2. Stage 27 课程与知识文档

| 编号 | 名称 | 知识文档 | 课程导读 | 交付清单 | 核心模块 |
|---|---|---|---|---|---|
| TERR-04 | 峡谷、悬崖与陡坡 | `knowledge/TERR-04_峡谷悬崖与陡坡.md` | `lessons/TERR-04.md` | `TERR_04/README.md` | `src/core/canyon_cliff.js` |
| TERR-05 | 河流、湖泊与海岸 | `knowledge/TERR-05_河流湖泊与海岸.md` | `lessons/TERR-05.md` | `TERR_05/README.md` | `src/core/water_system.js` |
| TERR-06 | 岩石、土壤与地表材质 | `knowledge/TERR-06_岩石土壤与地表材质.md` | `lessons/TERR-06.md` | `TERR_06/README.md` | `src/core/surface_material.js` |
| TASK-A | 真实 DEM 数据源调查与小规模接入 | `reports/TASK_A_REAL_DEM_REPORT.md`、`reports/DEM_X_Y_SPACING_INVESTIGATION.md` | — | — | `src/core/dem_adapter.js`、`data/real_dem_mount_rainier.json` |
| TASK-B | 地形网格进阶 | `reports/TASK_B_MESH_ADVANCED_REPORT.md` | — | — | `src/core/mesh_advanced.js` |
| TASK-C | 地形与通用模块组合 | `reports/TASK_C_CROSS_MODULE_REPORT.md` | — | — | `src/generic/terrain27_cross_modules.js` |

## 3. 课程要点与核心数字

- **TERR-04**：V/U/箱形峡谷 49×49（10 m 格距，2401 顶点/4608 三角形），max slope 58.967°/63.345°/81.415°，`flat_floor_fraction` 0.10/0.364/0.714；悬崖/陡坡/崩积坡 49×41（8 m 格距，2009 顶点/3840 三角形），近垂直崖壁仅能以弦线近似，需独立崖面或局部细分。
- **TERR-05**：河流/湖泊/海岸均 49×49 地形 2401v/4608t；水面网格分别 98v/96t、49v/48t、170v/288t；上游→下游水位 36→8 m、河道宽度 37.44→66.04 m、水深 4.9→9.1 m；湖盆中心 18 m、水位 42 m、岸线 122 段、`capacity_proxy_m3=850836.8`（代理量，非真实库容）；海岸沙滩最大坡度 8.03°、崖带最大坡度 74.691°、岸线 45 段。
- **TERR-06**：5 种 PBR 材质（rock/soil/grass/sand/gravel）；联合混合陡坡/缓坡过渡权重和误差 0、combined 最大邻接权重差 0.812；跨 tile 接缝一致性 `max_delta=0`；三平面投影权重和=1；岩层 4 层、节理 2 组、平均裂隙密度 0.295。
- **TASK-A / DEM-XY-01**：Copernicus DEM GLO-90 采样（Open-Meteo Elevation API），17×17、289 点、非等距 X/Y 独立间距 dx=190.332348 m、dy=276.35 m（物理范围 3045.3176 × 4421.6 m，Y/X 宽高比 1.451934；dx/dy≈0.688737），高程 2882–4399 m（relief 1517 m、mean 3688.315 m）、EGM2008、DSM、EPSG:4326；网格 289v/512t、CCW 512/512、法线 invalid 0；`cell_size_m=null`、`non_uniform_grid=true`，几何报告 `validation/dem_nonuniform_geometry_report.json`。旧统一平均格距 233.3 m（精确平均 233.341174）已废弃，仅保留为修正前证据（旧 bounds 3732.8×3732.8 m；平均方案末列/末行误差约 ±688.141216 m）；局部等距圆柱近似仅适用于当前教学小窗口（lat 46.83～46.87 / lon −121.78～−121.74），不代表标准投影/测绘/工程精度；GAP-183、GAP-189 保持 OPEN。
- **TASK-B**：karst 解析法线失配 3→0（min dot -0.1078→0.0798，未改拓扑）；box canyon 约束 TIN 64/64 约束边恢复（2466v/4736t）；talus 红绿细分 3840→4160 三角形（2170v，非流形 0）；vertical cliff 独立崖面 40 quads/160v/80t，顶/脚接缝误差 0。
- **TASK-C**：组合场景 3 个通用模块、85 构件（49 terrain patch + 32 road + 4 river）、2 条关系；道路-地形最大间隙 0 m；河道中心地形 15 m < 水位 22 m、两岸约 32.7 m 高于水位；GEN-TER/ROAD/WAT/CMP 校验全部 ok。

## 4. 资产与验证证据

- 资产：`assets/stage27_assets.json`（约 5.26 MB，SHA256 以 `validation/stage27_mesh_metrics.json` 的 `assets.stage27_assets` 为准）；`assets/TERRAIN02_stage27_library.blend`（18 对象 / 28933 顶点 / 54976 三角形 / 10 材质，全部重开验证通过，`winding_negative_total=0`；DEM 对象 bounds `[0, 0, 2882, 3045.3176, 4421.6, 4399]`，`dem_spacing_check`）。
- 机器可读报告：`validation/stage27_mesh_metrics.json`、`validation/stage27_blender_report.json`、`validation/browser_qa_report.json`、`validation/terr03_perf_sync.json`、`validation/dem_nonuniform_geometry_report.json`、`validation/pre_fix_dem_geometry_snapshot.json`、各测试 JSON、`validation/stage27_test_summary.json`（9 套件 92/92 PASS）。
- 证据索引：`evidence/EVIDENCE_INDEX.md`；归档审计：`reports/STAGE27_ARCHIVE_REPORT.md`、`validation/archive_consistency_report.json`；GAP：`GAPS/STAGE27_GAPS.md` 与根 `00_Overview/GAPS.md`。

## 5. 复用与边界

- 复用 Stage 26：`terrain_mesh.js`（规则/TIN/LOD/分块/`validateMesh`）、`elevation_grid.js`、`landforms.js`；复用 Stage 25 通用模块：`terrain.js`（GEN-TER-01）、`road_generator.js`、`water_river.js`、`scene_composer.js`；**原文件均未修改**。
- 未实现：四叉树/流式加载/GPU 地形系统、完整水文汇流/冲刷、真实崖面悬挑/凹腔、世界坐标三平面 Shader、UV 展开/纹理烘焙、跨 GPU/浏览器一致性；详见 `GAPS/STAGE27_GAPS.md`。
- 本阶段不制作完整影片；仅短小 Three.js 技术验证场景与截图。