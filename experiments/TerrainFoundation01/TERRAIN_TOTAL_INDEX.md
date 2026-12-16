# 地形领域总索引（TERR）· Stage 26 地形基础与空间表达

> 分支：`learning/terrain-foundation-01`  
> 基线：`03b745f1b84bd53221c5451332bc27abe4ed5219`  
> 状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`；最终归档 HEAD 为其后 SHA 回填提交）  
> 真实性等级：**GEOMETRY_VALIDATED**（教学合成数据/参数化教学地貌；非真实 DEM/GIS/工程模型）

## 1. 阶段与课程

| 课程 | 课程导读 | 知识文档 | 核心参数源 | 主要输出 |
|---|---|---|---|---|
| TERR-01 地形坐标、高程与地形数据 | [lessons/TERR-01.md](./lessons/TERR-01.md) | [knowledge/TERR-01_地形坐标高程与地形数据.md](./knowledge/TERR-01_地形坐标高程与地形数据.md) | `config/terrain_params.js` · `teaching` | `data/teaching_terrain*.json`、`src/core/geo_reference.js`、`teaching_data.js`、`elevation_grid.js`、`terrain_analysis.js`、`drawings/TERR-01_*.svg` |
| TERR-02 地貌学基础与地貌分类 | [lessons/TERR-02.md](./lessons/TERR-02.md) | [knowledge/TERR-02_地貌分类与参数化模型.md](./knowledge/TERR-02_地貌分类与参数化模型.md) | `config/terrain_params.js` · `landforms` | `src/core/landforms.js`、9 种地貌网格（`assets/terrain_meshes.json`）、`data/landforms_metrics.json`、`drawings/TERR-02_landform_profiles.svg` |
| TERR-03 地形网格、拓扑与三维表达 | [lessons/TERR-03.md](./lessons/TERR-03.md) | [knowledge/TERR-03_地形网格拓扑与三维表达.md](./knowledge/TERR-03_地形网格拓扑与三维表达.md) | `config/terrain_params.js` · `mesh` | `src/core/terrain_mesh.js`、`assets/terrain_meshes.json`、`assets/TERRAIN01_stage26_library.blend`、`drawings/TERR-03_lod_wireframes.svg`、`src/scenes/terrain.html` |

## 2. 课程依赖关系

```
TERR-01（坐标/高程/栅格/分析）
  ├──▶ TERR-02（地貌学与参数化教学地貌：使用栅格高程与坡度/粗糙度指标）
  │        └──▶ 后续地貌形态、侵蚀模板、地表材质课程
  └──▶ TERR-03（栅格 → 规则网格 / TIN / LOD / 分块 / Blender↔Three.js）
           └──▶ 后续大范围地形系统、道路/河流/城市环境集成
