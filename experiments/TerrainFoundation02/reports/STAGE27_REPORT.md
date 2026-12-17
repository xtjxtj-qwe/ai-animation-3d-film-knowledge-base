# Stage 27 阶段报告 · 峡谷、河流与地表材质基础

> 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`  
> 分支：`learning/terrain-foundation-02`  
> 基线：Stage 26 正式归档 HEAD `bb775ff7ad267064d7d2550829d5de1f02264aad`（`learning/terrain-foundation-01`）  
> 实现提交 SHA：`089e093955785af521471d6a1cc8318fd28507c6`（feat(terrain): complete stage 27 canyon, water, surface materials and DEM experiments）  
> DEM-XY-01 修正提交 SHA：`5d88328115614d081682db2452724bd7885617aa`（fix(terrain): correct non-uniform DEM X/Y spacing (DEM-XY-01)）  
> 内容冻结提交：`d0dd7aa3d29646ac0813482bc5ff5b709a17f857`（DEM-XY-01 修正与 SHA 回填完成后的提交；技术内容与资产自此冻结）  
> 前序文档收尾提交：`056d4e0a064ed7376b63076582626f077a095c90`（docs(terrain): record final Stage 27 HEAD SHA；仅文档 SHA 记录修正，不改技术内容）  
> 归档前审核基线 HEAD：`c92749bbccf69908a203692b51ff462eae37dca1`（独立技术审核通过的归档前分支 HEAD）  
> 最终 HEAD：以最后一次提交完成后的 GitHub 分支 `learning/terrain-foundation-02` 实际 SHA 为准，由交付报告记录，不在提交自身文件中自引用  
> 状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档仅同步状态、文档、索引与审计证据，不修改技术内容、不启动 Stage 28）  
> 真实性等级：**GEOMETRY_VALIDATED**（TASK-A 真实 DEM 仅限采样与可视化管线验证；未提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）

## 1. 执行摘要

Stage 27 在现有仓库的新分支 `learning/terrain-foundation-02` 上，从 Stage 26 正式归档 HEAD 创建并继承其成果；未修改 `main`、未修改 Stage 23～25 与 Stage 26 归档成果、未新建仓库。本阶段完成：

- 三门课程 TERR-04（峡谷、悬崖与陡坡）、TERR-05（河流、湖泊与海岸）、TERR-06（岩石、土壤与地表材质）的完整知识文档、课程导读、参数化核心模块、Blender 资产和 Three.js 验证场景；
- TASK-A 真实 DEM 调查与小规模接入（Copernicus DEM GLO-90 / Open-Meteo Elevation API，17×17 Mount Rainier 采样）；
- TASK-B 地形网格进阶有限范围实验（断裂线约束 TIN、陡峰法线连续性改善、陡坡红绿细分、悬崖独立崖面衔接）；
- TASK-C 跨通用模块基础组合验证（GEN-TER-01/02 + GEN-ROAD-01 + GEN-WAT-01 + GEN-CMP-01，原模块零修改）；
- 独立审核修正 DEM-XY-01：将真实 DEM 局部米制网格由统一平均 `cell_size_m=233.3 m` 改为 X/Y 独立 `dx=190.332348 m` / `dy=276.35 m` 的非等距网格（物理范围 3045.3176 × 4421.6 m），补充 DEM-10～19 测试、几何检查报告、Blender/Three.js 同步与修正前证据保留；
- 自动化测试 9 套件、92/92 项通过（DEM 套件 19/19）；机器可读指标、Blender 几何报告、Three.js 浏览器 QA 报告与截图；
- GAP-182～190 说明更新，全部保持 OPEN（GAP-183/189 补充 DEM-XY-01 进展但未关闭）；知识库索引/根文档同步。

## 2. 仓库与基线核对

| 项 | 结果 |
|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 分支 | `learning/terrain-foundation-02`（从 `learning/terrain-foundation-01` HEAD 创建） |
| 基线 HEAD | `bb775ff7ad267064d7d2550829d5de1f02264aad`（Stage 26 正式归档后 HEAD） |
| `main` / `origin/main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改） |
| 用户未跟踪文件 | 3 个 `.miora` 文件保持不提交 |
| 复用模块 | Stage 26 `elevation_grid.js` / `terrain_mesh.js` / `landforms.js`；Stage 25 `terrain.js` / `road_generator.js` / `water_river.js` / `scene_composer.js`；原文件未修改（GR-01 哈希校验） |

