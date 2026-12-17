# STAGE 30 研究报告：水流与坡面径流的形成机制（ERO-02 / TASK-01）

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 真实性等级：**R0_RESEARCH**（文献与机制整理；本阶段无核心侵蚀求解器、无物理验证、无正式样片）
> 核验日期：2026-12-17（Asia/Shanghai）
> 关联文档：`STAGE30_RIVER_GEOMORPHOLOGY.md`、`STAGE30_EROSION_MODELS.md`、`STAGE30_REFERENCES.md`

## 0. 本文件的边界声明

1. 本文件研究的是**雨水落到地形上如何形成坡面径流**的真实物理过程，属于科学机制整理。
2. **Stage 29 的 D8 汇流累积不是水流流量**。Stage 29 的 `flowAccumulation()` 输出的是"上游贡献面积"（`contributingArea_m2`，节点控制面积口径），它是几何地形量，不具备水深、流速、流量（m³/s）的物理意义。本文件严格区分二者。
3. 本阶段**不实现**任何降雨—入渗—产流求解器，也不把文献公式写成"本项目已验证能力"。
4. 公式与参数均标注来源（见 `STAGE30_REFERENCES.md`）；定性规律、经验关系、物理方程三类严格区分。
5. **单位约定**：本文件统一采用 SI 单位（长度 m、时间 s、质量 kg），降雨/入渗等水文通量在需要时同时给出 mm/h 以对应工程惯例；所有公式均标注变量单位与量纲。

---

## 1. 降雨—入渗—地表径流的水量平衡

### 1.1 基本水量平衡：地表控制体、土壤控制体与合并控制体（TASK-07 修正）

落到地表的降雨并非全部变为径流。水量平衡必须先明确**控制体边界**：**入渗是地表水进入土壤的内部转移通量**，当控制体同时包含地表水与土壤水时，入渗不能再次作为整个控制体的外部损失。

> **修正前的问题**：旧式 \(P = I + Et + Rs + \Delta S\) 一方面把含土壤水的控制体与"入渗作为外部损失"混用，导致入渗被重复计入；另一方面把速率项与累计深度项直接相加，存在量纲混用。以下拆分为 **A 地表控制体**、**B 土壤控制体**、**C 合并控制体**，并分别给出速率形式与累计形式。

#### 1.1.1 A 地表控制体（surface control volume）

**边界定义**：单位水平面积（1 m² 投影面积）；上边界为地表—大气界面，下边界为地表—土壤界面，侧边界为垂直断面。控制体内含**地表水层（overland flow）与地表洼蓄（depression storage）**。

**速率形式**（简化：无侧向地表入流、无凝结/升华等其他项）：

\[
P = I + ET_{\mathrm{surface}} + R_s + \frac{dS_{\mathrm{surface}}}{dt}
\]

| 符号 | 含义 | 对地表控制体的角色 | 速率形式单位 | 累计形式单位 |
|---|---|---|---|---|
| \(P\) | 总降雨强度 / 累计降雨量 | 上边界输入 | mm/h（m/s） | mm（m） |
| \(I\) | 入渗通量（进入土壤） | **下边界出流**（进入土壤控制体） | mm/h（m/s） | mm（m） |
| \(ET_{\mathrm{surface}}\) | 地表蒸发等地表损失 | 上边界输出 | mm/h（m/s） | mm（m） |
| \(R_s\) | 实际地表出流（经洼蓄调蓄与坡面汇流后离开控制体） | 侧边界输出 | mm/h（m/s） | mm（m） |
| \(S_{\mathrm{surface}}\) | 地表水层 + 地表洼蓄储量 | 状态量 | — | mm（m） |
| \(dS_{\mathrm{surface}}/dt\) | 地表储量变化率 | 储量项 | mm/h（m/s） | — |
| \(\Delta S_{\mathrm{surface}}\) | 时段内地表储量变化 \(S_{\mathrm{surface}}(t_1)-S_{\mathrm{surface}}(t_0)\) | 储量项 | — | mm（m） |
| \(R_{\mathrm{in,surface}}\) | 侧向地表入流（一般形式补充项） | 侧边界输入 | mm/h（m/s） | mm（m） |

**一般形式**（存在侧向地表入流时必须补入）：

\[
P + R_{\mathrm{in,surface}} = I + ET_{\mathrm{surface}} + R_s + \frac{dS_{\mathrm{surface}}}{dt}
\]

**时间区间 \([t_0,t_1]\) 累计形式**（简化形式，各项均为累计深度 mm 或 m）：

\[
P_{\mathrm{cum}} = I_{\mathrm{cum}} + ET_{\mathrm{surface,cum}} + R_{s,\mathrm{cum}} + \Delta S_{\mathrm{surface}}
\]

**适用边界条件与忽略项**：

1. 上边界只计降雨 \(P\)（忽略凝结、升华、风吹雪等，若有须补项）；
2. 下边界只计入渗 \(I\)（忽略毛管上升等**外部地下水输入**，若有须在 B 中补 \(G_{\mathrm{in}}\)；忽略壤中流直接出露地表等，若有须补项）；
3. 侧边界只计实际地表出流 \(R_s\)（有上游地表入流时加 \(R_{\mathrm{in,surface}}\)）；
4. 地表水层与洼蓄合并为一个储量 \(S_{\mathrm{surface}}\)，不区分"填洼"与"坡面流带"；
5. \(ET_{\mathrm{surface}}\) 只含地表水蒸发，不含土壤蒸散（土壤蒸散在 B 中）；
6. 忽略降雨击溅、化学/生物过程对水量的影响。

#### 1.1.2 B 土壤控制体（soil control volume）

**边界定义**：上边界为地表—土壤界面；下边界为土壤控制体底界（如根系层底/包气带底/指定深度，须显式声明）；侧边界为垂直断面。控制体内为**土壤储水**。

**速率形式**（简化：\(G_{\mathrm{in}}=0\)，即无外部地下水进入土壤控制体）：

\[
I = ET_{\mathrm{soil}} + D + \frac{dS_{\mathrm{soil}}}{dt}
\]

| 符号 | 含义 | 对土壤控制体的角色 | 速率形式单位 | 累计形式单位 |
|---|---|---|---|---|
| \(I\) | 入渗通量（来自地表控制体，同一界面通量） | **上边界输入** | mm/h（m/s） | mm（m） |
| \(ET_{\mathrm{soil}}\) | 土壤蒸散（含根系吸水/土面蒸发） | 上边界输出 | mm/h（m/s） | mm（m） |
| \(D\) | 离开土壤控制体的输出通量：深层渗漏、**土壤水向地下水补给**、侧向地下水排出（穿过土壤控制体边界离开） | 下边界/侧边界**输出** | mm/h（m/s） | mm（m） |
| \(S_{\mathrm{soil}}\) | 土壤储水量 | 状态量 | — | mm（m） |
| \(dS_{\mathrm{soil}}/dt\) | 土壤储水变化率 | 储量项 | mm/h（m/s） | — |
| \(\Delta S_{\mathrm{soil}}\) | 时段内土壤储水变化 | 储量项 | — | mm（m） |
| \(G_{\mathrm{in}}\) | **外部地下水进入土壤控制体的输入通量**：侧向地下水流入、毛管上升、其他从控制体外进入土壤的地下水通量 | 侧/下边界**输入** | mm/h（m/s） | mm（m） |

**一般形式**（存在侧向地下水流入、毛管上升等**外部输入**进入土壤控制体时必须补入 \(G_{\mathrm{in}}\)）：

\[
I + G_{\mathrm{in}} = ET_{\mathrm{soil}} + D + \frac{dS_{\mathrm{soil}}}{dt}
\]

**时间区间累计形式**（简化形式）：

