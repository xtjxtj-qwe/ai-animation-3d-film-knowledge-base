# Stage 30 · ERO-02 水力侵蚀与河流地貌基础研究

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；上游：Stage 29 / ERO-01（已正式归档）
> 阶段状态：**已通过审核，正式归档**（归档日期 2026-12-17；归档前历史状态：研究完成，等待独立审核（未正式归档））
> 真实性等级：**R0_RESEARCH**（研究、知识整理、技术路线评估）

## 0. 一句话说明

本阶段研究**降雨—径流—汇流—下切/侧蚀—搬运—沉积**的科学机制、成熟模型与工具、以及面向三维动画的数据路线；**不开发完整侵蚀算法、不制作正式样片、不做物理验证**。

## 1. 交付文档导航

| 文档 | 内容 | 对应任务 |
|---|---|---|
| `STAGE30_RUNOFF_RESEARCH.md` | 水流与坡面径流形成机制（超渗/饱和产流、汇流、变量单位） | TASK-01 |
| `STAGE30_RIVER_GEOMORPHOLOGY.md` | 河流侵蚀与河道演化机制（纵/横剖面、下切、侧蚀、曲流、河谷） | TASK-02 |
| `STAGE30_EROSION_MODELS.md` | 侵蚀模型与公式体系（USLE/RUSLE、SPL、Shields/MPM、Exner、浅水） | TASK-03 |
| `STAGE30_TOOLS_RESEARCH.md` | 成熟工具与开源项目调研（Landlab/CAESAR/CHILD/Badlands/FastScape/GRASS/Whitebox） | TASK-04 |
| `STAGE30_3D_VISUALIZATION_DESIGN.md` | 面向三维动画的技术路线（科学/视觉分离、场组织、时间序列、Blender/Three.js/Remotion） | TASK-05 |
| `STAGE30_TECHNICAL_ASSESSMENT.md` | 模型比较与技术选型报告 | 综合 |
| `STAGE30_REFERENCES.md` | 学术参考与官方资料（R-30/O-30/S-30） | 引用 |
| `STAGE30_REPORT.md` | 阶段总报告 | 总览 |
| `STAGE30_GAP.md` | GAP 记录（GAP-208～214） | GAP |
| `evidence/EVIDENCE_INDEX.md` | 证据索引（来源与核验边界） | 证据 |

## 2. 关键边界（必读）

1. **D8 汇流累积不是水流流量**：Stage 29 的 `contributingArea_m2` 是几何汇水面积（m²），不是流量（m³/s）。
2. **高度场变化量不是泥沙输运量**：除非明确体积—固体质量换算（Stage 29 `massLedger`，\(\rho_b=\rho_s(1-\lambda)\)）与守恒边界。
3. **几何形态变化不是真实侵蚀过程模拟**：修改高度贴图/位移贴图不等于真实水力侵蚀。
4. **河床下切 ≠ 河岸侧蚀**；**河道中心线变化 ≠ 河床高程变化**。
5. **GIS 水文分析工具 ≠ 地貌演化模型（LEM）**。
6. **水量平衡控制体边界（TASK-07/10）**：必须拆为 **A 地表控制体**（\(P=I+ET_{\mathrm{surface}}+R_s+dS_{\mathrm{surface}}/dt\)）、**B 土壤控制体**（\(I=ET_{\mathrm{soil}}+D+dS_{\mathrm{soil}}/dt\)，有外部地下水进入土壤控制体时补 \(G_{\mathrm{in}}\)）、**C 合并控制体**（\(P=ET_{\mathrm{total}}+R_s+D+d(S_{\mathrm{surface}}+S_{\mathrm{soil}})/dt\)）；**入渗 \(I\) 是内部通量，在合并控制体中抵消，不得重复计入**；**方向约定（TASK-10）**：\(G_{\mathrm{in}}\) 只表示**外部地下水进入土壤控制体**的输入（侧向地下水流入、毛管上升等），\(D\) 只表示**离开土壤控制体**的输出（深层渗漏、**土壤水向地下水补给**、侧向地下水排出）；**土壤水向地下水补给计入 \(D\)、不是 \(G_{\mathrm{in}}\)**，**毛管上升计入 \(G_{\mathrm{in}}\)、不是 \(D\)**；速率形式（L·T⁻¹）与累计形式（L）不得相加；\(R_e=P-I\) 是地表控制体源项，仅在 \(ET_{\mathrm{surface}}=0\)、\(\Delta S_{\mathrm{surface}}=0\)、无侧向地表入流时才等于 \(R_s\)，**不得把降雨盈余直接等同实际地表出流**。
7. **Manning 关系（TASK-02/09）**：SI 制下 \(n\) 量纲为 **s·m⁻¹ᐟ³**（不是无量纲）；\(V=\frac{1}{n}R^{2/3}S_f^{1/2}\) 中 \(R\) 为水力半径、\(S_f\) 为能量坡降。**经典代数式**适用于恒定均匀明渠流；作为**阻力闭合**可嵌入非恒定浅水/惯性/运动波模型（须与连续方程、动量方程及初边值条件联用），但不能单独当非恒定求解器；不得写"只能用于恒定均匀流"或"可直接求解所有非恒定水流"。
8. **Stream Power 三种功率指标（TASK-08，含量纲核对）**：整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w gQS L\)（**W**，须乘河段长度 \(L\) 或用水头差 \(\Delta h=SL\)，\(Q\) 总流量 m³/s）；单位河长功率 \(\Omega=\rho_w gQS\)（**W/m**，文献常称 total stream power）；单位河宽功率 \(\Omega/B=\rho_w gqS\)（**W/m²**，\(q=Q/B\) m²/s）；单位床面面积功率 \(\omega=\tau_b V\)（**W/m²**，\(\tau_b\) Pa，\(V\) 代表性流速 m/s）。**SI 量纲核算**：\(\rho_w gQS\) = kg·m/s³ = **W/m**（不是 W），\(\rho_w gqS\) = kg/s³ = **W/m²**（不是 W/m）；任务书把 \(\rho_w gQS\) 标为 W、\(\Omega/B\) 标为 W/m，本文按正确 SI 量纲给出并同时列出整段总功率（W）。**Stream Power 是功率指标，不是侵蚀速率**；不得混用 \(\Omega\)、\(\Omega/B\) 与 \(\omega\)。
9. **FastScape 许可须分层看**：顶层 BSD-3-Clause，但核心依赖 `fastscapelib-fortran` 为 GPL-3.0；不得由顶层 BSD 推断整个依赖栈为 BSD；集成/二次分发待法务确认。
10. **CAESAR-Lisflood 论文已核对**：DOI `10.1002/esp.3478`（Earth Surface Processes and Landforms 38(15), 1897–1906, 2013）；官方仓库 2026-12-17 访问 404，未安装运行，论文能力不等同于当前任意版本功能。
11. **Landlab `OverlandFlow` 类组件未运行、Stage 29 非等距网格（dx=190.332348 m，dy=276.35 m）适配未验证**；仅提出适配实验设计（A1～A7），未修改 Stage 29 数据契约。
12. 本阶段为 **R0_RESEARCH**：未实现真实水力侵蚀/河流地貌演化/泥沙输运，未通过物理验证，未达工程验证等级。