## 3. 交付内容

### 3.1 TERR-04 峡谷、悬崖与陡坡

- 模块：`src/core/canyon_cliff.js`；参数：`config/terrain_params.js` `canyon` / `cliff`。
- 预设：V 形/U 形/箱形峡谷（49×49，10 m 格距，2401v/4608t）；近垂直崖壁/陡坡/崩积坡/碎石堆（49×41，8 m 格距，2009v/3840t）。
- 校验：V/U/BOX `flat_floor_fraction` 0.10/0.364/0.714，max slope 58.967°/63.345°/81.415°；崖壁分区与陡坡诊断。
- 资产/场景：Blender collection `TERR04_Canyon_Cliff_SteepSlope`（6 对象）；Three.js 6 案例通过。

### 3.2 TERR-05 河流、湖泊与海岸

- 模块：`src/core/water_system.js`；参数：`water`（含 river/lake/coast 场景与 3 个水体材质预设）。
- 河流：水位 36→8 m，宽 37.44→66.04 m，深 4.9→9.1 m，水面 98v/96t；河谷切入、两岸高于水位。
- 湖泊：湖心 18 m、水位 42 m、最大水深 24 m、岸线 122 段、`capacity_proxy_m3` 850836.8（几何代理量），水面 49v/48t。
- 海岸：岸线 45 段、沙滩最大坡度 8.03°、崖带最大坡度 74.691°，水面 170v/288t。
- 资产/场景：Blender collection `TERR05_Water_River_Lake_Coast`（6 对象）+ 3 水体材质；Three.js 3 案例通过。

### 3.3 TERR-06 岩石、土壤与地表材质

- 模块：`src/core/surface_material.js`；参数：`material`（5 PBR 材质、混合阈值、岩层节理参数）。
- 5 种材质：rock/soil/grass/sand/gravel；5 种混合模式（elevation/slope/aspect/height_slope/combined）。
- 权重：无负权重、权重和误差 0；combined 最大邻接权重差 0.812（≤0.9）；接缝一致性所有模式 `max_delta=0`；三平面权重和=1。
- 岩层/节理/裂隙：4 层、2 组节理、平均裂隙密度 0.295、高裂隙单元 82。
- 资产/场景：5 个 `TERR06_PBR_*` 材质节点（Principled BSDF + Mapping/Noise/Voronoi/Bump 教学近似）；Three.js 3 模式通过。

### 3.4 TASK-A 真实 DEM 数据源调查与小规模接入

详见 `reports/TASK_A_REAL_DEM_REPORT.md`。摘要：
- 数据源：Open-Meteo Elevation API（底层 Copernicus DEM GLO-90 / COP-DEM GLO-90，3 arcsec / 约 90 m，EPSG:4326，EGM2008，DSM，Free & Open licence + Open-Meteo 条款）。
- 区域：Mount Rainier 附近（lat 46.83～46.87 / lon −121.78～−121.74），17×17、289 点；**DEM-XY-01**：X/Y 独立局部米制间距 `dx_m=190.332348 m`、`dy_m=276.35 m`（非等距，dx/dy ≈ 0.688737），物理范围 `3045.3176 × 4421.6 m`（Y/X 宽高比 1.451934），`cell_size_m=null`、`non_uniform_grid=true`；旧平均格距 `233.3 m`（精确平均 233.341174）仅作为历史字段/修正前错误证据保留，不再用于网格，若用平均格距末列/末行误差约 ±688.141216 m；高程 2882–4399 m，relief 1517 m，mean 3688.315 m；获取时间 2026-12-16T18:47:23.319Z；SHA256 前缀 `75db08811f2b4005`。
- 管线：`fetch_real_dem.mjs`（curl.exe 抓取）→ 校验 → `dem_adapter.js` 局部米制换算（`gridSpacingMeters`，局部等距圆柱近似，仅适用于当前教学小窗口）→ 新增 `buildNonUniformDemMesh` 非等距网格（289v/512t，x=i*dx / y=j*dy / z=原始高程；法线按 dx/dy 独立梯度；`validateMesh` ok；未改 Stage 26 核心源码）→ `nonUniformGeometryReport` 输出 `validation/dem_nonuniform_geometry_report.json`（ok=true，X/Y 间距误差 0，CCW 512/512，法线 invalid 0，bounds [0,0,2882]–[3045.3176,4421.6,4399]）→ Blender 对象 bounds `[0, 0, 2882, 3045.3176, 4421.6, 4399]`（`dem_spacing_check`）→ Three.js 显示（显示层 0.35× 垂直缩放仅显示，X/Y 水平尺度不修改，资产几何无垂直夸张）；与 Stage 26 合成地形（49×49，10 m，relief 106.1 m）对照。
- 局限：仅 API 采样，不是下载/核验原始 GeoTIFF/DTED 瓦片；未验证绝对精度/定位/基准转换/DTM；局部米制为局部等距圆柱近似而非标准投影正算；GAP-183、GAP-189 保持 OPEN。详见 `reports/DEM_X_Y_SPACING_INVESTIGATION.md`。