\[
I_{\mathrm{cum}} = ET_{\mathrm{soil,cum}} + D_{\mathrm{cum}} + \Delta S_{\mathrm{soil}}
\]

> 说明：\(D\) 是**穿过土壤控制体边界的排出项**（深层渗漏、土壤水向地下水补给、侧向地下水排出）。土壤层之间的再分配、地表—土壤之间的入渗属于控制体内部或界面转移，不得在 B 中当作边界损失重复计入。本文件的 \(D\) 与 `STAGE30_EROSION_MODELS.md` Exner 方程中的悬移质沉积通量 \(D_v\) 不是同一物理量，引用时须带上下文。
>
> **方向约定（TASK-10 校准，禁止歧义）**：\(G_{\mathrm{in}}\) **只**表示**外部地下水进入土壤控制体**的输入（侧向地下水流入、毛管上升、其他从控制体外进入土壤的地下水通量）；\(D\) **只**表示**离开土壤控制体**的输出（深层渗漏、土壤水向地下水补给、侧向地下水排出）。**土壤水向地下水补给是土壤水离开土壤控制体的输出，计入 \(D\)，不是 \(G_{\mathrm{in}}\)**；**毛管上升是从控制体外进入土壤控制体的输入，计入 \(G_{\mathrm{in}}\)，不是 \(D\)**。不再使用方向不明确的"地下水补给"作为 \(G_{\mathrm{in}}\) 的独立解释。

#### 1.1.3 C 合并控制体（地表 + 土壤）

将 A 与 B 相加：入渗 \(I\) 在 A 中是下边界出流、在 B 中是上边界入流，大小相等、方向相反，**作为内部通量抵消**。

**速率形式**（简化形式，A、B 均无侧向/地下水外部输入）：

\[
P = ET_{\mathrm{surface}} + ET_{\mathrm{soil}} + R_s + D + \frac{d(S_{\mathrm{surface}} + S_{\mathrm{soil}})}{dt}
\]

即：

\[
P = ET_{\mathrm{total}} + R_s + D + \frac{d(S_{\mathrm{surface}} + S_{\mathrm{soil}})}{dt},\qquad ET_{\mathrm{total}} = ET_{\mathrm{surface}} + ET_{\mathrm{soil}}
\]

**一般形式**（含侧向地表入流与地下水输入）：

\[
P + R_{\mathrm{in,surface}} + G_{\mathrm{in}} = ET_{\mathrm{total}} + R_s + D + \frac{d(S_{\mathrm{surface}} + S_{\mathrm{soil}})}{dt}
\]

**时间区间累计形式**（简化形式）：

\[
P_{\mathrm{cum}} = ET_{\mathrm{total,cum}} + R_{s,\mathrm{cum}} + D_{\mathrm{cum}} + \Delta(S_{\mathrm{surface}} + S_{\mathrm{soil}})
\]

**关键**：合并式中 \(D\) 必须代表**穿过合并控制体边界**的地下水排出或深层渗漏；不能把地表—土壤之间的入渗 \(I\) 或土壤层内部转移再次计入。合并控制体的边界为：上边界（降雨/地表蒸发）、侧边界（地表出流 \(R_s\)）、下/侧边界（地下水排出/深层渗漏 \(D\)）。

**变量定义与单位表（控制体拆分后）**：各变量的速率形式单位与累计形式单位分别见 §1.1.1、§1.1.2 的表格；速率项（L·T⁻¹，如 mm/h）与累计项（L，如 mm）不得混写。

#### 1.1.4 关键概念区分（TASK-07 修正）

- **总降雨强度 \(P\)**：落到地表的上边界输入通量，是产流的总输入。
- **入渗速率 \(I\)**：穿过地表—土壤界面的通量。对地表控制体是**边界出流**，对土壤控制体是**边界入流**，对合并控制体是**内部通量（抵消）**。
- **降雨盈余 \(R_e\)**：\(R_e = P - I\)，是**地表控制体在扣除入渗后的净输入（源项）**。其适用条件：在地表控制体的速率平衡中忽略 \(ET_{\mathrm{surface}}\) 与 \(dS_{\mathrm{surface}}/dt\)（且无侧向地表入流）时，才有 \(R_e = R_s\)；一般情况下
  \[
  R_s = P - I - ET_{\mathrm{surface}} - \frac{dS_{\mathrm{surface}}}{dt}\;(+R_{\mathrm{in,surface}}),
  \]
  因此 \(R_e\) 是"潜在地表径流源项"，**不得把降雨盈余直接等同实际地表出流 \(R_s\)**。
- **地表洼蓄 \(S_d\)**：被地形洼地/微地形滞留的水，是 \(S_{\mathrm{surface}}\) 的一部分；先填充洼蓄才形成出流。
- **实际地表出流 \(R_s\)**：经坡面汇流、洼蓄调蓄、地表蒸发后**实际**穿过地表控制体侧边界的水通量；需要水流路由/水动力计算才能得到。
- **土壤储水变化 \(\Delta S_{\mathrm{soil}}\)**：土壤含水量的变化，属于土壤控制体储量项。
- **深层渗漏/地下水排出 \(D\)**：穿过土壤控制体（或合并控制体）下/侧边界离开的地下水通量，包含深层渗漏、**土壤水向地下水补给**、侧向地下水排出；与地表出流 \(R_s\) 分属不同边界、不同介质、不同时间尺度，**\(D\) 不进入地表径流**（除非后续以泉/回归流形式再出露，那时需在边界项中显式补入）。注意：**土壤水向地下水补给属于离开土壤控制体的输出（计入 \(D\)），不是 \(G_{\mathrm{in}}\)**；\(G_{\mathrm{in}}\) 只表示外部地下水进入土壤控制体的输入（侧向地下水流入、毛管上升等）。
- **入渗不是合并控制体的外部损失**：这是本文件 TASK-07 修正的核心。

#### 1.1.5 简化假设（必须显式声明）

本文件在定性讨论中若采用简化形式，必须同时声明所忽略的过程。常见简化：

1. 忽略蒸散发（\(ET_{\mathrm{surface}} = ET_{\mathrm{soil}} = 0\)）；
2. 忽略地表洼蓄与地表储水变化（\(S_{\mathrm{surface}}\) 视为常量或 0，\(\Delta S_{\mathrm{surface}}=0\)）；
3. 忽略侧向地表入流与外部地下水输入（\(R_{\mathrm{in,surface}}=0,\;G_{\mathrm{in}}=0\)，即不含侧向地下水流入、毛管上升等进入土壤控制体的通量）；
4. 忽略深层渗漏/地下水排出（\(D=0\)）；
5. 采用稳态假设（\(dS_{\mathrm{surface}}/dt=dS_{\mathrm{soil}}/dt=0\)）；
6. 忽略降雨过程中的土壤水动态（只把入渗视为瞬时界面通量）。

在这些简化下，才可近似写为 \(R_e \approx P - I\)（且 \(R_e\) 只是地表控制体的源项，仍需路由才得到实际出流 \(R_s\)）；只有再同时满足 \(ET_{\mathrm{surface}}=0\)、\(\Delta S_{\mathrm{surface}}=0\)、\(R_{\mathrm{in,surface}}=0\) 时，才有 \(R_e = R_s\)。**任何简化都不得省略声明**，更不得把 \(R_e\) 直接当作流域出口的实际流量。

#### 1.1.6 数值例子：内部入渗通量在合并控制体时抵消（单位核算）

**假设**：单位水平面积 1 m²；均匀、恒定速率；无侧向地表入流与外部地下水输入（\(R_{\mathrm{in,surface}}=G_{\mathrm{in}}=0\)，即不含毛管上升/侧向地下水流入）；各量单位统一为 **mm/h**；取时段 \(\Delta t = 1\ \mathrm{h}\)，则累计深度（mm）在数值上等于速率值（mm/h × 1 h = mm）。

