# STAGE 30 阶段报告：ERO-02 水力侵蚀与河流地貌基础研究

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 阶段状态：**研究完成，等待独立审核（未正式归档）**
> 真实性等级：**R0_RESEARCH**（研究/知识整理/技术路线评估；未开发完整侵蚀算法、未制作正式样片、未做物理验证）
> 日期：2026-12-17（Asia/Shanghai）

## 0. 阶段基本信息

| 项 | 内容 |
|---|---|
| 阶段 / 模块 | Stage 30 · ERO-02 水力侵蚀与河流地貌 |
| 上游阶段 | Stage 29 / ERO-01（已通过独立审核，正式归档） |
| 阶段性质 | 研究、知识整理、技术路线评估 |
| 真实性等级 | R0_RESEARCH |
| 分支 | `learning/terrain-foundation-05` |
| 目录 | `experiments/TerrainFoundation05/` |
| 基线 HEAD | `d93430a4e1ce7442d3448a551a1121145c8e88aa` |
| 上游归档提交 | `ac61dabbaf710233470267dbb91a32dc57e4b43f`（Stage 29 归档） |
| 上游最终审核提交 | `890cd583d6dbf4b588059095983915e24bcc10f2` |
| main 基线 | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改） |
| 当前状态 | 研究完成，等待独立审核；**未归档**；未启动 Stage 31 |

## 1. 任务完成情况

| 任务 | 交付 | 状态 |
|---|---|---|
| TASK-01 水流与坡面径流形成机制 | `STAGE30_RUNOFF_RESEARCH.md` | 完成 |
| TASK-02 河流侵蚀与河道演化机制 | `STAGE30_RIVER_GEOMORPHOLOGY.md` | 完成 |
| TASK-03 侵蚀模型与公式体系 | `STAGE30_EROSION_MODELS.md` | 完成 |
| TASK-04 成熟工具与开源项目调研 | `STAGE30_TOOLS_RESEARCH.md` | 完成 |
| TASK-05 面向三维动画技术路线 | `STAGE30_3D_VISUALIZATION_DESIGN.md` | 完成 |
| 模型比较与技术选型 | `STAGE30_TECHNICAL_ASSESSMENT.md` | 完成 |
| 参考文献 | `STAGE30_REFERENCES.md` | 完成 |
| 阶段报告 | `STAGE30_REPORT.md` | 完成 |
| 目录入口 | `README.md` | 完成 |
| GAP 更新 | `STAGE30_GAP.md` + `00_Overview/GAPS.md`（GAP-208～214） | 完成 |
| 证据索引 | `evidence/EVIDENCE_INDEX.md` | 完成 |
| 文档一致性检查 | `tests/check_stage30_docs.mjs` + `validation/stage30_docs_check.json` | 完成（仅结构检查） |

## 2. 核心研究结论摘要

### 2.1 径流形成（TASK-01，审核修正后）

