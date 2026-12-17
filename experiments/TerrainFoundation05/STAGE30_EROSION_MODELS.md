# STAGE 30 研究报告：侵蚀模型与公式体系研究（ERO-02 / TASK-03）

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 真实性等级：**R0_RESEARCH**（公式/模型文献整理；本阶段无任何求解器、无参数标定、无物理验证）
> 核验日期：2026-12-17（Asia/Shanghai）
> 公式来源：`STAGE30_REFERENCES.md`（`R-30-xx` 学术、`O-30-xx` 官方）；继承并核对 `experiments/TerrainFoundation03/STAGE28_ALGORITHMS.md`（Stage 28 独立审核修正版）与 `STAGE28_REFERENCES.md`

## 0. 核心原则

1. **不得将经验公式描述为完整物理模型**。USLE/RUSLE、Stream Power Law、MPM 都是经验/半经验关系，参数需标定，有明确适用域。
2. **守恒方程 ≠ 已验证模型**。水量连续、泥沙质量、Exner 是物理约束骨架；若闭合关系、参数、时间步、边界未验证，整体仍只能算教学/经验模型。
3. **模型对照表必须明确三类**：经验模型、过程模型、几何近似。
4. 本文件只做**文献与公式体系整理**，所有公式标注来源，不编写求解器代码。

---

## 1. 模型对照总表

| 模型 | 类型 | 尺度 | 核心方程 | 是否能质量守恒 | 本阶段状态 |
|---|---|---|---|---|---|
| USLE / RUSLE | 经验（坡面土壤流失） | 坡面、年尺度 | \(A=R K L S C P\) | 否（经验乘积，无守恒结构） | 仅研究 |
| Stream Power Law | 经验/半经验（河道下切） | 基岩河道、10⁴–10⁶ 年 | \(E=K A^m S^n\) | 否（下切率关系，无泥沙守恒） | 仅研究 |
| 浅水/虚拟管道水力侵蚀 | 过程近似（守恒骨架+经验闭合） | 坡面/河段、事件—年 | 连续方程 + 动量方程 + Manning 阻力闭合 | 水量可守恒；泥沙需 Exner | 仅研究（图形学对照见 R-30-04） |
| Shields 起动判据 | 经验判据 | 颗粒/河床 | \(\theta=\tau/[(\rho_s-\rho_w)gD]\) | 否（判据） | 仅研究 |
| Meyer-Peter–Müller (MPM) | 经验（推移质输沙率） | 粗砂砾河床、稳态均匀流 | \(q_b^*=8(\theta-\theta_c)_+^{3/2}\) | 否（输沙率关系，需配 Exner） | 仅研究 |
| Exner 方程 | 过程（泥沙质量守恒） | 连续介质、需闭合 | \((1-\lambda)\partial z_b/\partial t=-\nabla\cdot\mathbf q_b+D_v-E_v\) | 是（本身即守恒方程） | 仅研究 |
| Landlab StreamPowerEroder | 经验模型实现（SPL） | 网格河道、长期 | \(E=K A^m S^n - sp_{crit}\) | 否（纯下切，无输沙） | 源码核对，未运行 |
| CHILD / Badlands / CAESAR-Lisflood | 过程/混合 LEM | 流域、10⁰–10⁶ 年 | 多过程耦合 | 部分（各自账本，需核查） | 文档调研，未运行 |

---

## 2. 经验型坡面侵蚀模型：USLE / RUSLE

### 2.1 方程

\[
A = R\,K\,L\,S\,C\,P
\]

| 因子 | 含义 | 单位 | 说明 |
|---|---|---|---|
| \(A\) | 年均土壤流失量 | Mg·ha⁻¹·yr⁻¹ | 预测目标，**不是单次洪水侵蚀量** |
| \(R\) | 降雨与径流侵蚀力 | MJ·mm·ha⁻¹·h⁻¹·yr⁻¹ | 由降雨资料计算 |
| \(K\) | 土壤可蚀性 | t·ha·h·ha⁻¹·MJ⁻¹·mm⁻¹ | 由土壤性质查表/计算 |
| \(L\) | 坡长因子 | — | 坡长越长流失越大 |
| \(S\) | 坡度因子 | — | 坡度越陡流失越大 |
| \(C\) | 覆盖与管理因子 | — | 植被/土地利用 |
| \(P\) | 水土保持措施因子 | — | 梯田/等高耕作等 |