## 3. 与 Stage 29 的关系

- 继承 `terrain-erosion-grid-v1`、独立 dx/dy、`cell_centered`/`grid_nodes`、节点控制面积权重、D8/Priority-Flood、`massLedger`、Blender/Three.js 同源验证思路。
- **未修改 Stage 29 任何文件**；接口不足（降雨/入渗/糙率/河道中心线）仅记录为兼容性 GAP（GAP-208/GAP-210）。

## 4. 保护状态

- `main` 未修改（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）。
- Stage 26/27/28/29 未修改；Stage 29 归档提交 `ac61dabbaf710233470267dbb91a32dc57e4b43f` 未改。
- GAP-182～207 及历史 GAP 全部保持 OPEN；新增 GAP-208～214 全部 OPEN。
- 未启动 Stage 31；Stage 30 已通过审核并正式归档（2026-12-17，见 §7）；未创建新仓库；未制作正式样片。

## 5. 文档一致性检查

```bash
node tests/check_stage30_docs.mjs
```

输出 `validation/stage30_docs_check.json`。字段语义（TASK-11 校准）：`checked_content_head` 为被实际检查的内容提交，`checked_content_head_is_verified` 表示运行时被检查文件相对该提交无未提交修改，`validation_record_note` 说明随后只记录本 JSON 的证据提交与内容提交的区别（不把 `checked_head` 标为与最新 HEAD 相同，不自引用、不制造循环提交）。

**重要**：该检查（20 项 D-01～D-20）**仅**验证文件存在、章节/引用/GAP/保护结构、关键单位与公式表述（Manning n 单位、水量平衡控制体/速率/累计形式、入渗通量抵消、\(G_{\mathrm{in}}\)/\(D\) 方向、Stream Power 三定义及单位、Manning 经典与阻力闭合区分、OverlandFlow 研究章节、FastScape 许可分层、CAESAR DOI、公式与变量单位表）与声明完整性，**不代表物理验证**，不证明任何水文/侵蚀/泥沙模型正确或已校准；**自动检查不能替代人工科学审核**，不得仅因字符串检查通过就声称科学正确。

## 6. 当前状态

- Stage 30 已通过审核并正式归档；**不启动 Stage 31**，不新增研究内容。

## 7. 正式归档记录（2026-12-17）

- 审核通过日期：2026-12-17；正式归档日期：2026-12-17。
- 审核依据：TASK-11 内容提交 `5807ba899c084c6d168b63b5a3b842c94134cef2`；最新验证证据提交 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`（归档前重新核对远程 HEAD 为该提交）。
- 文档一致性检查：`validation/stage30_docs_check.json`（D-01～D-20）20/20 PASS；该结果为文档/结构/关键表述检查，**不代表物理验证**，不能替代人工科学审核。
- 真实性等级：**R0_RESEARCH**，不升级；阶段性质：**研究与知识整理**，未实现侵蚀求解器、未制作样片、未做物理验证。
- 归档仅同步状态与索引：不修改已审核科学研究正文、公式、数值例子与证据记录；不关闭 GAP-208～214；不修改 main 与 Stage 26/27/28/29；不创建 Stage 31。
