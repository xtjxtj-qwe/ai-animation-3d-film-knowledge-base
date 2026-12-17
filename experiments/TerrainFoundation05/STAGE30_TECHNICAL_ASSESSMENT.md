# STAGE 30 技术选型报告：水力侵蚀与河流地貌（ERO-02）

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 真实性等级：**R0_RESEARCH**（选型建议；本阶段只提出建议，不擅自启动后续模块）
> 核验日期：2026-12-17（Asia/Shanghai）
> 关联：`STAGE30_EROSION_MODELS.md`、`STAGE30_TOOLS_RESEARCH.md`、`STAGE30_3D_VISUALIZATION_DESIGN.md`、`STAGE30_REFERENCES.md`

## 0. 说明

本报告综合 TASK-01～05 的研究与后续独立审核修正（TASK-06～09），给出模型比较与技术选型结论。所有结论为**研究性建议**，不是已验证能力，不构成对后续阶段的自动启动。

---

## 1. 模型与工具对比矩阵

| 对比维度 | 需要回答的问题 | USLE/RUSLE | SPL | 浅水/虚拟管道 | Exner+MPM | Landlab | Badlands | FastScape | CHILD | CAESAR-Lisflood | GRASS r.sim.water | Whitebox |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 科学真实性 | 是否有明确物理或经验模型依据？ | 经验 | 经验/半经验 | 过程近似 | 过程（守恒）+经验闭合 | 经验组件（SPL等） | 过程/混合 | 过程/经验 | 过程/混合 | 过程/混合 | 过程（浅水） | 静态 GIS |
| 地形输入 | 能否直接用 Stage 27/29 DEM？ | 可（需因子） | 可 | 可 | 可 | 可 | 可 | 可 | 可 | 可 | 可 | 可 |
| 水流计算 | 能否得到有物理意义的流量/流速/水深？ | 否 | 否（仅 A） | 是（近似） | 否（需水动力） | 部分（组件） | 部分 | 部分 | 是 | 是 | 是（水深/流量） | 否（静态） |
| 侵蚀计算 | 是否真正计算地形侵蚀？ | 年土壤流失量 | 下切率 | 是（近似） | 是（床面） | 是（SPL） | 是 | 是 | 是 | 是 | 否（水流） | 否 |
| 泥沙处理 | 是否考虑泥沙供应与输运？ | 否 | 否 | 部分 | 是 | 否（SPL纯下切） | 是 | 部分 | 是 | 是 | 否 | 否 |
| 质量守恒 | 能否建立可核对体积账本？ | 否 | 否 | 水量可 | 是（需边界） | 否（纯下切） | 部分 | 部分 | 部分 | 部分 | 部分 | 否 |
| 时间演化 | 是否支持长期/逐步演化？ | 否（年） | 是（万年） | 是（事件） | 是 | 是 | 是（长期） | 是 | 是 | 是（小时—千年） | 是（事件） | 否 |
| 数据导出 | 能否导出三维软件数据？ | 栅格 | 栅格 | 栅格 | 栅格 | 是 | 是 | 是 | 是（VTK） | 是 | 是 | 是 |
| 自动化 | 是否支持脚本/批量？ | 是 | 是 | 视实现 | 视实现 | 是 | 是 | 是 | 部分 | 部分 | 是 | 是 |
| 复用价值 | 是否值得纳入知识库？ | 参考（坡面年侵蚀） | 高（河道下切基准） | 中 | 高（守恒核心） | **高** | 中高（长期参考） | 中高 | 中 | 中 | 中高（水流参照） | 中（预处理/对照） |

> 上表按**模型家族**对比。按审核要求逐工具覆盖的对照表见 §1.1。

### 1.1 工具覆盖与类型区分（TASK-06 审核要求）

按审核要求必须覆盖以下工具，并明确区分 6 类能力（**GIS 地形分析 / 水文汇流分析 / 二维地表水流计算 / 河流侵蚀计算 / 泥沙输运 / 长期地貌演化**）：