- **水量平衡必须区分速率形式与累计量形式**：速率形式 \(P = I + ET + R_s + dS/dt\)（各项 L·T⁻¹，如 mm/h）；时间区间累计形式 \(P_{\mathrm{cum}} = I_{\mathrm{cum}} + ET_{\mathrm{cum}} + R_{s,\mathrm{cum}} + \Delta S\)（各项 L，如 mm）。**不得把速率（mm/h）与累计深度（mm）直接相加**。
- 明确区分六个概念：**总降雨强度 \(P\)**、**入渗速率 \(I\)**、**降雨盈余 \(R_e\)**（源项，\(R_e=P-I\)，忽略 ET/洼蓄时）、**地表洼蓄 \(S_d\)**、**实际地表出流 \(R_s\)**（经路由/调蓄后实际离开控制体的水量）、**土壤储水变化 \(\Delta S_{\mathrm{soil}}\)**。
- **Horton 超渗产流**：当降雨强度超过入渗能力时，**超出入渗能力的部分成为潜在地表径流源项**（不等于立即成为实际出流）；与**饱和产流（Dunne）**（土壤饱和，湿润/凹坡/河岸带）区分。
- **Stage 29 的 D8 汇流累积不是水流流量**；`contributingArea_m2` 是几何汇水面积（m²），必须乘降雨盈余并经汇流/损失修正才是流量（m³/s）。
- **GRASS GIS `r.sim.water` 的 `rain` 输入**按官方定义为 **rainfall excess（rainfall intensity − infiltration rate，mm/hr）**，是源项，**不得解释成已路由后的实际出流**；实际出流是求解后输出的 `depth`（m）与 `discharge`（m³/s）。该模块基于 Saint Venant 方程 + Manning 闭合 + Monte Carlo 路径采样。
- **Manning 糙率单位（审核修正）**：SI 制下 \(n\) 的量纲为 **s·m⁻¹ᐟ³**（不是无量纲）；\(V=\frac{1}{n}R^{2/3}S_f^{1/2}\) 中 \(R\) 为水力半径（≠地形坡度/河床坡度），\(S_f\) 为能量坡降；仅适用于恒定均匀明渠流近似，不是任意地形通用求解器。

### 2.2 河流地貌（TASK-02）

- 三个关键区分：**河床下切 ≠ 河岸侧蚀**；**河道中心线变化 ≠ 河床高程变化**；**几何形态变化 ≠ 真实侵蚀过程模拟**。
- 纵剖面/横断面、基准面、裂点、均衡剖面、\(S\propto A^{-\theta}\) 为长期地貌演化核心概念。
- 河床下切：基岩河道用 SPL（长期）；冲积河道用 Exner + 输沙闭合。
- 河岸侧蚀/曲流：机制清楚（凹岸蚀/凸岸积、横向环流），但缺成熟统一公式，且单一高度场不足 → GAP-210。

### 2.3 模型体系（TASK-03）

- **经验模型**：USLE/RUSLE（年均坡面土壤流失 \(A=RK L S C P\)）、SPL（\(E=KA^mS^n\)）、MPM（\(q_b^*=8(\theta-\theta_c)_+^{3/2}\)，Wong-Parker 修正 \(3.97(\theta-0.0495)_+^{3/2}\)）。
- **物理约束**：水量连续、浅水动量、泥沙质量、Exner \((1-\lambda)\partial z_b/\partial t=-\nabla\cdot\mathbf q_b+D_v-E_v\)。
- **守恒口径**：Exner 左边为固体体积变化率，\(\mathbf q_b,D_v,E_v\) 必须按固体体积计；高度变化量 \(\Delta V\) 不能直接当泥沙输运量，需 Stage 29 `massLedger` 的 \((1-\lambda)\) 换算。
- 模型对照表已明确经验/过程/几何近似三类。

### 2.4 工具调研（TASK-04，审核修正后）

| 工具 | 类型 | 许可 | 关键结论 |
|---|---|---|---|
| Landlab | 地表动力学框架 | MIT | 首选基准；`StreamPowerEroder` 源码核对 \(E=KA^mS^n-sp_{crit}\)，无 sediment flux 表述；坡面流组件 `OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow` 已静态源码核对（未运行） |
| CAESAR-Lisflood | LEM | 待核（官方仓库 404） | CSDMS 条目确认定位；论文已核对：Coulthard et al. (2013) Earth Surface Processes and Landforms 38(15), 1897–1906, DOI `10.1002/esp.3478`；未安装运行 |
| CHILD | LEM | 待核 | CSDMS 确认，TIN，1997 MIT 开发，可转 VTK |
| Badlands | LEM | LGPL-3.0+ | 长期演化+沉积盆地，活跃，功能全面 |
| FastScape | LEM 框架 | **顶层 BSD-3-Clause；核心依赖 fastscapelib-fortran 为 GPLv3** | xarray-simlab 组件化；不得由顶层 BSD 推断整个依赖栈为 BSD；集成/二次分发待法务确认 |
| GRASS GIS | GIS/水文 + 2D 坡面流 | GPL | `r.sim.water` 浅水坡面流（水深/流量）；`rain` = rainfall excess 源项 |
| WhiteboxTools | GIS 分析 | MIT（旧） | **已标记 legacy，迁移 Next Gen**；非 LEM |
| Whitebox Next Gen | GIS 平台 | open-core | 700+ 工具，含 D8/D∞/FD8/Rho8/MD∞，非 LEM |