通用模块：GEN-TER-01（分段剖面，Stage 25）──扩展──▶ GEN-TER-02（栅格+网格扩展）
```

- TERR-01 提供高程栅格结构 `terrain-grid-v1`、清洗、重采样与坡度/坡向/等高线分析；
- TERR-02 依赖 TERR-01 的栅格与坡度/粗糙度算法，产物是带特征规则的 9 类地貌教学模型；
- TERR-03 消费 TERR-01 清洗后的栅格，转为规则网格/TIN/LOD/分块并导出资产。

## 3. 通用模块（GEN-*）

| 模块 | 位置 | 本阶段状态 |
|---|---|---|
| GEN-TER-01 地形生成（分段剖面） | `experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js` | **原文件未修改**；补充回归测试 12/12 PASS |
| GEN-TER-02 高程栅格与地形网格扩展 | `experiments/TerrainFoundation01/src/generic/gen_terrain_02.js` | 新增扩展；`legacy` 透传 GEN-TER-01；向后兼容回归通过 |
| GEN-ROAD-01 / GEN-WAT-01 / GEN-CMP-01 / GEN-ASM-01 / GEN-KIN-01 | `experiments/BridgeFoundation01/src/core/stage25/generic/*.js` | 仅评估接口与边界，本阶段不修改、不重复建设 |

详见 [GENERIC_MODULES_EXTENSION.md](./GENERIC_MODULES_EXTENSION.md)。

## 4. 资产与证据

| 类别 | 路径 | 说明 |
|---|---|---|
| 参数唯一源 | `config/terrain_params.js` | T26 参数、9 地貌参数、LOD/分块定义、真实性声明 |
| 教学数据 | `data/teaching_terrain.json`、`teaching_terrain_clean.json`、`teaching_terrain_cleaning_report.json` | 33×33、30 m 格距、合成高程（3 nodata + 1 个 9999 m 异常） |
| 地貌指标 | `data/landforms_metrics.json` | 9 类地貌指标与特征验证 |
| 网格资产 | `assets/terrain_meshes.json` | 教学 regular/LOD/TIN/tileset + 9 地貌网格；`validation/mesh_metrics.json` 记录 SHA256 |
| Blender 资产 | `assets/TERRAIN01_stage26_library.blend` | 16 对象（1 规则 + 2 LOD + 4 分块 + 9 地貌）、4 collection；`validation/blender_geometry_report.json` |
| 示意图 | `drawings/TERR-01_contours.svg`、`TERR-01_slope_aspect.svg`、`TERR-02_landform_profiles.svg`、`TERR-03_lod_wireframes.svg` | SVG 教学示意，非施工图/测绘成果 |
| Three.js | `src/scenes/terrain.html`、`terrain_scene.js` | `window.TERRAIN26` 交互；9 张截图在 `renders/views/`；报告 `validation/browser_qa_report.json` |
| 测试报告 | `validation/terrain01_tests.json`、`terrain02_tests.json`、`terrain03_tests.json`、`generic_regression.json`、`browser_qa_report.json`、`blender_geometry_report.json`、`document_check_report.json` | 每项含 `cannot_prove` 边界说明；文档检查 11/11（含 DOC-11 性能数字一致性） |
| 阶段报告 | `reports/STAGE26_REPORT.md`、`reports/STAGE26_TEST_REPORT.md` | 交付摘要与测试证据汇总 |
| 法线异常调查 | `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`、`validation/karst_normal_anomaly_report.json`、`validation/karst_original_blender_geometry_report.json` | 3 个陡峰三角形均正常朝上 CCW（+450 m²、nz>0），非 winding 错误；保留原始快照 |
| GAP | `GAPS/STAGE26_GAPS.md`、根 `00_Overview/GAPS.md` GAP-182～190 | 全部 OPEN |

## 5. 真实性与数据分级

- 教学高程样例：合成数据（`synthetic_teaching_sample`），`real_world_accuracy = none`，**不是任何真实地点的 DEM/DSM/DTM**。
- 9 种地貌模型：参数函数确定性生成（`synthetic_parametric_landform`），体现关键形态特征（高差、坡度、峰数、谷底宽比等），**不是地貌成因/演化模拟，也不是随机噪声山包**。
- 网格与 Blender/Three.js 表达：`GEOMETRY_VALIDATED`（拓扑、索引、法线、接缝、边界一致性检查通过）。
- 禁止在后续文档/汇报中把视觉近似模型描述为真实地理或工程验证模型。

## 6. 失败案例与已知限制（摘要）

1. **清洗阈值误删峰顶**：最初 IQR `k=3` 把 10 个高值峰顶误判为异常（outliers_removed=11）；改为 `outlier_k=8` 后仅剔除注入的 9999 m 异常（outliers_removed=1），清洗范围 18.34–378.72 m。
2. **喀斯特形态规则过严**：初版 `high_fraction` 规则导致 0 通过；改为峰数≥7、基面平坦占比≥0.35、陡坡占比≥0.10、起伏≥250 m、最大坡度≥45° 后通过。
3. **陡峰解析法线不连续**：`karst_peak_forest` 中 3/2048 个三角形（polygon 0-based `[361,1135,1686]`，占全部对象 23168 三角形的 3 个）解析顶点法线均值与面法线点积 ≤0（最小 -0.1078）；最终审核收尾确认三者 XY 有向面积均为 +450 m²、面法线 nz 均 >0、索引顺序正常，**不是 winding 错误**，属陡峰处解析顶点法线不连续限制（详见 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`）；GAP-186 保持 OPEN。
4. **剖面→栅格边界采样混叠**：`createGridFromProfile` 在网格节点采样分段常值剖面，阶跃边界落在节点处时半格中心存在最多一格高差的采样混叠；grid→profile 节点重建误差为 0，见 `tests/test_generic_regression.mjs` G2-05 与 GAP-187。
5. **通用模块 require 路径与参数别名**：`landforms.js` 与 `teaching_data.js` 初始 `require('../../../config/terrain_params.js')` 层级错误（仅在已加载全局参数时被掩盖），已修正为 `../../config/...`；`buildTINMesh` 补充 `step` 参数别名（默认仍为 `sampleStep`）。

## 7. GAP 与后续 Stage 27 建议

- 新增 **GAP-182～190 全部 OPEN**（合成数据非真实 DEM、投影/基准有限、坡度等高线为教学算法、地貌为参数化非成因模拟、网格无自适应/流式/GPU、GEN-TER-01 未合入且跨模块未重验、Blender/Three.js 单机验证、未下载核验真实公开 DEM、知识未逐条核对现行规范），详见 `GAPS/STAGE26_GAPS.md`。
- 后续 Stage 27 建议（详见 `reports/STAGE26_REPORT.md`）：优先评估一个公开真实 DEM 数据源的许可/坐标系/分辨率并完成一次真实数据接入对比实验；扩展核线/断裂线约束 TIN 与法线平滑；对 GEN-TER/ROAD/WAT/CMP 做跨模块集成回归；再进入地貌演化/侵蚀模板与地表材质（对应路线图 TERR 后续模块）。

## 8. 正式归档记录（独立审核通过，2026-12-17）

- 审核结论：**独立审核通过，正式归档完成**；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`（最终归档 HEAD 为其后 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准）。
- 验证结果沿用最终审核收尾真实运行：**6/6 套件、77/77 PASS、0 FAIL**（TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 回归 12/12、Three.js 浏览器 QA 12/12、文档与索引检查 11/11 含 DOC-11）。
- 归档证据：保留 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`、`validation/karst_normal_anomaly_report.json`、原始快照 `validation/karst_original_blender_geometry_report.json`、修正后 `validation/blender_geometry_report.json`、最新 `validation/mesh_metrics.json`、`validation/browser_qa_report.json`、`validation/stage26_test_summary.json` 与 `validation/document_check_report.json`；独立归档审计见 `validation/archive_consistency_report.json`。
- GAP 与真实性：GAP-182～190 全部保持 OPEN；GAP-163、GAP-177、GAP-181 等历史 GAP 保持原状态 OPEN；真实性等级保持 **`GEOMETRY_VALIDATED`**，未提升为 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- 保护项：未修改 `main`；未新建仓库/分支；未覆盖 Stage 23～25 已归档成果；未启动 Stage 27。