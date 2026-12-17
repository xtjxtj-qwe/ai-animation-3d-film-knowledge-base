# STAGE 28 学术参考资料（地貌侵蚀与沉积）

> 阶段：Stage 28 · 地貌侵蚀与沉积研究/课程设计（独立审核 TASK-03 补充）
> 分支：`learning/terrain-foundation-03`；真实性：**R0_RESEARCH**（文献/引用结构整理，不代表本项目已完成物理验证）
> 核验日期：2026-12-17（Asia/Shanghai）
> 关联算法文档：`STAGE28_ALGORITHMS.md`（下述 `R-xx` 条目均给出对应章节）

## 1. 使用规则

1. **优先原始论文、同行评议综述、官方技术手册与教材**；普通博客、商业节点文档不作为关键理论来源。
2. 每条记录包含：论文/著作名称、作者、年份、DOI 或官方/可核验链接、支持的公式或概念、适用范围与限制、对应 `STAGE28_ALGORITHMS.md` 章节。
3. **DOI 核验方式**：2026-12-17 通过 Crossref API 元数据、出版商页面或官方报告页面核对；1940—1956 年会议论文/专著本身没有 DOI 的，明确标注“无 DOI”，并给出可核验的出版信息或后续同行评议文献的交叉引用，不编造 DOI。
4. **“支持公式”不等于“本阶段已验证公式”**：本文件只说明公式/模型的文献归属与适用边界；任何数值实现都必须在后续 Stage 29～35 独立做基准、量纲、质量守恒和负向测试。
5. 未阅读全文的条目只按可核验的题录、摘要、官方手册或公开原文片段记录，**不编造页码、系数或结论**；后续课程深读时应补齐全文阅读记录。

## 2. 必需主题与条目索引

| 必需主题 | 对应条目 | `STAGE28_ALGORITHMS.md` 关联章节 |
|---|---|---|
| Hydraulic Erosion | R-01、R-02 | §1 水力侵蚀（浅水/虚拟管道与粒子法） |
| Stream Power Law | R-07 | §3 河流功率模型（Stream Power Law） |
| Meyer-Peter–Müller | R-08、R-09 | §4 泥沙输运（Shields / Meyer-Peter–Müller / Exner） |
| Exner Equation | R-10、R-11 | §1.2 床面 Exner 方程、§4.3 泥沙质量守恒 |
| Bagnold Aeolian Transport | R-12、R-13 | §5 风力侵蚀与沉积（Aeolian Erosion） |
| Infinite Slope Stability | R-05、R-06 | §6 坡面失稳（Slope Failure） |
| Glen's Flow Law / Shallow Ice Approximation | R-14、R-15 | §7 冰川运动与侵蚀（Glacial Erosion） |
| Coastal One-Line Model / CERC | R-16、R-17、R-18 | §9 海岸侵蚀与一线岸线模型（Coastal Shoreline） |
| 术语区分：图形学 Thermal Relaxation / 地貌学热侵蚀 / 坡面重力再分配 | R-02、R-03、R-04 | §2 坡面重力再分配与休止角松弛（术语边界） |

## 3. 详细条目

### 3.1 水力侵蚀（Hydraulic Erosion）

#### R-01 · Mei, Decaudin & Hu (2007)

- **名称**：Fast Hydraulic Erosion Simulation and Visualization on GPU
- **作者**：Xing Mei, Philippe Decaudin, Bao-Gang Hu
- **年份**：2007
- **出处**：Proceedings of the 15th Pacific Conference on Computer Graphics and Applications (PG 2007), pp. 47–56
- **DOI / 链接**：https://doi.org/10.1109/PG.2007.15
- **支持的公式/方法**：深度平均浅水流动、雨滴/水源输入、泥沙侵蚀—沉积通量与 GPU 高度场更新；用于对照 `STAGE28_ALGORITHMS.md` §1.1 的水连续方程、通量/速度更新与悬移质泥沙质量方程。
- **适用范围与限制**：图形学快速地形侵蚀与可视化；物理过程经过较强化简，参数需要标定，不替代工程水文/泥沙模型，不能仅凭视觉真实宣称物理真实。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §1.1、§1.3、§10 组合矩阵。

#### R-02 · Musgrave, Kolb & Mace (1989)

