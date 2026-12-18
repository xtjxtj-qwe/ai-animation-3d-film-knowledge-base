# STAGE33 学术与技术参考资料

> 阶段：Stage 33 · ERO-05｜真实性：**R0_RESEARCH**（题录/公式归属整理，非本项目验证结论）
> 核验日期：2026-12-18（Asia/Shanghai）｜分支：`learning/terrain-foundation-08`
> 继承：`STAGE28_REFERENCES.md` R-14（Glen 1955）、R-15（Rutt 2009）为其原文已核验条目；本文件新增条目（S-xx）为文档/元数据级核对，未阅读全文的如实标注。
> 使用规则：优先原始论文/官方仓库/官方文档；DOI 经可核验来源核对；**"文献支持公式" ≠ "本阶段已验证公式"**；不编造页码、系数、结论。

## 1. 条目索引

| 编号 | 主题 | 对应章节 |
|---|---|---|
| R-14（继承） | Glen 流律 | `STAGE33_THEORY.md` §2、`STAGE33_ALGORITHMS.md` §3.1 |
| R-15（继承） | Glimmer / SIA 冰盖模型 | `STAGE33_THEORY.md` §3、`STAGE33_ALGORITHMS.md` §3.1 |
| S-01 | iSOSIA 模型（2nd-order SIA + 冰蚀） | `STAGE33_TOOLS.md` §2.1、`STAGE33_ALGORITHMS.md` |
| S-02 | SIA 精确解与验证（Bueler et al. 2005） | `STAGE33_VALIDATION_PLAN.md` V12 |
| S-03 | 冰川侵蚀速率观测综述（Hallet et al. 1996） | `STAGE33_THEORY.md` §5、§8 |
| S-04 | Herman 2015：快速流冰川侵蚀∝滑动²；Koppes 2015：纬度差异与动力学影响（结论分开归属） | `STAGE33_THEORY.md` §5.2、`STAGE33_ALGORITHMS.md` §3.4 |
| S-05 | 拔蚀/quarrying 功率律与有效压力（Iverson 2012；Herman et al. 2011） | `STAGE33_THEORY.md` §5 |
| S-06 | goSPL/GOSPL（长期地貌演化） | `STAGE33_TOOLS.md` §2.2 |
| S-07 | CISM / Glimmer 官方说明 | `STAGE33_TOOLS.md` §2.3 |
| S-08 | Blender / Three.js 官方许可 | `STAGE33_TOOLS.md` §2.4 |

## 2. 继承条目（Stage28 已核验）

### R-14 · Glen (1955)

- 名称：The creep of polycrystalline ice
- 作者：J. W. Glen｜年份：1955
- 出处：Proceedings of the Royal Society A, 228(1175), 519–538｜DOI：`10.1098/rspa.1955.0066`
- 支持：多晶冰蠕变 `ε̇ ∝ A τ^n`，实验 `n≈3.2`；对应 `STAGE33_THEORY.md` §2。
- 限制：实验室冰样（应力约 1–10 bar）；天然冰需按 `A(T)` 标定，非常温常数。

### R-15 · Rutt, Hagdorn, Hulton & Payne (2009)

- 名称：The Glimmer community ice sheet model
- 年份：2009｜出处：JGR: Earth Surface, 114, F02004｜DOI：`10.1029/2008JF001015`
- 支持：SIA 冰厚演化、冰通量与 Glen 流律耦合、EISMINT 基准验证；对应 `STAGE33_THEORY.md` §3。
- 限制：大尺度慢速变形、浅纵横比；不适用快速流/崩解/复杂底部水文。

## 3. 新增条目（本轮核对）

### S-01 · Egholm, Knudsen, Clark & Lesemann (2011) — iSOSIA

- 名称：Modeling the flow of glaciers in steep terrains: The integrated second-order shallow ice approximation (iSOSIA)
- 出处：JGR: Earth Surface, 116(F2)｜DOI：`10.1029/2010JF001900`
- 支持：二阶 SIA 深度积分冰流模型，用于陡坡冰川；限制滑动速度的机制（见 `STAGE33_TOOLS.md`）。
- 代码存档：GFZ DOI `10.5880/fidgeo.2020.032`（v3.4.3，GPL-3.0）；Zenodo `10.5281/zenodo.15087313`（3.4.7.c，GPL-3.0）。
- 关联应用：Scherler & Egholm (2020) 表碛/冰碛与 ¹⁰Be 建模，DOI `10.1029/2020JF005586`。
- 限制：研究级模型，非本项目已验证；不复制其代码。

### S-02 · Bueler, Lingle, Kallen-Brown, Covey & Bowman (2005)

- 名称：Exact solutions and verification of numerical models for isothermal ice sheets
- 出处：Journal of Glaciology, 51(173), 291–306｜DOI：`10.3189/172756505781829449`
- 支持：等温浅冰盖方程的精确（相似）解、含非零积累/时变积累/底部滑动的解；提出验证测试套件；指出显式有限差分能跟踪移动冰缘但边缘厚度误差较大，变量变换可加速收敛。
- 本阶段用途：验证方案 V12 的**解析基准**（冰厚演化/冰缘/滑动近似对照）。
- 限制：等温、SIA 框架；本轮未逐公式全文推导，使用前须读原文核对系数与边界。