来源：Renard, Foster, Weesies, McCool & Yoder (1997), USDA Agricultural Handbook No. 703（R-30-11）；USLE 原始为 Wischmeier & Smith（R-30-10）。ScienceDirect Topics 明确 RUSLE 预测 "annual soil loss by sheet and rill water erosion" 为各因子乘积（O-30-09）。

### 2.2 适用性与限制

- **适用**：坡面面蚀（sheet and rill erosion）的**年均**估算，农业/水土保持规划。
- **不适用**：
  - 单次暴雨/动画帧级侵蚀（它是年尺度统计模型）；
  - 沟蚀、河道下切、侧蚀（不含这些过程）；
  - 泥沙输运/沉积/质量守恒（无守恒结构，各因子相乘）；
  - 直接套用到 Stage 27 Mount Rainier 山地陡坡（因子标定数据来自缓坡农田）。
- **本阶段处理**：只研究，不实现，不把 \(A\) 当体积侵蚀量或动画高度变化量。

---

## 3. 河床剪切应力与 Shields 起动判据

### 3.1 剪切应力

床面剪切应力（宽浅均匀流近似）：

\[
\tau_b = \rho_w\, g\, R_h\, S \approx \rho_w\, g\, h\, S
\]

其中 \(\rho_w\) 水密度（kg/m³）、\(g\) 重力加速度（m/s²）、\(R_h\) 水力半径（宽浅流近似为水深 \(h\)，m）、\(S\) 能坡（近似床面坡度）。单位 Pa（N/m²）。

### 3.2 Shields 参数与起动

无量纲 Shields 参数：

\[
\theta = \frac{\tau_b}{(\rho_s-\rho_w)\, g\, D}
\]

其中 \(\rho_s\) 颗粒密度、\(D\) 粒径（m）。当 \(\theta > \theta_c\)（临界 Shields 数，约 0.03–0.06，随雷诺数与粒径变化）时颗粒开始运动。

- **类型**：经验判据（基于大量水槽试验的 Shields 曲线）。
- **适用**：均匀非黏性颗粒的起动判断。
- **限制**：对黏性泥沙、非均匀级配、紊乱流动需修正；\(\theta_c\) 不是常数。
- **来源**：Shields (1936)（R-30-12）；现代综述见 e.g. Soulsby (1997)（R-30-13，待全文核对）。

---

## 4. 河流功率指标与 Stream Power Law（SPL）

### 4.1 三个功率指标：总河流功率、单位河宽功率、单位床面面积功率（TASK-08 修正，含量纲核对）

**修正前的问题**：旧文使用 \(\omega=\rho gQS\) 却把单位写成 W/m 或 W/m²，且把 \(\omega\) 与总流量 \(Q\) 的公式混用。**量纲核对（重要更正）**：

- \(\rho_w g Q S\)：\(\mathrm{kg/m^3 \times m/s^2 \times m^3/s} = \mathrm{kg\cdot m/s^3} = \mathbf{W/m}\)（**单位河长功率**），**不是 W**；
- \(\rho_w g q S\)：\(\mathrm{kg/m^3 \times m/s^2 \times m^2/s} = \mathrm{kg/s^3} = \mathbf{W/m^2}\)（**单位河宽功率**），**不是 W/m**；
- \(\tau_b V\)：\(\mathrm{kg/(m\cdot s^2) \times m/s} = \mathrm{kg/s^3} = \mathbf{W/m^2}\)（**单位床面面积功率**）。

