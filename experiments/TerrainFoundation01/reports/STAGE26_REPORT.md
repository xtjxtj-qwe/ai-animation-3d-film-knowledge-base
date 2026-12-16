# Stage 26 交付报告 · 地形基础与空间表达（TERR-01～03）

> 状态：**独立审核通过，正式归档完成**  
> 归档日期：`2026-12-17`  
> 最终审核 HEAD：`17690398420a00721b3f0e62bac685661df5aab6`  
> 本次归档提交 SHA：`0f21372096b13b66e6d1437b04a1af9ed14de572`（最终归档 HEAD 为其后的 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准）  
> 分支名称：`learning/terrain-foundation-01`  
> 基线 SHA：`03b745f1b84bd53221c5451332bc27abe4ed5219`  
> 阶段实现提交 SHA：`9cff48970dd22afd9ba94b8a5bac9e6b0223a025`  
> SHA 回填提交（原阶段最终 HEAD）：`46f68a6c1bb794daf4a1222e621b33dd1091f498`  
> 独立审核修正提交：`91865609162c0d9d2a383278de58d9806bed5aec`（fix(terrain): harden stage 26 mesh seams, tile bounds, and adapters；修正后最终 HEAD 为该提交之后的 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准）  
> 最终审核收尾（TASK-01～03）：修正提交 `b1f2c455a706c0df7ceb3da68fe3e4f3f18b8eb7`（fix(terrain): finalize stage 26 audit investigation and metrics；最终 HEAD 为其后的 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准；详见 §15）  
> 实验目录：`experiments/TerrainFoundation01/`  
> 真实性等级上限：**GEOMETRY_VALIDATED**（教学合成高程 + 参数化教学地貌；非真实 DEM/GIS/地质/工程模型；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）

## 1. 分支、基线与提交记录