### S-03 · Hallet, Hunter & Bogen (1996)

- 名称：Rates of erosion and sediment evacuation by glaciers: A review of field data and their implications
- 出处：Global and Planetary Change, 12(1–4), 213–235｜DOI：`10.1016/0921-8181(95)00021-6`
- 支持：冰川侵蚀/沉积物输移速率野外观测综述；有效侵蚀速率跨约 0.01 mm/a（极地/薄冷冰）至 10–100 mm/a（阿拉斯加快速温带谷冰川）。
- 本阶段用途：`STAGE33_THEORY.md` §5/§8 速率量级来源；强调系数不可跨尺度套用。
- 限制：观测综述，非单一参数化公式；不提供通用 `K_g`。

### S-04 · Herman et al. (2015) 与 Koppes et al. (2015)（结论分开归属）

- **Herman et al. (2015) — 单独结论**：*Erosion by an Alpine glacier*, Science, 350(6257), 193–195｜DOI `10.1126/science.aab2386`（题录核对，未读全文）。该研究报告：在**快速流动的阿尔卑斯冰川**中，**侵蚀率与冰底滑动速度的平方成正比**（侵蚀—滑动速度指数约 2）。
- **Koppes et al. (2015) — 单独结论**：*Observed latitudinal variations in erosion as a function of glacier dynamics*, Nature, 526, 100–103｜DOI `10.1038/nature15385`（题录核对，未读全文）。该研究讨论**冰川动力学与侵蚀率的纬度差异及其影响因素**，不是同一 `K_g` 的独立验证。
- **禁止混同**：不得在缺乏直接依据时宣称两篇论文得到相近的同一个 `K_g`；本文件不作此声称。两篇研究对象、区域与影响因素不同，系数不可互推。
- 本阶段用途：`p_e≈2` 仅作为 **Herman et al. (2015)** 支持的**经验示例**（阿尔卑斯快速流、特定岩性/尺度）；**非普适值、非本项目标定值**。
- 限制：均为野外观测个例；不同冰种/岩性/尺度差异大；不宣称普适；不把个例参数当作已标定参数。

### S-05 · Iverson (2012) / Herman et al. (2011)

- Herman, Cox, Hart & Martinez (2011)：Glacial erosion by subglacial quarrying: a multiscale computational approach（题录核对）；AGU 2016 论文 `10.1002/2016JF003960` 复述并扩展 Iverson  quarrying 模型。
- 支持：quarrying 侵蚀律 `Ė ∝ u^p_e N^r s_b^q` 形式，主控变量为滑动速度（标量大小）、有效压力 `N`、床面坡度；幂律系数对基岩强度非均质与有效压力敏感。
- 本阶段用途：`STAGE33_THEORY.md` §5.1 磨蚀/拔蚀机制区分与"无普适公式"依据。
- 限制：多尺度计算/实验研究，未读全部原文；本阶段不实现该精细律。

### S-06 · Salles, Mallard & Zahirovic et al. — goSPL/GOSPL

- 代码：`https://github.com/Geodels/gospl`；文档 `https://gospl.readthedocs.io`；Zenodo `10.5281/zenodo.4319332`（0.2.1）、`10.5281/zenodo.13368390`（v2021.08.03）。
- 支持：全球尺度长期地貌演化、侵蚀—搬运—沉积、沉积盆地；GPL-3.0-or-later。
- 限制：长期/全球尺度降阶模型；冰川能力按模块核对，本轮未验证；不集成（GAP-199/211）。

### S-07 · CISM / Glimmer 官方说明

- CISM 官网 `https://cism.github.io/download.html`：CISM 2.0.x 为当前发布；保留 Glimmer 多数能力；Glimmer1.x 配置一般可用于 CISM2.x，但操作重排导致结果略有差异；旧 Glimmer/Glimmer-CISM 代码在 `glimmer-cism` 组织。
- 本阶段用途：SIA 工具体系与基准的文献支撑；不集成。

### S-08 · Blender / Three.js 官方许可页

- Blender License：`https://www.blender.org/about/license/` — 源码 GPL-2.0-or-later，二进制分发 GPL-3.0-or-later，Cycles Apache-2.0；创作内容归创作者。
- Three.js LICENSE：`https://github.com/mrdoob/three.js/blob/dev/LICENSE` — MIT，Copyright © 2010-2026 three.js authors。
- 本阶段用途：`STAGE33_TOOLS.md` §2.4 许可证核实来源。

## 4. 核验与边界声明

- DOI/元数据于 2026-12-18 经官方页面、出版商页面、Crossref/公开元数据交叉核对；S-04/S-05 为**题录级核对**（未读全文），不编造具体系数/页码。
- 所有条目仅说明公式/工具的**归属与适用边界**；本阶段未实现、未标定、未运行任何冰川求解器。
- 未核实许可的代码（`derekpickell/ShallowIceApproximation` 等）不复制、不集成（见 `STAGE33_TOOLS.md` §3）。

## 5. 关联

- 理论：`STAGE33_THEORY.md`｜算法：`STAGE33_ALGORITHMS.md`｜工具：`STAGE33_TOOLS.md`
- 验证：`STAGE33_VALIDATION_PLAN.md`｜模型设计：`STAGE33_MODEL_DESIGN.md`
