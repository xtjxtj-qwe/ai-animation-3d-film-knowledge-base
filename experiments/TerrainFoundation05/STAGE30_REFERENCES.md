# STAGE 30 学术参考与官方技术资料（ERO-02 水力侵蚀与河流地貌）

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 真实性等级：**R0_RESEARCH**（文献与官方资料整理；不代表本项目已验证任何物理过程）
> 核验日期：2026-12-17（Asia/Shanghai）
> 关联：`STAGE30_RUNOFF_RESEARCH.md`、`STAGE30_RIVER_GEOMORPHOLOGY.md`、`STAGE30_EROSION_MODELS.md`、`STAGE30_TOOLS_RESEARCH.md`

## 1. 引用规则

1. 优先原始论文、同行评议综述、官方手册/文档与教材；不把普通博客当作关键理论来源。
2. 每条记录包含：名称、作者/机构、年份、DOI/官方链接、访问日期、支撑的具体结论、适用范围与限制。
3. 编号约定：
   - `R-30-xx`：学术论文/著作；
   - `O-30-xx`：官方文档/仓库/数据来源；
   - `S-30-xx`：教材/标准参考。
4. **"文献支持某公式"不等于"本项目已验证该物理过程"**。
5. 历史文献无 DOI 的，明确标注"无 DOI"，不编造 DOI；未逐篇精读全文的，只按可核验题录/摘要/官方文档记录，不编造页码、系数或结论。
6. 核验方式：Stage 28 已核验的条目沿用其 Crossref/出版商核对结果；本阶段新增官方工具资料于 2026-12-17 访问官方仓库/文档核对。

---

## 2. 学术参考索引（R-30-xx）

| 编号 | 主题 | 支撑的文档/结论 |
|---|---|---|
| R-30-01 | 入渗与超渗产流（Horton） | `STAGE30_RUNOFF_RESEARCH.md` §1.2 |
| R-30-02 | 饱和产流（Dunne） | `STAGE30_RUNOFF_RESEARCH.md` §1.3 |
| R-30-03 | Manning 明渠流关系 | `STAGE30_RUNOFF_RESEARCH.md` §3；`STAGE30_EROSION_MODELS.md` §7 |
| R-30-04 | 图形学水力侵蚀（GPU 浅水） | `STAGE30_EROSION_MODELS.md` §1（对照）；`STAGE30_3D_VISUALIZATION_DESIGN.md` §0 |
| R-30-05 | 图形学侵蚀/热侵蚀术语 | `STAGE30_EROSION_MODELS.md` §0；`STAGE30_RIVER_GEOMORPHOLOGY.md` §0 |
| R-30-06 | 泥沙供应限制（tools-and-cover） | `STAGE30_EROSION_MODELS.md` §11；`STAGE30_RIVER_GEOMORPHOLOGY.md` §2.2 |
| R-30-07 | Stream Power Law | `STAGE30_EROSION_MODELS.md` §4；`STAGE30_RIVER_GEOMORPHOLOGY.md` §1.1、§4 |
| R-30-08 | Meyer-Peter–Müller 推移质 | `STAGE30_EROSION_MODELS.md` §5 |
| R-30-09 | Wong & Parker MPM 修正 | `STAGE30_EROSION_MODELS.md` §5 |
| R-30-10 | USLE | `STAGE30_EROSION_MODELS.md` §2 |
| R-30-11 | RUSLE | `STAGE30_EROSION_MODELS.md` §2 |
| R-30-12 | Shields 起动判据 | `STAGE30_EROSION_MODELS.md` §3 |
| R-30-13 | Shields 综述/修正 | `STAGE30_EROSION_MODELS.md` §3 |
| R-30-14 | Exner 方程 | `STAGE30_EROSION_MODELS.md` §6 |
| R-30-15 | 广义 Exner / 泥沙质量守恒 | `STAGE30_EROSION_MODELS.md` §6 |
| R-30-16 | CAESAR-Lisflood 论文（DOI 已核对） | `STAGE30_TOOLS_RESEARCH.md` §3 |
| R-30-17 | CHILD 模型论文 | `STAGE30_TOOLS_RESEARCH.md` §4 |
| R-30-18 | Landlab 平台论文（Adams et al. 2017） | `STAGE30_TOOLS_RESEARCH.md` §2A；`STAGE30_RUNOFF_RESEARCH.md` §5 |
| R-30-19 | 坡面流浅水近似（de Almeida et al. 2012） | `STAGE30_TOOLS_RESEARCH.md` §2A.1；`STAGE30_RUNOFF_RESEARCH.md` §5.1 |
| R-30-20 | 二维洪水/坡面流惯性近似（Bates et al. 2010） | `STAGE30_TOOLS_RESEARCH.md` §2A.2；`STAGE30_RUNOFF_RESEARCH.md` §5.2 |