| 工具 / 组件 | 类别归属 | 二维地表水流计算 | 河流侵蚀计算 | 泥沙输运 | 长期地貌演化 | 许可 | 证据等级 |
|---|---|---|---|---|---|---|---|
| Landlab `OverlandFlow` | 二维地表水流计算（浅水近似） | 是（水深/流量，含时间演化） | 否 | 否 | 否（仅水流组件） | MIT | 静态源码核对（未运行） |
| Landlab `KinwaveImplicitOverlandFlow` | 二维地表水流计算（运动波） | 是（隐式运动波） | 否 | 否 | 否（仅水流组件） | MIT | 静态源码核对（未运行） |
| Landlab `StreamPowerEroder` | 河流侵蚀计算 | 否（不含水流路由） | 是（SPL 下切） | 否（纯下切，无 sediment flux） | 是（作为组件参与） | MIT | 静态源码核对（未运行） |
| CAESAR-Lisflood | 二维地表水流计算 + 河流侵蚀 + 泥沙输运 + 长期地貌演化 | 是（LISFLOOD-FP 2D） | 是 | 是 | 是（小时—数千年） | 待核对（仓库 404） | 官方条目 + 论文 DOI 核对（未安装运行） |
| CHILD | 河流侵蚀 + 泥沙输运 + 长期地貌演化（TIN） | 部分（水文/流路，非 2D 浅水） | 是 | 是 | 是 | 待核对 | CSDMS 官方条目（未运行） |
| Badlands | 长期地貌演化（含泥沙输运/沉积） | 部分（坡面/水流近似） | 是（SPL/输运容量） | 是 | 是（长期） | LGPL-3.0+ | 官方仓库（未运行） |
| FastScape | 长期地貌演化框架（xarray-simlab 组件） | 部分（组件，未核对水流组件） | 是（SPL/组件） | 部分 | 是 | **顶层 BSD-3-Clause；核心依赖 fastscapelib-fortran 为 GPLv3** | 官方仓库 + LICENSE/pyproject 核对（未运行） |
| GRASS GIS（`r.sim.water` 等） | GIS 地形分析 + 水文汇流分析 + 二维地表水流计算 | 是（SIMWE，Saint Venant + Manning） | 否（水流模块不含侵蚀） | 否 | 否 | GPL（GRASS GIS） | 官方模块手册（未运行） |
| WhiteboxTools | GIS 地形分析 + 水文汇流分析 | 否（静态水文地形分析） | 否 | 否 | 否 | MIT（旧仓库） | 官方仓库（未运行） |
| Whitebox Next Gen | GIS 地形分析 + 水文汇流分析 | 否 | 否 | 否 | 否 | open-core（MIT/Apache + 商业扩展） | 官方仓库（未运行） |

**明确边界**：有汇流分析能力的 GIS 软件（GRASS GIS、WhiteboxTools / Whitebox Next Gen）**不得归类为完整地貌演化模拟器**；`StreamPowerEroder` 与 `OverlandFlow` 属不同物理过程组件，不能互相替代（详见 `STAGE30_TOOLS_RESEARCH.md` §9、§2A.4）。

---

## 2. 关键结论

### 2.1 最值得学习的成熟工具