**给定（地表控制体 A）**：\(P = 20\ \mathrm{mm/h}\)，\(I = 8\ \mathrm{mm/h}\)，\(ET_{\mathrm{surface}} = 2\ \mathrm{mm/h}\)，\(R_s = 5\ \mathrm{mm/h}\)，\(dS_{\mathrm{surface}}/dt = 5\ \mathrm{mm/h}\)。

- 校核 A：\(I + ET_{\mathrm{surface}} + R_s + dS_{\mathrm{surface}}/dt = 8 + 2 + 5 + 5 = 20\ \mathrm{mm/h} = P\) ✓
- 累计（1 h）：\(P_{\mathrm{cum}} = 20\ \mathrm{mm}\)，\(I_{\mathrm{cum}} = 8\ \mathrm{mm}\)，\(ET_{\mathrm{surface,cum}} = 2\ \mathrm{mm}\)，\(R_{s,\mathrm{cum}} = 5\ \mathrm{mm}\)，\(\Delta S_{\mathrm{surface}} = 5\ \mathrm{mm}\)；\(8+2+5+5=20\ \mathrm{mm}\) ✓

**给定（土壤控制体 B）**：\(ET_{\mathrm{soil}} = 3\ \mathrm{mm/h}\)，\(D = 2\ \mathrm{mm/h}\)，\(dS_{\mathrm{soil}}/dt = 3\ \mathrm{mm/h}\)。

- 校核 B：\(I = 8\ \mathrm{mm/h}\)，\(ET_{\mathrm{soil}} + D + dS_{\mathrm{soil}}/dt = 3 + 2 + 3 = 8\ \mathrm{mm/h} = I\) ✓
- 累计（1 h）：\(ET_{\mathrm{soil,cum}} = 3\ \mathrm{mm}\)，\(D_{\mathrm{cum}} = 2\ \mathrm{mm}\)，\(\Delta S_{\mathrm{soil}} = 3\ \mathrm{mm}\)；\(3+2+3=8\ \mathrm{mm}=I_{\mathrm{cum}}\) ✓

**合并控制体 C**：

- \(ET_{\mathrm{total}} = ET_{\mathrm{surface}} + ET_{\mathrm{soil}} = 2 + 3 = 5\ \mathrm{mm/h}\)
- 储量变化率：\(dS_{\mathrm{surface}}/dt + dS_{\mathrm{soil}}/dt = 5 + 3 = 8\ \mathrm{mm/h}\)
- 校核 C：\(ET_{\mathrm{total}} + R_s + D + d(S_{\mathrm{surface}}+S_{\mathrm{soil}})/dt = 5 + 5 + 2 + 8 = 20\ \mathrm{mm/h} = P\) ✓
- 累计（1 h）：\(ET_{\mathrm{total,cum}} + R_{s,\mathrm{cum}} + D_{\mathrm{cum}} + \Delta(S_{\mathrm{surface}}+S_{\mathrm{soil}}) = 5 + 5 + 2 + 8 = 20\ \mathrm{mm} = P_{\mathrm{cum}}\) ✓

**抵消验证**：合并式左右两端均不含 \(I\)；\(I=8\ \mathrm{mm/h}\) 在 A 中为出流（−8）、在 B 中为入流（+8），相加抵消。若错误地把 \(I\) 仍作为合并控制体的外部损失，则各项之和为 \(I + ET_{\mathrm{total}} + R_s + D + dS_{\mathrm{total}}/dt = 8 + 5 + 5 + 2 + 8 = 28\ \mathrm{mm/h} \neq P = 20\ \mathrm{mm/h}\)，**多算 8 mm/h，正好等于入渗通量 \(I\)**——这就是重复计入的错误。

**单位核算**：上述所有速率项单位为 mm/h（= \(10^{-3}\ \mathrm{m} / 3600\ \mathrm{s} \approx 2.78\times10^{-7}\ \mathrm{m/s}\)）；对 1 m² 单位面积，\(1\ \mathrm{mm/h} = 1\ \mathrm{L/h} = 10^{-3}\ \mathrm{m^3/h}\)。累计项单位为 mm（1 mm 深度 × 1 m² = \(10^{-3}\ \mathrm{m^3}\)）。**速率与累计量不得相加。**

**与 \(R_e\) 的关系验证**：\(R_e = P - I = 20 - 8 = 12\ \mathrm{mm/h}\)，而实际地表出流 \(R_s = 5\ \mathrm{mm/h}\)，差值 \(7\ \mathrm{mm/h} = ET_{\mathrm{surface}}(2) + dS_{\mathrm{surface}}/dt(5)\)。可见 **\(R_e \neq R_s\)**：降雨盈余只是地表控制体的净输入源项，不是已路由后的实际出流。

### 1.2 超渗产流（Hortonian overland flow）

- **机制**：当降雨强度 \(P\) 超过土壤入渗能力 \(f_p\) 时，超出部分无法进入土壤，对**地表控制体**而言成为**潜在地表径流源项**（降雨盈余）。注意：成为源项不等于立即成为实际出流——仍需经洼蓄、坡面汇流才形成出流（见 §1.1.4）。
- **判据（简化）**：\(P > f_p \Rightarrow R_e = P - f_p\)（忽略地表蒸发、洼蓄与地表储水变化时；\(R_e\) 为地表控制体的源项，mm/h 或 m/s，仍不等于实际地表出流 \(R_s\)）。
- **入渗能力随时间衰减**：经典 Horton 公式描述入渗能力从初始 \(f_0\) 衰减到稳定 \(f_c\)：
  \[
  f(t) = f_c + (f_0 - f_c)\,e^{-kt}
  \]
  其中 \(f(t),f_0,f_c\) 单位 mm/h（或 m/s），\(k\) 为衰减系数（单位 1/time）。这是**经验公式**，参数 \(f_0,f_c,k\) 需由土壤入渗试验标定，不能由 DEM 推导。
- **适用条件**：干旱/半干旱区、高强度短历时暴雨、低入渗土壤（黏土、结皮、压实地表）、城市不透水面。
- **对水力侵蚀的意义**：超渗产流是图形学/教学水力侵蚀模型最常用的产流假设，因为它只需一个"降雨强度"参数即可产生径流场。但真实流域中它并非唯一机制，且"产生径流场"与"真实出流过程"仍有差距（见 §1.1.4）。

### 1.3 饱和产流（Dunne overland flow / saturation-excess）

- **机制**：土壤已接近或达到饱和，入渗能力不是限制；即使降雨强度小于入渗能力，土壤也无法再容纳更多水，水面抬升至地表形成径流。
- **判据**：由土壤含水量达到田间持水量/饱和度控制，而非由 \(P>f_p\) 控制。
- **空间特征**：常发生在**汇流路径下游、凹坡、河岸带、低洼区**——这些位置土壤水先饱和。因此饱和产流强烈依赖前期土壤湿度与地形汇流条件。
- **适用条件**：湿润气候、缓坡、厚土层、长历时降雨。
- **与水力侵蚀的关系**：饱和产流区的径流往往与浅层地下水、壤中流（subsurface stormflow）耦合，单纯的"地表高度场 + 降雨"模型无法表达。

> **分类依据**：超渗/饱和产流的区分是水文学教材与 CSDMS/GRASS 等官方过程分类的标准内容（S-30-01、R-30-01、R-30-02；O-30-01 支持 rainfall-excess 定义）。本阶段把它作为**定性机制**整理，不提供统一的可执行判据代码。

### 1.4 两种产流机制对比