因此，若要用 **W** 表示“总河流功率”，必须对河段长度积分：\(\Omega_{\mathrm{total}} = \rho_w g Q \Delta h = \rho_w g Q S L\)（\(\Delta h = S L\) 为河段落差，m；\(L\) 为河段长度，m）。任务书把 \(\rho_w gQS\) 的单位写为 W、把 \(\Omega/B\) 写为 W/m，经 SI 量纲核算应分别为 **W/m** 与 **W/m²**；本文按正确 SI 量纲给出，并同时列出整段总功率（W）。**不允许混用 \(\Omega\)、\(\Omega/B\) 与 \(\omega\)**。

| 指标 | 符号与定义 | 变量口径 | SI 单位 | 量纲核算与说明 |
|---|---|---|---|---|
| **总河流功率（整段河长 \(L\)）** | \(\Omega_{\mathrm{total}} = \rho_w g Q \Delta h = \rho_w g Q S L\) | \(Q\)：总流量，m³/s；\(S\)：能量坡降/河床坡度（均匀流近似下相等），无量纲；\(\Delta h = SL\)：河段落差，m；\(L\)：河段长度，m；\(\rho_w\)：水密度，kg/m³；\(g\)：重力加速度，m/s² | **W** | \(\mathrm{kg/m^3 \times m/s^2 \times m^3/s \times m} = \mathrm{kg\cdot m^2/s^3} = W\)；**必须乘河段长度 \(L\)（或用水头差 \(\Delta h\)）**，不能直接用 \(\rho_w g Q S\) 当 W |
| **单位河长功率**（文献常称 total stream power） | \(\Omega = \rho_w g Q S\) | \(Q\)：总流量，m³/s；\(S\)：能量坡降/河床坡度（均匀流近似），无量纲 | **W/m** | \(\mathrm{kg/m^3 \times m/s^2 \times m^3/s} = \mathrm{kg\cdot m/s^3} = W/m\)；每单位河长的功率 |
| **单位河宽功率**（specific stream power） | \(\Omega/B = \rho_w g q S\) | \(B\)：河道宽度，m（须声明水面宽/湿周宽，沿程/断面一致）；\(q=Q/B\)：单位宽流量，m²/s | **W/m²** | \(\mathrm{kg/m^3 \times m/s^2 \times m^2/s} = \mathrm{kg/s^3} = W/m^2\)；宽浅矩形均匀流下等于 \(\omega\) |
| **单位床面面积功率** | \(\omega = \tau_b V\) | \(\tau_b\)：床面剪切应力，Pa（N/m² = kg/(m·s²)）；\(V\)：相应代表性流速，m/s（须声明断面平均/深度平均/局地） | **W/m²** | \(\mathrm{kg/(m\cdot s^2) \times m/s} = \mathrm{kg/s^3} = W/m^2\)；常用于与单位面积侵蚀率/挟沙力联系 |

**床面剪切应力与代表性流速的取值口径**：

- \(\tau_b\)：宽浅均匀流近似下 \(\tau_b = \rho_w g R_h S_f \approx \rho_w g h S_f\)（\(R_h\) 水力半径，m；\(h\) 水深，m；\(S_f\) 能量坡降，无量纲；见 §3.1）；非均匀流/弯道中应用局地床面剪切应力（需模型或实测），不能用断面平均值代替。
- \(V\)：单位床面面积功率中的 \(V\) 必须与 \(\tau_b\) 的空间口径匹配——若 \(\tau_b\) 为断面平均值，则 \(V\) 取断面平均流速；若 \(\tau_b\) 为局地值，则 \(V\) 取同位置的代表性流速（如深度平均流速）；**不得用断面平均流速与局地剪切应力混搭而不声明**。

**各指标之间的换算条件**（仅在明确假设下成立）：

1. 假设河道为**棱柱形宽浅矩形断面**、**恒定均匀流**（\(S_f \approx S_0 \approx S\)）、宽度 \(B\) 沿程不变、断面上流速均匀分布、\(q=Vh\)、\(\tau_b = \rho_w g h S\)，则：
   \[
   \omega = \tau_b V = \rho_w g h S V = \rho_w g q S = \frac{\Omega}{B}\quad(\text{均为 } W/m^2)
   \]
   即单位河宽功率与单位床面面积功率在数值上相等（因宽浅矩形断面单位河长床面面积 = \(B\times 1\)）。