- **名称**：The Synthesis and Rendering of Eroded Fractal Terrains
- **作者**：F. Kenton Musgrave, Craig E. Kolb, Robert S. Mace
- **年份**：1989
- **出处**：ACM SIGGRAPH Computer Graphics, 23(3), 41–50
- **DOI / 链接**：https://doi.org/10.1145/74333.74337
- **支持的公式/方法**：早期图形学中“hydraulic erosion”和“thermal erosion（talus slopes）”的程序化地形流程；本文件用它说明**图形学 `Thermal Erosion` 的历史词义是坡面碎屑向休止角松弛，不是温度驱动的冻土热侵蚀**。
- **适用范围与限制**：艺术化/程序化地形生成，不是地貌演化求解器；术语必须结合上下文解释。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §1、§2.1 术语边界。

### 3.2 坡面重力再分配与术语区分

#### R-03 · Roering, Kirchner & Dietrich (1999)

- **名称**：Evidence for nonlinear, diffusive sediment transport on hillslopes and implications for landscape morphology
- **作者**：J. J. Roering, J. W. Kirchner, W. E. Dietrich
- **年份**：1999
- **出处**：Water Resources Research, 35(3), 853–870
- **DOI / 链接**：https://doi.org/10.1029/1998WR900090
- **支持的公式/方法**：坡面蠕移/重力驱动的非线性扩散输运概念，`STAGE28_ALGORITHMS.md` §2.3 的非线性坡面通量形式（含临界坡度 \(S_c\)）用于说明“扩散/松弛”与真实坡面输运的关系。
- **适用范围与限制**： hillslope 尺度、长期平均的地貌演化近似；参数依赖岩土/气候/植被，不能当短期滑坡块体运动模型。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §2.2、§2.3。

#### R-04 · Jones, Amundson, Koch & Grosse (2013)

- **名称**：Thermokarst and thaw-related landscape dynamics—an annotated bibliography with an emphasis on potential effects on habitat and wildlife
- **作者**：Benjamin M. Jones, Courtney L. Amundson, Joshua C. Koch, Guido Grosse
- **年份**：2013
- **出处**：U.S. Geological Survey Open-File Report 2013–1161
- **DOI / 链接**：https://doi.org/10.3133/ofr20131161 ；官方页面 https://pubs.usgs.gov/publication/ofr20131161
- **支持的公式/方法**：USGS 报告明确区分 thermokarst、**thermal erosion**（热与机械共同作用的地表侵蚀，如热侵蚀沟）、thermal abrasion 与 thermal denudation；用于 `STAGE28_ALGORITHMS.md` §2.1 的术语边界。
- **适用范围与限制**：冻土/热融地貌术语与文献综述；不是数值算法，也不提供可执行的热侵蚀方程；本阶段不实现冻土热过程。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §2.1 术语边界。

### 3.3 坡面失稳（Infinite Slope Stability）

#### R-05 · Baum, Savage & Godt (2008)

- **名称**：TRIGRS—A Fortran program for transient rainfall infiltration and grid-based regional slope-stability analysis, version 2.0
- **作者**：Rex L. Baum, William Z. Savage, Jonathan W. Godt
- **年份**：2008
- **出处**：U.S. Geological Survey Open-File Report 2008–1159
- **DOI / 链接**：https://doi.org/10.3133/ofr20081159 ；官方页面 https://pubs.usgs.gov/publication/ofr20081159
- **支持的公式/方法**：基于无限斜坡极限平衡的稳定性因子 \(FS\) 与瞬态降雨入渗模型；对应 `STAGE28_ALGORITHMS.md` §6.1 的 \(FS\) 公式、变量与假设。
- **适用范围与限制**：区域浅层降雨滑坡筛查；假设无限斜坡、平面滑面、均质/给定参数，不能直接做三维旋转滑坡或泥石流动力学；参数不确定性大。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §6.1。

#### R-06 · Baum, Godt & Savage (2010)

- **名称**：Estimating the timing and location of shallow rainfall-induced landslides using a model for transient, unsaturated infiltration
- **作者**：Rex L. Baum, Jonathan W. Godt, William Z. Savage
- **年份**：2010
- **出处**：Journal of Geophysical Research: Earth Surface, 115, F03013
- **DOI / 链接**：https://doi.org/10.1029/2009JF001321
- **支持的公式/方法**：TRIGRS 无限斜坡稳定性框架的同行评议应用与降雨入渗—失稳耦合；支持 §6.1 中“\(FS<1\) 仅为失稳趋势判据、触发时间依赖水文”的边界说明。
- **适用范围与限制**：浅层降雨诱发滑坡；不包含三维效应、渐进破坏、块体运动与堆积动力学的完整求解。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §6.1、§6.2。