| 维度 | 超渗产流（Horton） | 饱和产流（Dunne） |
|---|---|---|
| 控制因素 | 降雨强度 vs 入渗能力 | 土壤含水量/饱和度 |
| 典型气候 | 干旱、半干旱、暴雨 | 湿润、长历时降雨 |
| 空间分布 | 与土壤入渗能力分布相关 | 与汇流路径、凹坡、河岸带相关 |
| 前期土壤湿度重要性 | 较低（影响入渗曲线） | 很高（决定饱和度） |
| 教学模型实现难度 | 低（单一阈值） | 高（需土壤水/地下水状态） |
| 本阶段实现状态 | 未实现 | 未实现 |

### 1.5 GRASS GIS `r.sim.water` 的 `rain` 输入口径（审核要求）

GRASS GIS `r.sim.water` 官方手册把 `rain` 定义为 **rainfall excess rate (rain-infilt) raster map [mm/hr]**，`rain_value` 为 rainfall excess rate unique value [mm/hr]（默认 50）；并明确 "Rainfall excess is defined as rainfall intensity - infiltration rate and should be provided in [mm/hr]"（O-30-01，官方文档核对 2026-12-17）。

必须注意：

1. `rain` 是**降雨盈余**（rainfall intensity − infiltration rate），单位 **mm/hr**，是坡面流的**源项**（相当于 §1.1.1 地表控制体中的 \(R_e = P - I\)，未扣地表蒸发与地表储水变化）。
2. **不得**把 GRASS 的 rainfall excess 输入直接解释成"已经完成路由后的实际出流"。实际出流（水深 depth [m]、流量 discharge [m³/s]）是模型求解 Saint Venant 方程后的**输出**，对应 §1.1.1 的 \(R_s\) 的场量表达，与作为输入的 `rain` 是两个不同的量。
3. `r.sim.water` 的 `infil`/`infil_value` 是已流动水体的额外入渗损失率（mm/hr），与产流阶段的入渗概念需按官方文档区分使用（O-30-01）。

---

## 2. 坡面径流的汇集过程

### 2.1 从降雨到汇流的链条

真实过程链条（定性，按 §1.1 的控制体边界标注）：

```
【地表控制体】
降雨 P（总降雨强度，上边界输入）
  → 地表水层 / 地表洼蓄 S_surface（填洼调蓄）
  → 地表蒸发 ET_surface（返回大气）
  → 坡面薄层水流（sheet flow / overland flow）路由
  → 微小起伏使水流集中，形成细沟流（rill flow）
  → 细沟汇并为沟谷流（gully flow）
  → 稳定沟谷形成河道流（channel flow）
  → 实际地表出流 R_s（穿过地表控制体侧边界）

【地表—土壤界面（内部通量）】
  → 入渗 I（从地表控制体进入土壤控制体；对合并控制体为内部转移，抵消）

【土壤控制体】
入渗 I（上边界输入）
  → 土壤储水 S_soil
  → 土壤蒸散 ET_soil（上边界输出）
  → 深层渗漏 / 土壤水向地下水补给 / 侧向地下水排出 D（下/侧边界输出，离开合并控制体）
  （若存在外部地下水输入（侧向地下水流入、毛管上升等），须补 G_in；土壤水向地下水补给计入 D，不是 G_in）
```

注意：\(R_e = P - I\) 是**地表控制体的源项**；\(R_s\) 是**经路由与调蓄后的实际地表出流**；\(D\) 是**地下水排出/深层渗漏**。三者不可混同：\(R_e \neq R_s\)，\(R_s\) 与 \(D\) 分属不同边界与介质。

### 2.2 片流、细沟流、沟蚀、河道的区别

| 类型 | 尺度 | 水流特征 | 侵蚀特征 | 高度场可表达性 |
|---|---|---|---|---|
| 片流（sheet flow） | 坡面，薄层 | 水深小、近似均匀铺展 | 面状片状侵蚀（sheet erosion），难观测 | 可用浅水连续场近似 |
| 细沟流（rill flow） | 厘米—米级沟槽 | 明显集中，可迁移 | 细沟侵蚀，可随水流改道 | 需足够网格分辨率 |
| 沟蚀（gully erosion） | 米—十米级 | 固定或半固定沟道，流量大 | 沟头前进、沟岸崩塌 | 高度场可表达沟深，难表达沟头跌水 |
| 河道流（channel flow） | 十米—公里级 | 有稳定河床与河岸 | 下切、侧蚀、迁移（见 TASK-02） | 高度场可表达纵剖面，河曲迁移需横向信息 |

**关键提醒**：从片流到河道是**连续的演变谱系**，不存在绝对分界；分类阈值（如"多宽的沟算河道"）具有主观性，不同学科/规范定义不同。图形学中的"雨滴粒子冲出沟"不等于真实沟蚀，因为缺少水量守恒与泥沙守恒约束（见 `STAGE30_EROSION_MODELS.md` §2）。

### 2.3 地形对汇流的影响

坡面径流的汇集受三个核心地形量控制：

1. **坡度 \(S\)**：控制水流重力驱动分量。坡度越陡，流速越快，挟沙力越强。注意：Manning 公式中的 \(S_f\) 是**能量坡降**，与地形坡度/河床坡度不是同一个变量（见 §3.2）。
2. **坡长 \(L\)**：坡面越长，径流沿程累积越多，流量越大，侵蚀力增强（USLE/RUSLE 的 \(L\) 因子即源于此，见 `STAGE30_EROSION_MODELS.md` §3）。
3. **汇水面积 \(A\)**：上游贡献面积越大，汇集流量越大。**注意**：Stage 29 的 `contributingArea_m2` 是几何汇水面积，可以作为"潜在产流量"的空间代理，但**必须乘以降雨盈余强度并经过汇流时间/损失修正，才是真实流量**。

\[
Q_{\text{proxy}}(k) = R_e \cdot A_k \quad (\text{仅稳态、均匀降雨盈余、无路由/损失/洼蓄的粗略代理})
\]

- \(R_e\)：降雨盈余（源项），m/s；
- \(A_k\)：Stage 29 输出的节点控制汇水面积，m²；
- \(Q_{\text{proxy}}\)：m³/s，但它是**稳态体检算式的代理**，不含汇流时间、糙率、沿程入渗、洼蓄调蓄与动量效应，不能当作真实洪水流量；也不等于 §1.1 的"实际地表出流 \(R_s\)"。
- GRASS GIS `r.sim.water` 通过求解 Saint Venant 方程并输出水深（m）与流量（m³/s）（O-30-01），才是带物理过程的计算；两者不得混称。

---

## 3. 关键变量、单位与适用条件

### 3.1 水深、流速、流量、流量密度

| 量 | 符号 | 单位 | 定义与区别 |
|---|---|---|---|
| 水深 | \(h\) | m | 某点水层厚度；坡面流通常几毫米—几厘米 |
| 流速 | \(V\) | m/s | 断面平均流速，可由 Manning 等关系确定（见 §3.2） |
| 流量（体积流量） | \(Q\) | m³/s | \(Q = V \cdot A_{\text{section}}\)（\(A_{\text{section}}\) 为过水断面面积，m²） |
| 单宽流量 | \(q\) | m²/s 或 m³/(s·m) | 二维浅水模型中常用，\(q = V\,h\)，避免依赖人为划定的"河道宽度" |
| 流量密度 / 单位面积径流 | \(R_e\) | mm/h 或 m/s | 单位面积产流率，是**源项**，不是流量 |
| 汇水面积 | \(A\) | m² | 地形几何量，Stage 29 输出 `contributingArea_m2` |
| 水力半径 | \(R\) | m | 过水断面面积 / 湿周；与地形坡度、河床坡度不是同一类变量 |

**常见混淆**：把 `contributingArea_m2`（m²）直接标成流量（m³/s）是量纲错误。把汇水面积乘一个"经验系数"当作流量，是经验近似，必须标注系数来源与单位。

