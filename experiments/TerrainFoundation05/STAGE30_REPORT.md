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

### 2.1 径流形成（TASK-01）

- 坡面径流的直接来源是**降雨盈余** \(R_e=P-I-E_t\)，而非总降雨 \(P\)。
- 区分**超渗产流（Horton）**（\(P>f_p\)，干旱/暴雨/低入渗）与**饱和产流（Dunne）**（土壤饱和，湿润/凹坡/河岸带）。
- **Stage 29 的 D8 汇流累积不是水流流量**；`contributingArea_m2` 是几何汇水面积（m²），必须乘降雨盈余并经汇流/损失修正才是流量（m³/s）。
- GRASS GIS `r.sim.water` 基于 Saint Venant 方程 + Manning 闭合 + Monte Carlo 路径采样，输出水深（m）与流量（m³/s），是"带物理过程的坡面流"可核验范例。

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

### 2.4 工具调研（TASK-04）

| 工具 | 类型 | 许可 | 关键结论 |
|---|---|---|---|
| Landlab | 地表动力学框架 | MIT | 首选基准；`StreamPowerEroder` 源码核对 \(E=KA^mS^n-sp_{crit}\)，无 sediment flux 表述 |
| CAESAR-Lisflood | LEM | 待核 | CSDMS 条目确认定位；原 GitHub URL 404，待核实 |
| CHILD | LEM | 待核 | CSDMS 确认，TIN，1997 MIT 开发，可转 VTK |
| Badlands | LEM | LGPL-3.0+ | 长期演化+沉积盆地，活跃，功能全面 |
| FastScape | LEM 框架 | BSD-3（顶层） | xarray-simlab 组件化，底层 fastscapelib 许可待核 |
| GRASS GIS | GIS/水文 | GPL | `r.sim.water` 浅水坡面流（水深/流量） |
| WhiteboxTools | GIS 分析 | MIT（旧） | **已标记 legacy，迁移 Next Gen**；非 LEM |
| Whitebox Next Gen | GIS 平台 | open-core | 700+ 工具，含 D8/D∞/FD8/Rho8/MD∞，非 LEM |

**关键区分**：GIS 水文分析工具 ≠ 地貌演化模型（LEM）。

### 2.5 技术选型（TECHNICAL_ASSESSMENT）

- 最值得学习：Landlab（首选）、FastScape（次选）、GRASS `r.sim.water`（水流参照）、Badlands（长期参考）。
- 最值得深入研究：SPL + Exner 耦合、水量连续+浅水+Manning、MPM 输沙、浅水/虚拟管道。
- 最小实验建议（未实现）：SPL 稳态对照、Exner 1D 守恒、MPM 单位换算、浅水水量守恒、Stage 29 契约对接、Blender/Three.js 同源展示。
- 不能解决：真实求解器、河岸侧蚀/曲流、泥沙供应限制、非等距多过程耦合、许可法务。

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
- 文档一致性检查 `tests/check_stage30_docs.mjs` **仅验证**文件存在、章节/引用/GAP/保护结构与声明完整性，**不代表物理验证**，不证明任何水文/侵蚀/泥沙模型正确或已校准。
- 未安装/运行任何工具（除阅读 Landlab `StreamPowerEroder` 源码 docstring）；所有工具资料为官方仓库/文档/CSDMS 条目核对。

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