### 3.5 TASK-B 地形网格进阶

详见 `reports/TASK_B_MESH_ADVANCED_REPORT.md`。摘要：
- 特征线约束 TIN（box_canyon）：加密采样 + 约束边翻转恢复；2466v/4736t；64/64 约束边恢复；边界共线点可能无法恢复是限制。
- 陡峰法线连续性改善（karst_peak_forest）：面积加权顶点法线；失配 3→0，min dot −0.1078→0.0798；**未修改拓扑/未翻转三角形**；Stage 26 原始 3 个异常记录保留，GAP-186 保持 OPEN。
- 陡坡局部细分（talus_apron）：红绿细分 max_level=1；3840→4160 三角形，2009→2170 顶点，陡坡原始三角形 80，非流形边 0、tjunction_risk=false。
- 悬崖垂直面衔接（vertical_cliff）：独立崖面 40 quads（160v/80t），顶/脚接缝误差 0、最大水平空隙 0；不含悬挑/凹腔。
- 明确未实现：四叉树、流式加载、GPU 位移、完整约束 Delaunay、误差界与简化。

### 3.6 TASK-C 通用模块组合

详见 `reports/TASK_C_CROSS_MODULE_REPORT.md`。摘要：适配器未修改原模块；GEN-TER-01/02 + GEN-ROAD-01 + GEN-WAT-01 + GEN-CMP-01 组合 49 地形 patch + 32 道路构件 + 4 河流构件 = 85 构件、3 模块、2 关系；道路-地形最大间隙 0 m（容差 0.05 m）；河道中心地形 15 m < 水位 22 m、两岸约 32.7 m > 水位；原始模块哈希回归通过。

## 4. 测试与验证结果

- Node 测试：9 套件 92/92 PASS（TERR04 10、TERR05 10、TERR06 10、DEM 19（含 DEM-XY-01 新增 DEM-10～19）、网格进阶 9、通用回归 6、跨模块 6、浏览器 QA 11、文档检查 11）。详见 `reports/STAGE27_TEST_REPORT.md` 与 `validation/stage27_test_summary.json`。
- DEM-XY-01 专项：`validation/dem_nonuniform_geometry_report.json`（只读几何检查报告）；修正前证据 `validation/pre_fix_dem_geometry_snapshot.json` 与 `reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md` 保留；`reports/DEM_X_Y_SPACING_INVESTIGATION.md` 记录修正前后对照。
- Blender 4.5：`assets/TERRAIN02_stage27_library.blend` 18/18 对象 ok（28933 顶点/54976 三角形），重开验证通过，`winding_negative_total=0`；10 材质全部含 Principled BSDF，5 个 PBR 材质节点完整。
- Three.js：headless Chrome（debugPort 9422，1280×720，SwiftShader）11/11 PASS；12 张截图保存 `renders/views/stage27_*.png`；`pageErrors=0`。
- 证据：`validation/stage27_mesh_metrics.json`、`validation/stage27_blender_report.json`、`validation/browser_qa_report.json`、`validation/terr03_perf_sync.json`（DOC-11）、`evidence/EVIDENCE_INDEX.md`。

