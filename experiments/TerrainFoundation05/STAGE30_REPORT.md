# STAGE 30 阶段报告：ERO-02 水力侵蚀与河流地貌基础研究

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 阶段状态：**已通过审核，正式归档**（归档日期 2026-12-17；归档前历史状态：研究完成，等待独立审核（未正式归档））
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
| 当前状态 | 已通过审核并正式归档（归档日期 2026-12-17；归档前历史状态：研究完成，等待独立审核（未正式归档））；不启动 Stage 31 |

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

### 2.1 径流形成（TASK-01/07/09，第二轮修正后）

- **控制体必须拆分（TASK-07）**：**A 地表控制体**（地表水层 + 洼蓄）速率形式 \(P = I + ET_{\mathrm{surface}} + R_s + dS_{\mathrm{surface}}/dt\)；**B 土壤控制体**速率形式 \(I = ET_{\mathrm{soil}} + D + dS_{\mathrm{soil}}/dt\)（若存在外部地下水输入（侧向地下水流入、毛管上升等），须补 \(G_{\mathrm{in}}\)；土壤水向地下水补给属于离开土壤控制体的输出，计入 \(D\)，不是 \(G_{\mathrm{in}}\)）；**C 合并控制体**速率形式 \(P = ET_{\mathrm{total}} + R_s + D + d(S_{\mathrm{surface}}+S_{\mathrm{soil}})/dt\)，其中 \(ET_{\mathrm{total}}=ET_{\mathrm{surface}}+ET_{\mathrm{soil}}\)。入渗 \(I\) 是地表—土壤之间的**内部通量**，在合并控制体中**抵消**，不得作为合并控制体的外部损失重复计入。
- **速率形式与累计形式不得混写**：速率项 L·T⁻¹（如 mm/h），累计项 L（如 mm）；累计形式分别为 \(P_{\mathrm{cum}} = I_{\mathrm{cum}} + ET_{\mathrm{surface,cum}} + R_{s,\mathrm{cum}} + \Delta S_{\mathrm{surface}}\)、\(I_{\mathrm{cum}} = ET_{\mathrm{soil,cum}} + D_{\mathrm{cum}} + \Delta S_{\mathrm{soil}}\)、\(P_{\mathrm{cum}} = ET_{\mathrm{total,cum}} + R_{s,\mathrm{cum}} + D_{\mathrm{cum}} + \Delta(S_{\mathrm{surface}}+S_{\mathrm{soil}})\)。**不得把速率（mm/h）与累计深度（mm）直接相加**。
- **数值例子（TASK-07 要求）**：取单位面积 1 m²、时段 1 h：\(P=20\)、\(I=8\)、\(ET_{\mathrm{surface}}=2\)、\(R_s=5\)、\(dS_{\mathrm{surface}}/dt=5\) mm/h；\(ET_{\mathrm{soil}}=3\)、\(D=2\)、\(dS_{\mathrm{soil}}/dt=3\) mm/h。A：\(8+2+5+5=20\) ✓；B：\(3+2+3=8\) ✓；C：\(ET_{\mathrm{total}}=5\)、储量变化率 \(=8\)，\(5+5+2+8=20\) ✓（\(I\) 抵消）；若误把 \(I\) 计入合并式得 \(8+5+5+2+8=28\neq20\)，多算的 8 mm/h 正好等于 \(I\)。同时 \(R_e=P-I=12\) mm/h \(\neq R_s=5\) mm/h，差值 7 mm/h 为地表蒸发与地表储水变化（详见 `STAGE30_RUNOFF_RESEARCH.md` §1.1.6）。
- **概念区分**：**总降雨强度 \(P\)**、**入渗速率 \(I\)**、**降雨盈余 \(R_e=P-I\)**（地表控制体净输入源项）、**地表洼蓄 \(S_d\)**、**实际地表出流 \(R_s\)**（经路由/调蓄后穿过地表控制体侧边界）、**土壤储水变化 \(\Delta S_{\mathrm{soil}}\)**、**深层渗漏/地下水排出 \(D\)**（穿过合并控制体边界，含深层渗漏、土壤水向地下水补给、侧向地下水排出，不进入地表径流；与 Exner 的沉积通量 \(D_v\) 不是同一量）；\(G_{\mathrm{in}}\) 仅指外部地下水进入土壤控制体的输入（侧向地下水流入、毛管上升等），**土壤水向地下水补给属于离开土壤控制体的输出、计入 \(D\)，不是 \(G_{\mathrm{in}}\)**（TASK-10 校准）。
- **降雨盈余 \(R_e=P-I\) 的适用条件**：仅当地表控制体中 \(ET_{\mathrm{surface}}=0\)、\(\Delta S_{\mathrm{surface}}=0\)、无侧向地表入流时才有 \(R_e=R_s\)；一般情况下 \(R_s=P-I-ET_{\mathrm{surface}}-dS_{\mathrm{surface}}/dt\)（+侧向入流），**不得把降雨盈余直接等同实际地表出流**。
- **Horton 超渗产流**：当降雨强度超过入渗能力时，**超出入渗能力的部分成为潜在地表径流源项**（不等于立即成为实际出流）；与**饱和产流（Dunne）**（土壤饱和，湿润/凹坡/河岸带）区分。
- **Stage 29 的 D8 汇流累积不是水流流量**；`contributingArea_m2` 是几何汇水面积（m²），必须乘降雨盈余并经汇流/损失修正才是流量（m³/s）。
- **GRASS GIS `r.sim.water` 的 `rain` 输入**按官方定义为 **rainfall excess（rainfall intensity − infiltration rate，mm/hr）**，是源项，**不得解释成已路由后的实际出流**；实际出流是求解后输出的 `depth`（m）与 `discharge`（m³/s）。该模块基于 Saint Venant 方程 + Manning 阻力闭合 + Monte Carlo 路径采样。
- **Manning 经典公式 vs 非恒定浅水阻力闭合（TASK-09）**：SI 制下 \(n\) 的量纲为 **s·m⁻¹ᐟ³**（不是无量纲）；\(V=\frac{1}{n}R^{2/3}S_f^{1/2}\) 中 \(R\) 为水力半径（≠地形坡度/河床坡度），\(S_f\) 为能量坡降。**经典代数式**适用于恒定、均匀、明渠充分粗糙紊流的断面平均近似；**非恒定浅水/惯性/运动波模型**把 Manning 关系作为**阻力闭合**（如 \(S_f=n^2V|V|/R^{4/3}\)）与连续方程、动量方程联用，不能单独当非恒定求解器。既不得说"Manning 只能用于恒定均匀流，因此不能用于非恒定浅水模型"，也不得说"Manning 可直接求解所有非恒定水流"。Landlab 三个组件（`OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow`）阻力参数分别为 `mannings_n`/`mannings_n`/`roughness`+`depth_exp`，不是同一物理模型。