1. **Landlab**（首选）：MIT、活跃、组件化、与 Stage 29 已有 2.12.0 环境；`StreamPowerEroder` 与坡面流组件（`OverlandFlow` / `OverlandFlowBates` / `KinwaveImplicitOverlandFlow`）源码可读可对照；适合做 ERO-02 最小实验（SPL/扩散基准 + 与解析/稳态关系对照 + 坡面流水流基准）。
2. **FastScape**（次选，许可需分层看）：组件化 xarray-simlab LEM，**顶层许可 BSD-3-Clause**，适合与 Landlab 互为参照；但**核心依赖 `fastscapelib-fortran` 为 GPL-3.0**（新一代 `fastscapelib` 亦为 GPL-3.0），运行时依赖 `xarray-simlab` BSD-3-Clause、`numba` BSD、`numpy` BSD-3-Clause。**不得因顶层 BSD 推断整个依赖栈为 BSD**。仅研究/本地实验可用；修改源码、集成依赖、二次分发涉及 GPL 义务，**法律判断待确认**（见 `STAGE30_TOOLS_RESEARCH.md` §6 与 `STAGE30_REFERENCES.md` O-30-11～O-30-15）。
3. **GRASS GIS `r.sim.water`**：可作为"带物理过程坡面流（水深/流量）"的独立参照，区别于 Stage 29 的几何汇流；注意其 `rain` 输入按官方定义为 **rainfall excess（rainfall intensity − infiltration rate，mm/hr）**，是源项，不是已路由后的实际出流。
4. **Badlands**：长期流域—沉积盆地演化参考，功能全面但较重，暂作阅读参考。
5. **CAESAR-Lisflood**：长期流域演化 + 洪水事件耦合的参考；论文已核对（R-30-16，DOI `10.1002/esp.3478`，Earth Surface Processes and Landforms, 38(15), 1897–1906），但官方代码仓库 2026-12-17 访问 404、未安装运行、许可待核对，**不把论文能力视为当前任意版本都完整支持**，暂不建议作为最小实验首选。

### 2.1.1 关键问题回答：Landlab OverlandFlow 是否比单独使用 D8 汇流更适合成为后续真实径流研究的基础？

**有条件结论**（不得只写"更先进"；详见 `STAGE30_RUNOFF_RESEARCH.md` §5.8、`STAGE30_TOOLS_RESEARCH.md` §2A.8）：

- **在"真实径流研究"（需要水深 m、流速 m/s、流量 m³/s 与时间演化）的问题上**：Landlab `OverlandFlow` / `OverlandFlowBates`（浅水近似）与 `KinwaveImplicitOverlandFlow`（隐式运动波）在物理机制上比单独 D8 汇流更接近真实水流过程——D8 只给出几何流路与汇水面积（Stage 29 `contributingArea_m2`），没有水深、流速、流量与时间演化；因此需要物理量与时间演化时，OverlandFlow 类组件比 D8 更适合作为基础。
- **严格前提条件**：(1) 必须先完成网格/面积/边界适配验证（Stage 29 为 17×17 节点、`dx=190.332348 m`、`dy=276.35 m` 非等距网格；Landlab 网格语义、节点控制面积、边界条件均**未验证**，未验证前不得声称可直接使用）；(2) 需给定并标定降雨盈余、Manning n、初始/边界条件；(3) 需与解析解或独立工具（如 GRASS `r.sim.water`）对照验证，物理真实性受浅水/运动波近似与参数不确定性限制；(4) 组件不含入渗/土壤水/泥沙过程，不能单独构成完整侵蚀模型。
- **D8 仍有价值**：计算便宜、确定性强，适合地形分析/流路拓扑/汇水面积与预处理，也可作 OverlandFlow 结果的合理性对照；仅做几何分析或资源受限时 D8 仍适用。
- **选择规则（条件性）**：需要水量/流量/时间演化 → 浅水类或运动波（视是否需要惯性/回水）；仅需几何流路/汇水面积 → D8。**不声称"OverlandFlow 一定优于 D8"或"可直接替换 D8"**。

### 2.2 最值得深入研究的模型