| 项 | 值 |
|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 分支 | `learning/terrain-foundation-01`（从指定基线创建） |
| 基线 SHA | `03b745f1b84bd53221c5451332bc27abe4ed5219` |
| `main` | 未修改（保持原状） |
| 提交记录 | 阶段实现提交 `9cff48970dd22afd9ba94b8a5bac9e6b0223a025`（feat(terrain): complete stage 26 terrain foundation and spatial expression）；SHA 回填提交 `46f68a6c1bb794daf4a1222e621b33dd1091f498`（docs(terrain): record stage 26 implementation commit SHA）；独立审核修正提交见 §14；最终审核收尾提交 `b1f2c455a706c0df7ceb3da68fe3e4f3f18b8eb7`（fix(terrain): finalize stage 26 audit investigation and metrics），最终 HEAD 为其后的 SHA 回填提交（见 §15/交付消息）；`git log --oneline 03b745f1b84bd53221c5451332bc27abe4ed5219..HEAD` 可查完整记录 |
| 当前状态 | **独立审核通过，正式归档完成**（归档日期 2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`；详见 §16） |

## 2. 三门课程完成情况

| 课程 | 名称 | 完成情况 | 证据 |
|---|---|---|---|
| TERR-01 | 地形坐标、高程与地形数据 | 完成：WGS84/Web Mercator/UTM/局部 EN/单位换算；33×33 教学高程样例（3 nodata + 1 个 9999 m 异常）；清洗/重采样/垂直夸张/双线性；Horn 坡度坡向/粗糙度/marching squares 等高线/山体阴影/剖面；SVG 与 Three.js 展示；失败案例 | `validation/terrain01_tests.json` **18/18 PASS** |
| TERR-02 | 地貌学基础与地貌分类 | 完成：地貌学基础与 9 类分类体系；9 种确定性参数化模型（山地/丘陵/平原/高原/盆地/河谷/峡谷/喀斯特峰林/冰川谷）；每类形态特征规则 9/9 PASS；剖面与机制/参数说明；与 TERR-01/03 关联索引；失败案例 | `validation/terrain02_tests.json` **10/10 PASS** |
| TERR-03 | 地形网格、拓扑与三维表达 | 完成：规则网格与 Bowyer–Watson TIN；网格质量检查（索引/法线/退化/重复/边界）；LOD0/1/2；2×2 分块与接缝检查；Blender 资产与 Three.js 转换链（Blender `.blend` + Three.js 场景）；性能/内存指标；失败案例 | `validation/terrain03_tests.json` **14/14 PASS**；Blender **16/16**；浏览器 QA **12/12** |

## 3. 文件清单

### 3.1 配置、核心模块与通用扩展

- `config/terrain_params.js` — 唯一参数源 T26（教学数据、网格/LOD/分块、9 地貌参数、真实性声明）
- `src/core/geo_reference.js` — Web Mercator / UTM / 局部 EN 正反算、球面距离、DMS、m/ft 换算、`validateGeoref`
- `src/core/teaching_data.js` — 确定性合成教学高程（seed=2601，含注入缺失/异常）
- `src/core/elevation_grid.js` — 校验/统计/清洗（IQR k=8 + 邻域均值填缺）/重采样/双线性/垂直夸张
- `src/core/terrain_analysis.js` — Horn 3×3 坡度坡向、粗糙度、marching squares 等高线、坡向分级、山体阴影、剖面
- `src/core/terrain_mesh.js` — 规则网格、Delaunay TIN（支持 `sampleStep`/`step`）、LOD、2×2 分块、接缝报告、`validateMesh`
- `src/core/landforms.js` — 9 种地貌参数函数、`landformMetrics`、`FEATURE_RULES`、`validateLandform`
- `src/generic/gen_terrain_02.js` — **GEN-TER-02** 扩展通用模块（能力审计、剖面↔栅格适配、栅格/网格 API 转发、`.legacy` 透传 GEN-TER-01）
- `src/scenes/terrain.html`、`src/scenes/terrain_scene.js` — Three.js 交互场景（`window.TERRAIN26`）

### 3.2 脚本与数据/资产

- `scripts/generate_teaching_data.mjs` → `data/teaching_terrain.json`、`teaching_terrain_clean.json`、`teaching_terrain_cleaning_report.json`
- `scripts/export_terrain_assets.mjs` → `assets/terrain_meshes.json`、`validation/mesh_metrics.json`、`data/landforms_metrics.json`
- `scripts/generate_drawings.mjs` → `drawings/TERR-01_contours.svg`、`TERR-01_slope_aspect.svg`、`TERR-02_landform_profiles.svg`、`TERR-03_lod_wireframes.svg`
- `scripts/build_blender_asset.py` → `assets/TERRAIN01_stage26_library.blend`、`validation/blender_geometry_report.json`
- `renders/views/terrain_*.png` — 9 张浏览器截图证据

### 3.3 文档、测试与报告

- 知识文档：`knowledge/TERR-01_地形坐标高程与地形数据.md`、`knowledge/TERR-02_地貌分类与参数化模型.md`、`knowledge/TERR-03_地形网格拓扑与三维表达.md`
- 课程导读：`lessons/TERR-01.md`、`lessons/TERR-02.md`、`lessons/TERR-03.md`
- 索引与规范：`README.md`、`CONVENTIONS.md`、`TERRAIN_TOTAL_INDEX.md`、`GENERIC_MODULES_EXTENSION.md`、`TERR_01/README.md`、`TERR_02/README.md`、`TERR_03/README.md`、`evidence/EVIDENCE_INDEX.md`
- 测试：`tests/test_terrain01.mjs`、`test_terrain02.mjs`、`test_terrain03.mjs`、`test_generic_regression.mjs`、`test_browser_qa.mjs`、`test_documents.mjs`、`run_all.mjs`、`test_utils.mjs`
- 报告与 GAP：`reports/STAGE26_REPORT.md`、`reports/STAGE26_TEST_REPORT.md`、`GAPS/STAGE26_GAPS.md`、`validation/stage26_test_summary.json`、`package.json`
- 根知识库更新：`00_Overview/INDEX.md`（§46，V1.13）、`ALIASES.md`、`aliases.json`、`GAPS.md`（GAP-182～190）、`CHANGELOG.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`README.md`

## 4. 新增与扩展的通用模块

- **复用评估（GEN-TER-01）**：原 `experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js` 仅支持分段矩形剖面（`createTerrain/validateTerrain/terrainHeightAt/terrainZRange/buildTerrain/fitStructuresToTerrain`），不支持真实高程栅格、坐标转换、网格质量控制、LOD 与分块；存在 mm 单位、无显式法线、分段阶跃边界、无宽度细分等问题。详见 `GENERIC_MODULES_EXTENSION.md`。
- **新增扩展（GEN-TER-02）**：`experiments/TerrainFoundation01/src/generic/gen_terrain_02.js`；提供 `audit()`、`createGridFromProfile`、`profileTerrainFromGridRow`、栅格清洗/查询/重采样与网格构建/校验转发；`.legacy` 与 GEN-TER-01 导出对象同引用（向后兼容）。
- **原文件保护**：GEN-TER-01 未修改，SHA256 `b1e378d3145a2157db2960bd3eeb266c7dd345b92092db7932c402873402097d`；GEN-ROAD-01/WAT-01/CMP-01/ASM-01/KIN-01 未修改。
- **回归测试**：`validation/generic_regression.json` **12/12 PASS**（含 3 个 GEN-TER-01 校验反例、融合规则正/负例、剖面↔栅格适配往返与边界采样混叠记录；独立审核新增 G2-06 非法剖面拒绝、G2-07 目标行 null/NaN/Infinity 拒绝、G2-08 非法行号/网格形状/数据长度拒绝）。

## 5. 自动化测试结果与证据