### 2.2 河流地貌（TASK-02）

- 三个关键区分：**河床下切 ≠ 河岸侧蚀**；**河道中心线变化 ≠ 河床高程变化**；**几何形态变化 ≠ 真实侵蚀过程模拟**。
- 纵剖面/横断面、基准面、裂点、均衡剖面、\(S\propto A^{-\theta}\) 为长期地貌演化核心概念。
- 河床下切：基岩河道用 SPL（长期）；冲积河道用 Exner + 输沙闭合。
- 河岸侧蚀/曲流：机制清楚（凹岸蚀/凸岸积、横向环流），但缺成熟统一公式，且单一高度场不足 → GAP-210。

### 2.3 模型体系（TASK-03/08）

- **经验模型**：USLE/RUSLE（年均坡面土壤流失 \(A=RK L S C P\)）、SPL（\(E=KA^mS^n\)）、MPM（\(q_b^*=8(\theta-\theta_c)_+^{3/2}\)，Wong-Parker 修正 \(3.97(\theta-0.0495)_+^{3/2}\)）。
- **Stream Power 三种功率指标（TASK-08，含量纲核对）**：**整段总河流功率** \(\Omega_{\mathrm{total}}=\rho_w g Q S L\)（**W**，需乘河段长度 \(L\) 或用水头差 \(\Delta h=SL\)；\(Q\) 总流量 m³/s）；**单位河长功率** \(\Omega=\rho_w g Q S\)（**W/m**）；**单位河宽功率** \(\Omega/B=\rho_w g q S\)（**W/m²**，\(B\) 河道宽度 m，\(q=Q/B\) m²/s）；**单位床面面积功率** \(\omega=\tau_b V\)（**W/m²**，\(\tau_b\) Pa，\(V\) 代表性流速 m/s）。**量纲核对**：\(\rho_w gQS\) 的 SI 量纲为 kg·m/s³ = W/m（不是 W），\(\rho_w gqS\) 为 kg/s³ = W/m²（不是 W/m）；任务书把 \(\rho_w gQS\) 标为 W、\(\Omega/B\) 标为 W/m，本文按正确 SI 量纲给出并说明差异。三者符号不可混用；仅在棱柱形宽浅矩形断面、恒定均匀流、流速断面均匀等假设下 \(\omega=\Omega/B\)、\(\Omega=(\Omega/B)B\)、\(\Omega_{\mathrm{total}}=\Omega L\)。**Stream Power 是功率指标，不是侵蚀速率**（侵蚀速率需 SPL 等经验/物理闭合、参数与适用条件）。
- **物理约束**：水量连续（\(\partial h/\partial t+\nabla\cdot(h\mathbf{v})=P-I-ET_{\mathrm{surface}}\)）、浅水动量、泥沙质量、Exner \((1-\lambda)\partial z_b/\partial t=-\nabla\cdot\mathbf q_b+D_v-E_v\)。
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
- 最值得深入研究：SPL + Exner 耦合、水量连续+浅水+Manning 阻力闭合（注意 \(n\) 量纲 s·m⁻¹ᐟ³，经典公式与阻力闭合区分）、浅水近似 vs 运动波、MPM 输沙、浅水/虚拟管道；Stream Power 三指标（W/W/m/W/m²；整段总功率须乘河段长度 \(L\)）与侵蚀速率区分。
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
- 未创建新仓库；未启动 Stage 31；未开发完整侵蚀引擎；未制作正式样片；Stage 30 已通过审核并正式归档（见 §8C）。
- 3 个用户 `.miora` 文件保持未跟踪、未提交。