## 5. 关键指标对照（Stage 26 → Stage 27）

| 项 | Stage 26 归档 | Stage 27 新增/变化 |
|---|---|---|
| 课程 | TERR-01～03 | 新增 TERR-04～06（3 门） |
| 核心模块 | terrain/elevation/landforms/mesh | 新增 canyon_cliff / water_system / surface_material / dem_adapter / mesh_advanced + 跨模块适配器 |
| 网格规模 | 49×49 / 49×41 阶梯地形 | 新增峡谷 49×49、水系 49×49、崖坡 49×41、DEM 17×17（289v/512t）、约束 TIN 2466v/4736t、细分 2170v/4160t、崖面 160v/80t |
| 材质 | 基础几何/展示 | 5 PBR 材质 + 3 水体材质预设 + Blender 程序化节点教学近似 |
| 真实数据 | 合成教学数据（GAP-189 OPEN） | 新增 Copernicus GLO-90 小块真实采样管线（仍 OPEN，非测绘精度） |
| 陡峰法线 | 3/2048 解析法线失配（记录为限制） | 改进法线实验 0 失配（不改拓扑，原记录保留，GAP-186 OPEN） |
| 测试 | 77/77 | 92/92（9 套件；DEM 19/19） |
| 真实性等级 | GEOMETRY_VALIDATED | GEOMETRY_VALIDATED（未提升） |

## 6. GAP 与真实性状态

- GAP-182～190 全部保持 **OPEN**（详见 `GAPS/STAGE27_GAPS.md` 与根 `00_Overview/GAPS.md`）；历史 GAP-163、177、181 等保持 OPEN。
- 真实性等级保持 `GEOMETRY_VALIDATED`；未标记 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- 未将合成高程标记为真实 DEM；真实 DEM 采样单独记录来源与验证范围；河流/湖泊/海岸/材质均标注教学边界。

## 7. 未解决问题与限制

1. 真实 DEM 仅 API 采样，未下载原始瓦片/未做绝对精度/基准转换/DTM；许可未做法务审核（GAP-189）。
2. 特征线约束 TIN 在凸包边界共线点可能无法恢复约束边；未实现完整约束 Delaunay/误差界（GAP-186）。
3. 法线改善仅面积加权实验网格，未统一硬边/平滑管线、未修改 Stage 26 资产（GAP-186）。
4. 陡坡细分仅红绿细分 max_level=1；未做自适应四叉树/流式/GPU 位移（GAP-186）。
5. 悬崖独立崖面不含悬挑/凹腔/崖顶圆角；高度场仍不能直接表达垂直面。
6. 河流/湖泊/海岸/材质为教学形态与参数，不是真实水文/地质/生态/工程模型（GAP-182/184/185/190）。
7. 水体材质/三平面投影以参数与顶点色演示为主；未实现真实世界坐标三平面 Shader、UV 展开、纹理烘焙与跨浏览器/GPU 验证（GAP-188）。
8. 跨模块组合仅基础 river grid 单场景；未合并 GEN-TER-01/02 命名空间、未集成 GEN-ASM/KIN（GAP-187）。
9. 阶段报告已回填实现提交 SHA、DEM-XY-01 修正提交 SHA 与内容冻结提交 SHA；前序文档收尾提交为 `056d4e0a064ed7376b63076582626f077a095c90`（仅文档）；归档前状态为“开发完成，等待独立审核”，2026-12-17 经独立审核通过后更新为“独立审核通过，正式归档完成”（归档前审核基线 `c92749bbccf69908a203692b51ff462eae37dca1`）；最终 HEAD 以最后一次提交完成后的 GitHub 分支实际 SHA 为准（由交付报告记录）。
10. 真实 DEM 局部米制换算为局部等距圆柱近似（dx/dy 独立、非等距网格），仅适用于当前教学窗口；未做投影变形分级/标准投影正算/基准转换（GAP-183）；归档不改变该技术边界，GAP-183 继续保持 OPEN。

## 8. 提交与真实 SHA

