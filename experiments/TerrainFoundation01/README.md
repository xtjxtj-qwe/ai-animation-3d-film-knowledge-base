# TerrainFoundation01 · Stage 26 地形基础与空间表达

> 项目：AI代码动画与3D影视制作知识库  
> 阶段：Stage 26（课程 TERR-01 / TERR-02 / TERR-03）  
> 分支：`learning/terrain-foundation-01`  
> 基线：`03b745f1b84bd53221c5451332bc27abe4ed5219`  
> 状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`）  
> 真实性等级上限：**GEOMETRY_VALIDATED**（教学合成高程 + 参数化教学地貌；非真实 DEM / GIS / 地质模型；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）

## 1. 阶段定位

Stage 26 是地形领域的第一阶段，面向“能把真实/教学高程数据正确变成可检查三维地形网格”的基础能力：

| 课程 | 名称 | 核心问题 | 主要输出 |
|---|---|---|---|
| TERR-01 | 地形坐标、高程与地形数据 | 经纬度/投影/高程基准/栅格/缺失与异常值/坡度坡向/等高线 | 教学高程样例、清洗与转换脚本、分析模块、Blender/Three.js 展示 |
| TERR-02 | 地貌学基础与地貌分类 | 内/外营力、主要地貌形态差异、可参数化特征 | 9 种地貌分类表 + 参数模型 + 特征规则 + 剖面图 |
| TERR-03 | 地形网格、拓扑与三维表达 | 栅格→规则网格/TIN、法线、LOD、分块接缝、Blender↔Three.js | 网格生成/检查程序、LOD/分块演示、性能指标、Blender 资产 |

本阶段**不追求长视频**，不制作 Remotion 正式影片；演示仅使用短小技术验证场景（Three.js 页面 + SVG 示意图）。

## 2. 快速开始

所有脚本在 `experiments/TerrainFoundation01/` 目录下运行（Node v22）：

```powershell
node scripts/generate_teaching_data.mjs
node scripts/export_terrain_assets.mjs
node scripts/generate_drawings.mjs
node tests/test_terrain01.mjs
node tests/test_terrain02.mjs
node tests/test_terrain03.mjs
node tests/test_generic_regression.mjs
node tests/test_browser_qa.mjs
```

Blender 资产构建（Blender 4.5 后台）：

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python scripts\build_blender_asset.py
```

一键执行全部检查并生成汇总：

```powershell
node tests/run_all.mjs
```

Three.js 页面需要通过静态服务器从仓库根提供（页面以相对路径引用共享的 `three.min.js`）：

- 场景文件：`experiments/TerrainFoundation01/src/scenes/terrain.html`
- 运行内嵌 API：`window.TERRAIN26`（`setCourse` / `setLandform` / `setResolution` / `setVerticalScale` / `setDisplayMode` / `setContours` / `setTerrainMeshMode` / `setLodLevel` / `setView` / `probe`）

## 3. 目录结构

