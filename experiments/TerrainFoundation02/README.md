# TerrainFoundation02 · Stage 27 峡谷、河流与地表材质基础

> 项目：AI代码动画与3D影视制作知识库  
> 阶段：Stage 27（课程 TERR-04 / TERR-05 / TERR-06 + TASK-A 真实 DEM + TASK-B 网格进阶 + TASK-C 跨模块组合）  
> 分支：`learning/terrain-foundation-02`  
> 基线：Stage 26 正式归档 HEAD `bb775ff7ad267064d7d2550829d5de1f02264aad`（`learning/terrain-foundation-01`）  
> 内容冻结提交：`d0dd7aa3d29646ac0813482bc5ff5b709a17f857`（技术内容与资产自此冻结）；前序文档收尾提交：`056d4e0a064ed7376b63076582626f077a095c90`（仅文档）  
> 最终 HEAD：以最后一次提交完成后的 GitHub 分支 `learning/terrain-foundation-02` 实际 SHA 为准，由交付报告记录（不在提交自身文件中自引用）  
> 归档前审核基线 HEAD：`c92749bbccf69908a203692b51ff462eae37dca1`  
> 状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档仅同步文档、索引与审计证据，不修改技术内容）  
> 真实性等级：**GEOMETRY_VALIDATED**（TERR-04～06 为教学合成几何/材质参数；TASK-A 真实 DEM 仅验证采样/坐标/网格/可视化管线，不代表测绘/工程精度；不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）

## 1. 阶段定位

Stage 27 复用 Stage 26 已归档的 `terrain_mesh.js` / `elevation_grid.js` / `landforms.js` / Three.js 场景与测试体系，**不修改 Stage 26 归档成果、Stage 23～25 成果与 `main`**，新增可反复调用的峡谷/悬崖、水体、地表材质、真实 DEM 采样、网格进阶和跨通用模块组合资产。

| 模块 | 内容 | 核心输出 |
|---|---|---|
| TERR-04 | 峡谷、悬崖与陡坡 | V/U/箱形峡谷参数化剖面、近垂直崖壁/陡坡/崩积坡、分区与陡坡网格诊断 |
| TERR-05 | 河流、湖泊与海岸 | 河道与河谷、湖盆与岸线、海岸/沙滩/崖带、水面网格与水体材质预设 |
| TERR-06 | 岩石、土壤与地表材质 | 5 种 PBR 材质参数、高程/坡度/朝向/联合混合、三平面投影、接缝与岩层/节理/裂隙教学表达 |
| TASK-A | 真实 DEM 小规模接入（DEM-XY-01 非等距 X/Y 网格） | Copernicus DEM GLO-90 采样（Open-Meteo Elevation API）、来源/许可/CRS/基准记录、dx=190.332348 m / dy=276.35 m 非等距真实网格（范围 3045.3176×4421.6 m）与合成对照 |
| TASK-B | 地形网格进阶 | 特征线约束 TIN、陡峰面积加权法线、陡坡红绿细分、独立悬崖垂直面网格 |
| TASK-C | 通用模块组合 | GEN-TER-01/02 + GEN-ROAD-01 + GEN-WAT-01 + GEN-CMP-01 组合适配器与回归 |

## 2. 快速开始

所有 Node 脚本在 `experiments/TerrainFoundation02/` 目录下运行（Node v22）：

```powershell
node scripts/fetch_real_dem.mjs        # 重新抓取真实 DEM 采样（可选；需要网络；已生成数据在 data/）
node scripts/export_stage27_assets.mjs # 导出 assets/stage27_assets.json 与 validation/stage27_mesh_metrics.json
node tests/test_terr04.mjs
node tests/test_terr05.mjs
node tests/test_terr06.mjs
node tests/test_dem.mjs
node tests/test_mesh_advanced.mjs
node tests/test_generic_regression.mjs
node tests/test_cross_module.mjs
node tests/test_browser_qa.mjs
node tests/test_documents.mjs
```