**关键区分**：GIS 水文分析工具 ≠ 地貌演化模型（LEM）；工具类型区分覆盖 GIS 地形分析 / 水文汇流分析 / 二维地表水流计算 / 河流侵蚀计算 / 泥沙输运 / 长期地貌演化 6 类（详见 `STAGE30_TOOLS_RESEARCH.md` §9、`STAGE30_TECHNICAL_ASSESSMENT.md` §1.1）。

**Landlab OverlandFlow 结论（有条件）**：对需要水深/流速/流量/时间演化的真实径流研究，OverlandFlow 类组件在物理机制上比单独 D8 汇流更接近真实水流过程；但须先完成 Stage 29 非等距网格（dx=190.332348 m，dy=276.35 m）适配验证（重采样、面积、高程、水量误差、边界、与原始 DEM 对照），且需参数标定与独立对照，未验证前不得声称可直接使用。

### 2.5 技术选型（TECHNICAL_ASSESSMENT）

- 最值得学习：Landlab（首选）、FastScape（次选，许可分层：顶层 BSD-3 / 核心依赖 GPLv3）、GRASS `r.sim.water`（水流参照）、Badlands（长期参考）、CAESAR-Lisflood（论文已核对 DOI，仓库 404、未运行）。
- 最值得深入研究：SPL + Exner 耦合、水量连续+浅水+Manning（注意 \(n\) 量纲 s·m⁻¹ᐟ³）、浅水近似 vs 运动波、MPM 输沙、浅水/虚拟管道。
- 最小实验建议（未实现）：SPL 稳态对照、Exner 1D 守恒、MPM 单位换算、浅水水量守恒、Stage 29 契约对接、Landlab 非等距网格适配实验（A1～A7）、Blender/Three.js 同源展示。
- 不能解决：真实求解器、河岸侧蚀/曲流、泥沙供应限制、非等距多过程耦合、许可法务（FastScape 依赖 GPLv3 等，待确认）。
- **OverlandFlow vs D8 有条件结论**：见 `STAGE30_TECHNICAL_ASSESSMENT.md` §2.1.1。

### 2.6 三维动画路线（TASK-05）

- **科学计算数据与视觉表现数据分离**（Layer 0 科学场 → Layer 1 派生场 → Layer 2 视觉参数 → Layer 3 叙事）。
- 场组织：高程、水深、流量、流速、侵蚀速率、汇水面积、降雨盈余；建议扩展 Stage 29 数据契约字段（未实现）。
- 时间序列：帧序列 / 稀疏关键帧 / 差分编码；**强制时间尺度标注**。
- 明确四类真实性：真实科学计算、经验模型、运动学/几何演示、纯视觉辅助效果。
- **不能通过简单修改高度贴图就声称完成了真实水力侵蚀**。

## 3. 与 Stage 29 的衔接

- 继承 `terrain-erosion-grid-v1`、独立 dx/dy、`cell_centered`/`grid_nodes`、节点控制面积权重、D8/Priority-Flood、`massLedger`、Blender/Three.js 同源验证思路。
- 未修改 Stage 29 任何文件；接口不足（降雨/入渗/糙率/河道中心线）仅记录为兼容性 GAP（GAP-208/GAP-210）。
- 严格边界：D8 汇流≠真实流量；高度变化≠泥沙输运量（除非明确质量换算与守恒边界）。

## 4. 与 ERO-03 的边界