1. **Stream Power Law + Exner 的耦合**：理解长期河道下切（SPL）与泥沙质量守恒（Exner）如何衔接，是 ERO-02 科学核心；同时注意 **Stream Power 是功率指标**（整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w g Q S L\)，W；单位河长功率 \(\Omega=\rho_w g Q S\)，W/m；单位河宽功率 \(\Omega/B=\rho_w g q S\)，W/m²；单位床面面积功率 \(\omega=\tau_b V\)，W/m²），**不是侵蚀速率**（见 `STAGE30_EROSION_MODELS.md` §4.1）。
2. **水量连续 + 浅水动量 + Manning 阻力闭合**：理解真实坡面流的水深/流量计算，是区分"汇流面积"与"流量"的关键；注意区分 **Manning 经典恒定均匀流代数式**与**非恒定浅水模型中的阻力闭合**：\(V=\frac{1}{n}R^{2/3}S_f^{1/2}\) 中 SI 制 \(n\) 的量纲为 **s·m⁻¹ᐟ³**（不是无量纲），\(R\) 为水力半径（≠地形坡度/河床坡度），\(S_f\) 为能量坡降；经典式适用于恒定均匀明渠流，作为阻力闭合嵌入浅水/运动波模型时须与连续方程、动量方程及初边值条件联用，不能单独当非恒定求解器（见 `STAGE30_RUNOFF_RESEARCH.md` §3.2）。
3. **浅水近似 vs 运动波（Landlab `OverlandFlow`/`OverlandFlowBates` vs `KinwaveImplicitOverlandFlow`）**：理解惯性/压力项保留与否对回水、急变流、时间步与计算成本的影响。
4. **MPM/Wong-Parker 输沙率**：理解推移质输沙与床面演化的经验闭合。
5. **浅水/虚拟管道水力侵蚀**：理解守恒骨架与图形学近似之间的差距。

### 2.3 最适合后续实现的最小实验（建议，未实现）

按"先小网格、先守恒、先解析对照"原则，建议后续最小实验顺序：

1. **SPL 小算例**：合成 1D/2D 网格，稳态 \(S\propto A^{-\theta}\) 关系对照；与 Landlab `StreamPowerEroder` 输出对照（记录版本）。
2. **Exner 1D 守恒测试**：给定输沙率，验证床面体积守恒（含边界通量入账），口径按 \((1-\lambda)\)。
3. **MPM 无量纲—有量纲转换测试**：验证 \(q_b^*\) 与 \(q_b\) 单位换算、临界 Shields 数版本记录。
4. **浅水/虚拟管道水量守恒测试**：小网格降雨—汇流，验证水量守恒与时间步收敛。
5. **与 Stage 29 数据契约对接测试**：用 Stage 29 网格 + 节点控制面积，验证非等距网格坡度/面积正确。
6. **Landlab 非等距网格适配实验（A1～A7，仅设计未执行）**：网格重采样方案（同间距/等距/保持 dx≠dy）→ 坐标与面积变化 → 高程误差 → 水量误差（入流 vs 储量+出流）→ 边界条件对比 → 与原始 17×17 DEM 对照 → 与解析解/GRASS 独立实现对照（详见 `STAGE30_RUNOFF_RESEARCH.md` §5.7、`STAGE30_TOOLS_RESEARCH.md` §2A.7）。
7. **Blender/Three.js 同源场展示**：小网格高度/水深序列，验证数据与视觉分离。

**明确不做**：本阶段不实现上述任何实验（留待后续阶段按任务书批准后开展）。

### 2.4 目前不能解决的问题

1. **真实水力侵蚀/河流演化求解器**未实现，参数未标定。
2. **河岸侧蚀/曲流迁移**缺少成熟统一公式与高度场表达方案。
3. **泥沙供应限制**（tools/cover 效应）SPL 不表达，需后续过程模型。
4. **非等距网格 + 多过程耦合**的守恒与稳定性未验证。
5. **工具许可**：FastScape 顶层 BSD-3-Clause 但核心依赖 `fastscapelib-fortran` 为 GPL-3.0；Badlands 为 LGPL-3.0+；GRASS 为 GPL；Whitebox Next Gen 为 open-core（含商业扩展）；CAESAR-Lisflood/CHILD 许可待核对。**"集成依赖/二次分发"场景的许可兼容性待法务确认**，本阶段不作法律保证。
6. **Stage 29 数据契约不足**：缺降雨/土壤/糙率/河道中心线字段（兼容性 GAP）。

### 2.5 后续 ERO-03～07 如何承接本阶段成果