| 测试套件 | 脚本 | 报告 | 结果 |
|---|---|---|---|
| TERR-01 | `tests/test_terrain01.mjs` | `validation/terrain01_tests.json` | **18/18 PASS** |
| TERR-02 | `tests/test_terrain02.mjs` | `validation/terrain02_tests.json` | **10/10 PASS** |
| TERR-03 | `tests/test_terrain03.mjs` | `validation/terrain03_tests.json` | **14/14 PASS** |
| GEN-TER 回归 | `tests/test_generic_regression.mjs` | `validation/generic_regression.json` | **12/12 PASS** |
| Three.js 浏览器 QA | `tests/test_browser_qa.mjs` | `validation/browser_qa_report.json` | **12/12 PASS**（9 张截图，0 页面异常） |
| 文档与索引检查 | `tests/test_documents.mjs` | `validation/document_check_report.json` | **11/11 PASS**（新增 DOC-11 性能数字一致性） |
| **合计** | `tests/run_all.mjs` | `validation/stage26_test_summary.json` | **6/6 套件；77/77 检查 PASS，0 FAIL** |

每项检查均记录 `id / area / target / method / expected / actual / pass / cannot_prove`；完整清单见 `reports/STAGE26_TEST_REPORT.md`。测试通过只证明教学级公式、数据结构、拓扑与单机表达链一致，不关闭真实数据/测绘/工程/性能缺口。独立审核新增负例已实际执行：TERR-03 `MESH-10`（X/Y 接缝法线篡改）、`MESH-11`（tile Z bounds 非零/负高程/夸张）、`MESH-12`（nodata 邻域与非法参数）；GEN-TER 回归 `G2-06/07/08`（适配器拒绝非法输入）。

## 6. Blender 资产检查结果