```
experiments/TerrainFoundation01/
├── config/terrain_params.js          # 唯一参数源 T26 / TERRAIN_PARAMS26
├── src/core/
│   ├── geo_reference.js              # WGS84 / Web Mercator / UTM / 局部 EN / 单位换算
│   ├── teaching_data.js              # 33×33 确定性教学合成高程（含 3 nodata + 1 个 9999 m 异常）
│   ├── elevation_grid.js             # 栅格校验、统计、清洗（IQR+邻域均值）、重采样、双线性、垂直夸张
│   ├── terrain_analysis.js           # Horn 坡度坡向、粗糙度、marching squares 等高线、山体阴影、剖面
│   ├── terrain_mesh.js               # 规则网格、Delaunay TIN、LOD、2×2 分块、法线、validateMesh
│   └── landforms.js                  # 9 种参数化教学地貌 + 特征规则
├── src/generic/gen_terrain_02.js     # GEN-TER-02 地形扩展通用模块（向后兼容 GEN-TER-01）
├── src/scenes/terrain.html + terrain_scene.js  # Three.js 交互展示
├── data/                             # 教学数据 JSON + 清洗报告 + 地貌指标
├── assets/terrain_meshes.json        # 教学 LOD / TIN / 分块 / 9 地貌网格资产
├── assets/TERRAIN01_stage26_library.blend      # 可打开的 Blender 资产（16 对象 / 4 collection）
├── drawings/                         # 4 张 SVG 示意图（等高线、坡度坡向、地貌剖面、LOD 线框）
├── renders/views/                    # 9 张 Three.js 浏览器截图证据
├── tests/                            # Node 自动化测试 + 浏览器 QA + run_all
├── validation/                       # 机器可读检查报告（权威证据）
├── logs/                             # 测试/QA 日志
├── knowledge/                        # TERR-01～03 完整知识文档
├── lessons/                          # TERR-01～03 独立课程导读
├── reports/                          # STAGE26_REPORT.md / 测试报告
├── GAPS/STAGE26_GAPS.md              # GAP-182～190（全部 OPEN）
├── TERR_01/ TERR_02/ TERR_03/        # 课程交付清单与阶段说明
├── evidence/                         # 证据索引
├── README.md · CONVENTIONS.md · TERRAIN_TOTAL_INDEX.md · GENERIC_MODULES_EXTENSION.md
```

## 4. 关键事实与限制

- **数据性质**：`data/teaching_terrain.json` 是 33×33、30 m 格距、960 m × 960 m 范围的**合成教学高程**（`source.type = synthetic_teaching_sample`，`real_world_accuracy = none`）；经纬度 `(118.10°E, 24.45°N)` 仅作局部教学坐标锚点，**不指代任何真实地点**，垂直基准为 `synthetic_local_datum`。
- **真实性分级**：所有普通教学地形/地貌模型上限为 `GEOMETRY_VALIDATED`；不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **通用模块**：原桥梁阶段通用模块 `GEN-TER-01`（`experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js`）是分段矩形剖面地形，仅支持剖面高度查询/结构融合，不支持 DEM/坐标转换/网格质量/LOD/分块。本阶段**未修改原文件**，在其上新增向后兼容的扩展模块 `GEN-TER-02`（`src/generic/gen_terrain_02.js`），原 `GEN-TER-01` 保持原样并补充回归测试。
- **未完成/边界**：未下载或核验公开真实 DEM（仅文献候选）；未做基准七参数/格网改正；未做水文/填洼/工程验算；未做自适应四叉树/流式加载/GPU 位移；未做 Blender 动画/UV 展开；详见 `GAPS/STAGE26_GAPS.md` GAP-182～190。
- **状态**：**独立审核通过，正式归档完成**（2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`；最终归档 HEAD 为其后 SHA 回填提交）。归档沿用最终审核收尾 6/6 套件 77/77 PASS 的真实结果，保留完整调查/Blender/Three.js/性能证据；GAP-182～190 全部保持 OPEN，真实性等级保持 `GEOMETRY_VALIDATED`，未修改 `main`，未启动 Stage 27。详见 `reports/STAGE26_REPORT.md` §16 与 `validation/archive_consistency_report.json`。

## 5. 关联入口

- 地形领域总索引：[TERRAIN_TOTAL_INDEX.md](./TERRAIN_TOTAL_INDEX.md)
- 通用模块扩展与 GEN-TER-01 评估：[GENERIC_MODULES_EXTENSION.md](./GENERIC_MODULES_EXTENSION.md)
- 阶段报告：[reports/STAGE26_REPORT.md](./reports/STAGE26_REPORT.md)
- GAP 记录：[GAPS/STAGE26_GAPS.md](./GAPS/STAGE26_GAPS.md)
- 约定：[CONVENTIONS.md](./CONVENTIONS.md)