- ERO-02：降雨产流、坡面/河道水流、水流驱动侵蚀与泥沙输运。
- ERO-03：坡面重力再分配（休止角松弛）、滑坡/崩塌/泥石流稳定性（重力主导）。
- 交叉点（降雨入渗触发滑坡）仅概念提及，不实现稳定性判据。

## 5. GAP 状态

- 新增 **GAP-208～214 全部 OPEN**（详见 `STAGE30_GAP.md` 与 `00_Overview/GAPS.md`）。
- **GAP-182～207 及历史 GAP 全部保持 OPEN**，未关闭、未合并、未重编号。
- Stage 29 GAP-201～207、Stage 28 GAP-191～200 保持 OPEN。

## 6. 真实性等级与不宣称清单

本阶段保持 **R0_RESEARCH**。**严禁声称**：

- 已实现真实水力侵蚀；
- 已实现真实河流地貌演化；
- 已实现真实泥沙输运；
- 已通过物理验证；
- 已达到工程验证等级。

经验模型（SPL/MPM/USLE）即使未来实现，也应按 Stage 28 定义标为 **P2_EMPIRICAL_PROCESS**，不得因完成研究或视觉效果好而升级。

## 7. 保护约束与核实

- **main 未修改**：`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
- **Stage 26/27/28/29 未修改**：所有变更仅发生在 `learning/terrain-foundation-05` 分支与 `experiments/TerrainFoundation05/` 目录（及 `00_Overview/GAPS.md` 的 GAP 追加）。
- **Stage 29 归档提交** `ac61dabbaf710233470267dbb91a32dc57e4b43f` 存在且未改。
- 未创建新仓库；未启动 Stage 31；未开发完整侵蚀引擎；未制作正式样片；未归档 Stage 30。
- 3 个用户 `.miora` 文件保持未跟踪、未提交。

## 8. 验证边界（重要）

- 本阶段为研究阶段，**无核心算法代码、无侵蚀求解器、无三维资产**。
- 文档一致性检查 `tests/check_stage30_docs.mjs` **仅验证**文件存在、章节/引用/GAP/保护结构、关键单位与公式表述（Manning n 单位、水量平衡速率/累计形式、OverlandFlow 章节、FastScape 许可区分、CAESAR DOI、公式与变量单位表）与声明完整性，**不代表物理验证**，不证明任何水文/侵蚀/泥沙模型正确或已校准；**自动检查不能替代人工科学审核**。
- 未安装/运行任何工具（除静态阅读 Landlab `StreamPowerEroder` 与 `overland_flow` 源码 docstring）；所有工具资料为官方仓库/文档/CSDMS 条目/Crossref 题录核对。
- 证据等级区分：官方文档核实 / 学术论文支持（题录级，未逐页精读）/ 静态源码检查 / 实际安装运行（本阶段**无**）/ 本地数值验证（本阶段**无**）/ 尚未验证（Stage 29 非等距网格适配、CAESAR 当前版本能力、CHILD/CAESAR 许可、许可法务合规）。

## 8A. 独立审核定点修正说明（TASK-01～06）

| 任务 | 修正内容 | 涉及文件 |
|---|---|---|
| TASK-01 | 水量平衡区分速率形式 \(P=I+ET+R_s+dS/dt\) 与累计形式 \(P_{\mathrm{cum}}=I_{\mathrm{cum}}+ET_{\mathrm{cum}}+R_{s,\mathrm{cum}}+\Delta S\)；区分六概念；Horton 改为"成为潜在地表径流源项"；GRASS `rain` 按 rainfall excess 源项解释；显式声明简化假设 | `STAGE30_RUNOFF_RESEARCH.md`、本报告 |
| TASK-02 | Manning \(n\) 量纲改为 **s·m⁻¹ᐟ³**（非无量纲）；给出公式变量/单位/适用条件；区分水力半径 \(R\) 与地形/河床坡度；声明局限；统一 `manningN`/`manning_n` 契约单位 | `STAGE30_RUNOFF_RESEARCH.md`、`STAGE30_EROSION_MODELS.md`、`STAGE30_TOOLS_RESEARCH.md`、`STAGE30_3D_VISUALIZATION_DESIGN.md`、`STAGE30_TECHNICAL_ASSESSMENT.md`、本报告、`README.md` |
| TASK-03 | 补充 Landlab `OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow` 静态源码研究、与 `StreamPowerEroder` 职责区分、组合工作流假设、Stage 29 非等距网格适配未验证声明、A1～A7 适配实验设计、OverlandFlow vs D8 有条件结论 | `STAGE30_RUNOFF_RESEARCH.md` §5、`STAGE30_TOOLS_RESEARCH.md` §2A、`STAGE30_TECHNICAL_ASSESSMENT.md` §1.1/§2.1.1、`STAGE30_REFERENCES.md` |
| TASK-04 | FastScape 许可分层核对（顶层 BSD-3-Clause；核心依赖 fastscapelib-fortran 与 fastscapelib 为 GPL-3.0；运行时依赖 xarray-simlab BSD-3、numba BSD、numpy BSD-3）；使用建议与"待确认"标注 | `STAGE30_TOOLS_RESEARCH.md` §6、`STAGE30_TECHNICAL_ASSESSMENT.md`、`STAGE30_REFERENCES.md` O-30-11～O-30-15 |
| TASK-05 | CAESAR-Lisflood 论文经 Crossref 核对（DOI `10.1002/esp.3478`，Earth Surface Processes and Landforms 38(15), 1897–1906, 2013，六位作者全名）；区分来源类型；仓库 404 如实记录；论文能力≠当前版本功能；未安装运行声明 | `STAGE30_TOOLS_RESEARCH.md` §3、`STAGE30_REFERENCES.md` R-30-16、`STAGE30_TECHNICAL_ASSESSMENT.md` |
| TASK-06 | 全局公式与单位表（技术评估 §5）；工具覆盖 9 项与 6 类区分（§1.1）；证据等级区分；更新检查脚本与 JSON、证据索引、阶段报告、README | `STAGE30_TECHNICAL_ASSESSMENT.md`、`tests/check_stage30_docs.mjs`、`validation/stage30_docs_check.json`、`evidence/EVIDENCE_INDEX.md`、本报告、`README.md` |

> 本次修正仍属 **R0_RESEARCH**，不提高真实性等级；不关闭任何 GAP；不修改 Stage 29 数据契约。

## 9. 下一步（仅建议，不自动启动）

- 等待独立审核；**不自行归档 Stage 30，不启动 Stage 31**。
- 审核通过后，后续阶段可按 `STAGE30_TECHNICAL_ASSESSMENT.md` §2.3 的最小实验顺序推进（SPL → Exner → MPM → 浅水 → Stage 29 契约对接 → 同源展示）。
- 后续课程承接：ERO-03（重力/滑坡/泥石流）、ERO-04（风沙）、ERO-05（冰川）、ERO-06（海岸）、ERO-07（三维表现与综合动画）。

## 10. 交付文件清单

1. `STAGE30_RUNOFF_RESEARCH.md`
2. `STAGE30_RIVER_GEOMORPHOLOGY.md`
3. `STAGE30_EROSION_MODELS.md`
4. `STAGE30_TOOLS_RESEARCH.md`
5. `STAGE30_3D_VISUALIZATION_DESIGN.md`
6. `STAGE30_TECHNICAL_ASSESSMENT.md`
7. `STAGE30_REFERENCES.md`
8. `STAGE30_REPORT.md`
9. `README.md`
10. `STAGE30_GAP.md`（GAP 更新记录）+ `00_Overview/GAPS.md`（GAP-208～214 追加）
11. `evidence/EVIDENCE_INDEX.md`（证据索引）
12. `tests/check_stage30_docs.mjs` + `validation/stage30_docs_check.json`（文档一致性检查结果）
