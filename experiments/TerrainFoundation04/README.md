# STAGE 29 · ERO-01 地貌侵蚀基本原理与高度场守恒

> 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
> 分支：`learning/terrain-foundation-04`（基线 `2339c06f8b8953967c77b45e996d132cfea07b8c`，Stage 28 最终 HEAD）
> 实验目录：`experiments/TerrainFoundation04/`
> 阶段状态：**已通过独立审核，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成，等待独立审核（未正式归档）；最终审核提交 SHA `890cd583d6dbf4b588059095983915e24bcc10f2`；不启动 Stage 30）
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**（仅 DEM 几何契约、D8 拓扑、Priority-Flood、汇流与体积/质量代数账本）
> 日期：2026-12-17（Asia/Shanghai）
> TASK-06 独立审核修正（历史记录）：修正前 HEAD `50646b17908585657ef0667b09e53fdcbef0a81a`；节点网格改用节点控制面积，`volumeLedger` 检查 15 字段；GAP-201～207 保持 OPEN；TASK-06 当时不归档/不启动 Stage 30，正式归档见下节。

## 0. 正式归档记录（ERO-01-ARCHIVE-01）

- **阶段名称**：Stage 29 / ERO-01。
- **状态**：已通过独立审核，正式归档；归档日期 2026-12-17（Asia/Shanghai）。
- **最终审核提交 SHA**：`890cd583d6dbf4b588059095983915e24bcc10f2`。
- **修正记录**：TASK-06 节点权重与账本几何一致性；TASK-07 交付配置、测试口径与 Landlab 报告一致性；TASK-08 Stage26 保护路径与 D-19 自检。归档不重跑或改写已验收技术验证。
- **验证**：全量 `100/100 PASS`，文档检查 `21/21 PASS`，D-19 保护检查 PASS；详见 `validation/stage29_test_summary.json` 与 `validation/stage29_docs_check.json`。
- **真实性等级**：`P1_KINEMATIC_MASS_TRANSFER`；不是完整水文/侵蚀物理模型，未达 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **未解决 GAP**：GAP-201～207 与 GAP-182～200 全部 OPEN，详见 `00_Overview/GAPS.md` 与 `STAGE29_GAP.md`。

## 1. 目标与完成范围

ERO-01 为后续侵蚀、河流冲刷、滑坡、泥石流与沉积模拟建立共同的地形计算基础。本阶段实际完成：

- **统一 DEM 数据契约**（`terrain-erosion-grid-v1`）：独立 `dx/dy`、`cellArea=dx*dy`、行列顺序 `south_to_north`、NoData=null、来源/许可/精度/真实性/哈希；区分 `cell_centered` 与 `grid_nodes`；TASK-06 起 `getSampleAreaWeights` 明确每个样本的贡献面积。
- **Stage 27 真实 DEM 只读接入**：17×17 Mount Rainier 节点采样（`dx=190.332348 m`、`dy=276.35 m`、单格面积 52,598.3443698 m²；节点控制面积 = 物理网格足迹 13,465,176.1586688 m²；17×17 等权包络 15,200,921.5228722 m² 仅作历史对照），源文件与数据哈希运行前后不变。
- **地形算法**：非等距坡度/坡向（中心/单侧差分）、D8 物理坡降流向、流向图合法性/环流检测、Priority-Flood 填洼、Kahn 拓扑汇流累积、高度差体积账本与填洼/质量代数账本；TASK-06 修正后汇流/体积/填洼统一使用节点控制面积，`volumeLedger` 前置 15 字段几何一致性断言。
- **成熟工具实际对照**：Landlab 2.12.0（LL-01～03 三项数值对照 + LL-04 语义核对，综合 4/4）、WhiteboxTools v2.4.0 直接 CLI（3/3，含异常检测并拒绝 BreachDepressions 非物理输出）；其余工具（Whitebox Next Gen、RichDEM、TauDEM、GRASS GIS、GDAL）实际安装/运行情况及限制见 `STAGE29_TOOLS.md`。
- **Blender/Three.js 同源验证**：Blender 4.5.10 LTS 4/4、Three.js r160 headless Chrome 10/10；同一 `data/stage29_visualization_payload.json` 构建 289 顶点/512 三角形科学网格，源哈希一致，显示缩放 1:1 不修改科学数据；5×5 填洼前后差异 fixture 用于展示 0→4 m（真实 17×17 窗口填洼深度为 0，不伪造差异）。
- **文档/证据/测试**：研究、算法、工具、数据契约、质量账本、实验、GAP、报告、证据索引与自动化测试。

**明确未做**：D∞/MFD 数值实现、Depression Breaching 数值实现、真实水文/河流侵蚀/泥沙输运模拟、完整 GIS 投影转换、完整河网分级/流域面提取、植被/道路/桥梁/建筑/隧道耦合、Stage 30 侵蚀引擎、展示性长样片。Stage 29 已于 2026-12-17 通过独立审核并正式归档，见 §0。