### R-30-01 · Horton (1933/1940) 入渗能力与超渗产流

- **名称**：An Approach Toward a Physical Interpretation of Infiltration-Capacity
- **作者**：Robert E. Horton
- **年份**：1933（EOS 会议）/ 1940（Soil Science Society of America Proceedings 5: 399–417）
- **出处**：Soil Science Society of America Journal / Proceedings, 5, 399–417
- **DOI / 链接**：https://doi.org/10.2136/sssaj1940.036159950005000C0075x （1940 版题录；历史文献，DOI 按 Crossref 记录，未逐页核对原文）
- **支撑结论**：入渗能力随时间衰减的 Horton 公式 \(f(t)=f_c+(f_0-f_c)e^{-kt}\)；降雨强度超过入渗能力时产生超渗地表径流（Hortonian overland flow）——`STAGE30_RUNOFF_RESEARCH.md` §1.2。
- **适用范围与限制**：经验入渗关系，参数 \(f_0,f_c,k\) 需土壤试验标定；不适用于饱和产流主导的湿润地区。
- **核验状态**：题录级核对；未逐页核对原文。

### R-30-02 · Dunne (1978) 饱和坡面流

- **名称**：Field Studies of Hillslope Flow Processes（收录于 Kirkby, M.J. 编 *Hillslope Hydrology*）
- **作者**：Thomas Dunne
- **年份**：1978
- **出处**：Hillslope Hydrology, Wiley, pp. 227–293
- **DOI / 链接**：无 DOI（专著章节）；题录经水文学教材交叉核对
- **支撑结论**：饱和产流（Dunne overland flow / saturation-excess）机制——土壤饱和后产流，与超渗产流机制不同——`STAGE30_RUNOFF_RESEARCH.md` §1.3。
- **适用范围与限制**：湿润区坡面流野外观测；涉及壤中流/土壤水状态，单一地表高度场模型无法表达。
- **核验状态**：题录级核对；未逐页核对原文。

### R-30-03 · Manning (1891) 明渠流经验公式

- **名称**：On the Flow of Water in Open Channels and Pipes
- **作者**：Robert Manning
- **年份**：1891
- **出处**：Transactions of the Institution of Civil Engineers of Ireland, 20, 161–207
- **DOI / 链接**：无 DOI（1891 年期刊文献）；题录经水力学教材交叉核对
- **支撑结论**：Manning 关系 \(V=\frac{1}{n}R^{2/3}S_f^{1/2}\)（SI 制下 \(n\) 的量纲为 **s·m⁻¹ᐟ³**，非无量纲；\(R\) 为水力半径，\(S_f\) 为能量坡降）；经典式适用于恒定均匀明渠流；在非恒定浅水模型中 Manning 关系作为**阻力闭合**（如 \(S_f=n^2V|V|/R^{4/3}\)）与连续方程、动量方程联用，不能单独当非恒定求解器；GRASS `r.sim.water` 与 Landlab 坡面流组件的方程闭合亦用 Manning 阻力闭合——`STAGE30_RUNOFF_RESEARCH.md` §3.2；`STAGE30_EROSION_MODELS.md` §7。
- **适用范围与限制**：经验公式，糙率 \(n\) 依赖河道/坡面材料与植被，需标定；经典代数式（直接用河床坡度求断面平均流速）仅适用于恒定均匀明渠流的断面平均近似，不适用于急变流、水跃、回水/壅水与惯性主导洪水波；作为阻力闭合时物理假设由所嵌入的浅水/惯性/运动波方程决定，需参数标定与验证。
- **核验状态**：题录级核对；未逐页核对原文。

### R-30-04 · Mei, Decaudin & Hu (2007) GPU 水力侵蚀

- **名称**：Fast Hydraulic Erosion Simulation and Visualization on GPU
- **作者**：Xing Mei, Philippe Decaudin, Bao-Gang Hu
- **年份**：2007
- **出处**：Proceedings of the 15th Pacific Conference on Computer Graphics and Applications (PG 2007), pp. 47–56
- **DOI / 链接**：https://doi.org/10.1109/PG.2007.15
- **支撑结论**：图形学快速水力侵蚀的浅水流动、泥沙侵蚀—沉积通量与 GPU 高度场更新——`STAGE30_EROSION_MODELS.md` §1（对照）；`STAGE30_3D_VISUALIZATION_DESIGN.md` §0（视觉 vs 物理边界）。
- **适用范围与限制**：图形学快速侵蚀可视化，物理过程经过较强化简，参数需标定，不替代工程水文/泥沙模型。
- **核验状态**：沿用 Stage 28 R-01 核验结果（DOI 经 Crossref 核对）。