- 文件：`assets/TERRAIN01_stage26_library.blend`（`validation/blender_geometry_report.json`；`.blend` SHA256 `9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4`，报告 16/16 ok；独立审核修正后因 tile bounds Z 改为实际 minZ/maxZ 已重新导出/重建；最终审核收尾 TASK-01 未修改几何/拓扑或重新导出资产，仅重跑 Blender 报告加入异常绕序诊断字段后 `.blend` SHA 更新）
- Blender 版本：4.5.10 LTS（后台 `--factory-startup`）；单位 METRIC、scale_length=1.0、METERS；X 东 / Y 北 / Z 高程（m）；场景自定义属性记录分支/基线/真实性/来源/夸张政策
- Collection：`TERRAIN_STAGE26_LIBRARY` 下 `TERR01_Teaching_Data`（规则网格 LOD0 + LOD1 + LOD2）、`TERR02_Landforms_9`（9 地貌）、`TERR03_Tiles_2x2`（4 分块）
- 对象：**16 个全部 ok（16/16）**；顶点 **12416**、三角形 **23168**；每个对象计数、有限坐标、多边形法线有效、零面积面 0、X/Y/Z 三轴边界与资产元数据一致（tile bounds 实际 Z：`T0_0 18.34–295.64`、`T0_1 67.54–292.36`、`T1_0 50.91–348.92`、`T1_1 114.31–378.72` m）；保存后 `open_mainfile` 重开验证 `reopen_verified=true`
- 已知限制：`karst_peak_forest` 的 3/2048 个三角形（polygon 0-based `[361, 1135, 1686]`）解析顶点法线均值与面法线点积 ≤0（`winding_negative_total=3`、dot_min `-0.1078`）；最终审核收尾 TASK-01 已核实三者 XY 有向面积均为 `+450 m²`、面法线 nz 均 >0、索引顺序符合统一朝上 CCW 绕序，**不是 winding/索引顺序错误**，属陡峰处解析顶点法线不连续限制，未翻转三角形/未改拓扑；详见 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md` 与 `validation/karst_normal_anomaly_report.json`；未导入 UV/材质/动画（GAP-186/188）

## 7. Three.js 运行验证结果

- 页面：`experiments/TerrainFoundation01/src/scenes/terrain.html` + `terrain_scene.js`；复用 Stage 17 `three.min.js`（未升级）
- 环境：Windows Chrome headless（SwiftShader/ANGLE，1280×720，CDP 9221→实际 9421）
- QA：`validation/browser_qa_report.json` **12/12 PASS**，0 页面异常：
  - 初始化 `ready=true`、首帧非背景像素占比约 0.21、`glError=0`；
  - 分辨率 1/2/4/8 → 顶点 1089/289/81/25；
  - 垂直夸张 2× Z 范围线性放大、恢复 1× 复原；
  - 5 种显示模式（高程/坡度/坡向/法线/线框）与等高线叠加（359 段、50 m 等高距）；
  - 9 种地貌逐一加载均 1089v/2048t；regular/TIN/LOD0 1089v/2048t；分块 4 块接缝 ok、max position diff 0；LOD 0/1/2 顶点 1089/289/81、三角形 2048/512/128；
  - 4 视角切换正常；7 项非法参数调用全部抛错异常被捕获；9 张截图非空
- 边界：仅单机 headless SwiftShader 验证，不证明跨浏览器/GPU/移动端兼容或成片质量（GAP-188）

## 8. 性能测试结果（Node v22，单机，仅回归基线）

来自 `validation/mesh_metrics.json` 顶层 `timings.*`（精确值；Node v22，单机，仅回归基线）：

- regular step1/2/4：3.89 / 1.039 / 0.26 ms，1089/289/81 顶点，2048/512/128 三角形；
- TIN step1：200.417 ms（1089v/2048t）；TIN step2：28.836 ms（289v/512t）；
- LOD0/1/2：1.746 / 0.456 / 0.194 ms；2×2 分块：3.002 ms（4×289v/4×512t，4 接缝 max_position_diff=0、max_normal_component_diff=0，法线容差 1e-4）；
- 9 地貌网格构建（`timings.landform_*_mesh_ms`）：mountain 2.008、hills 1.953、plain 1.977、plateau 1.412、basin 1.116、river_valley 0.421、canyon 0.801、karst_peak_forest 0.259、glacier_valley 0.716 ms（每类 1089v/2048t）；估算 regular step1 原始数组内存 94,272 字节（LOD1 24,640、LOD2 6,720 字节）；
- `assets/terrain_meshes.json` 1,243,897 字节（约 1.24 MB），SHA256 `df651134697e1dadd2ccef4c986d67de86ed36e2eb0db799910675bd1f375516`，与 `validation/mesh_metrics.json` 及 `terrain03_tests.json` 记录一致；未测 GPU 上传/显存/流式加载/百万级点云性能。计时口径：同文件 `lod[].build_ms`、`tiles.build_ms`、`landforms[].build_ms` 是函数内部计时，与上表顶层 `timings.*` 口径不同，不混用。

## 9. 失败案例和 GAP

### 9.1 失败案例/调试记录

1. 清洗 IQR `k=3` 误删 10 个峰顶高值（`outliers_removed=11`）→ 改为 `k=8` 后仅删除 1 个注入 9999 m 异常；
2. 喀斯特特征规则初版过严（`high_fraction` 导致 0 通过）→ 调整为峰数/基面/陡坡/起伏/最大坡度组合规则后 9/9 PASS；
3. 陡峰解析法线不连续：`karst_peak_forest` 3/2048 三角形面法线与平均解析顶点法线点积 ≤0；最终审核收尾 TASK-01 核实三者 XY 有向面积 +450 m²、面法线 nz>0，索引顺序正常，属解析法线不匹配而非 winding 错误，保留拓扑并如实记录限制；
4. `teaching_data.js`/`landforms.js` `require('../../../config/terrain_params.js')` 路径错误（被全局参数掩盖），已修正为 `../../config/...` 并独立 require 验证；
5. `buildTINMesh` 仅接受 `sampleStep`，传 `step` 会静默按 1 生成，已兼容别名；
6. 剖面→栅格边界采样混叠（阶跃边界半格中心最大 20 m 偏差），节点重建误差 0；已在 GAP-187 记录；
7. Blender 分块元数据 Z 为占位 0 与法线点积阈值过严导致初版 5 个对象失败，已按实际语义修正检查并保留 3 个法线异常记录；独立审核后 tile bounds Z 已改为实际 minZ/maxZ 并按 X/Y/Z 三轴校验，见 §14；最终审核收尾 TASK-01 进一步确认 3 个异常三角形不是绕序错误，而是陡峰解析顶点法线不连续，见 §15；
8. 独立审核发现初版 `tileSeamReport` 未把法线差异纳入 `seamOk`（尽管已计算 `max_normal_component_diff`），修正后加入法线容差 1e-4 与 X/Y 负例（MESH-10）；
9. 独立审核发现 `profileTerrainFromGridRow` 对目标行 `null` 直接乘 1000 得 0、`createGridFromProfile` 未拒绝校验失败剖面，已加固并补负例（G2-06/07/08）；
10. 独立审核发现 `buildRegularMesh/buildTINMesh/buildTiles` 入口未完整拦截 nodata 与 Infinity/非法参数，已统一校验并在 `normalAtGrid` 显式拒绝非有限高程（MESH-12）。

### 9.2 GAP（全部 OPEN，详见 `GAPS/STAGE26_GAPS.md`）

GAP-182 合成数据非真实 DEM/假定垂直基准；GAP-183 投影/基准有限；GAP-184 坡度/等高线为教学算法未与 GIS 交叉验证；GAP-185 地貌为参数化形态非成因/演化模拟且类型覆盖有限；GAP-186 网格无自适应/流式/简化误差界/约束 Delaunay/GPU 位移及陡峰法线不连续；GAP-187 GEN-TER-01 未合并与跨模块未重验；GAP-188 单机 Blender/Three.js 验证、无材质/UV/动画/跨 GPU；GAP-189 未下载核验公开真实 DEM；GAP-190 知识未逐条核对现行规范。历史 GAP（含 GAP-163/177/181）全部保持 OPEN。

## 10. 真实性等级

- 阶段整体：**GEOMETRY_VALIDATED**
- 教学高程样例与地貌模型：`teaching_assumption=true`、`real_world_validation=false`、`truthfulness_level=GEOMETRY_VALIDATED`；不是真实地理还原，不是测绘/地质/工程模型；
- 未声明且禁止声明：`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`；
- 垂直夸张仅用于视觉展示，不得用于坡度/面积/体积计算。

## 11. 未完成事项

- 未接入/核验任何公开真实 DEM（GAP-189）；未做基准七参数/格网改正/跨带 UTM（GAP-183）；未做水文/填洼/汇流/工程验算与第三方 GIS 交叉比对（GAP-184）；未覆盖风成/海岸/火山/冰碛/构造地貌与成因演化（GAP-185）；未实现自适应四叉树/流式加载/简化误差界/约束 TIN/跨块裂缝消除/GPU 位移（GAP-186）；未合并 GEN-TER-01 与跨模块回归（GAP-187）；未做 Blender 材质/UV/动画/跨 GPU 验证（GAP-188）；知识文档未逐条核对现行标准/规范（GAP-190）；未制作 Remotion 影片（本阶段不强制）。

## 12. 后续 Stage 27 建议

1. 公开真实 DEM 接入对比实验：选定至少一个公开数据源（如 SRTM / Copernicus DEM / USGS 3DEP 候选），核验许可、版本、CRS、垂直基准、分辨率，记录校验和并完成真实-教学同区域对比与误差评估（推进 GAP-189/182/183）；
2. 网格与法线改进：约束 Delaunay（河道/断裂线）、法线平滑或统一间接法线、跨块/跨级接缝消除与简化误差度量（推进 GAP-186；tile bounds Z 与接缝法线容差已在独立审核修正中补齐）；
3. 跨模块集成回归：将 GEN-TER-02 栅格/网格接入 GEN-ROAD-01/GEN-WAT-01/GEN-CMP-01，建立小规模综合场景并跑回归（推进 GAP-187、历史 GAP-177/181）；
4. 再进入地貌演化/侵蚀模板与地表材质课程（TERR 后续模块），保持真实性标签与 GAP 透明。

## 13. 提交记录与当前状态

- 基线：`03b745f1b84bd53221c5451332bc27abe4ed5219`
- 阶段实现提交：`9cff48970dd22afd9ba94b8a5bac9e6b0223a025`（feat(terrain): complete stage 26 terrain foundation and spatial expression，含实验目录与根索引更新）
- SHA 回填提交（原阶段最终 HEAD）：`46f68a6c1bb794daf4a1222e621b33dd1091f498`（docs(terrain): record stage 26 implementation commit SHA）
- 独立审核修正提交：`91865609162c0d9d2a383278de58d9806bed5aec`（fix(terrain): harden stage 26 mesh seams, tile bounds, and adapters）；修正后最终 HEAD 为其后的 SHA 回填提交（交付消息与 `git rev-parse HEAD` 为准）；`git log --oneline 03b745f1b84bd53221c5451332bc27abe4ed5219..HEAD` 可查完整记录
- 最终审核收尾修正提交：`b1f2c455a706c0df7ceb3da68fe3e4f3f18b8eb7`（fix(terrain): finalize stage 26 audit investigation and metrics）；最终审核 HEAD（SHA 回填提交）为 `17690398420a00721b3f0e62bac685661df5aab6`
- 正式归档提交：`0f21372096b13b66e6d1437b04a1af9ed14de572`（docs(terrain): archive stage 26 as independently approved）；最终归档 HEAD 为其后的 SHA 回填提交（以交付消息与 `git rev-parse HEAD` 为准）
- 分支推送：`origin learning/terrain-foundation-01`
- 当前状态：**独立审核通过，正式归档完成**（2026-12-17）；审核结论、归档证据与保护项见 §16。

## 14. 独立审核修正（Stage 26 审核修正任务，TASK-01～04）

> 本轮在现有分支 `learning/terrain-foundation-01` 继续提交，未新建仓库/分支，未修改 `main`，未覆盖 Stage 23～25 已有成果；修正提交为 `91865609162c0d9d2a383278de58d9806bed5aec`，修正后最终 HEAD 为其后的 SHA 回填提交（见交付消息与 `git rev-parse HEAD`）。  
> 注：本节表格是上一轮独立审核修正的当时记录（当时全量 76/76、`.blend` SHA `e1521ed7…`）；最终审核收尾后的当前指标见 §15。

| TASK | 修正内容 | 验证证据 |
|---|---|---|
| TASK-01 | `terrain_mesh.js` `tileSeamReport` 新增明确法线容差 `normal_tolerance_component = 1e-4`（单位法线逐分量最大绝对差；同时写 `tolerance_normal_component`、`normal_tolerance_rule`），X/Y 两方向接缝 `seamOk` 同时要求 `mP <= 1e-5` 与 `mN <= 1e-4`，保留原有字段；新增 MESH-10：正例 4 接缝 ok，X 接缝（`T0_1` 左边界法线）与 Y 接缝（`T1_0` 下边界法线）篡改后位置差仍 0 但对应 seam 与全局 `ok=false`、`mN>1e-4` | `validation/terrain03_tests.json` MESH-10 PASS；`mesh_metrics.json` `seam_report.normal_tolerance_component=1e-4` |
| TASK-02 | `terrain_mesh.js` `buildTiles` 按每块实际顶点 `positions`（含 `heightScale`）计算 `bounds.min[2]=minZ`、`bounds.max[2]=maxZ`；新增 MESH-11：2×2 教学分块 X/Y/Z 三轴与 positions 一致且 Z 非零（18.34–378.72 m），负高程 3×3 网格 minZ<0，heightScale=2/1.5 时 Z 与 positions 一致，validateMesh 与接缝 ok；重新导出资产并重建 Blender 资产，Blender 报告三轴 bounds 全部匹配 | MESH-11 PASS；`blender_geometry_report.json` 16/16 ok、`bounds_match_asset_metadata=true`；`assets/terrain_meshes.json` SHA256 `df651134…`、`.blend` SHA256 `e1521ed7…` |
| TASK-03 | `gen_terrain_02.js` v1.1.0：`createGridFromProfile` 明确拒绝 legacy 校验失败剖面（抛错含错误码，不返回栅格）；`profileTerrainFromGridRow` 检查 grid 宽高/cell_size_m/data 长度、row 为范围内整数，目标行 `null`/`NaN`/`Infinity` 明确拒绝不转 0；新增 G2-06（非法剖面）、G2-07（目标行缺失/非有限）、G2-08（非法行号/网格形状/数据长度）负例；原 GEN-TER-01 API 与语义不变（`.legacy` 同一引用，原文件 SHA256 `b1e378d3…` 未改） | `validation/generic_regression.json` 12/12 PASS（含 G2-06/07/08 及 G1-01 原文件未改） |
| TASK-04 | `terrain_mesh.js` 新增统一 `validateGridForMesh` 与参数校验：`buildRegularMesh`/`buildTINMesh`/`buildTiles` 拒绝含 null/NaN/Infinity 高程的未清洗栅格，拒绝非法 step/sampleStep、heightScale（有限 >0）、tilesX/tilesY（正整数且不超过对应轴格数）；`normalAtGrid` 显式拒绝非有限高程；新增 MESH-12 覆盖中心 nodata 邻域（regular/TIN/tiles/normalAtGrid）与 12 项非法参数；正常教学样例结果不变（1089v/2048t、LOD 1089/289/81、分块 4×289v） | `validation/terrain03_tests.json` MESH-12 PASS；MESH-01/02/06/07/11 与 Blender/Three.js 回归保持 PASS |

**修正前后关键指标对照**

| 项 | 修正前 | 修正后 |
|---|---|---|
| 接缝法线检查 | `seamOk` 仅判位置差，法线差仅供报告 | `seamOk` 同时判位置 ≤1e-5 m 与法线分量 ≤1e-4；X/Y 法线负例均 fail |
| tile bounds Z | 占位 `0 / 0` | 各块实际 minZ/maxZ（含 heightScale）：T0_0 18.34–295.64、T0_1 67.54–292.36、T1_0 50.91–348.92、T1_1 114.31–378.72 m；Blender X/Y/Z 全部匹配 |
| GEN-TER-02 缺失值/非法剖面 | null×1000 得 0；忽略 legacy 校验失败 | 明确抛错拒绝（G2-06/07/08）；合法输入行为不变 |
| 网格入口非法输入 | 部分入口仅 `z == null`，Infinity/NaN/非法 tiles 数量未统一拦截 | 全部入口明确抛错；正常样例顶点/面数/接缝结果不变 |
| TERR-03 测试 | 11/11 | 14/14（新增 MESH-10/11/12） |
| GEN-TER 回归 | 9/9 | 12/12（新增 G2-06/07/08） |
| 全量测试 | 70/70 | 76/76（6/6 套件） |
| 资产 SHA256 | `terrain_meshes.json` `d63d20e8…`、`.blend` `64f722ae…` | `terrain_meshes.json` `df651134…`（1,243,897 B）、`.blend` `e1521ed7…` |
| Blender/Three.js | 16/16；浏览器 12/12 | 16/16（三轴 bounds 校验恢复）；浏览器 12/12；0 页面异常 |
| GAP | GAP-182～190 全 OPEN；陡峰 3 法线异常保留 | 全部保持 OPEN；3 个陡峰法线异常三角形保留（`winding_negative_total=3`）；未提升真实性等级 |

**本轮未解决问题**：真实 DEM 接入/基准/地理验证仍缺（GAP-182/183/184/189/190 全部 OPEN）；地貌仍为参数化教学形态（GAP-185 OPEN）；自适应四叉树/流式/简化误差界/跨块消除/GPU 位移与陡峰解析法线不连续仍未解决（GAP-186 OPEN，3 个异常三角形保留）；GEN-TER-01 未合并及跨模块（ROAD/WAT/CMP/ASM/KIN）回归未做（GAP-187 OPEN）；Blender 材质/UV/动画与跨 GPU/浏览器验证未做（GAP-188 OPEN）。本阶段仍为 **GEOMETRY_VALIDATED**，**开发完成，等待独立审核**，不自行宣布正式归档。

## 15. 最终审核收尾核查（TASK-01～03）

> 本轮在现有分支 `learning/terrain-foundation-01` 继续提交，未新建仓库/分支，未修改 `main`，未覆盖 Stage 23～25 成果，未启动 Stage 27，不自行宣布正式归档；收尾修正提交为 `b1f2c455a706c0df7ceb3da68fe3e4f3f18b8eb7`，最终 HEAD 为其后的 SHA 回填提交（交付消息与 `git rev-parse HEAD` 为准）。

| TASK | 核查/修正内容 | 结果与证据 |
|---|---|---|
| TASK-01 三个陡峰三角形法线异常调查 | 逐三角形定位索引与顶点坐标，计算 XY 有向面积、3D 面积、几何面法线、三个解析顶点法线、平均法线与点积；核对统一朝上绕序 | 3 个异常三角形为 polygon 0-based `[361,1135,1686]`（1-based `[362,1136,1687]`），顶点索引 `[185,219,218]` / `[584,618,617]` / `[869,870,903]`；XY 有向面积均为 `+450 m²`，面法线 nz `0.5861421591 / 0.158134424 / 0.5639428519` 均 >0，全部 2048 三角形 CCW 朝上（有向面积均 +450、nz 均 >0）；结论 **不是 winding 错误**，是陡峰处解析顶点法线（中心差分）与局部面法线不一致（点积 `-0.05320699 / -0.04047754 / -0.10779579`），不翻转、不改拓扑；机器证据 `validation/karst_normal_anomaly_report.json`，原始证据快照 `validation/karst_original_blender_geometry_report.json`，报告 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md` |
| TASK-02 TERR-03 性能数据同步 | 以 `validation/mesh_metrics.json` 顶层 `timings.*` 为唯一来源更新 `knowledge/TERR-03_地形网格拓扑与三维表达.md` §7 | regular step1/2/4 `3.89 / 1.039 / 0.26 ms`；TIN step1/2 `200.417 / 28.836 ms`；LOD0/1/2 `1.746 / 0.456 / 0.194 ms`；2×2 tiles `3.002 ms`；9 地貌 `mountain 2.008、hills 1.953、plain 1.977、plateau 1.412、basin 1.116、river_valley 0.421、canyon 0.801、karst_peak_forest 0.259、glacier_valley 0.716 ms`；同步更新本报告 §8 与 §9 旧约数；DOC-11 自动校验机器报告与文档数字一致 |
| TASK-03 一致性检查 | 全量测试、Blender 几何报告核对、Three.js 浏览器 QA、知识与索引检查、机器可读报告与文档数字一致性检查 | `TERR-01 18/18`、`TERR-02 10/10`、`TERR-03 14/14`、`GEN-TER 回归 12/12`、`浏览器 QA 12/12`、`文档与索引 11/11`，合计 **6/6 套件 77/77 PASS、0 FAIL**；Blender `16/16` 对象 ok、reopen 验证通过、三轴 bounds 全部匹配、`winding_negative_total=3` 保留；`.blend` SHA256 `9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4`；`assets/terrain_meshes.json` 未改动（SHA256 `df651134…`）；因 TASK-01 未改几何/拓扑，未重新导出资产，仅重跑 Blender 报告与 Three.js QA |