| 后续模块 | 承接关系 |
|---|---|
| ERO-03 坡面重力再分配与休止角松弛 | 本阶段的降雨入渗/饱和产流概念可与之衔接（触发滑坡）；但重力过程、稳定性判据、滑坡/泥石流动力学由 ERO-03 负责 |
| ERO-04 风力侵蚀 | 本阶段的 Exner/输沙守恒框架可迁移到风沙（Bagnold/饱和通量）；但风沙动力学由 ERO-04 负责 |
| ERO-05 冰川侵蚀 | 本阶段的水流—侵蚀关系不直接适用；冰川流变/侵蚀由 ERO-05 负责 |
| ERO-06 海岸侵蚀与沉积 | 本阶段的泥沙输运/Exner 与沉积概念可衔接；波浪/沿岸流/岸线模型由 ERO-06 负责 |
| ERO-07 三维表现与综合动画 | 本阶段的"科学数据与视觉分离"、场组织、时间序列、Blender/Three.js/Remotion 路线设计可作为输入；三维资产与成片由 ERO-07 负责 |

---

## 3. 与 Stage 29 的衔接结论

- **继承**：`terrain-erosion-grid-v1`、独立 dx/dy、`cell_centered`/`grid_nodes`、节点控制面积、D8/Priority-Flood、`massLedger`、Blender/Three.js 同源验证思路。
- **不修改 Stage 29**：所有接口不足只记录为兼容性 GAP（见 `STAGE30_GAP.md`）。
- **严格边界**：D8 汇流≠真实流量；高度变化≠泥沙输运量（需质量换算与守恒边界）。

---

## 4. 真实性等级与不宣称清单

本阶段保持 **R0_RESEARCH**。严禁声称：

- 已实现真实水力侵蚀；
- 已实现真实河流地貌演化；
- 已实现真实泥沙输运；
- 已通过物理验证；
- 已达到工程验证等级。

经验模型（SPL/MPM/USLE）即使未来实现，也应按 Stage 28 定义标为 **P2_EMPIRICAL_PROCESS**，不得因完成研究或视觉效果好而升级。

---

## 5. 公式与单位审核摘要（TASK-06～09）

各公式的完整变量定义、SI 单位、适用假设、参考来源与限制以 `STAGE30_EROSION_MODELS.md`（§2–§7）、`STAGE30_RUNOFF_RESEARCH.md`（§1、§3–§4）与 `STAGE30_RIVER_GEOMORPHOLOGY.md` 为准，此处仅列审核要点：