### R-30-05 · Musgrave, Kolb & Mace (1989) 程序化侵蚀术语

- **名称**：The Synthesis and Rendering of Eroded Fractal Terrains
- **作者**：F. Kenton Musgrave, Craig E. Kolb, Robert S. Mace
- **年份**：1989
- **出处**：ACM SIGGRAPH Computer Graphics, 23(3), 41–50
- **DOI / 链接**：https://doi.org/10.1145/74333.74337
- **支撑结论**：图形学中 "hydraulic erosion"/"thermal erosion" 的历史词义（坡面休止角松弛）——用于说明"几何/视觉变化 ≠ 真实侵蚀过程"——`STAGE30_EROSION_MODELS.md` §0；`STAGE30_RIVER_GEOMORPHOLOGY.md` §0。
- **适用范围与限制**：程序化地形生成，不是地貌演化求解器。
- **核验状态**：沿用 Stage 28 R-02 核验结果（DOI 经 Crossref 核对）。

### R-30-06 · Sklar & Dietrich (2004) 泥沙供应限制与 tools-and-cover

- **名称**：A Mechanistic Model for River Incision into Bedrock by Saltating Bed Load
- **作者**：Leonard S. Sklar, William E. Dietrich
- **年份**：2004
- **出处**：Water Resources Research, 40, W06301
- **DOI / 链接**：https://doi.org/10.1029/2003WR002496 （题录级核对；未逐页核对原文）
- **支撑结论**：基岩河道下切中"工具（tools）—覆盖（cover）"效应：适量泥沙促进侵蚀、过多泥沙覆盖河床抑制下切——`STAGE30_EROSION_MODELS.md` §11；`STAGE30_RIVER_GEOMORPHOLOGY.md` §2.2。
- **适用范围与限制**：基岩河道跃移推移质下切机制模型；为研究性机制模型，非本阶段实现内容。
- **核验状态**：题录级核对；未逐页核对原文，未纳入本仓库数值验证。

### R-30-07 · Whipple & Tucker (1999) Stream Power Law

- **名称**：Dynamics of the stream-power river incision model: Implications for height limits of mountain ranges, landscape response timescales, and research needs
- **作者**：Kelin X. Whipple, Gregory E. Tucker
- **年份**：1999
- **出处**：Journal of Geophysical Research: Solid Earth, 104(B8), 17661–17674
- **DOI / 链接**：https://doi.org/10.1029/1999JB900120
- **支撑结论**：河流下切/河流功率模型 \(E=KA^mS^n\)；稳态 \(S\propto A^{-\theta}\) 关系；并用于区分**功率指标**（整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w gQS L\)，W（须乘河段长度）；单位河长功率 \(\Omega=\rho_w gQS\)，W/m；单位河宽功率 \(\Omega/B=\rho_w gqS\)，W/m²；单位床面面积功率 \(\omega=\tau_b V\)，W/m²）与**侵蚀速率**（\(E\)，m/s 或 m/yr）——`STAGE30_EROSION_MODELS.md` §4.1–§4.2；`STAGE30_RIVER_GEOMORPHOLOGY.md` §1.1、§4。
- **适用范围与限制**：长期（10⁴–10⁶ 年）基岩河道剖面演化；\(K,m,n\) 为经验/标定参数，受岩性、气候、泥沙供给与阈值影响；不模拟单次洪水或局部侧蚀/河曲；Stream Power 是功率指标，不是侵蚀速率，不得把 \(\Omega\)、\(\Omega/B\)、\(\omega\) 直接当作 \(E\)。
- **核验状态**：沿用 Stage 28 R-07 核验结果（DOI 经 Crossref 核对）。

### R-30-08 · Meyer-Peter & Müller (1948) 推移质公式

- **名称**：Formulas for Bed-Load Transport
- **作者**：E. Meyer-Peter, R. Müller
- **年份**：1948
- **出处**：Proceedings of the 2nd Meeting of the International Association for Hydraulic Structures Research (IAHSR), Stockholm, pp. 39–64
- **DOI / 链接**：无 DOI（1948 年会议论文）；题录经后续同行评议文献交叉核对（见 R-30-09）
- **支撑结论**：无量纲推移质输沙率 \(q_b^*=8(\theta-\theta_c)_+^{3/2}\)，\(\theta_c\approx0.047\)——`STAGE30_EROSION_MODELS.md` §5。
- **适用范围与限制**：均匀粗砂/砾石河道推移质、稳态均匀流；系数与临界 Shields 数随数据与定义变化。
- **核验状态**：沿用 Stage 28 R-08 核验结果（无 DOI，题录交叉核对）。

### R-30-09 · Wong & Parker (2006) MPM 修正