## 2. 交付文件

| 文件 | 内容 |
|---|---|
| `README.md` | 本文件：目标、状态、运行方法、目录与边界 |
| `CONVENTIONS.md` | 数据/坐标/单位/真实性/证据/SHA/保护约定 |
| `STAGE29_RESEARCH.md` | DEM、非等距网格、坡度/坡向、D8/D∞/MFD、填洼、汇流、流域、体积/质量、三维衔接研究 |
| `STAGE29_ALGORITHMS.md` | 公式、变量、边界、复杂度、负向行为与真实性边界 |
| `STAGE29_REFERENCES.md` | 6 条学术参考（DOI 核验）+ 8 条官方工具/数据来源及章节关联 |
| `STAGE29_TOOLS.md` | 6 类成熟工具 + Whitebox Next Gen 实际调研/安装/运行/许可/集成判断 |
| `STAGE29_DATA_CONTRACT.md` | 统一字段、几何计算、校验规则、ESRI ASCII 与 Stage 27 适配 |
| `STAGE29_MASS_LEDGER.md` | 体积/填洼/质量公式、两种面积口径、算例、Stage 30 接口 |
| `STAGE29_EXPERIMENTS.md` | 实验设计、T-01～T-22、真实 DEM、工具对照、Blender/Three.js、Remotion 接口 |
| `STAGE29_GAP.md` | 新增 GAP-201～207（全部 OPEN）与历史 GAP 保护 |
| `STAGE29_REPORT.md` | 阶段执行总结、完成范围、验证汇总与未解决问题 |
| `evidence/EVIDENCE_INDEX.md` | 证据入口、文件/哈希/命令/结果索引 |
| `src/grid_contract.js` | `terrain-erosion-grid-v1` 契约、校验、ASCII/Stage27 适配 |
| `src/terrain_algorithms.js` | 坡度/坡向、D8、流向图检查、Priority-Flood、汇流、体积/质量账本 |
| `tests/test_terrain_algorithms.mjs` | T-01～T-22 自动化与负向测试（22/22 PASS） |
| `tests/test_real_dem.mjs` | 真实 DEM 6 项专用检查（6/6 PASS） |
| `tests/test_node_area_weights.mjs` | TASK-06 节点面积权重/汇流（NAW-01～04、NAF-01～04，8/8）与节点体积账本（NAV-01～07，7/7）独立解析算例 |
| `tests/test_geometry_mismatch.mjs` | TASK-06 几何/基准/掩膜一致性负向测试（GM-01～15，15/15） |
| `tests/test_browser_qa.mjs` | Three.js 截图/探针与 Blender 跨引擎一致性（10/10 PASS） |
| `tests/test_documents.mjs` | 文档/引用/索引/GAP/保护/证据一致性检查（D-01～D-21，仅结构检查） |
| `tests/run_all.mjs` | 全量测试编排与 `validation/stage29_test_summary.json` |
| `scripts/export_stage29_assets.mjs` | 生成真实 DEM 分析、可视化 payload 与工具夹具 |
| `scripts/compare_landlab.py` / `compare_whitebox.py` | 成熟工具实际对照脚本 |
| `scripts/verify_blender.py` | Blender background 同源读取与 `.blend` 保存 |
| `three/stage29_scene.html` / `.js` | Three.js 同源数据读取/图层/截图验证页面 |

`data/`、`validation/`、`renders/`、`logs/` 具体内容见 `evidence/EVIDENCE_INDEX.md`。

## 3. 环境与运行方法

环境：Windows 10（19045）、Node `v22.23.2`、Python `3.13.16`、Blender `4.5.10 LTS`、Chrome（headless + SwiftShader WebGL）；对照工具 venv 位于仓库外 `E:\Temp\tf04-tools-venv`（不随仓库提交）。

```powershell
cd experiments/TerrainFoundation04

# 1) 算法 + 负向测试（重写 validation/stage29_algorithm_tests.json 与 stage29_real_dem_run.json）
node tests/test_terrain_algorithms.mjs

# 2) 真实 DEM 专用检查（validation/stage29_real_dem_check.json）
node tests/test_real_dem.mjs

# 3) TASK-06 独立解析算例：节点权重/汇流 + 节点体积账本 + 几何负向
node tests/test_node_area_weights.mjs
node tests/test_geometry_mismatch.mjs

# 4) 重新生成真实 DEM 分析/可视化 payload/工具夹具
node scripts/export_stage29_assets.mjs

# 5) Landlab/WhiteboxTools 实际对照（需仓库外 venv）
& 'E:\Temp\tf04-tools-venv\Scripts\python.exe' scripts/compare_landlab.py
& 'E:\Temp\tf04-tools-venv\Scripts\python.exe' scripts/compare_whitebox.py

# 6) Blender 同源读取验证（需 Blender 4.5；保存 renders/stage29_terrain_verified.blend）
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' --background --python scripts/verify_blender.py

# 7) Three.js headless Chrome QA + 跨引擎检查（需 Chrome 与 blender_report.json）
node tests/test_browser_qa.mjs

# 8) 文档/引用/保护检查（只检查文档与引用结构，不代表物理验证）
node tests/test_documents.mjs

# 9) 全量编排（写入 validation/stage29_test_summary.json）
node tests/run_all.mjs
```