- 实现内容提交：`089e093955785af521471d6a1cc8318fd28507c6`（feat(terrain): complete stage 27 canyon, water, surface materials and DEM experiments）
- DEM-XY-01 修正提交：`5d88328115614d081682db2452724bd7885617aa`（fix(terrain): correct non-uniform DEM X/Y spacing (DEM-XY-01)）
- 内容冻结提交：`d0dd7aa3d29646ac0813482bc5ff5b709a17f857`（DEM-XY-01 修正与 SHA 回填完成后的提交；技术内容与资产自此冻结，后续仅文档收尾）
- 前序文档收尾提交：`056d4e0a064ed7376b63076582626f077a095c90`（docs(terrain): record final Stage 27 HEAD SHA；仅记录 SHA 与文档同步，不改技术源码/模型/参数/资产）
- 最终 HEAD：以最后一次提交完成后的 GitHub 分支 `learning/terrain-foundation-02` 实际 SHA 为准，由交付报告记录，不在提交自身文件中自引用
- 说明：提交 SHA 均来自真实 `git commit` / `git rev-parse HEAD`；内容冻结提交、前序文档收尾提交与最终分支 HEAD 的语义分开记录，不将前序提交误标为“最终 HEAD”。

## 9. 正式归档记录（2026-12-17）

- **状态变更**：归档前状态 `开发完成，等待独立审核` → 归档后状态 **`独立审核通过，正式归档完成`**（归档主题：TERRAIN-FOUNDATION-02 峡谷、河流与地表材质基础；课程/任务：TERR-04、TERR-05、TERR-06、TASK-A、TASK-B、TASK-C、DEM-XY-01）。
- **归档依据**：Stage 27 已通过独立技术审核；归档前审核基线 HEAD `c92749bbccf69908a203692b51ff462eae37dca1`；内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`；前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90`。
- **归档提交与最终 HEAD**：本次正式归档提交 SHA 与 GitHub 分支 `learning/terrain-foundation-02` 当前真实 HEAD 由交付报告记录；按 SHA 语义规则，不在归档提交自身文件中自引用自己的 SHA，也不为追求文件内 HEAD 与新提交一致而无限追加回填提交。
- **归档范围**：仅同步归档状态、Stage 27 文档、根知识库索引/路线图/CHANGELOG/GAPS 与新增归档审计证据；**不重新开发技术内容，不修改已审核通过的模型、算法、参数、资产、知识文档技术结论与测试证据**；归档相对归档前审核基线零技术文件变更。
- **保留的技术结果（引用，不重跑、不改写）**：9/9 套件 **92/92 PASS**（TERR-04 10/10、TERR-05 10/10、TERR-06 10/10、DEM 19/19、网格进阶 9/9、GEN-TER 回归 6/6、跨模块 6/6、Three.js 浏览器 QA 11/11、归档前文档检查 11/11）；Blender `TERRAIN02_stage27_library.blend` **18/18 对象通过**（28933 顶点/54976 三角形，`winding_negative_total=0`，重开验证通过，10 材质）；Three.js **11/11 QA 通过** + 12 截图；DEM-XY-01 几何检查 `ok=true`（dx=190.332348 m、dy=276.35 m、X/Y 独立非等距、289 顶点/512 三角形、CCW 512/512、法线 invalid 0、bounds `[0,0,2882]–[3045.3176,4421.6,4399]`，原始数据与修正前证据保留）。
- **边界与保护**：GAP-182～190 全部保持 OPEN（历史 GAP-163/177/181 保持 OPEN）；真实性等级保持 `GEOMETRY_VALIDATED`，未提升为 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`；真实 DEM 仍仅代表采样、坐标、网格和可视化管线验证，不代表测绘或工程精度；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改；Stage 23～26 原成果未修改/未覆盖；不启动 Stage 28。
- **归档审计证据**：`reports/STAGE27_ARCHIVE_REPORT.md`、`validation/archive_consistency_report.json`（由 `tests/check_stage27_archive.mjs` 执行）。归档后独立审计与归档前 `test_documents.mjs`/`document_check_report.json` 分开记录；`document_check_report.json` 保留为归档前文档检查 11/11 快照，不改写其口径，也不把文档检查 PASS 冒充技术测试。