Blender 资产构建（Blender 4.5 后台）：

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python scripts\build_blender_assets.py
```

一键执行全部检查并生成汇总：

```powershell
node tests/run_all.mjs
```

Three.js 页面需从仓库根通过本地静态服务器打开（引用共享 `three.min.js`）：

- 场景文件：`experiments/TerrainFoundation02/src/scenes/terrain27.html`
- 内嵌 API：`window.TERRAIN27`（`setCourse` / `setFeature` / `setDisplayMode` / `setView` / `getInfo` / `probe`）

## 3. 目录结构

```
experiments/TerrainFoundation02/
├── config/terrain_params.js              # 唯一参数源 TERRAIN_PARAMS27
├── src/core/
│   ├── canyon_cliff.js                   # TERR-04 峡谷/悬崖/陡坡
│   ├── water_system.js                   # TERR-05 河流/湖泊/海岸/水体材质
│   ├── surface_material.js               # TERR-06 材质库/混合/三平面/岩层节理
│   ├── dem_adapter.js                    # TASK-A 真实 DEM 校验/解析/坐标/网格
│   └── mesh_advanced.js                  # TASK-B 约束 TIN/法线/细分/崖面
├── src/generic/terrain27_cross_modules.js # TASK-C 跨模块兼容适配器（不改原模块）
├── src/scenes/terrain27.html + terrain27_scene.js + dem_data.js
├── scripts/fetch_real_dem.mjs · export_stage27_assets.mjs · build_blender_assets.py
├── data/real_dem_mount_rainier.json / .asc
├── assets/stage27_assets.json + TERRAIN02_stage27_library.blend
├── tests/（9 套件）· validation/（机器可读报告）· logs/
├── knowledge/TERR-04～06 完整知识文档 · lessons/TERR-04～06 课程导读
├── TERR_04/ TERR_05/ TERR_06/（课程交付清单）
├── reports/（阶段报告 + TASK-A/B/C 专题 + DEM-XY-01 调查报告 + 测试报告 + archive 修正前报告）
├── GAPS/STAGE27_GAPS.md · evidence/EVIDENCE_INDEX.md
├── renders/views/（Three.js QA 截图）
└── README.md · CONVENTIONS.md · TERRAIN_TOTAL_INDEX.md · GENERIC_MODULES_EXTENSION.md · package.json
```

## 4. 关键事实与限制

- **教学合成 vs 真实数据**：TERR-04～06 的峡谷、悬崖、河流、湖泊、海岸、岩层节理等全部为参数化教学合成模型（`teaching_assumption: true`），非真实地质/水文/生态模型；`data/real_dem_mount_rainier.json` 为真实公开 DEM 采样（Copernicus DEM GLO-90 via Open-Meteo Elevation API，17×17，289 点，EPSG:4326，EGM2008，DSM），**只证明数据读取/坐标/网格/可视化管线**，不代表测绘精度、DTM 或工程高程基准转换，不关闭 GAP-183/189。
- **DEM-XY-01 非等距网格与坐标边界**：真实 DEM 局部米制换算使用 `gridSpacingMeters`（`dx_m=190.332348 m`、`dy_m=276.35 m`，非等距，dx/dy≈0.688737；`x(i)=i*dx, y(j)=j*dy, z=原始高程`），网格物理范围 `3045.3176 × 4421.6 m`（Y/X 宽高比 1.451934），`cell_size_m=null`、`non_uniform_grid=true`，由 `buildNonUniformDemMesh` 构建（未修改 Stage 26 核心源码），几何报告 `validation/dem_nonuniform_geometry_report.json`。不再用统一平均格距 233.3 m（历史字段 `approx_cell_size_m` 仅作数据集元数据）；若用平均格距末列/末行误差约 ±688.141216 m。该换算为**局部等距圆柱近似**，仅适用于当前教学小窗口 lat 46.83～46.87 / lon −121.78～−121.74，不是标准投影/GIS/测绘/工程坐标（无 UTM 正算/跨带/基准转换）。Three.js 显示层 0.35× 垂直缩放仅用于显示（`horizontal_scale_modified=false`，资产无垂直夸张）。修正前证据：`validation/pre_fix_dem_geometry_snapshot.json`、`reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md`；修正调查：`reports/DEM_X_Y_SPACING_INVESTIGATION.md`。
- **测试计数**：9 套件 92/92 PASS（DEM 19/19，含 DEM-XY-01 新增 DEM-10～19）；Blender 18/18 对象 ok + 重开验证；Three.js QA 11/11 + 12 截图。
- **河流/湖泊/海岸表述边界**：河网汇流、河道宽度/深度变化、湖盆容量代理 `capacity_proxy_m3` 均为可解释的教学形态表达，**不得描述为真实水文计算、汇流模拟或工程水力分析**。
- **网格进阶边界**：特征线约束 TIN 仅做加密采样 + 约束边翻转恢复（内部特征线 64/64 恢复；凸包边界共线点仍可能无法恢复）；法线改善仅改变顶点法线计算（面积加权），不修改三角拓扑；陡坡局部细分仅红绿细分 `max_level=1`；悬崖独立崖面网格仅衔接顶/脚边界，不处理悬挑/凹腔。不实现四叉树/流式加载/GPU 地形系统。
- **材质**：PBR 参数与混合权重为教学公式；Blender 节点为 Principled BSDF + Mapping/Noise/Voronoi/Bump 的程序化教学近似，不是完整世界坐标三平面着色器；Three.js 使用顶点色模拟混合显示，不代表真实纹理烘焙/Shader。
- **保护**：未修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；未修改/覆盖 Stage 26 归档成果与 Stage 23～25 已有成果；GEN-TER-01/ROAD/WAT/CMP 原文件只读复用（SHA256 校验见 `tests/test_generic_regression.mjs`）。
- **GAP**：GAP-182～190 结合本阶段实际进展更新说明，**全部保持 OPEN**；历史 GAP-163、177、181 等保持 OPEN；不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。

## 5. 关联入口

- 地形领域总索引：[TERRAIN_TOTAL_INDEX.md](./TERRAIN_TOTAL_INDEX.md)
- 通用模块扩展说明：[GENERIC_MODULES_EXTENSION.md](./GENERIC_MODULES_EXTENSION.md)
- 阶段报告：[reports/STAGE27_REPORT.md](./reports/STAGE27_REPORT.md)
- 归档审计：[reports/STAGE27_ARCHIVE_REPORT.md](./reports/STAGE27_ARCHIVE_REPORT.md) · [validation/archive_consistency_report.json](./validation/archive_consistency_report.json)
- 测试报告：[reports/STAGE27_TEST_REPORT.md](./reports/STAGE27_TEST_REPORT.md)
- TASK 专题：[TASK_A_REAL_DEM_REPORT.md](./reports/TASK_A_REAL_DEM_REPORT.md) · [DEM_X_Y_SPACING_INVESTIGATION.md](./reports/DEM_X_Y_SPACING_INVESTIGATION.md) · [TASK_B_MESH_ADVANCED_REPORT.md](./reports/TASK_B_MESH_ADVANCED_REPORT.md) · [TASK_C_CROSS_MODULE_REPORT.md](./reports/TASK_C_CROSS_MODULE_REPORT.md)
- GAP 记录：[GAPS/STAGE27_GAPS.md](./GAPS/STAGE27_GAPS.md)
- 证据索引：[evidence/EVIDENCE_INDEX.md](./evidence/EVIDENCE_INDEX.md)
- 约定：[CONVENTIONS.md](./CONVENTIONS.md)