脚本依赖外部工具存在；若更换机器，先按 `STAGE29_TOOLS.md` 重建环境，不得把未运行写成已通过。

## 4. 关键数值（全部来自 `validation/` 实测 JSON）

- 真实 DEM：17×17 节点、289 有效；坡度 3.620896°–50.751918°（均值 32.528385°）；D8 边界 outlet 64；raw/filled 均无环；最大上游 32 节点、最大贡献面积 **1,656,847.8476487002 m²**（修正前等权 1,683,147.0198336004 m²）、出口终端面积 **13,465,176.158668797 m²**（修正前 15,200,921.522872208 m²）；填洼 `changed=0`、`filledVolume=0`、账本基准体积 **50,332,052,655.52453 m³**（修正前 56,065,785,025.69032 m³）、容差≈0.05033 m³、守恒。
- 节点面积权重：3×3 角/边/内 = 50/100/200 m²，总和 800；17×17 总和 = 13,465,176.1586688 m²（16×16 物理足迹），≠15,200,921.5228722 m²（等权包络）；NoData 节点权重 0。
- 合成 5×5 内部洼地（cell_centered）：中心 0→4 m、深度 4 m、填高体积 400 m³；Landlab/WhiteboxTools 填洼逐格一致；节点填高角/边/内分别 ΔV=200/400/800 m³。
- 非等距 4×4（dx=100/dy=200）：Landlab tuple spacing 对照内部汇流/面积逐格一致；`dx=100/dy=300` 汇流面积 60,000 m²。
- Landlab 口径：LL-01～03 为实际数值逐格对照；LL-04 核对本阶段完整节点控制面积与 Landlab `cell_area_at_node` 的语义差异，后者仅 core 节点有面积、边界为 0、总和 `(W−2)*(H−2)*A`，不能宣称两者面积总和一致；综合 4/4 PASS。
- Blender/Three.js：源哈希 `75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3`；水平 X 3045.317568 m、Y 4421.6 m；高程 2882–4399 m；289 顶点/512 三角形。
- 测试：算法 22/22、真实 DEM 6/6、节点权重/汇流 8/8、节点体积 7/7、几何负向 15/15、Landlab 4/4、WhiteboxTools 3/3、Blender 4/4、Three.js/跨引擎 10/10、文档/引用/保护结构检查 21/21；汇总见 `validation/stage29_test_summary.json`。TASK-06 四份验证 JSON 见 `validation/stage29_{node_area_weights,node_volume_ledger,geometry_mismatch_tests,task06_summary}.json`。

## 5. 保护约束与 GAP

- 继续使用 `learning/terrain-foundation-04`；不修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；不修改 Stage 26/27/28 已归档/已审核目录；不新建仓库；3 个用户原有未跟踪 `.miora` 文件不提交。
- 新增 **GAP-201～207 全部 OPEN**；**GAP-182～190、GAP-191～200 及历史 GAP 保持 OPEN**，未关闭/合并/重编号。
- 不启动 Stage 30、不编写侵蚀引擎/Demo、不把植被/道路/桥梁/建筑/隧道耦合进本阶段；归档前不正式归档 Stage 29 的历史约束已由 §0 正式归档记录取代。
- 真实性：**P1_KINEMATIC_MASS_TRANSFER**；**严禁**声称“已实现真实水文模拟/真实河流侵蚀/真实泥沙输运/已达到 PHYSICS_VALIDATED/ENGINEERING_VALIDATED”。填洼/D8/汇流只是 DEM conditioning 与几何流向拓扑实验，不是完整水文模型。

## 6. 与历史阶段关系

- **Stage 26**（TerrainFoundation01，已归档）：地形坐标/单位/网格/地貌基础；只读概念参考，未修改目录。
- **Stage 27**（TerrainFoundation02，已归档）：提供真实 DEM 与 DEM-XY-01 非等距网格；本阶段直接只读其 JSON 并保留精确 dx/dy/cellArea，未修改其原始数据/算法/报告/验证资产。
- **Stage 28**（TerrainFoundation03，已审核研究）：提供地貌侵蚀研究/公式/课程与 GAP-191～200；本阶段 ERO-01 不重写其内容，不关闭其 GAP；Stage 30 的侵蚀/泥沙守恒接口继承其固体体积口径约定。
- 完成后停止，等待独立复审。