| 公式 / 关系 | 关键单位与口径 | 主要限制 | 出处 |
|---|---|---|---|
| 水量平衡 A 地表控制体（速率形式） \(P = I + ET_{\mathrm{surface}} + R_s + \frac{dS_{\mathrm{surface}}}{dt}\) | 各项 L·T⁻¹（如 mm/h）；\(S_{\mathrm{surface}}\) 为地表水层+洼蓄储量 | 单位水平面积；\(I\) 是地表控制体下边界出流；无侧向地表入流（一般式补 \(R_{\mathrm{in,surface}}\)）；不可与累计量相加 | `STAGE30_RUNOFF_RESEARCH.md` §1.1.1 |
| A 地表控制体（累计形式） \(P_{\mathrm{cum}} = I_{\mathrm{cum}} + ET_{\mathrm{surface,cum}} + R_{s,\mathrm{cum}} + \Delta S_{\mathrm{surface}}\) | 各项 L（如 mm） | 同一时段 \([t_0,t_1]\) 积分；\(\Delta S_{\mathrm{surface}}=S_{\mathrm{surface}}(t_1)-S_{\mathrm{surface}}(t_0)\) | `STAGE30_RUNOFF_RESEARCH.md` §1.1.1 |
| 水量平衡 B 土壤控制体（速率形式） \(I = ET_{\mathrm{soil}} + D + \frac{dS_{\mathrm{soil}}}{dt}\) | 各项 L·T⁻¹；\(D\) 为离开土壤控制体的输出（深层渗漏、土壤水向地下水补给、侧向地下水排出） | 简化式（\(G_{\mathrm{in}}=0\)）；有外部地下水进入土壤控制体（侧向地下水流入、毛管上升等）时须加 \(G_{\mathrm{in}}\)（输入项）；**土壤水向地下水补给计入 \(D\)，不是 \(G_{\mathrm{in}}\)**；土壤层内部转移不得重复计入 | `STAGE30_RUNOFF_RESEARCH.md` §1.1.2 |
| B 土壤控制体（累计形式） \(I_{\mathrm{cum}} = ET_{\mathrm{soil,cum}} + D_{\mathrm{cum}} + \Delta S_{\mathrm{soil}}\) | 各项 L | 同一时段积分；简化式 | `STAGE30_RUNOFF_RESEARCH.md` §1.1.2 |
| 水量平衡 C 合并控制体（速率形式） \(P = ET_{\mathrm{total}} + R_s + D + \frac{d(S_{\mathrm{surface}} + S_{\mathrm{soil}})}{dt}\) | 各项 L·T⁻¹；\(ET_{\mathrm{total}}=ET_{\mathrm{surface}}+ET_{\mathrm{soil}}\) | **入渗 \(I\) 为内部通量抵消**；\(D\) 必须是穿过合并控制体边界的地下水排出/深层渗漏，不能把 \(I\) 或土壤内部转移再次计入 | `STAGE30_RUNOFF_RESEARCH.md` §1.1.3 |
| C 合并控制体（累计形式） \(P_{\mathrm{cum}} = ET_{\mathrm{total,cum}} + R_{s,\mathrm{cum}} + D_{\mathrm{cum}} + \Delta(S_{\mathrm{surface}} + S_{\mathrm{soil}})\) | 各项 L | 同一时段积分；数值例子（20 = 5+5+2+8 mm/h）证明 \(I\) 抵消，误把 \(I\) 当损失会多算 8 mm/h | `STAGE30_RUNOFF_RESEARCH.md` §1.1.3、§1.1.6 |
| 降雨盈余 \(R_e = P - I\) | L·T⁻¹（mm/h 或 m/s） | 地表控制体净输入源项；仅当 \(ET_{\mathrm{surface}}=0\)、\(\Delta S_{\mathrm{surface}}=0\)、\(R_{\mathrm{in,surface}}=0\) 时 \(R_e=R_s\)；**不得把 \(R_e\) 直接等同实际地表出流**；GRASS `rain` 按此口径（mm/hr，源项） | `STAGE30_RUNOFF_RESEARCH.md` §1.1.4、§1.5 |
| Manning 经典关系 \(V = \frac{1}{n}R^{2/3}S_f^{1/2}\) | \(V\) m/s；\(n\) **s·m⁻¹ᐟ³**（非无量纲）；\(R\) m（水力半径）；\(S_f\) 无量纲（能量坡降，≠地形/河床坡度） | 恒定、均匀、明渠充分粗糙紊流断面平均近似（均匀流下 \(S_f\approx S_0\)）；经典代数式不能单独用于非恒定水流，不是任意地形通用求解器 | `STAGE30_EROSION_MODELS.md` §7、`STAGE30_RUNOFF_RESEARCH.md` §3.2.1 |
| Manning 阻力闭合 \(S_f = n^2 V|V|/R^{4/3}\)（二维宽浅形式 \(S_{f,x}=n^2u\sqrt{u^2+v^2}/h^{4/3}\) 等） | \(S_f\) 无量纲；\(n\) s·m⁻¹ᐟ³；\(V\) m/s；\(R\) 或 \(h\) m | 作为非恒定浅水/惯性/运动波模型的摩阻闭合，须与连续方程、动量方程及初边值条件联用；不能把 Manning 公式单独当成非恒定求解器；参数需标定；不得写"只能用于恒定均匀流"或"可直接求解所有非恒定水流" | `STAGE30_RUNOFF_RESEARCH.md` §3.2.2–3.2.3 |
| 连续方程 \(\frac{\partial h}{\partial t} + \nabla\cdot(h\mathbf{v}) = P - I - ET_{\mathrm{surface}}\) | \(h\) m；\(\mathbf{v}\) m/s；右端 m/s | 地表控制体微分形式；忽略 \(ET_{\mathrm{surface}}\) 时右端为 \(R_e=P-I\)；\(I\) 为地表—土壤内部通量（合并控制体不出现），不得重复计入 | `STAGE30_RUNOFF_RESEARCH.md` §4 |
| 河床剪切应力 \(\tau_b = \rho_w g R_h S_f \approx \rho_w g h S_f\) | \(\tau_b\) Pa（N/m²）；\(R_h\) m；\(S_f\) 无量纲 | 均匀流/宽浅近似；\(R_h\) 为水力半径；非均匀流/弯道需局地剪切应力 | `STAGE30_EROSION_MODELS.md` §3.1 |
| 整段总河流功率 \(\Omega_{\mathrm{total}} = \rho_w g Q S L\) | **W**；\(Q\) 总流量 m³/s；\(L\) 河段长度 m；\(\Delta h=SL\) 落差 m | 功率指标，**不是侵蚀速率**；量纲 kg/m³·m/s²·m³/s·m = W；**必须乘河段长度 \(L\)（或用水头差 \(\Delta h\)）** | `STAGE30_EROSION_MODELS.md` §4.1 |
| 单位河长功率 \(\Omega = \rho_w g Q S\) | **W/m**；\(Q\) 总流量 m³/s；\(S\) 能量坡降/河床坡度（均匀流近似） | 功率指标，不是侵蚀速率；量纲 kg/m³·m/s²·m³/s = W/m（文献常称 total stream power） | `STAGE30_EROSION_MODELS.md` §4.1 |
| 单位河宽功率 \(\Omega/B = \rho_w g q S\) | **W/m²**；\(B\) 河道宽度 m；\(q=Q/B\) 单位宽流量 m²/s | 功率指标，不是侵蚀速率；量纲 kg/s³ = W/m²；\(B\) 的定义（水面宽/湿周宽）须沿程一致并声明 | `STAGE30_EROSION_MODELS.md` §4.1 |
| 单位床面面积功率 \(\omega = \tau_b V\) | **W/m²**；\(\tau_b\) Pa；\(V\) 代表性流速 m/s | 功率指标，不是侵蚀速率；\(V\) 与 \(\tau_b\) 的空间口径须匹配；宽浅矩形均匀流下 \(\omega=\Omega/B\)，一般情形换算需额外假设 | `STAGE30_EROSION_MODELS.md` §4.1 |
| Stream Power Law \(E = K A^m S^n\) | \(E\) m/s（或 m/yr，需统一时间单位）；\(A\) m²；\(S\) 无量纲；\(K\) 量纲随 \(m,n\) | 经验/半经验下切关系（不是功率指标本身）；长期基岩下切；不含泥沙供给限制；不得把 \(\Omega\)、\(\Omega/B\)、\(\omega\) 直接当侵蚀速率 | `STAGE30_EROSION_MODELS.md` §4.2 |
| Exner \((1-\lambda)\frac{\partial z_b}{\partial t} = -\nabla\cdot \mathbf{q}_b + D_v - E_v\) | \(z_b\) m；\(\lambda\) 无量纲孔隙率；\(\mathbf{q}_b\) 体积输沙率（单位宽 m²/s 或体积 m³/s，须与散度维度匹配） | 连续介质床面守恒；需闭合关系与边界通量；不得混用不同维度输沙率定义；本式 \(D_v\) 为悬移质沉积通量，与水量平衡的深层渗漏 \(D\) 不是同一量 | `STAGE30_EROSION_MODELS.md` §6 |
| 无量纲输沙率 \(q_b^* = q_b/\sqrt{(s-1)gD^3}\) | \(q_b^*\) 无量纲；\(q_b\) 体积单宽输沙率 m²/s；\(D\) m | MPM/Wong-Parker 系数与临界 Shields 数不可混用，需记录版本 | `STAGE30_EROSION_MODELS.md` §5 |