## 8. 验证边界（重要）

- 本阶段为研究阶段，**无核心算法代码、无侵蚀求解器、无三维资产**。
- 文档一致性检查 `tests/check_stage30_docs.mjs` **仅验证**文件存在、章节/引用/GAP/保护结构、关键单位与公式表述（Manning n 单位、水量平衡控制体/速率/累计形式、入渗抵消、Stream Power 三定义及单位、Manning 经典与阻力闭合区分、OverlandFlow 章节、FastScape 许可区分、CAESAR DOI、公式与变量单位表）与声明完整性，**不代表物理验证**，不证明任何水文/侵蚀/泥沙模型正确或已校准；**自动检查不能替代人工科学审核**，不得仅因字符串检查通过就声称科学正确。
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

## 8B. 第二轮独立审核定点修正说明（TASK-07～09）

| 任务 | 修正内容 | 涉及文件 |
|---|---|---|
| TASK-07 | 控制体拆分为 A 地表控制体（\(P=I+ET_{\mathrm{surface}}+R_s+dS_{\mathrm{surface}}/dt\)）、B 土壤控制体（\(I=ET_{\mathrm{soil}}+D+dS_{\mathrm{soil}}/dt\)，一般式补 \(G_{\mathrm{in}}\)）、C 合并控制体（\(P=ET_{\mathrm{total}}+R_s+D+d(S_{\mathrm{surface}}+S_{\mathrm{soil}})/dt\)）；入渗 \(I\) 作为内部通量抵消；速率/累计形式分别核对；区分 \(R_s\) 与 \(D\)；重述 \(R_e=P-I\) 适用条件；更新流程图/变量表/接口字段；新增数值例子（20=5+5+2+8 mm/h，误计 \(I\) 得 28≠20） | `STAGE30_RUNOFF_RESEARCH.md` §1.1、§2.1、§4、§6.2；本报告 §2.1；`STAGE30_TECHNICAL_ASSESSMENT.md` §5；`README.md` |
| TASK-08 | Stream Power 三定义与量纲：整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w gQS L\)（W，须乘河段长度 \(L\)）、单位河长功率 \(\Omega=\rho_w gQS\)（W/m）、单位河宽功率 \(\Omega/B=\rho_w gqS\)（W/m²）、单位床面面积功率 \(\omega=\tau_b V\)（W/m²）；**SI 量纲核对更正**（任务书把 \(\rho_w gQS\) 标 W、\(\Omega/B\) 标 W/m，核算应为 W/m 与 W/m²）；明确 \(Q\) vs \(q\)、\(\tau_b\) 与 \(V\) 口径、换算假设；强调功率指标≠侵蚀速率；更新公式/变量表/技术评估/报告/README/参考文献/证据索引 | `STAGE30_EROSION_MODELS.md` §4.1、§8；`STAGE30_TECHNICAL_ASSESSMENT.md` §5；`STAGE30_REFERENCES.md` R-30-07 注记；本报告 §2.3；`README.md` |
| TASK-09 | 区分 Manning 经典恒定均匀流关系与浅水模型阻力闭合；说明阻力闭合与连续/动量方程配合及限制；核对 Landlab `OverlandFlow`（`mannings_n`）、`OverlandFlowBates`（`mannings_n`，Eq. 11 摩阻项）、`KinwaveImplicitOverlandFlow`（`roughness`+`depth_exp`，默认 1.5，Manning 用 5/3）；避免两种绝对化表述 | `STAGE30_RUNOFF_RESEARCH.md` §3.2、§5.1–5.3；`STAGE30_TOOLS_RESEARCH.md` §2A；`STAGE30_EROSION_MODELS.md` §7；`STAGE30_TECHNICAL_ASSESSMENT.md` §2.2、§5；本报告 §2.1；`README.md` |
| TASK-10 | \(G_{\mathrm{in}}\) 与 \(D\) 方向术语校准：\(G_{\mathrm{in}}\) **只**为外部地下水进入土壤控制体的输入（侧向地下水流入、毛管上升等），\(D\) **只**为离开土壤控制体的输出（深层渗漏、**土壤水向地下水补给**、侧向地下水排出）；土壤水向地下水补给计入 \(D\) 而非 \(G_{\mathrm{in}}\)，毛管上升计入 \(G_{\mathrm{in}}\) 而非 \(D\)；停用方向不明确的"地下水补给"作为 \(G_{\mathrm{in}}\) 独立解释；三套控制体公式与数值例子不变；自动检查新增 D-20 | `STAGE30_RUNOFF_RESEARCH.md` §1.1.1–§1.1.4、§2.1；`STAGE30_TECHNICAL_ASSESSMENT.md` §5；本报告 §2.1；`README.md`；`STAGE30_REFERENCES.md`；`evidence/EVIDENCE_INDEX.md`；`tests/check_stage30_docs.mjs` |
| TASK-11 | 验证记录 HEAD 语义校准：JSON 字段改为 `checked_content_head`（被实际检查的内容提交）、`checked_content_head_is_verified`（运行时被检查文件相对该提交无未提交修改）、`validation_record_note`（说明随后只更新本 JSON 的证据提交不改变被检查的源文档与脚本，分支最新 HEAD 与 `checked_content_head` 不同属正常，不自引用、不制造循环提交）；停用 `checked_head_is_actual_head: true`；20/20 PASS、R0_RESEARCH、GAP 与保护信息未变 | `tests/check_stage30_docs.mjs`、`validation/stage30_docs_check.json`、`evidence/EVIDENCE_INDEX.md`、`README.md` |
| 全局/自动检查 | 交叉核对控制体边界、入渗不重复计入、速率/累计不混用、Stream Power 量纲、Manning 区分、\(G_{\mathrm{in}}/D\) 方向、阶段文档一致；`check_stage30_docs.mjs` 增至 20 项（D-01～D-20），新增控制体/入渗抵消/Stream Power/Manning 区分/\(G_{\mathrm{in}}\) 与 \(D\) 方向/公式一致性检查；自动检查不能替代人工公式审核 | `tests/check_stage30_docs.mjs`、`validation/stage30_docs_check.json`、`evidence/EVIDENCE_INDEX.md` |