- **名称**：Reanalysis and Correction of Bed-Load Relation of Meyer-Peter and Müller Using Their Own Database
- **作者**：M. Wong, G. Parker
- **年份**：2006
- **出处**：Journal of Hydraulic Engineering, 132(11), 1159–1168
- **DOI / 链接**：https://doi.org/10.1061/(ASCE)0733-9429(2006)132:11(1159)
- **支撑结论**：修正拟合 \(q_b^*=3.97(\theta-0.0495)_+^{3/2}\)；系数/临界 Shields 数不可混用、需记录版本——`STAGE30_EROSION_MODELS.md` §5。
- **适用范围与限制**：均匀粗颗粒推移质实验数据库；仍为经验关系，外推需重新标定。
- **核验状态**：沿用 Stage 28 R-09 核验结果（DOI 经 Crossref 核对）。

### R-30-10 · Wischmeier & Smith (1978) USLE

- **名称**：Predicting Rainfall Erosion Losses: A Guide to Conservation Planning
- **作者**：Walter H. Wischmeier, Dwight D. Smith
- **年份**：1978
- **出处**：USDA Agriculture Handbook No. 537, U.S. Department of Agriculture, Washington, D.C.
- **DOI / 链接**：无 DOI（政府手册）；题录经 USDA/文献交叉核对
- **支撑结论**：通用土壤流失方程 USLE \(A=R K L S C P\)——`STAGE30_EROSION_MODELS.md` §2。
- **适用范围与限制**：坡面面蚀年均估算，农业/水保规划；不适用单次暴雨、沟蚀/河道侵蚀、质量守恒。
- **核验状态**：题录级核对；未逐页核对原文。

### R-30-11 · Renard, Foster, Weesies, McCool & Yoder (1997) RUSLE

- **名称**：Predicting Soil Erosion by Water: A Guide to Conservation Planning with the Revised Universal Soil Loss Equation (RUSLE)
- **作者**：K. G. Renard, G. R. Foster, G. A. Weesies, D. K. McCool, D. C. Yoder
- **年份**：1997
- **出处**：USDA Agriculture Handbook No. 703, U.S. Department of Agriculture, Washington, D.C.
- **DOI / 链接**：无 DOI（政府手册）；题录经 USDA/文献交叉核对
- **支撑结论**：修订通用土壤流失方程 RUSLE 及其因子定义——`STAGE30_EROSION_MODELS.md` §2。
- **适用范围与限制**：同 USLE，年均坡面面蚀；因子需按当地标定。
- **核验状态**：题录级核对；未逐页核对原文。

### R-30-12 · Shields (1936) 起动判据

- **名称**：Anwendung der Ähnlichkeitsmechanik und der Turbulenzforschung auf die Geschiebebewegung
- **作者**：Albert Shields
- **年份**：1936
- **出处**：Mitteilungen der Preussischen Versuchsanstalt für Wasserbau und Schiffbau, Berlin, Heft 26
- **DOI / 链接**：无 DOI（1936 年德文报告）；题录经泥沙运动教材/综述交叉核对
- **支撑结论**：Shields 参数 \(\theta=\tau_b/[(\rho_s-\rho_w)gD]\) 与临界 Shields 数起动判据——`STAGE30_EROSION_MODELS.md` §3。
- **适用范围与限制**：均匀非黏性颗粒起动；对黏性泥沙、非均匀级配需修正。
- **核验状态**：题录级核对；未逐页核对原文。

### R-30-13 · Soulsby (1997) 泥沙起动综述

- **名称**：Dynamics of Marine Sands: A Manual for Practical Applications
- **作者**：Richard Soulsby
- **年份**：1997
- **出处**：Thomas Telford, London
- **DOI / 链接**：无 DOI（专著）；题录经文献交叉核对
- **支撑结论**：Shields 起动曲线/临界值的现代整理（作为 R-30-12 的补充参考）——`STAGE30_EROSION_MODELS.md` §3。
- **适用范围与限制**：海洋/河流泥沙起动参考；具体 \(\theta_c\) 随雷诺数/粒径变化，非普适常数。
- **核验状态**：题录级核对；未逐页核对原文（文档中已标"待全文核对"）。

### R-30-14 · Exner (1925) 床面演化方程

- **名称**：Über die Wechselwirkung zwischen Wasser und Geschiebe in Flüssen
- **作者**：Felix M. Exner
- **年份**：1925
- **出处**：Sitzungsberichte der Akademie der Wissenschaften in Wien, Mathematisch-Naturwissenschaftliche Klasse, Abteilung IIa, 134, 165–204
- **DOI / 链接**：无 DOI（1925 年期刊论文）；题录经后续同行评议文献交叉核对（见 R-30-15）
- **支撑结论**：床面高程演化与推移质通量散度的 Exner 方程——`STAGE30_EROSION_MODELS.md` §6。
- **适用范围与限制**：连续介质床面物质守恒；本身不含闭合关系，需与输沙公式、孔隙率、边界通量配套。
- **核验状态**：沿用 Stage 28 R-10 核验结果（无 DOI，题录交叉核对）。