**审核口径**：

1. **控制体边界**：地表控制体与土壤控制体必须分开定义；入渗 \(I\) 是地表—土壤界面通量，在合并控制体中抵消，不得作为合并控制体的外部损失重复计入；速率形式（L·T⁻¹）与累计形式（L）不得相加（数值例子见 `STAGE30_RUNOFF_RESEARCH.md` §1.1.6）。
2. **Stream Power**：必须区分整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w gQS L\)（W，需乘河段长度）、单位河长功率 \(\Omega=\rho_w gQS\)（W/m，总流量）、单位河宽功率 \(\Omega/B=\rho_w gqS\)（W/m²，单位河宽）、单位床面面积功率 \(\omega=\tau_b V\)（W/m²，单位床面面积）；三者仅在棱柱形宽浅矩形断面、恒定均匀流、流速断面均匀等假设下满足 \(\omega=\Omega/B\)、\(\Omega=(\Omega/B)B\)、\(\Omega_{\mathrm{total}}=\Omega L\)；Stream Power 是功率指标，不是侵蚀速率。
3. **Manning**：经典恒定均匀流代数式与浅水模型阻力闭合必须区分；作为阻力闭合可嵌入非恒定浅水/惯性/运动波模型，但不能单独当非恒定求解器。
4. **Exner**：床面高程变化与泥沙通量散度、孔隙率 \((1-\lambda)\)、床面宽度有关；不同维度的输沙率定义（体积单宽 m²/s、体积流量 m³/s、质量通量 kg/(m·s)）不得混用。详见 `STAGE30_EROSION_MODELS.md` §5–§6。
5. **\(G_{\mathrm{in}}\) 与 \(D\) 的方向（TASK-10 校准）**：\(G_{\mathrm{in}}\) 仅指**外部地下水进入土壤控制体**的输入（侧向地下水流入、毛管上升等）；\(D\) 仅指**离开土壤控制体**的输出（深层渗漏、**土壤水向地下水补给**、侧向地下水排出）。土壤水向地下水补给计入 \(D\)，不得计入 \(G_{\mathrm{in}}\)；毛管上升计入 \(G_{\mathrm{in}}\)，不得计入 \(D\)；不得用方向不明确的"地下水补给"作为 \(G_{\mathrm{in}}\) 的独立解释。三套控制体公式与数值例子不因本项而改变。

