# TerrainFoundation03 · Stage 28 地貌侵蚀与沉积（研究/课程设计第一阶段）

> 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`  
> 分支：`learning/terrain-foundation-03`  
> 基线：`4de651edad276a6929c2a1520d9ae227efaaef53`（Stage 27 正式归档 HEAD）  
> 阶段状态：**研究/课程设计完成（第一阶段），未编写核心代码，未正式归档，等待独立审核**（2026-12-17 已完成独立审核 TASK-01～05 定点修正：公式/术语/学术参考/非等距面积/引用检查；仍待独立复审）  
> 真实性等级：**R0_RESEARCH**（仅文献/工具/算法/课程设计文档与文档一致性检查；无新增模拟引擎、Blender/Three.js 技术资产或物理验证）  
> 研究日期：2026-12-17  
> 工作目录说明：任务书表格曾写 `experiments/TerrainFoundation01/`；该目录是 Stage 26 已归档成果，按“不覆盖 Stage 26/27”保护约束，本阶段新建 `experiments/TerrainFoundation03/`，不修改 Stage 26/27 目录。

## 1. 阶段目标与范围

Stage 28 是 **TERRAIN-FOUNDATION-03 的第一阶段：地貌侵蚀与沉积资料研究、技术调研、课程体系设计**，暂不编写核心代码/侵蚀引擎，不制作展示性 Demo。目标是为未来山体崩塌/滑坡、河流冲刷/沉积、泥石流堆积、风蚀/沙漠演化、冰川与海岸过程建立可长期复用的知识、算法、工具判断与课程路径。

**覆盖六个知识模块**：A 地貌侵蚀基本原理；B 水力侵蚀与河流地貌；C 重力侵蚀与坡面运动；D 风力侵蚀与沉积；E 冰川与海岸侵蚀；F 侵蚀沉积三维表现。

**明确不包含**：植被、道路、隧道、建筑、桥梁耦合开发；不实现完整模拟引擎；不修改 `main`；不修改/覆盖 Stage 23～27 已归档成果；不擅自归档本阶段内容；不启动 Stage 29/后续技术阶段。

## 2. 交付文档

| 文件 | 内容 | 状态 |
|---|---|---|
| `STAGE28_RESEARCH.md` | 六大知识模块全面资料研究、数据/真实性边界、与 Stage 26/27/通用模块关联 | 完成（研究） |
| `STAGE28_TOOLS.md` | Blender、Houdini HeightField、Gaea、World Machine、Landlab、Fastscape、Badlands、Three.js 及补充项目对比；官方/GitHub/许可证/维护/集成判断 | 完成（调研） |
| `STAGE28_ALGORITHMS.md` | Hydraulic/ Thermal（明确为图形学休止角松弛）/ Stream Power/ Sediment Transport/ Aeolian/ Slope Failure/ Glacial 算法及 Flow Routing/Coastal 补充；公式/变量/单位/源汇、物理/经验/艺术分类、`R-xx` 引用 | 完成（修正版） |
| `STAGE28_REFERENCES.md` | 18 条学术参考资料（R-01～R-18）：题目/作者/年份/DOI 或核验链接/支持公式/适用范围，并关联算法章节 | 完成（TASK-03 新增） |
| `STAGE28_CURRICULUM.md` | 五层能力 + ERO-01～07 七门课程单元（每门 10 项要素）、先修关系、Stage 28 子阶段与后续映射；ERO-03 明确为坡面重力再分配与休止角松弛 | 完成（设计） |
| `STAGE28_GAP.md`（镜像 `GAPS/STAGE28_GAP.md`） | 新增 GAP-191～200（全部 OPEN）、与 GAP-182～190 关系、真实性/边界 | 完成（GAP 记录） |
| `STAGE28_ROADMAP.md` | Stage 29～35 后续学习与实践路线、验收门槛、工具采用、风险与禁止事项 | 完成（规划） |
| `TERRAIN_TOTAL_INDEX.md` | 地形知识体系总索引（Stage 26/27 归档 + Stage 28 研究 + 后续路线 + 跨模块关联） | 完成 |
| `CONVENTIONS.md` | 本目录真实性标注、证据、命名、保护与 SHA 语义约定 | 完成 |
| `evidence/EVIDENCE_INDEX.md` | 研究/工具/检查证据索引 | 完成 |
| `tests/check_stage28_docs.mjs` + `validation/stage28_docs_check.json` | 自动化文档/范围/保护/索引一致性检查 | 见执行记录 |

关联入口：根 `README.md`、`00_Overview/INDEX.md` §48、`00_Overview/CHANGELOG.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/GAPS.md`。

## 3. 工具调研核心结论

- **推荐直接使用/离线学习**：Blender（离线资产/渲染验证，非侵蚀算法）、Three.js（实时/QA，非求解器）、Landlab（MIT，算法原型/基准）、Fastscape（顶层 BSD-3-Clause，组件含 GPL-3.0，需许可区分）。
- **参考不集成**：Houdini HeightField、Gaea、World Machine（商业/闭源/EULA 限制，作为视觉工作流参考）、Badlands（LGPL/GPL 混合、依赖重，长期演化参考）、iSOSIA/GOSPL（研究框架/许可或环境未验证）。
- **辅助/专用**：BlenderGIS（DEM 导入）、WhiteboxTools/Next Gen 与 RichDEM（填洼/流向预处理）、AeoLiS（GPL-3.0 风沙过程参考）。
- **结论**：当前无单一工具同时满足真实数据、可解释过程、开源许可与 Blender/Three.js/Remotion 自动化；采用“离线科学库/预处理 → 高度场/场序列 → Blender 离线高质量 → Three.js 实时/QA → Remotion 编排”的分工，所有工具记录版本/许可/输入输出与真实性边界。

## 4. 课程体系与后续阶段

- 五层：L1 基础原理（ERO-01）→ L2/L3 单一过程/搬运沉积（ERO-02～06）→ L4 复杂演化（ERO-03/05/06）→ L5 三维表现（ERO-07）。
- 建议后续 Stage 29～35 分别对应 ERO-01～07；**Stage 28 自身只完成 28-R1 研究/课程设计，28-R2 等待独立审核，28-R3/Stage 29 未启动**。
- 每门课程明确：学习目标、基础理论、核心算法、成熟工具/参考、实践内容、Blender 方向、Three.js 方向、真实性要求、自动化测试方向、常见错误与 GAP。

## 5. 真实性、GAP 与保护

- 本阶段真实性为 **R0_RESEARCH**；不得从研究文档推导出“已实现真实模拟”；Stage 26/27 仍为 `GEOMETRY_VALIDATED`，不提升到 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`。
- 新增 **GAP-191～200 全部 OPEN**；**GAP-182～190 及历史 GAP 保持 OPEN**，不关闭、不合并、不重编号。
- 明确禁止：只改颜色/贴图不算侵蚀；粒子贴图移动不算输沙；表面凹陷不算滑坡；漂亮河道不算水文正确；垂直夸张/镜头透视不得掩盖水平尺度错误。
- 不修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、不修改 Stage 23～27 归档成果、不新建仓库、不启动 Stage 29、不正式归档 Stage 28。