### R-30-15 · Paola & Voller (2005) 广义 Exner

- **名称**：A Generalized Exner Equation for Sediment Mass Balance
- **作者**：C. Paola, V. R. Voller
- **年份**：2005
- **出处**：Journal of Geophysical Research: Earth Surface, 110, F04014
- **DOI / 链接**：https://doi.org/10.1029/2004JF000274
- **支撑结论**：广义 Exner 方程、孔隙度/压实/源汇与质量守恒框架；\((1-\lambda)\) 固体体积口径——`STAGE30_EROSION_MODELS.md` §6。
- **适用范围与限制**：沉积物质量守恒连续方程框架；仍依赖闭合与边界条件。
- **核验状态**：沿用 Stage 28 R-11 核验结果（DOI 经 Crossref 核对）。

### R-30-16 · Coulthard et al. (2013) CAESAR-Lisflood

- **名称**：Integrating the LISFLOOD-FP 2D Hydrodynamic Model with the CAESAR Model: Implications for Modelling Landscape Evolution
- **作者**：Tom J. Coulthard, Jeff C. Neal, Paul D. Bates, Jorge Ramirez, Gustavo A. M. de Almeida, Greg R. Hancock
- **年份**：2013
- **出处**：Earth Surface Processes and Landforms, 38(15), 1897–1906
- **DOI / 链接**：https://doi.org/10.1002/esp.3478 （Crossref 题录核对，2026-12-17）
- **支撑结论**：CAESAR-Lisflood 将 LISFLOOD-FP 2D 水动力模型与 CAESAR 地貌演化模型耦合，讨论其对地貌演化模拟的影响——`STAGE30_TOOLS_RESEARCH.md` §3。
- **适用范围与限制**：论文描述的是该耦合方案在论文发表时的能力与算例；**不得把论文中的能力自动视为当前任意 CAESAR-Lisflood 版本都完整支持的功能**。实际版本能力需以当前官方文档/源码核实（本阶段未能访问官方代码仓库，见 O-30-03 与 §5）。
- **核验状态**：题录经 Crossref 核对（标题、作者、期刊、卷期页码、年份、DOI）；未逐页精读全文，未安装运行软件。

### R-30-17 · Tucker, Lancaster, Gasparini, Bras & Rybarczyk (2001) CHILD

- **名称**：An Object-Oriented Framework for Distributed Hydrologic and Geomorphic Modeling Using Triangulated Irregular Networks
- **作者**：Gregory E. Tucker, Stephen T. Lancaster, Nicole M. Gasparini, Rafael L. Bras, Scott M. Rybarczyk
- **年份**：2001
- **出处**：Computers & Geosciences, 27(8), 959–973
- **DOI / 链接**：https://doi.org/10.1016/S0098-3004(00)00134-5
- **支撑结论**：CHILD 的 TIN 框架与河流—坡面—泥沙输运建模——`STAGE30_TOOLS_RESEARCH.md` §4。
- **适用范围与限制**：长期流域地貌演化；TIN 离散，参数需标定。
- **核验状态**：题录经 CSDMS 条目（O-30-04）与 DOI 记录核对。

### R-30-18 · Adams, Gasparini, Hobley, Tucker, Hutton, Nudurupati, Istanbulluoglu & Barnhart (2017) Landlab

- **名称**：Landlab v1.0: A Python library for modeling Earth surface dynamics
- **作者**：Jordan M. Adams, Nicole M. Gasparini, Daniel E. J. Hobley, Gregory E. Tucker, Eric W. H. Hutton, Sai Siddhartha Nudurupati, Erkan Istanbulluoglu, Catherine M. Barnhart
- **年份**：2017
- **出处**：Geoscientific Model Development, 10(4), 1645–1664
- **DOI / 链接**：https://doi.org/10.5194/gmd-10-1645-2017
- **支撑结论**：Landlab 平台定位、规则/不规则网格与组件化架构；Landlab 官方 `OverlandFlow` 组件 docstring 引用该文献——`STAGE30_TOOLS_RESEARCH.md` §2A；`STAGE30_RUNOFF_RESEARCH.md` §5。
- **适用范围与限制**：平台/框架论文，不规定单一物理过程；具体组件能力以对应版本源码/文档为准。
- **核验状态**：题录经 Landlab 源码 docstring 引用与 Crossref DOI 记录核对；未逐页精读全文。

### R-30-19 · de Almeida, Bates, Freer & Souvignet (2012) 坡面流浅水近似