---

## 6. 自动检查覆盖范围与局限（TASK-06～09）

- 自动检查脚本：`experiments/TerrainFoundation05/tests/check_stage30_docs.mjs`；结果记录：`validation/stage30_docs_check.json`。
- **覆盖范围**（共 20 项 D-01～D-20）：文件存在性；R0_RESEARCH 声明与禁止正向能力声称（否定词窗口 200 字符）；六份核心文档关键章节存在；引用编号完整且正文有引用；GAP-208～214 存在且为 OPEN、历史 GAP-182～207 状态未改；Git 保护（main 未改、Stage 26–29 无差异、无 Stage 31 目录）；ERO-02/ERO-03 边界；阶段状态一致；**Manning n 单位表述（s·m⁻¹ᐟ³，不得标无量纲）；水量平衡速率/累计形式；OverlandFlow 研究章节；FastScape 许可分层；CAESAR-Lisflood DOI `10.1002/esp.3478`；公式与变量单位表；地表控制体/土壤控制体/合并控制体定义与入渗通量抵消（含数值例子）；Stream Power 三种功率定义及其单位（W / W/m / W/m²，含整段总功率须乘河段长度 \(L\) 的量纲核对）；Manning 经典关系与非恒定浅水阻力闭合的区分；\(G_{\mathrm{in}}\)（外部输入）/\(D\)（输出）方向术语与"土壤水向地下水补给计入 \(D\)、毛管上升计入 \(G_{\mathrm{in}}\)"；关键文档之间的公式一致性**。
- **局限**：自动检查仅验证文档结构、关键表述与一致性，**不能替代人工科学审核**，不验证公式推导正确性、数值实现正确性、参数合理性或物理验证结论；不得仅因字符串检查通过就声称科学正确。