> 第二轮修正仍属 **R0_RESEARCH**；归档前历史状态为 **研究完成，等待独立审核（未正式归档）**，现已通过审核并正式归档（见 §8C）；不关闭 GAP-208～214，不修改 Stage 26/27/28/29，不启动 Stage 31。TASK-10 为第二轮审核后的术语方向校准（\(G_{\mathrm{in}}\) 输入 / \(D\) 输出），不改变任何公式与数值例子。

## 8C. 正式归档记录（2026-12-17）

| 项 | 内容 |
|---|---|
| 审核通过日期 | 2026-12-17 |
| 正式归档日期 | 2026-12-17（实际执行日期） |
| 审核依据提交 | TASK-11 内容提交 `5807ba899c084c6d168b63b5a3b842c94134cef2`；最新验证证据提交 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`（归档前重新核对远程 HEAD） |
| 文档一致性检查 | `validation/stage30_docs_check.json`（D-01～D-20）20/20 PASS；仅文档/结构/关键表述检查，**不代表物理验证**，不能替代人工科学审核 |
| 真实性等级 | **R0_RESEARCH**，不升级 |
| 阶段性质 | 研究与知识整理；未实现侵蚀求解器、未制作正式样片、未做物理验证 |

归档仅同步状态与索引：不修改已审核科学研究正文、水量平衡公式与数值例子、Stream Power 公式与量纲、Manning 研究结论、TASK-10 通量方向定义；不关闭 GAP-208～214；不修改 main 与 Stage 26/27/28/29；不创建 Stage 31，不启动下一阶段。本次归档后等待独立审核。

## 9. 下一步（仅建议，不自动启动）

- Stage 30 已通过审核并正式归档；**不启动 Stage 31**，后续实验仅作建议，不自动启动。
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