## 6. 与 Stage 26 / Stage 27 / 机械 / 桥梁通用模块的关联

- **Stage 26（TerrainFoundation01，已归档）**：提供坐标/单位/网格/地形分类基础与 `GEN-TER-02` 接口；本阶段只读引用，不改其源码/资产/测试。
- **Stage 27（TerrainFoundation02，已归档）**：提供 TERR-04～06 静态地形、水体、材质、真实 DEM 与 DEM-XY-01 非等距网格（dx=190.332348 m、dy=276.35 m、单格面积 \(190.332348\times276.35=52{,}598.3443698\ \text{m}^2\)、全网格 256 单元平面面积 \(13{,}465{,}176.1586688\ \text{m}^2\)）；本阶段以其为初始条件/验证边界研究，但未修改其目录；GAP-183/189 等保持 OPEN。
- **机械/桥梁通用能力**：借鉴其参数溯源、确定性、几何验证、证据报告、负向测试方法；未来通过 `GEN-TER/GEN-ROAD/GEN-WAT/GEN-CMP` 只读接口衔接，**本阶段不展开道路/桥梁/隧道/植被工程耦合**，也不把机械运动学/工程验证等级借用到地貌模拟。
- **地形知识体系索引**：当前总入口 `TERRAIN_TOTAL_INDEX.md`（Stage 26/27 原索引保留在各自目录，不修改）。

## 7. 验证与使用

本阶段自动化检查只验证研究与课程设计文档的完整性、模块/工具/算法/课程字段、GAP 状态、索引关联、范围边界、保护约束与**学术引用结构**（不验证科学正确性），不等同于技术模拟测试：

```bash
cd experiments/TerrainFoundation03
node tests/check_stage28_docs.mjs
```

结果写入 `validation/stage28_docs_check.json`（本次执行结果：**18/18 PASS，failed=0**；仅文档/字段/引用结构/GAP/范围/保护一致性检查，不代表物理验证）。`checked_head` 记录运行检查时的实际 HEAD；检查在内容冻结提交上执行，结果随后单独提交作为证据，因此最终分支 HEAD 是证据提交，不在 JSON 中自引用。待独立审核通过后，再按新任务书决定是否启动 Stage 29（ERO-01）；当前不写核心代码、不启动后续阶段。