### 3.2 Manning 关系：经典公式与浅水模型阻力闭合（TASK-02/09 修正）

**SI 单位制下 Manning 糙率 \(n\) 不是无量纲量，其量纲为 \(s\cdot m^{-1/3}\)（即 s/m^(1/3)）。** 任何文档/契约把 Manning \(n\) 标为"无量纲"或"—"都是错误的。以下必须区分**经典恒定均匀流公式**与**非恒定浅水模型中的阻力闭合**两种用法。

#### 3.2.1 A. 经典 Manning 关系（恒定均匀明渠流）

- **推导背景**：由 Chézy 型关系 \(V=C\sqrt{R S_f}\) 经验发展而来（Manning 1891，R-30-03；S-30-02）：取 \(C=(1/n)R^{1/6}\)，即得 \(V=(1/n)R^{2/3}S_f^{1/2}\)。\(n\) 为经验糙率系数。
- **公式**（SI 单位制）：

  \[
  V = \frac{1}{n}\,R^{2/3}\,S_f^{1/2}
  \]

  | 符号 | 含义 | SI 单位 |
  |---|---|---|
  | \(V\) | 断面平均流速 | m/s |
  | \(n\) | Manning 糙率系数 | **s·m⁻¹ᐟ³**（s/m^(1/3)） |
  | \(R\) | 水力半径（= 过水断面面积 / 湿周） | m |
  | \(S_f\) | 能量坡降（energy slope，沿程能量损失的水头梯度） | 无量纲（m/m） |

- **均匀明渠流条件**：恒定（steady，流量/水深不随时间变化）、均匀（uniform，水深与断面平均流速沿程不变）、明渠充分粗糙紊流；均匀流中能量坡降 = 摩擦坡降 = 河床坡度（\(S_f \approx S_0\)），因此经典用法常直接用河床坡度代入。
- **重要区分**：

  1. \(R\)（水力半径）是**断面几何量**（过水面积/湿周），不是地形高程。
  2. \(S_f\)（能量坡降）是**水流能量梯度**，**不等于地形坡度，也不等于河床坡度**。在均匀流近似下才可近似取 \(S_f\approx S_0\)（河床坡度）；在非均匀流/回水/急变流中不能直接用地形坡度替代。
  3. \(V\) 是断面平均流速，不是点流速；二维模型中的流速场需按模型离散定义。
- **经典公式的适用假设与局限**：

  - 适用于**恒定、均匀、明渠湍流（充分粗糙紊流区）**的断面平均流近似；
  - 需要糙率 \(n\) 的经验取值（与床面材料、植被、水深/相对粗糙度相关），需标定；
  - 经典代数式直接以河床坡度代替 \(S_f\) 时，不适用于非恒定急变流、水跃、回水/壅水、惯性主导的洪水波、植被高度接近水深等情形；
  - **不得**把 Manning 关系描述为"任意地形条件下均可直接使用的通用水流求解器"——经典公式只是恒定均匀流的经验代数关系，不能单独给出非恒定流场。

#### 3.2.2 B. 非恒定浅水模型中的 Manning 阻力闭合

- **如何作为阻力闭合使用**：在非恒定浅水（Saint Venant）类模型中，Manning 关系以**摩阻坡降（阻力项）**形式进入动量方程，例如
  \[
  S_f = \frac{n^2\,V|V|}{R^{4/3}}\quad(\text{SI})
  \]
  二维宽浅形式常写作 \(S_{f,x}=n^2 u\sqrt{u^2+v^2}/h^{4/3}\) 等（各模型离散形式不同，须以对应版本源码/文档为准）。它与**连续方程** \(\partial h/\partial t+\nabla\cdot(h\mathbf{v})=\) 净源项、**动量方程**（浅水、惯性近似、扩散波或运动波等）以及初始/边界条件联立，求解 \(h(x,y,t)\) 与 \(\mathbf{v}(x,y,t)\)。
- **近似与限制**：\(n\) 仍是经验参数，可能随水深/植被/床面变化；宽浅近似 \(R\approx h\) 仅适用于宽浅河道/坡面流；深度平均假设忽略垂向流速结构；摩阻坡降由局地流速与水深计算，不等于河床坡度；数值稳定性与时间步受离散格式约束；急变流、水跃、强二维环流、植被阻力等需专门处理与标定。
- **为什么不能把 Manning 公式单独当成非恒定水流求解器**：Manning 关系是"摩阻—流速—水深"的局部代数闭合，本身不含时间导数、不表达质量守恒、不含惯性/压力项，也不决定边界条件；没有连续方程与动量方程，它无法从降雨与地形算出 \(h(x,y,t)\) 与流量过程。
- **避免两种绝对化表述**（TASK-09 要求）：
  - **不得**写"Manning 公式只能用于恒定均匀流，因此不能用于非恒定浅水模型"——"恒定均匀"是针对直接用河床坡度求断面平均流速的**经典代数用法**；作为**阻力闭合**嵌入非恒定浅水/惯性/运动波模型是水动力学建模的常见做法（GRASS `r.sim.water`、Landlab `OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow` 均如此，O-30-01、O-30-10）。
  - **不得**写"Manning 公式可以直接求解所有非恒定水流"——它只是阻力闭合，物理真实性由所采用的连续/动量近似、参数标定与边界条件共同决定，必须验证。

#### 3.2.3 C. Landlab 三个坡面流组件的阻力参数（源码静态核对，O-30-10，master 分支 2026-12-17）

| 组件 | 采用的近似 | 阻力参数（源码） | 在模型中的作用 | 备注 |
|---|---|---|---|---|
| `OverlandFlow` | de Almeida et al. (2012) 简化浅水近似（storage-cell inundation） | `mannings_n`（默认 0.03；可为数组或字段名） | 在 link 流量更新 `calc_discharge_at_links(..., mannings_at_link, g, dt, ...)` 中作为摩阻项 | 另有 `alpha`（时间步系数，默认 0.7）、`theta`（权重，默认 0.8）、`steep_slopes` |
| `OverlandFlowBates` | Bates et al. (2010) 惯性近似 | `mannings_n`（默认 0.03；`input_file` 中 Manning n 为必需项） | 进入惯性近似流量更新（源码 Eq. 11：分母含 \(g h \Delta t\,n^2 |q|/h^{10/3}\) 摩阻项） | 显式时间步，受稳定性/Courant 限制 |
| `KinwaveImplicitOverlandFlow` | 二维运动波（能量坡降≈床面坡降，局部隐式） | `roughness`（默认 0.01）+ `depth_exp`（默认 1.5；Manning 用 5/3，Chezy/Darcy 用 3/2） | 单面出流 \(q=(1/C_r)H^\alpha S^{1/2}\) 中的糙率系数 \(C_r\) 与指数 \(\alpha\) | `roughness` 单位随 `depth_exp`：Manning 时 \(C_r=n\)，SI 量纲 s·m⁻¹ᐟ³；仅当 `depth_exp=5/3` 且 `roughness=n` 时为 Manning |

**结论**：三个组件**不是完全相同的物理模型**：`OverlandFlow` 与 `OverlandFlowBates` 为浅水近似（分别对应 de Almeida 2012 与 Bates 2010 的不同简化/惯性形式），`KinwaveImplicitOverlandFlow` 为运动波近似；Manning 参数在各自模型中的角色都是**阻力闭合参数**，但具体方程、稳定性处理与参数名不同，须按对应版本源码/论文核对（O-30-10、R-30-18～R-30-20）。

### 3.3 适用条件小结