### 3.4 Stream Power Law

#### R-07 · Whipple & Tucker (1999)

- **名称**：Dynamics of the stream-power river incision model: Implications for height limits of mountain ranges, landscape response timescales, and research needs
- **作者**：Kelin X. Whipple, Gregory E. Tucker
- **年份**：1999
- **出处**：Journal of Geophysical Research: Solid Earth, 104(B8), 17661–17674
- **DOI / 链接**：https://doi.org/10.1029/1999JB900120
- **支持的公式/方法**：河流下切/河道陡度与河流功率模型 \(E=KA^mS^n\) 的系统讨论；对应 `STAGE28_ALGORITHMS.md` §3.1 的公式、变量、经验指数与适用范围。
- **适用范围与限制**：长期（\(10^4\)–\(10^6\) 年）基岩河道剖面演化；\(K,m,n\) 为经验/标定参数，受岩性、气候、泥沙供给与阈值影响；不模拟单次洪水或局部侧蚀/河曲。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §3.1、§3.2、§10。

### 3.5 泥沙起动与输沙（Meyer-Peter–Müller）

#### R-08 · Meyer-Peter & Müller (1948)

- **名称**：Formulas for bed-load transport
- **作者**：E. Meyer-Peter, R. Müller
- **年份**：1948
- **出处**：Proceedings of the 2nd Meeting of the International Association for Hydraulic Structures Research (IAHSR), Stockholm, pp. 39–64
- **DOI / 链接**：无 DOI（1948 年会议论文）；引用信息经后续同行评议文献交叉核对（见 R-09）
- **支持的公式/方法**：推移质无量纲输沙率 \(q_b^*=8(\theta-\theta_c)_+^{3/2}\)（常用教材形式，\(\theta_c\approx0.047\)）；对应 §4.1 的 Shields 参数、无量纲输沙率与有量纲输沙量转换。
- **适用范围与限制**：均匀粗砂/砾石河道推移质、稳态均匀流；系数与临界 Shields 数随数据与定义而变化；不能直接用于悬移质、黏性泥沙或非均匀级配。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §4.1、§4.3。

#### R-09 · Wong & Parker (2006)

- **名称**：Reanalysis and Correction of Bed-Load Relation of Meyer-Peter and Müller Using Their Own Database
- **作者**：M. Wong, G. Parker
- **年份**：2006
- **出处**：Journal of Hydraulic Engineering, 132(11), 1159–1168
- **DOI / 链接**：https://doi.org/10.1061/(ASCE)0733-9429(2006)132:11(1159)
- **支持的公式/方法**：对 MPM 原始数据重新分析，给出修正拟合（常用修订形式 \(q_b^*=3.97(\theta-0.0495)_+^{3/2}\)）；用于说明 §4.1 中“系数与临界 Shields 数不可混用、必须记录版本”。
- **适用范围与限制**：均匀粗颗粒推移质实验数据库；仍为经验输沙关系，外推到极细/极粗、非均匀或非恒定流需重新标定。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §4.1、§4.2。

### 3.6 Exner 方程与泥沙质量守恒

#### R-10 · Exner (1925)

- **名称**：Über die Wechselwirkung zwischen Wasser und Geschiebe in Flüssen
- **作者**：Felix M. Exner
- **年份**：1925
- **出处**：Sitzungsberichte der Akademie der Wissenschaften in Wien, Mathematisch-Naturwissenschaftliche Klasse, Abteilung IIa, 134, 165–204
- **DOI / 链接**：无 DOI（1925 年会议/期刊论文）；题录与页码经后续同行评议文献交叉核对（见 R-11）
- **支持的公式/方法**：床面高程演化与推移质通量散度、悬移质交换的 Exner 泥沙质量守恒方程；对应 §1.2 与 §4.3。
- **适用范围与限制**：连续介质、Boussinesq/宽浅假设下的床面物质守恒；本身不含闭合关系，必须与输沙公式、孔隙率、边界通量配套。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §1.2、§4.3。

#### R-11 · Paola & Voller (2005)