- **名称**：Improving the stability of a simple formulation of the shallow water equations for 2-D flood modeling
- **作者**：Gustavo A. M. de Almeida, Paul D. Bates, Jim E. Freer, Maxime Souvignet
- **年份**：2012
- **出处**：Water Resources Research, 48(5), W05528
- **DOI / 链接**：https://doi.org/10.1029/2011WR011570
- **支撑结论**：Landlab `OverlandFlow`（`generate_overland_flow_deAlmeida.py`）所实现的浅水近似与稳定时间步思路——`STAGE30_TOOLS_RESEARCH.md` §2A.1；`STAGE30_RUNOFF_RESEARCH.md` §5.1。
- **适用范围与限制**：二维洪水/坡面流浅水近似，采用存储单元（storage-cell）淹没方案与自适应时间步；不等同于完整 Navier–Stokes 或任意地形通用水流求解器。
- **核验状态**：题录经 Landlab 源码 docstring 引用与 Crossref DOI 记录核对；未逐页精读全文。

### R-30-20 · Bates, Horritt & Fewtrell (2010) 二维水动力惯性近似

- **名称**：A simple inertial formulation of the shallow water equations for efficient two-dimensional flood inundation modelling
- **作者**：Paul D. Bates, Matthew S. Horritt, Timothy J. Fewtrell
- **年份**：2010
- **出处**：Journal of Hydrology, 387(1–2), 33–45
- **DOI / 链接**：https://doi.org/10.1016/j.jhydrol.2010.03.027
- **支撑结论**：Landlab `OverlandFlowBates`（`generate_overland_flow_Bates.py`）所实现的惯性近似浅水方程与显式稳定时间步思路——`STAGE30_TOOLS_RESEARCH.md` §2A.2；`STAGE30_RUNOFF_RESEARCH.md` §5.2。
- **适用范围与限制**：二维洪水淹没/坡面流惯性近似，适用于扩散波/惯性波主导的缓变流；不适用于急变流、强回水或需要完整对流项的近场流动。
- **核验状态**：题录经 Landlab 源码 docstring 引用与 Crossref DOI 记录核对；未逐页精读全文。

---

## 3. 官方文档、工具与数据来源（O-30-xx）