- 本文件所有公式均有**适用尺度**：Horton 入渗是点/小流域尺度参数；Manning 糙率是河段/断面平均参数；USLE/RUSLE 是坡面年尺度土壤流失量；SPL 是长期河道下切（10⁴–10⁶ 年）。
- **禁止跨尺度套用**：把 USLE 的年土壤流失量用于单场洪水演示，或把 SPL 的 K 用于小时级水流，都是错误的。
- Stage 30 只整理这些边界，不标定任何参数。

---

## 4. 定性规律、经验关系与物理方程的区分

| 类别 | 例子 | 特征 | 本阶段处理 |
|---|---|---|---|
| 定性规律 | "坡度越陡流速越快"、"汇水面积越大流量越大" | 方向性判断，无精确系数 | 作为机制说明 |
| 经验关系 | Horton 入渗衰减、USLE/RUSLE、Manning \(n\) | 由观测拟合，参数需标定，有适用域 | 标注来源/单位/适用条件，不作为真值 |
| 物理方程 | 连续方程、Saint Venant/浅水动量方程 | 由质量/动量守恒导出，仍需闭合与边界 | 说明守恒结构，本阶段不求解 |

**连续方程（质量守恒）**是判断一个模型是否"水量守恒"的核心。以水深形式（二维浅水，对应 §1.1.1 地表控制体的微分形式）：

\[
\frac{\partial h}{\partial t} + \nabla \cdot (h\mathbf{v}) = P - I - ET_{\mathrm{surface}}
\]

- \(h\)：水深，m；
- \(\mathbf{v}\)：深度平均水平流速矢量，m/s；
- \(h\mathbf{v}\)：单宽流量，m²/s；
- 右端 \(P - I - ET_{\mathrm{surface}}\)：**地表控制体的净源项**，m/s（若忽略地表蒸发 \(ET_{\mathrm{surface}}\)，即 \(R_e = P - I\)；不能同时把 \(R_e\) 写成 \(P-I\) 又再减一次 \(I\)）；
- 洼蓄与地表储水变化由 \(\partial h/\partial t\) 与边界通量体现；土壤控制体的水量平衡见 §1.1.2，**入渗 \(I\) 是地表与土壤之间的内部通量**，不进入合并控制体的外部收支；
- 该式只含**水体积**守恒；泥沙侵蚀/沉积通量不进入水量连续性方程（见 `STAGE30_EROSION_MODELS.md` §6）。

GRASS GIS `r.sim.water` 使用二元 Saint Venant 方程 + 连续方程，以 Manning 关系闭合，并用 Green's function Monte Carlo 路径采样求解；输出水深（m）与流量（m³/s）（O-30-01）。这是本阶段可核验的"带物理过程的坡面流模型"范例，与 Stage 29 的几何 D8 汇流有本质区别。

---

## 5. Landlab 坡面流组件研究（TASK-03 补充）

> 证据等级：**静态源码/docstring 核对**（master 分支源码，访问 2026-12-17；O-30-10）＋官方引用文献（R-30-18/R-30-19/R-30-20）。**未安装、未运行**；版本差异须以对应版本官方文档/源码为准。

### 5.1 `OverlandFlow`（de Almeida et al. 2012 浅水近似）

- **主要用途**：在栅格网格上模拟降雨事件后的坡面流，计算水深、流量（discharge）与剪切应力；属于**浅水方程（SWE）**的简化数值方案，用于二维洪水/坡面流淹没建模。源码 docstring 原文："simulates overland flow using the de Almeida et al., 2012 approximations of the 1D shallow water equations to be used for 2D flood inundation modeling."（O-30-10）
- **控制方程与数值思路**：基于 de Almeida et al. (2012) 对浅水方程的稳定化近似（存储单元淹没模型，storage-cell inundation）；以显式通量更新 + 稳定性修正（含 `alpha` 时间步系数、`theta` 权重、`steep_slopes` 陡坡修正）；自适应稳定时间步由 `calc_time_step()` 给出。阻力参数 `mannings_n`（默认 0.03）在 link 流量更新（`calc_discharge_at_links(..., mannings_at_link, g, dt, ...)`）中作为**阻力闭合**使用（见 §3.2.2–3.2.3）。参考：Adams et al. (2017) GMD 10(4):1645（R-30-18）、de Almeida et al. (2012) WRR 48(5)（R-30-19）。
- **输入字段**（`_info`，源码核对）：`topographic__elevation`（m，node，in，必需）、`surface_water__depth`（m，node，inout，必需）。
- **输出字段**：`surface_water__discharge`（m³/s，link，out）、`water_surface__gradient`（-，link，out）；`surface_water__depth` 为 inout 更新。
- **水深/流量/流速相关变量**：水深为 `surface_water__depth`（m）；流量为 `surface_water__discharge`（m³/s，定义在 link 上）；流速可由单宽流量/水深推导（源码未直接给出独立的 node 流速字段，需自行由 q/h 计算并注意 link 与 node 的位置差异）。
- **时间步与稳定性**：`alpha` 为时间步系数（默认 0.7），`theta` 为权重因子（默认 0.8），`steep_slopes` 可改善陡坡稳定性但牺牲速度；`calc_time_step()` 计算稳定时间步；docstring 明确 "If model runs become unstable, consider setting to steep_slopes=True"。**未运行验证**，稳定性行为需按具体版本与算例测试。
- **边界条件**：由 Landlab 网格边界状态（open/closed/fixed 等）控制；具体默认与配置需按版本/官方文档与网格配置核对（本阶段未运行验证）。
- **网格要求**：`RasterModelGrid`（规则栅格）；字段映射 node/link。
- **适用范围与局限**：适用于降雨—坡面流/洪水淹没的水深与流量计算；**不含**入渗/土壤水动态（`rainfall_intensity` 为降雨强度参数，需自行给定有效降雨）、不含泥沙输运与侵蚀（侵蚀是另一个组件的事）、参数（Manning n、alpha、theta）需标定；物理真实性受简化浅水近似与边界/初始条件限制，不能当作工程级水动力求解器。

### 5.2 `OverlandFlowBates`（Bates et al. 2010 惯性近似）

- **主要用途**：基于 Bates et al. (2010) 的浅水方程惯性近似（inertial formulation），用于二维洪水/坡面流淹没模拟；源码 docstring 原文："simulates overland flow using the Bates et al., (2010) approximations of the 1D shallow water equations to be used for 2D flood inundation modeling."（O-30-10）
- **输入/输出**：与 `OverlandFlow` 同类的字段体系（`topographic__elevation`、`surface_water__depth`、`surface_water__discharge`、`water_surface__gradient`）；参数含 `h_init`、`alpha`、`mannings_n`、`g`、`rainfall_intensity`，并支持 `input_file` 读取输入（Manning n 必需，风暴历时/降雨强度可按初始化或输入文件给定）。`mannings_n` 在 Bates et al. (2010) 惯性近似中作为**阻力闭合**进入流量更新（源码 Eq. 11：分母含 \(g h \Delta t\,n^2|q|/h^{10/3}\) 摩阻项，见 §3.2.3）。
- **与 `OverlandFlow` 的关系与版本差异**：
  - 两者是**两个独立组件**，分别实现 Bates et al. (2010) 与 de Almeida et al. (2012) 的不同浅水近似；de Almeida et al. (2012) 的标题即 "Improving the stability of a simple formulation of the shallow water equations for 2-D flood modeling"，可理解为对同类简单 SWE 公式的稳定性改进（R-30-19）。
  - master 源码中 `OverlandFlow` 与 `OverlandFlowBates` 共享部分 `_calc` 辅助函数（如 `calc_bates_flow_height` 等），但**不得仅凭类名/共享函数推断二者完全等价或谁替代谁**；版本差异（默认参数、边界处理、稳定性修正、是否保留旧组件）必须以对应版本的官方文档与源码为准（O-30-10）。
  - 本阶段**未运行任一组件**，因此不宣称二者数值结果一致或存在性能优劣的具体数值。