- **名称**：A generalized Exner equation for sediment mass balance
- **作者**：C. Paola, V. R. Voller
- **年份**：2005
- **出处**：Journal of Geophysical Research: Earth Surface, 110, F04014
- **DOI / 链接**：https://doi.org/10.1029/2004JF000274
- **支持的公式/方法**：广义 Exner 方程、沉积物孔隙度/压实/源汇项与质量守恒框架；对应 §1.2 的孔隙率 \((1-\lambda)\)、床面通量与源/汇定义，以及 §4.3 的守恒说明。
- **适用范围与限制**：沉积物质量守恒的连续方程框架；“广义”仍依赖闭合与边界条件，不提供单一输沙公式或工程参数。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §1.2、§4.3、§10。

### 3.7 风力侵蚀与风沙输运（Bagnold Aeolian Transport）

#### R-12 · Bagnold (1941)

- **名称**：The Physics of Blown Sand and Desert Dunes
- **作者**：R. A. Bagnold
- **年份**：1941（原版）；本条目链接为 Springer 1971 重印版
- **出处**：Methuen, London（原版）；Springer Netherlands 重印版
- **DOI / 链接**：https://doi.org/10.1007/978-94-009-5682-7 （1971 重印版；Crossref 题录显示作者 R. A. Bagnold）
- **支持的公式/方法**：风沙起动摩阻速度阈值与 Bagnold 型质量通量 \(q=C_B(\rho_a/g)u_*^3\)；对应 §5.1。
- **适用范围与限制**：干旱裸沙地/均匀沙的经典经验理论；系数 \(C_B\)、阈值参数与粒径/湿度/表面粗糙度/撞击跃移相关，不能当普适常数；现代综述见 R-13。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §5.1、§5.2。

#### R-13 · Kok et al. (2012)

- **名称**：The physics of wind-blown sand and dust
- **作者**：Jasper F. Kok, Eric J. R. Parteli, Timothy I. Michaels, Diana Bou Karam
- **年份**：2012
- **出处**：Reports on Progress in Physics, 75(10), 106901
- **DOI / 链接**：https://doi.org/10.1088/0034-4885/75/10/106901
- **支持的公式/方法**：风沙起动/跃移/悬移、饱和输沙长度、Dust 排放与气候反馈的现代综述；用于限定 §5 的物理过程范围与经验公式局限。
- **适用范围与限制**：综述论文；不提供单一“通用工程系数”，使用时仍需针对粒径、湿度、粗糙度、植被/结皮条件标定。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §5.1、§5.2、§5.3。

### 3.8 冰川流变与浅冰近似

#### R-14 · Glen (1955)

- **名称**：The creep of polycrystalline ice
- **作者**：J. W. Glen
- **年份**：1955
- **出处**：Proceedings of the Royal Society A: Mathematical, Physical and Engineering Sciences, 228(1175), 519–538
- **DOI / 链接**：https://doi.org/10.1098/rspa.1955.0066
- **支持的公式/方法**：多晶冰蠕变 Glen 流律 \(\dot\varepsilon \propto A\tau^n\)（实验 \(n\approx3.2\)）；对应 §7.1 的流律参数与指数定义。
- **适用范围与限制**：实验室冰样压缩蠕变（应力约 1–10 bar）；天然冰川中的温度、晶粒结构、杂质、损伤与压力条件需用有效流率因子 \(A(T)\) 标定，不能当作常温材料常数。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §7.1。

#### R-15 · Rutt, Hagdorn, Hulton & Payne (2009)

- **名称**：The Glimmer community ice sheet model
- **作者**：I. C. Rutt, M. Hagdorn, N. R. J. Hulton, A. J. Payne
- **年份**：2009
- **出处**：Journal of Geophysical Research: Earth Surface, 114, F02004
- **DOI / 链接**：https://doi.org/10.1029/2008JF001015
- **支持的公式/方法**：浅冰近似（SIA）冰厚演化、冰通量与 Glen 流律耦合的社区冰盖模型说明；对应 §7.2 的 SIA 通量公式与 §7.3 的冰质量守恒。
- **适用范围与限制**：大尺度冰盖/冰川慢速变形、浅纵横比近似；不适用于快速冰流、出口冰川末端、崩解和复杂底部水文；参数化需独立验证。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §7.1、§7.2、§7.3。

### 3.9 海岸侵蚀与一线岸线模型（CERC / One-Line）

#### R-16 · USACE / CERC (1984)