2. 更一般地（宽度 \(B\) 定义一致、\(V\) 取断面平均且与 \(\tau_b\) 口径匹配）：
   \[
   \Omega = \rho_w g Q S = \left(\rho_w g q S\right) B = \frac{\Omega}{B}\cdot B\quad(W/m),\qquad \Omega_{\mathrm{total}} = \Omega\cdot L\quad(W)
   \]
   但若断面非矩形、宽度沿程变化、流速/剪切应力空间不均匀、或存在回水/非均匀流，上述换算需引入形状系数、局地积分或不再成立。
3. 若 \(S\) 用河床坡度 \(S_0\) 代替能量坡降 \(S_f\)，仅在均匀流近似下可接受；非均匀流/回水/急变流中不能直接替代。

**重要结论**：**Stream Power 是功率指标（W、W/m、W/m²），不是侵蚀速率（m/s 或 m/yr）**。Stream Power Law \(E=K A^m S^n\) 是经验/半经验下切关系（§4.2），其与功率指标的联系是概念性/量纲推导性的（常假设单位面积侵蚀率与单位床面面积功率成比例，并以 \(A^m S^n\) 作为功率的汇水面积—坡度代理），必须经参数 \(K,m,n\) 标定并有适用条件；**不得把 \(\Omega_{\mathrm{total}}\)、\(\Omega\)、\(\Omega/B\) 或 \(\omega\) 直接当作侵蚀速率**。

来源：Whipple & Tucker (1999)（R-30-07）讨论 stream power 与 river incision；Shields 剪切应力见 R-30-12；水力学量纲与明渠流定义见 S-30-02；Manning 关系见 §7。

### 4.2 Stream Power Law 方程

\[
E = K\,A^m\,S^n
\]

| 符号 | 含义 | 单位 | 说明 |
|---|---|---|---|
| \(E\) | 河床下切速率 | m/yr（依 K 而定） | 垂向下切率，**不是功率指标** |
| \(K\) | 侵蚀系数 | 依 m,n 而定 | 含岩性、气候、植被等，强经验性 |
| \(A\) | 上游汇水面积 | m² | Stage 29 可提供几何汇水面积 |
| \(S\) | 河道坡度 | — | 由高程梯度求 |
| \(m,n\) | 经验指数 | — | 常见 m≈0.3–0.5, n≈1（依情形） |

来源：Whipple & Tucker (1999)（R-30-07，DOI 10.1029/1999JB900120，Stage 28 R-07 已 Crossref 核验）；Landlab `StreamPowerEroder` 源码实现为 \(E = K A^m S^n - sp_{crit}\)，且 \(E<0\) 时取 0，支持单位河宽形式 \(E=KA^mS^n/W\)（O-30-02，源码核对 2026-12-17）。

### 4.3 Landlab 对 m、n 的处理（源码核对）

Landlab `StreamPowerEroder` 支持 `sp_type` 参数：`set_mn`（直接用给定 m,n）、`Total`（m=ac, n=a）、`Unit`（m=ac(1-b), n=a）、`Shear_stress`（m=2ac(1-b)/3, n=2a/3），其中 a 为侵蚀过程项指数、b 为流量—河宽水力几何指数、c 为面积—流量水文指数，遵循 Whipple & Tucker 推导。含阈值 `threshold_sp`（`sp_crit`）。**注意**：该组件 docstring 未出现 "detachment-limited" 或 sediment flux/transport limit 表述——它是纯下切关系，**不含泥沙输运/沉积**（O-30-02）。

### 4.4 适用性与限制

- **适用**：基岩河道长期（10⁴–10⁶ 年）纵剖面演化、稳态 \(S\propto A^{-\theta}\)、基准面/构造响应。
- **不适用**：单次洪水、侧蚀/曲流、泥沙供给限制、冲积河道沉积。
- **强制标注**：\(K,m,n\) 为经验标定参数；Stage 29 的汇水面积是几何量，代入 SPL 只是"潜在下切率代理"，未经标定不是真实侵蚀率；Stream Power 是功率指标，不是侵蚀速率。