### 5.3 `KinwaveImplicitOverlandFlow`（隐式运动波）

- **主要用途**：二维**运动波**（kinematic wave）坡面流，能量坡降假设等于床面坡降，局部隐式求解，按上游→下游顺序迭代；源码 docstring："implements a two-dimensional kinematic wave model. This is a form of the 2D shallow-water equations in which energy slope is assumed to equal bed slope. The solution method is locally implicit..."（O-30-10）
- **控制方程**：单元质量守恒
  \[
  \frac{H^{t+1}-H^t}{\Delta t} = \frac{Q_{in}}{A} - \frac{Q_{out}}{A} + R
  \]
  单面出流 \(q=(1/C_r)H^\alpha S^{1/2}\)，\(Q_{out}=(1/C_r)H'^\alpha \sum_i S_i^{1/2}W_i\)；\(H\) 为水深（m），\(t\) 时间（s），\(\Delta t\) 时间步（s），\(Q_{in}/Q_{out}\) 流量（m³/s），\(A\) 单元面积（m²），\(R\) 局地产流率（m/s），\(C_r\) 糙率系数（如 Manning n，SI 单位 s·m⁻¹ᐟ³），\(\alpha=5/3\)（Manning）或 \(3/2\)（Chezy），\(S\) 沿 link 的下坡正梯度（无量纲），\(W_i\) 面宽（m）。
- **输入/输出**：输出 `surface_water__depth`（m，node）、`surface_water_inflow__discharge`（m³/s，node）、`topographic__gradient`（m/m，link）；参数含 `runoff_rate`（docstring 标 mm/hr，源码以 `/3.6e6` 换算为 m/s，O-30-10）、`roughness`（默认 0.01，糙率系数，单位随 `depth_exp`：Manning 时 \(C_r=n\)，SI 量纲 s·m⁻¹ᐟ³）、`depth_exp`（默认 1.5 = Chezy/Darcy；Manning 需设 5/3）、`weight`（隐式权重，1=全隐式）、`changing_topo`；内部用 `FlowAccumulator`（`partition_method="square_root_of_slope"`）确定上下游顺序。阻力以 \(q=(1/C_r)H^\alpha S^{1/2}\) 的**阻力闭合**形式进入运动波方程（见 §3.2.3）。
- **与浅水方案比较**：
  - 运动波忽略惯性项与扩散/回水效应，假设能量坡降≈床面坡降，物理假设更强，但**计算成本更低、可采用更大时间步、局部隐式较稳定**，适合长期/准稳态坡面汇流与作为侵蚀模型的流量输入；
  - 浅水方案（`OverlandFlow`/`OverlandFlowBates`）保留惯性/压力项，能表达回水、急变流等，但时间步受稳定性限制（显式/半显式）、成本更高；
  - 选择取决于问题：洪水波/回水/急变流需浅水类；长期坡面产汇流与计算效率优先可用运动波；二者都需参数标定与边界验证。
- **适用场景与局限**：运动波近似不适用于回水/急变流/强惯性主导的洪水波；`runoff_rate` 是源项，不含入渗动态；不含泥沙/侵蚀。

### 5.4 与 `StreamPowerEroder` 的职责区分（审核要求）

| 组件 | 物理过程 | 方程/职责 | 输入/输出要点 |
|---|---|---|---|
| `OverlandFlow` / `OverlandFlowBates` / `KinwaveImplicitOverlandFlow` | **水流过程** | 浅水近似或运动波求解水深/流量 | 地形、水深、降雨参数 → 水深、流量、水面梯度 |
| `StreamPowerEroder` | **地貌侵蚀过程** | \(E=K A^m S^n - sp_{crit}\)（\(E<0\) 取 0），纯下切关系 | 需要 drainage area/坡度等；输出侵蚀/高度变化；**不含**水流路由，**不含**泥沙输运/沉积 |

结论：**OverlandFlow 负责水流过程计算；StreamPowerEroder 属于地貌侵蚀过程组件；两者不是同一个物理模型，也不能互相替代**（O-30-02、O-30-10）。

### 5.5 能否组合成可解释的地貌演化工作流（仅设计，未实现）

可组合的典型工作流（研究性设计）：

```
FlowAccumulator（流路由/汇水面积）
   → OverlandFlow 或 KinwaveImplicitOverlandFlow（水深/流量场）
   → StreamPowerEroder（基于汇水面积与坡度的下切）
   → 高度场更新（下一时间步）
```

组合时需额外声明的假设与限制：

1. **时间尺度匹配**：水流事件尺度（秒—小时）与 SPL 地貌尺度（10⁴–10⁶ 年）不同，直接耦合需明确时间步与尺度映射，不能把单场洪水直接当长期下切；
2. **物理闭合不一致**：SPL 是经验下切关系，不含泥沙输运/供给限制；OverlandFlow 输出的是水深/流量，不直接提供 SPL 所需 drainage area（通常由 FlowAccumulator 提供），二者接口需对齐；
3. **水量与泥沙账本分离**：水流守恒与泥沙/高度守恒是两个账本；高度变化不等于泥沙输运量（需 Stage 29 `massLedger` 的 \((1-\lambda)\) 换算与边界通量入账）；
4. **边界/初始条件一致**：网格边界、初始水深、降雨/入渗参数需一致；
5. **数值稳定性**：耦合后时间步受水流稳定性与侵蚀更新共同约束。

本阶段**只做研究与设计，不实现组合求解器**。

### 5.6 网格要求与 Stage 29 非等距 DEM 的适配问题（审核要求）

Stage 29 真实 DEM 为 17×17 节点（`grid_nodes`，16×16 单元），`dx=190.332348 m`、`dy=276.35 m`（X/Y 非等距，各方向内均匀），节点控制面积口径与 Landlab 的单元/节点面积语义不同（Stage 29 TASK-06/LL-04 已记录 Landlab `cell_area_at_node` 语义差异）。

**不得未经验证就声称 Landlab 组件可直接使用 Stage 29 非等距网格。** 需要核对的点：

1. **网格间距语义**：Landlab `RasterModelGrid` 的 `xy_spacing` 是否支持 X/Y 不同间距、参数顺序与内部行/列映射需按版本核对；
2. **节点/单元/面积语义**：Landlab 的 `area_of_cell`、`cell_area_at_node`、边界节点处理与 Stage 29 节点控制面积（角 A/4、边 A/2、内 A）不同，直接套用会导致面积/流量口径错配；
3. **采样布局**：Stage 29 `grid_nodes` 的 17×17 节点对应 16×16 单元；Landlab `RasterModelGrid((17,17))` 也是 17×17 节点、16×16 单元，但边界节点是否参与计算（core nodes vs boundary nodes）需核对；
4. **边界条件**：Stage 29 `open_edge` 口径与 Landlab 网格边界状态（open/closed/fixed）不同；
5. **高程/NoData**：Stage 29 的 NoData（`null`）需转换为 Landlab 可处理的掩膜/边界。

### 5.7 后续适配实验设计（仅设计，未执行）

若后续获准进入数值阶段，建议最小适配实验：

| 步骤 | 内容 | 输出指标 |
|---|---|---|
| A1 网格重采样 | 将 Stage 29 17×17 非等距网格重采样为 Landlab `RasterModelGrid`（测试同间距/等距/保持 dx≠dy 三种方案） | 节点数、单元数、面积总量对比 |
| A2 坐标与面积 | 核对 X/Y 范围、单元面积、节点控制面积与 Stage 29 的差异 | 面积相对误差、边界范围误差 |
| A3 高程误差 | 对比重采样前后高程场 | 最大/平均绝对高程误差、体积差 |
| A4 水量误差 | 给定均匀降雨盈余，运行坡面流，核对入流总量 vs 储量+出流总量 | 水量守恒残差（相对误差） |
| A5 边界条件 | 对比 `open_edge` 与 Landlab 边界设置的出流差异 | 出口流量差异、边界敏感度 |
| A6 与原始 DEM 对照 | 在原始 17×17 网格与重采样网格上分别计算，比较水深/流量/汇水面积 | 空间分布差异、总量差异 |
| A7 解析/基准对照 | 与解析解或 GRASS `r.sim.water` 等独立实现对照（记录版本） | 偏差、适用范围 |

**本阶段不修改 Stage 29 数据契约，不开发实际水动力求解器，不执行上述实验。**

### 5.8 结论：Landlab OverlandFlow 是否比单独使用 D8 汇流更适合成为后续真实径流研究的基础？

**有条件结论**（不得只写"更先进"）：

- **对于"真实径流研究"（需要水深、流量、流速、时间演化的物理量）**：Landlab `OverlandFlow` / `OverlandFlowBates`（浅水近似）与 `KinwaveImplicitOverlandFlow`（运动波）在**物理机制上比单独 D8 汇流更接近真实水流过程**——D8 只给出几何流路与汇水面积（Stage 29 的 `contributingArea_m2`），没有水深、流速、流量与时间演化，不能替代水动力计算；因此在需要物理量（m、m/s、m³/s）与时间演化时，OverlandFlow 类组件是比 D8 更合适的基础。
- **但该结论附带严格条件**：(1) 需完成网格/面积/边界适配验证（§5.6–5.7），未验证前不得声称可直接用于 Stage 29 非等距 DEM；(2) 需给定并标定降雨盈余、Manning n、初始/边界条件等参数；(3) 需与解析解/独立工具对照验证，且其物理真实性受浅水近似/运动波近似与参数不确定性限制；(4) 不含入渗/土壤水/泥沙过程，不能单独构成完整侵蚀模型。
- **D8 仍有其价值**：计算便宜、确定性强、适合地形分析/流路拓扑/汇水面积与预处理，也可作为 OverlandFlow 结果的合理性对照；在只做几何分析或计算资源受限时，D8 仍适用。
- **适用性排序（条件性）**：真实水量/流量/时间演化研究 → 浅水类（OverlandFlow/OverlandFlowBates）或运动波（KinwaveImplicitOverlandFlow，视是否需要惯性/回水）；仅几何流路/汇水面积 → D8。**不声称"OverlandFlow 一定优于 D8"或"可直接替换"**，需按问题、尺度、参数与验证条件选择。

---

## 6. 与 Stage 29 数据契约的接口关系

### 6.1 可复用的 Stage 29 能力

| Stage 29 能力 | ERO-02 中的角色 | 限制 |
|---|---|---|
| `terrain-erosion-grid-v1` DEM 契约 | 所有产流/汇流计算的地形底座 | 需扩展降雨/土壤/糙率字段（见 §6.2） |
| 独立 `dx_m`/`dy_m` 非等距网格 | 保证不同方向坡度/汇流面积计算正确 | 必须与空间变化的参数场对齐；Landlab 适配未验证（§5.6） |
| 节点控制面积权重 | 汇水面积/体积积分的正确面积口径 | 仅几何面积，不是水量；与 Landlab 面积语义不同 |
| D8 流向 + Priority-Flood | 提供流路拓扑与洼地处理 | D8 是单流向近似；不是水动力场 |
| `contributingArea_m2` | 潜在产流量的空间代理 | 必须乘降雨盈余并经损失/路由修正才是流量 |
| 体积/质量账本接口 | 未来泥沙质量守恒的基础 | 当前仅常密度/常孔隙率代数 |

### 6.2 建议的 ERO-02 数据接口扩展（仅建议，未实现）

Stage 29 契约只描述地形与水动力无关字段。ERO-02 若要进入数值阶段，建议新增（**本阶段仅记录接口建议，不修改 Stage 29**）：

| 建议字段 | 含义 | SI 单位（必须记录） | 来源/标定 |
|---|---|---|---|
| `rainfallExcess_m_s` | 降雨盈余栅格（源项，非实际出流） | m/s（亦可用 mm/h 但须注明） | 降雨数据 − 入渗 |
| `infiltration_m_s` | 入渗速率栅格 | m/s | 土壤水文参数 |
| `manningN` | Manning 糙率 | **s·m⁻¹ᐟ³**（SI；不得标为无量纲） | 土地覆盖/实测 |
| `waterDepth_m` | 水深场（时间步） | m | 求解器输出 |
| `discharge_m3_s` | 流量场（时间步） | m³/s | 求解器输出 |
| `drainage_m_s`（可选） | 离开土壤控制体的输出 \(D\)（深层渗漏、土壤水向地下水补给、侧向地下水排出；合并控制体边界出流，非地表径流） | m/s | 土壤/水文参数或求解输出 |
| `timeStep_s` / `timeScaleLabel` | 时间步与尺度标注 | s / 文本 | 必须随场保存 |

**单位约定**：未来数据接口必须采用 SI 单位并**在契约中显式记录单位**，不允许只留下参数名（尤其 `manningN` 必须注明 `s·m⁻¹ᐟ³`，不得留空或标为无量纲）。参数名对应关系：接口建议字段为 `manningN`，部分工具/契约写作 `manning_n`，Landlab 坡面流组件参数为 `mannings_n`（O-30-10）——三者指同一物理量，单位一律为 SI 制 **s·m⁻¹ᐟ³**，不得只写参数名而不标单位。

所有派生网格必须携带 `parentDataHash`（指向 Stage 29 父网格），保证可追溯。这些字段属于**未来兼容性 GAP**（见 `STAGE30_GAP.md`），本阶段不写实现。

---

## 7. 与 ERO-03 的边界

- **ERO-02 负责**：降雨产流、坡面/河道水流、水流驱动的侵蚀与泥沙输运。
- **ERO-03 负责**：坡面重力再分配（休止角松弛）、滑坡/崩塌/泥石流稳定性——由**重力**而非水流主导。
- **交叉点**：降雨入渗可触发滑坡（ERO-03 的 TRIGRS 类模型）。本阶段只在 §1.3 提及饱和产流与壤中流的概念联系，**不实现任何稳定性判据**（留 ERO-03）。
- **禁止提前纳入**：泥沙输运的完整过程模型（Shields/MPM/Exner）虽与水流紧密相关，但按 Stage 28 课程定义属于 ERO-02 的 L3 内容，本阶段只做模型调研与公式整理（`STAGE30_EROSION_MODELS.md`），不实现求解器；沉积地貌（冲积扇/三角洲）的详细演化主要留待后续课程。

---

## 8. 本阶段不能证明的内容

1. 未实现任何降雨/入渗/产流求解器，**不声称具备真实产流模拟能力**。
2. 未安装/未运行 Landlab `OverlandFlow`、`OverlandFlowBates`、`KinwaveImplicitOverlandFlow` 或 GRASS `r.sim.water` 等任何工具；所引字段/参数/方程来自官方文档与源码 docstring 静态核对（master 分支，2026-12-17），非本仓库实测。
3. 未验证 Landlab 组件对 Stage 29 非等距 `dx≠dy` 网格的适配性；不得声称可直接使用。
4. Stage 29 的真实 DEM（Mount Rainier 17×17 小窗口）只适合教学，**不能支撑任何流域水文预报**。
5. 所有参数（入渗、糙率、降雨）均未标定，无不确定性分析；Manning 公式、Horton 入渗等为经验关系，不是已验证的物理模型。
6. 未运行任何解析/基准对照或水量守恒测试。

真实性等级保持 **R0_RESEARCH**。