- **名称**：Shore Protection Manual, 4th edition
- **作者**：U.S. Army Corps of Engineers, Coastal Engineering Research Center (CERC)
- **年份**：1984
- **出处**：U.S. Army Engineer Waterways Experiment Station, Vicksburg, MS（2 vols.）
- **DOI / 链接**：无 DOI（官方技术手册）；可核验原始手册扫描件：https://www.luk.staff.ugm.ac.id/USACE/USACE-ShoreProtectionManual1.pdf （第三方镜像，用于核对版次/页眉；正式引用按 USACE 1984）
- **支持的公式/方法**：CERC/SPM 沿岸输沙公式与防波堤/丁坝岸线响应分析；对应 §9.1 的 CERC 公式、\(K\) 系数约定与适用范围。
- **适用范围与限制**：沙质海岸、波能驱动沿岸输沙的工程经验公式；经验系数 \(K\) 随波浪数据定义（\(H_{rms}\) vs \(H_s\)）变化，不能用于岩岸、风暴瞬时过程或缺乏波浪观测的工程预测。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §9.1。

#### R-17 · Pelnard-Considère (1956)

- **名称**：Essai de théorie de l'évolution des formes de rivage en plages de sable et de galets
- **作者**：R. Pelnard-Considère
- **年份**：1956
- **出处**：4e Journées de l'Hydraulique, Les Énergies de la Mer, Question III, Rapport 1, pp. 289–298（Paris）
- **DOI / 链接**：无 DOI（1956 年会议论文）；题录与页码经后续同行评议文献交叉引用核对（另见 R-18 与 `STAGE28_ALGORITHMS.md` §9.2）
- **支持的公式/方法**：一线岸线模型（one-line model）的连续方程与小角度线性扩散近似；对应 §9.2 的岸线连续性方程。
- **适用范围与限制**：岸线走向平缓、海滩剖面形状近似不变、波向小角度变化、沿岸输沙由单一主波向控制的长期岸线演化；不适用于强风暴、跨岸沙坝、海平面快速变化或复杂海岸工程。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §9.2。

#### R-18 · Larson, Hanson & Kraus (1997)

- **名称**：Analytical solutions of one-line model for shoreline change near coastal structures
- **作者**：Magnus Larson, Hans Hanson, Nicholas C. Kraus
- **年份**：1997
- **出处**：Journal of Waterway, Port, Coastal, and Ocean Engineering, 123(4), 180–191
- **DOI / 链接**：https://doi.org/10.1061/(ASCE)0733-950X(1997)123:4(180)
- **支持的公式/方法**：一线模型解析解与丁坝/结构附近岸线响应；对应 §9.2 的边界条件、扩散系数与验证算例方向。
- **适用范围与限制**：理想化岸线与结构、线性化输沙关系；真实海岸需实测波浪/地形与数值模型，不能把解析解当工程岸线预测。
- **对应算法章节**：`STAGE28_ALGORITHMS.md` §9.2、§9.3。

## 4. 核验记录与未决边界

- **已核验**：R-01、R-02、R-03、R-05、R-06、R-07、R-09、R-11、R-12、R-13、R-14、R-15、R-18 的 DOI 经 Crossref/出版商元数据核对；R-04、R-05 的 USGS 官方页面与 DOI 已核对；R-16 原手册扫描件与 R-17 题录经公开文献交叉核对。
- **无 DOI 的历史文献**：R-08（Meyer-Peter & Müller 1948）、R-10（Exner 1925）、R-16（USACE 1984）、R-17（Pelnard-Considère 1956）——不伪造 DOI，后续课程若需精确页码/公式原文，应通过图书馆或出版商原始扫描件补齐阅读记录。
- **未决问题**：尚未逐篇精读全部原始论文、未完成公式符号一致性审计（不同作者对 \(q_b\)、\(D_c\)、\(S_c\)、\(K\) 的定义可能不同）；R-12 的 1971 重印版 DOI 对应 Springer 版本而非 1941 原版；这些均记录为后续课程学习与参数台账（GAP-198）任务，不声称本阶段已经完成物理验证。
- **引用关联**：`STAGE28_ALGORITHMS.md` 每个算法章节均以 `R-xx` 引用本文件；`STAGE28_CURRICULUM.md` 的 ERO-01～07 以此作为必读参考资料入口；`tests/check_stage28_docs.mjs` 仅检查引用结构/必备条目是否存在，不验证科学正确性。