---

## 5. 泥沙输运：Meyer-Peter–Müller 与 Wong & Parker 修正

### 5.1 MPM 方程

无量纲推移质输沙率（常用教材形式）：

\[
q_b^* = 8\,(\theta-\theta_c)_+^{3/2}
\]

其中 \(q_b^* = q_b / \sqrt{(s-1)gD^3}\)（\(s=\rho_s/\rho_w\)），\((\cdot)_+\) 表示负值取 0，\(\theta_c\approx0.047\)。

来源：Meyer-Peter & Müller (1948)（R-30-08，无 DOI 的 1948 会议论文，经 R-30-09 交叉核对）。

### 5.2 Wong & Parker (2006) 修正

\[
q_b^* = 3.97\,(\theta-0.0495)_+^{3/2}
\]

来源：Wong & Parker (2006), J. Hydraulic Engineering, 132(11)（R-30-09，DOI 已核验）。

**关键结论**：两组系数（8/0.047 vs 3.97/0.0495）不可混用，必须记录所用版本与临界 Shields 数（Stage 28 独立审核已明确此点）。

### 5.3 适用性

- **适用**：均匀粗砂/砾石河床、稳态均匀流的推移质。
- **不适用**：悬移质为主、黏性泥沙、非均匀级配、非恒定流；外推需重新标定。
- MPM 给出**输沙率**，本身不是床面演化；必须与 Exner 方程联立才能更新高程。

---

## 6. 床面演化与泥沙质量守恒：Exner 方程

### 6.1 方程（继承 Stage 28 审核口径）

\[
(1-\lambda)\frac{\partial z_b}{\partial t}
= -\nabla\cdot\mathbf q_b + D_v - E_v
\]

| 符号 | 含义 | 单位 | 口径 |
|---|---|---|---|
| \(\lambda\) | 床面沉积物孔隙率 | — | 固相体积分数 \(=1-\lambda\) |
| \(z_b\) | 床面高程 | m | — |
| \(\mathbf q_b\) | 单宽推移质体积输沙率 | m²/s | **按固体体积计（不含孔隙）** |
| \(D_v,E_v\) | 悬移质沉积/侵蚀通量 | m/s | **按固体颗粒体积计（不含孔隙）** |

来源：Exner (1925)（R-30-14）；广义形式 Paola & Voller (2005)（R-30-15，DOI 10.1029/2004JF000274）。

### 6.2 口径一致性（关键，继承 Stage 29 账本）

- 左边 \((1-\lambda)\partial z_b/\partial t\) 是**固体体积**变化率。
- 因此 \(\mathbf q_b\)、\(D_v\)、\(E_v\) 必须统一按**固体体积**计；若改用含孔隙的整体沉积物体积，必须同步乘 \((1-\lambda)\) 换算。
- Stage 29 `massLedger()` 提供换算：\(\rho_b=\rho_s(1-\lambda)\)，\(V_s=(1-\lambda)\Delta V\)，\(m_b=\rho_b\Delta V=\rho_s V_s\)。**不得把高度场变化量 \(\Delta V\) 直接当固体输沙量**（这正是用户强调的边界）。
- 一维退化为 \((1-\lambda)\partial z_b/\partial t=-\partial q_b/\partial x\)；与悬移质方程联立时 \(E_v-D_v\) 与源汇相消。
- **边界通量必须进入全局账本**，否则局部方程"看起来守恒"但整体不守恒。

### 6.3 类型

Exner 方程本身是**物理质量守恒方程**，但闭合（\(\mathbf q_b\) 用 MPM/其他关系）与参数仍为经验。整体实现需在后续阶段做量纲、守恒、时间步收敛测试后才能升级等级。

---

## 7. 水流动力学模型（水深、流速、剪切应力；Manning 经典公式与阻力闭合的区分，TASK-09）