| 编号 | 名称 / 版本 | 官方链接 | 用途 / 核验内容 | 许可 | 访问日期 |
|---|---|---|---|---|---|
| O-30-01 | GRASS GIS `r.sim.water` 官方手册 | https://grass.osgeo.org/grass-stable/manuals/r.sim.water.html | 坡面流 SIMWE、Saint Venant 方程、Manning 闭合、输入输出（depth m、discharge m³/s）、降雨盈余定义 | GPL（GRASS GIS） | 2026-12-17 |
| O-30-02 | Landlab 官方仓库 + `StreamPowerEroder` 源码 | https://github.com/landlab/landlab ；https://raw.githubusercontent.com/landlab/landlab/master/src/landlab/components/stream_power/stream_power.py | 项目定位、MIT 许可、网格类型；SPL 方程 \(E=KA^mS^n-sp_{crit}\)、参数与 sp_type 推导、无 sediment flux 表述 | MIT | 2026-12-17 |
| O-30-03 | CSDMS Model download portal / CAESAR-Lisflood 条目 | https://csdms.colorado.edu/wiki/Model_download_portal | CAESAR-Lisflood 定位：morphodynamic / LEM，模拟流域与河段侵蚀沉积，小时—数千年；官方代码仓库 URL 2026-12-17 访问 404，待核实 | 待核对 | 2026-12-17 |
| O-30-04 | CSDMS Model:CHILD | https://csdms.colorado.edu/wiki/Model:CHILD | CHILD 定义、1997 年 MIT 开发、TIN、v2010.07.06 源码、child2vtk | 待核对 | 2026-12-17 |
| O-30-05 | Badlands 官方仓库 | https://github.com/badlands-model/badlands | 长期地表演化、坡面扩散、SPL/输运容量、泥沙输运沉积、构造、海平面；Python；LGPL-3.0+；v2.3.1 | LGPL-3.0+ | 2026-12-17 |
| O-30-06 | FastScape 官方仓库（顶层） | https://github.com/fastscape-lem/fastscape | xarray-simlab 组件化 LEM、Python、v0.1.0；**许可分层见 O-30-11～O-30-15**：顶层 BSD-3-Clause，但核心依赖 fastscapelib-fortran 为 GPLv3 | **BSD-3-Clause（仅顶层）**；核心依赖 GPLv3（见 O-30-12） | 2026-12-17 |
| O-30-07 | WhiteboxTools 官方仓库 | https://github.com/jblindsay/whitebox-tools | GIS 水文/地形分析后端、Rust、MIT（旧仓库）、**已标记 legacy 迁移 Next Gen** | MIT（旧仓库） | 2026-12-17 |
| O-30-08 | Whitebox Next Gen 官方仓库 | https://github.com/jblindsay/whitebox_next_gen | 下一代 Rust GIS 平台、open-core（MIT/Apache + 商业扩展）、700+ 工具、含 D8/D∞/FD8/Rho8/MD∞ 流向、Python/R/QGIS 前端 | open-core（MIT/Apache） | 2026-12-17 |
| O-30-09 | ScienceDirect Topics: Revised Universal Soil Loss Equation (overview) | https://www.sciencedirect.com/topics/earth-and-planetary-sciences/revised-universal-soil-loss-equation | RUSLE 预测 "annual soil loss by sheet and rill water erosion"、因子乘积形式与引用 Renard et al. 1997 | 仅作检索概览，引用以 R-30-11 为主 | 2026-12-17 |
| O-30-10 | Landlab `overland_flow` 组件源码（静态阅读，master 分支） | https://github.com/landlab/landlab/tree/master/src/landlab/components/overland_flow | 核对 `generate_overland_flow_deAlmeida.py`（`OverlandFlow`）、`generate_overland_flow_Bates.py`（`OverlandFlowBates`）、`generate_overland_flow_implicit_kinwave.py`（`KinwaveImplicitOverlandFlow`）的输入/输出字段、参数、方程、时间步与网格要求 | MIT | 2026-12-17 |
| O-30-11 | FastScape 顶层 `LICENSE` / `pyproject.toml` | https://github.com/fastscape-lem/fastscape/blob/master/LICENSE ；`pyproject.toml` | 顶层许可 **BSD-3-Clause**（LICENSE Copyright 2018 fastscape-lem；pyproject `license = {text = "BSD-3-Clause"}`）；`pyproject.toml` 依赖仅列 `xarray-simlab>=0.5.0` 与 `numba`，未显式列 `fastscapelib-fortran`，但源码直接 `import fastscapelib_fortran`（依赖声明与代码依赖不一致的注意点） | BSD-3-Clause（顶层） | 2026-12-17 |
| O-30-12 | `fastscapelib-fortran` 官方仓库 `LICENSE` | https://github.com/fastscape-lem/fastscapelib-fortran | FastScape 核心依赖（`fastscape/processes/flow.py`、`hillslope.py` 中 `import fastscapelib_fortran`）；`LICENSE` 为 **GNU GPL v3**，README 明确 GPLv3 并标注 maintenance-only（迁移至新仓库） | **GPL-3.0** | 2026-12-17 |
| O-30-13 | `fastscapelib` 官方仓库 `LICENSE` | https://github.com/fastscape-lem/fastscapelib | 新一代 fastscapelib（C++/Python）核心库；`LICENSE` 为 **GNU GPL v3** | **GPL-3.0** | 2026-12-17 |
| O-30-14 | `xarray-simlab` 官方仓库 `LICENSE` | https://github.com/xarray-contrib/xarray-simlab | FastScape 运行时依赖（`pyproject.toml` 列出 `xarray-simlab>=0.5.0`） | BSD-3-Clause | 2026-12-17 |
| O-30-15 | `numba` / `numpy` 官方仓库 `LICENSE` | https://github.com/numba/numba ；https://github.com/numpy/numpy | FastScape 运行时依赖（`pyproject.toml` 列出 `numba`；numpy 为传递依赖）；`numba` 为 BSD（Anaconda 二条款），`numpy` 为 BSD-3-Clause | BSD（numba，二条款）；BSD-3-Clause（numpy） | 2026-12-17 |

---

## 4. 教材/标准参考（S-30-xx）

| 编号 | 名称 | 作者/机构 | 年份 | 用途 | 核验状态 |
|---|---|---|---|---|---|
| S-30-01 | 水文学教材级综合（超渗/饱和产流、入渗、坡面流基础） | 水文学通用教材（如 Chow/Maidment/Mays 或同类） | — | `STAGE30_RUNOFF_RESEARCH.md` §1.1 定性机制分类 | 教材级综合，不指定单一页码；不编造引用 |
| S-30-02 | 明渠流/水力学教材级综合（Manning、糙率、明渠流能量坡降、功率量纲） | 水力学通用教材（如 Chow 1959 Open-Channel Hydraulics） | — | `STAGE30_EROSION_MODELS.md` §4.1、§7（含 SI 制 \(n\) 量纲 s·m⁻¹ᐟ³、水力半径 \(R\) 与能量坡降 \(S_f\) 的区分、\(\Omega/\Omega/B/\omega\) 的量纲） | 教材级综合，不指定单一页码 |

> 说明：S-30-xx 仅作定性机制与经典公式的教材级归属；精确公式来源以 R-30-xx 为准。