### 15.1 修正前后对照（最终审核收尾）

| 项 | 收尾前 | 收尾后 |
|---|---|---|
| 异常三角形定性 | 旧报告仅标注“正反/法线不连续问题”，未区分绕序与法线不匹配 | 明确 `analytic_vertex_normal_mismatch_not_winding_order`；`is_actual_winding_error=false`、`topology_changed=false` |
| 异常三角形证据 | 仅有数量 3、dot_min -0.1078 | 精确索引 `[361,1135,1686]`、顶点坐标/法线、XY 有向面积 `[+450,+450,+450]`、面法线 nz 均 >0、平均法线点积 |
| 几何/拓扑/资产 | `terrain_meshes.json` SHA `df651134…` | 未改动，SHA 仍为 `df651134…`；未翻转/未改索引 |
| TERR-03 §7 性能数字 | 旧约数（~2.5、131–150、~21、~1.3、~1.6/0.4/0.13、0.19–2.2 等） | 与 `mesh_metrics.json` 顶层 `timings.*` 18 项逐项精确一致 |
| 自动检查 | 文档检查 10 项，全量 76 项 | 新增 DOC-11 性能数字一致性检查；文档检查 11/11，全量 77/77 |
| Blender 报告 | 16/16 ok，`winding_negative_total=3` | 16/16 ok；新增异常 polygon 索引/有向面积/法线 nz 字段与 `winding_negative_kind`；仍保留 3 个异常记录 |
| `.blend` SHA256 | `e1521ed7…` | `9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4`（重新生成报告后；几何不变） |
| GAP | GAP-182～190 全 OPEN | 全部保持 OPEN（GAP-186 补充调查结论后仍 OPEN）；历史 GAP-163/177/181 等保持 OPEN |
| 真实性等级 | `GEOMETRY_VALIDATED` | 保持 `GEOMETRY_VALIDATED`，未提升 |