- **Manning 关系**（SI 单位制）：

  \[
  V = \frac{1}{n}\,R^{2/3}\,S_f^{1/2}
  \]

  | 符号 | 含义 | SI 单位 |
  |---|---|---|
  | \(V\) | 断面平均流速 | m/s |
  | \(n\) | Manning 糙率系数 | **s·m⁻¹ᐟ³**（s/m^(1/3)，**不是无量纲**） |
  | \(R\) | 水力半径（= 过水断面面积 / 湿周） | m |
  | \(S_f\) | 能量坡降（沿程能量损失的水头梯度，**不是地形坡度/河床坡度**；仅均匀流近似下 \(S_f\approx S_0\)） | 无量纲（m/m） |

  单宽流量 \(q=V\,h\)（m²/s）。必须区分两种用法（详见 `STAGE30_RUNOFF_RESEARCH.md` §3.2）：
  - **A. 经典关系（恒定均匀明渠流）**：\(V=(1/n)R^{2/3}S_f^{1/2}\) 作为断面平均流速的代数式，适用于恒定、均匀、明渠充分粗糙紊流的断面平均近似，均匀流下可用河床坡度 \(S_0\) 近似 \(S_f\)；\(n\) 为经验参数需标定。此代数式**不能单独用于非恒定水流计算**，也不适用于急变流、水跃、回水/壅水、惯性主导洪水波等情形；**不得**把 Manning 关系当作任意地形条件下均可直接使用的通用水流求解器。
  - **B. 非恒定浅水模型中的阻力闭合**：在浅水/Saint Venant 类模型中，Manning 关系以摩阻坡降（如 \(S_f=n^2 V|V|/R^{4/3}\)，二维宽浅形式 \(S_{f,x}=n^2u\sqrt{u^2+v^2}/h^{4/3}\)）形式进入动量方程，与连续方程、动量方程、初始/边界条件联用求解 \(h,\mathbf{v}\) 的时间演化；这是水动力学建模的常见做法（GRASS `r.sim.water`、Landlab `OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow`），但其物理假设由所采用的浅水/惯性/运动波近似决定，需参数标定与验证。
  - **避免两种绝对化表述**：既不能写"Manning 公式只能用于恒定均匀流，因此不能用于非恒定浅水模型"（阻力闭合用法不受此限）；也不能写"Manning 公式可以直接求解所有非恒定水流"（它只是局部代数闭合，不能单独构成非恒定求解器）。三种 Landlab 组件的阻力参数与方程不同，见 `STAGE30_RUNOFF_RESEARCH.md` §3.2.3 与 §5.1–5.3（R-30-03、S-30-02、O-30-10）。
- **GRASS GIS `r.sim.water`**：用二元 Saint Venant 方程 + 连续方程，Manning 关系闭合，Green's function Monte Carlo 路径采样求解，输出水深（m）与流量（m³/s），含扩散项处理 DEM 小洼地/坡度突变（O-30-01，官方文档核对 2026-12-17）。这是"带物理过程的坡面流"的可核验范例，与 Stage 29 D8 几何汇流本质不同。
- **Landlab 坡面流组件**：`OverlandFlow`（de Almeida 2012 浅水近似）、`OverlandFlowBates`（Bates 2010 惯性近似）、`KinwaveImplicitOverlandFlow`（隐式运动波）与 `StreamPowerEroder`（侵蚀过程，非水流）的区分与详细研究见 `STAGE30_RUNOFF_RESEARCH.md` §5、`STAGE30_TOOLS_RESEARCH.md` §2A。

---

## 8. 河床侵蚀 vs 河岸侵蚀模型差异