---

## 5. 核验记录与未决边界

- **已核验（官方资料/静态源码，2026-12-17 访问）**：
  - O-30-01（GRASS `r.sim.water` 手册，含 `rain` = rainfall excess mm/hr 定义）；
  - O-30-02（Landlab 仓库 + `StreamPowerEroder` 源码 docstring）；
  - O-30-03（CSDMS 门户 CAESAR-Lisflood 条目）；
  - O-30-04（CSDMS CHILD）；
  - O-30-05（Badlands）；
  - O-30-06、O-30-11（FastScape 顶层仓库与 LICENSE/pyproject，BSD-3-Clause）；
  - O-30-07（WhiteboxTools）；
  - O-30-08（Whitebox Next Gen）；
  - O-30-09（ScienceDirect RUSLE 概览）；
  - O-30-10（Landlab `overland_flow` 三组件源码静态阅读：字段、参数、方程、时间步、网格要求）；
  - O-30-12、O-30-13（fastscapelib-fortran 与 fastscapelib LICENSE，GPLv3）；
  - O-30-14、O-30-15（xarray-simlab、numba、numpy LICENSE）。
- **沿用 Stage 28 已核验**：R-30-04、R-30-05、R-30-07、R-30-09、R-30-15（DOI 经 Crossref 核对）；R-30-08、R-30-14（无 DOI，题录交叉核对）。
- **题录级核对（未逐页核对原文）**：R-30-01、R-30-02、R-30-03、R-30-10、R-30-11、R-30-12、R-30-13、R-30-18、R-30-19、R-30-20。
- **Crossref 题录已核对（2026-12-17）**：R-30-16（CAESAR-Lisflood 论文：Earth Surface Processes and Landforms, 38(15), 1897–1906, 2013, DOI `10.1002/esp.3478`）。
- **许可事实已核对（2026-12-17）**：FastScape 顶层 BSD-3-Clause；核心依赖 `fastscapelib-fortran` 为 **GPL-3.0**（不得因顶层 BSD 推断整个依赖栈为 BSD）；新一代 `fastscapelib` 为 GPL-3.0；运行时依赖 `xarray-simlab` BSD-3-Clause、`numba` BSD、`numpy` BSD-3-Clause。**许可兼容性/法律判断标为"待确认"，本阶段不作法律保证**。
- **仍待核验**：
  - CAESAR-Lisflood 官方代码仓库地址（2026-12-17 访问原 GitHub URL 返回 404）；
  - CAESAR-Lisflood 当前版本的实际功能与论文描述能力的差异；
  - CHILD、CAESAR-Lisflood 的具体许可（CSDMS 条目未给出明确许可文件）；
  - Landlab 非等距网格（Stage 29：dx=190.332348 m，dy=276.35 m）适配性（未验证，仅提出适配实验设计）；
  - 工具许可在"集成依赖/二次分发"场景下的法务合规性（待确认）。
- **未做**：未安装/运行任何工具（除静态阅读 Landlab 源码 docstring）；未做参数标定；未做物理验证；未修改 Stage 29 数据契约。
- **第二轮审核修正（TASK-07～09，2026-12-17）**：控制体拆分（地表/土壤/合并，入渗抵消）与数值例子为自洽推导，依据水文学控制体质量守恒与 R-30-01/R-30-02/S-30-01 概念；Stream Power 三指标（\(\Omega_{\mathrm{total}}\) W、\(\Omega\) W/m、\(\Omega/B\) W/m²、\(\omega\) W/m²，含 SI 量纲核对与"整段总功率须乘河段长度 \(L\)"说明）依据 R-30-07、R-30-12、S-30-02 的量纲与均匀流近似；Manning 经典关系与阻力闭合的区分依据 R-30-03、S-30-02、O-30-01 及 Landlab 源码 O-30-10（`mannings_n`/`roughness`/`depth_exp` 静态核对）。上述均为文档/公式一致性修正，**未新增数值验证或实验**。
- **边界通量术语校准（TASK-10，2026-12-17）**：\(G_{\mathrm{in}}\) 限定为**外部地下水进入土壤控制体的输入**（侧向地下水流入、毛管上升等），\(D\) 限定为**离开土壤控制体的输出**（深层渗漏、土壤水向地下水补给、侧向地下水排出）；"土壤水向地下水补给计入 \(D\) 而非 \(G_{\mathrm{in}}\)"依据控制体质量守恒的方向约定（R-30-01、R-30-02、S-30-01 的水量平衡概念），属**术语与方向一致性修正**，不改变任何公式、数值例子或验证状态。
- **自动化检查**：后续文档一致性检查仅验证引用条目存在与结构完整、关键单位与公式表述一致，不代表科学正确性，不能替代人工科学审核。