**遗留限制**：3 个陡峰三角形附近的解析顶点法线不连续仍存在（不翻转以保持正确绕序）；平滑/拆分法线属后续改进，GAP-186 保持 OPEN。真实 DEM/基准/GIS、地貌成因、跨模块集成、Blender 材质/UV/动画与跨 GPU 验证等缺口全部保持 OPEN。最终审核收尾时（归档前）本阶段为 **GEOMETRY_VALIDATED**、开发完成等待独立审核；随后独立审核通过并正式归档，当前状态见 §16。

## 16. 正式归档记录（独立审核通过，2026-12-17）

| 项 | 内容 |
|---|---|
| 审核结论 | Stage 26 已通过独立审核，批准进入正式归档 |
| 归档日期 | `2026-12-17` |
| 分支 / 仓库 | `learning/terrain-foundation-01` / `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 最终审核 HEAD | `17690398420a00721b3f0e62bac685661df5aab6` |
| 本次归档提交 SHA | `0f21372096b13b66e6d1437b04a1af9ed14de572`（docs(terrain): archive stage 26 as independently approved） |
| 最终归档 HEAD | 归档提交之后的 SHA 回填提交（以交付消息与 `git rev-parse HEAD` 为准） |
| 状态变更 | `开发完成，等待独立审核` → **`独立审核通过，正式归档完成`** |
| 技术验证记录 | 沿用最终审核收尾真实运行结果：**6/6 套件、77/77 PASS、0 FAIL**（TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 回归 12/12、Three.js 浏览器 QA 12/12、文档与索引检查 11/11 含 DOC-11）；Blender 16/16 对象 ok、重开验证通过、三轴 bounds 全部匹配、`winding_negative_total=3` 保留；`.blend` SHA256 `9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4`；`assets/terrain_meshes.json` SHA256 `df651134697e1dadd2ccef4c986d67de86ed36e2eb0db799910675bd1f375516`；本次归档未重跑/改写技术测试与资产，仅新增归档一致性检查 |
| 归档证据完整性 | 保留 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`、`validation/karst_normal_anomaly_report.json`、原始快照 `validation/karst_original_blender_geometry_report.json`（SHA256 `6e9a530c085d7d307c0158994ecf59ac1f36ae2583f7badceea6df17a31f81f5`）、修正后 `validation/blender_geometry_report.json`、最新 `validation/mesh_metrics.json`、DOC-11（`tests/test_documents.mjs` 与 `validation/document_check_report.json` 11/11）、`validation/browser_qa_report.json`（12/12）及 `validation/stage26_test_summary.json`（77/77）；原始问题记录与修正前证据未删除、未改写 |
| 归档一致性检查 | `tests/check_stage26_archive.mjs` → `validation/archive_consistency_report.json`、`logs/archive_consistency.log`（独立归档审计，不改写原 `tests/test_documents.mjs` 的归档前口径） |
| GAP 状态 | GAP-182～190 全部保持 OPEN；GAP-163、GAP-177、GAP-181 等历史 GAP 保持原状态 OPEN；未因归档关闭、重编号或合并任何 GAP |
| 真实性等级 | 保持 **`GEOMETRY_VALIDATED`**（教学合成高程 + 参数化教学地貌）；不得标记为 `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED` |
| 保护项 | 只在现有 `learning/terrain-foundation-01` 分支操作；未修改 `main`；未新建仓库/分支；未覆盖 Stage 23～25 已归档成果；未启动 Stage 27；用户原有未跟踪 `.miora` 文件未提交 |