| 维度 | 河床侵蚀（bed incision） | 河岸侵蚀（bank erosion） |
|---|---|---|
| 常用模型 | SPL（基岩）、Exner+MPM（冲积） | 近岸剪切应力/流速 + 岸坡稳定判据 |
| 主控量 | 整段总河流功率 \(\Omega_{\mathrm{total}}=\rho_w g Q S L\)（W）、单位河长功率 \(\Omega=\rho_w g Q S\)（W/m）、单位河宽功率 \(\Omega/B=\rho_w g q S\)（W/m²）、单位床面面积功率 \(\omega=\tau_b V\)（W/m²）——均为功率指标，非侵蚀率；床面剪切应力 \(\tau_b\)（Pa） | 弯道横向环流、岸壁抗蚀性、孔隙水压 |
| 守恒表达 | Exner（床面固体体积） | 需额外的岸壁物质质量账本 |
| 高度场表达 | 直接降低高程 | 需平面迁移/网格变形，单一高程场不足 |
| ERO-02 状态 | 公式整理（SPL/Exner） | 机制整理，未找统一成熟公式（见 TASK-02 §3） |

---

## 9. 数值地形演化与高度场更新方法

- **显式更新**：\(z_b^{t+\Delta t}=z_b^t - (E-D)\Delta t/(1-\lambda)\)。时间步受 CFL/稳定性限制。
- **隐式更新**：Landlab `StreamPowerEroder` 用隐式/Brent 求解器，允许更长稳定时间步（但 docstring 仍警告过长步长会数值不稳定，O-30-02）。
- **非等距网格**：坡度、面积、体积必须用实际 \(dx,dy\) 与节点控制面积（Stage 29 口径），不能用平均格距。
- **高度场更新的根本局限**：单一高度场只能表达单值地形 \(z(x,y)\)，不能表达悬空岸壁、洞穴、河曲凹岸倒悬——这是所有栅格 LEM 的共同限制，需在动画表达中标注。

---

## 10. 参数获取、尺度与边界条件

| 模型 | 参数获取 | 时间尺度 | 空间尺度 | 边界条件 |
|---|---|---|---|---|
| USLE/RUSLE | 降雨/土壤/土地利用查表 | 年 | 坡面（m–km²） | 不适用（统计模型） |
| SPL | 实测侵蚀率/反演标定 | 10⁴–10⁶ 年 | 河道（m–km） | 上游汇水、基准面 |
| MPM | 水槽试验/粒径分析 | 稳态 | 河段（m–km） | 入流输沙、粒径 |
| Exner | 孔隙率/输沙闭合 | 依闭合而定 | 连续介质 | 边界通量必须入账 |
| 浅水模型 | 降雨、糙率、地形 | 秒—事件 | 坡面/河段 | 水深/流量边界 |

**数值稳定性**：所有时间演化模型都有步长约束；动画的"时间加速"必须标注真实模拟时长与帧时长映射，不得用单一参数跨尺度套用。

---

## 11. 泥沙供应限制与河床材料/植被/岩性

- **供应限制（supply-limited）**：水流挟沙力大于上游来沙时，侵蚀受可供泥沙量限制（"tools"效应）；来沙过多时覆盖河床抑制下切（"cover"效应）。SPL 纯下切关系不含此项，是其主要缺陷（Sklar & Dietrich 2004，R-30-06）。
- **河床材料/岩性**：通过 \(K\)、\(\theta_c\)、粒径 \(D\) 体现，需按空间分布给定。
- **植被**：影响糙率、入渗、河岸抗蚀性；USLE 的 \(C\) 因子、SPL 的 \(K\) 隐含其影响。
- **本阶段**：只记录这些因素的模型接口需求，不实现参数场。

---

## 12. 本阶段不能证明的内容

1. 未实现任何侵蚀/输沙/床面演化求解器。
2. 未做参数标定、量纲一致性测试、守恒测试、时间步收敛测试。
3. Landlab `StreamPowerEroder` 仅源码 docstring 核对，未实际运行；其余 LEM 仅官方资料调研。
4. 未计算任何真实侵蚀量或泥沙量。

真实性等级保持 **R0_RESEARCH**。经验模型（SPL/MPM/RUSLE）即使未来实现，也应按 Stage 28 定义标为 **P2_EMPIRICAL_PROCESS**，不得因完成研究而升级。
