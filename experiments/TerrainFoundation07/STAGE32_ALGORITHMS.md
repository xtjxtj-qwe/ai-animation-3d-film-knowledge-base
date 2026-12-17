# Stage 32 算法：风沙通量、饱和松弛与 Exner 床面演化

> 真实性：P2_EMPIRICAL_PROCESS（经验闭合 + 质量守恒离散）；元胞自动机对照模型为 P0/P1 教学近似。代码：`src/wind.js`、`src/thickness_update.js`、`src/exner1d.js`、`src/exner2d.js`、`src/ca_compare.js`。所有参数默认值见 `config/defaults.json`。FIX-01/02/03 修订见 §2.5、§3.4、§4。

## 0. 模型台账（TASK-02 九项字段逐模型核对）

> 每个模型逐项给出：资料、公式、变量与 SI 单位、适用范围、前提假设、参数来源、失效边界、与其他模型关系。公式的完整推导与离散见后文各节。

### M1 临界起动摩阻速度
- **资料**：Bagnold (1941) R-12；Kok et al. (2012) R-13（阈值机制综述）。
- **公式**：`u*t = A sqrt((rho_s - rho_a) g d / rho_a)`。
- **变量与 SI 单位**：`u*t` m/s；`A` 无量纲；`rho_s`、`rho_a` kg/m³；`g` m/s²；`d` m。
- **适用范围**：干燥、均匀、无黏聚力、松散中细沙（约 0.1–1 mm 量级的 Bagnold 经验区），平坦裸沙面。
- **前提假设**：流体起动阈值（非跃移撞击阈值）；粒径均一；无湿度、盐分结皮、砾石遮蔽。
- **参数来源**：`A=0.1` 为 Bagnold 经典量级，合成教学值，未标定（见 `STAGE32_PARAMETERS.md`）。
- **失效边界**：细粉砂/黏土区黏聚力抬高阈值；含水率、植被、粗糙元改变阈值；真实起动阈值存在最小粒径；Bagnold 流体阈值与冲击阈值（~0.1 vs ~0.2 m/s）差异未区分。
- **与其他模型关系**：为 M2、M3 提供硬门控（`u*<=u*t` 则 `q_sat=0`）；CA 对照模型 M7 不使用 `u*t`，以“有沙板且不在阴影区”代替起动判据。

### M2 Bagnold 型输沙率（饱和质量通量）
- **资料**：Bagnold (1941) R-12；Kok et al. (2012) R-13。
- **公式**：`q_sat = C_B (rho_a/g) u*^3`（`u* > u*t`），否则 0。
- **变量与 SI 单位**：`q_sat` kg m⁻¹ s⁻¹（单宽质量通量）；`C_B` 无量纲；`rho_a` kg/m³；`g` m/s²；`u*` m/s。
- **适用范围**：稳态、饱和、裸沙面、单风向；作为通量“容量”而非瞬时实际通量。
- **前提假设**：输沙率与 `u*^3` 成正比；忽略粒径分选、蠕移单独贡献、悬移与湿度。
- **参数来源**：`C_B=1.5` 合成教学值，非普适常数。
- **失效边界**：`C_B` 随粒径/表面条件变化；硬阈值在 `u*=u*t` 处不连续；强风下跃移层饱和/悬移份额改变；非平衡输运时必须经 M3/M4 松弛，不能直接用 `q_sat`。
- **与其他模型关系**：是 M3 松弛的目标通量、M4 的平衡上限、M5 通量场的输入；CA 对照模型没有对应的物理通量单位。

### M3 饱和输沙通量模型（实际通量向容量松弛）
- **资料**：Bagnold (1941) R-12；Kok et al. (2012) R-13；AeoLiS 文档 R-14（平流—松弛方程与 `c_sat` 结构对照，未复制代码）。
- **公式**：`dq/ds = (q_sat - q)/L_s`，常数系数解析解 `q(s0+Δs)=q_sat+(q(s0)-q_sat)exp(-Δs/L_s)`（等效 `q_v = q/rho_bulk` 体积通量）。
- **变量与 SI 单位**：`q` kg m⁻¹ s⁻¹；`q_sat` kg m⁻¹ s⁻¹；`s` m；`L_s` m；`rho_bulk` kg/m³；`q_v` m²/s。
- **适用范围**：沿风向一维稳态松弛；每步准稳态更新；可推广到 2D 方向迎风近似。
- **前提假设**：局地饱和容量已知；松弛长度常数；入流为上游面通量。
- **参数来源**：`L_s=10 m` 为合成教学值；测试覆盖 3/8/40 m。
- **失效边界**：`L_s` 实际随风速、粒径、床面变化；不处理非稳态惯性、悬移滞后；2D 中按网格轴分解与平均弦长近似，不是严格矢量平流。
- **与其他模型关系**：把 M2 的容量转成沿程实际通量；输出进入 M5 的 Exner 通量散度；CA 对照模型以概率跳跃与沉积代替连续松弛。

### M4 饱和长度模型
- **资料**：Kok et al. (2012) R-13 综述；AeoLiS 文档 R-14 的饱和长度/供给限制结构。
- **公式**：`q(s)=q_sat(1-exp(-s/L_s))`（从 `q(0)=0` 起步）；松弛步长 `Δs` 对应衰减因子 `exp(-Δs/L_s)`；`L_s=0` 视为瞬时饱和。
- **变量与 SI 单位**：`L_s` m；`s`、`Δs` m；`q`、`q_sat` kg m⁻¹ s⁻¹。
- **适用范围**：风沙输运起动段与沙丘迎风坡的饱和距离教学；`L_s` 与沙丘尺度同量级时影响形态。
- **前提假设**：`L_s` 为常数；不考虑饱和长度与沙源/床面应力的耦合变化。
- **参数来源**：合成教学值，未标定；短/长对照 `Ls=3/40 m`。
- **失效边界**：`L_s` 非常数；极短/极长 `Ls` 的数值刚度（`Ls→0` 用极限处理）；与 M2 硬阈值叠加时在阈值附近行为不连续。
- **与其他模型关系**：是 M3 的唯一长度参数；直接决定 M5 中迎风坡侵蚀与背风坡沉积的分布和质心迁移幅度；CA 中由跳跃步长与沉积概率隐式决定类似尺度，但无 `L_s` 定义。

### M5 Exner 床面演化方程
- **资料**：Exner 方程（Stage28 R-12/R-13 综述与 §5 基线 R-17）；AeoLiS R-14 守恒型数值方案作为结构对照。
- **公式**：连续形式 `∂z_b/∂t = -(1/rho_bulk) ∇·q`；1D 有限体积 `rho_bulk A_i dh_i/dt = Q_i - Q_{i+1}`；2D 方向迎风 `ρ_bulk A_k dh_k/dt = Q_in,k - Q_out,k`。
- **变量与 SI 单位**：`z_b`、`h` m；`t` s；`rho_bulk` kg/m³；`q` kg m⁻¹ s⁻¹；`Q` kg/s；`A` m²；`∇·q` kg m⁻² s⁻¹。
- **适用范围**：床面形态演化的质量守恒骨架；与 M2–M4 通量闭合和 M6 沙源限制联用。
- **前提假设**：不可压缩、干容重恒定；通量为单宽质量通量；忽略孔隙率与含水率变化（以 `rho_bulk` 吸收）；二维方向分解近似。
- **参数来源**：`rho_bulk=1600 kg/m³` 合成教学值；网格契约与权重来自 Stage29 R-18。
- **失效边界**：不含床面滑动/垮塌（休止角）、植被、结皮、分选；方向通量按网格轴分解不是严格二维矢量；显式时间步受 `dtMax_s` 限制；开边界质量流出使质心速度不等于真实波速。
- **与其他模型关系**：消费 M3 的实际通量与 M6 的供给约束；输出床面高程/沙层厚度，反过来通过 §1.1/§2.2 的坡度—风速反馈（`beta`）修正 M2 的局地容量；CA 对照模型用离散沙板重分配实现同一质量守恒目的，但没有 Exner 微分形式。

### M6 沙源受限与活性层
- **资料**：AeoLiS 文档 R-14（供给限制 `min(∂m_a/∂t, ...)` 结构，仅作对照）；Kok et al. (2012) R-13 关于沙源与跃移层的讨论。
- **公式**：可动沙层厚度 `h_k >= 0` 覆盖在固定基底 `b_k` 上，`z_k=b_k+h_k`；侵蚀需求超过可用沙量时 `Q_out = Q_in + min(Q_demand, h_k ρ_bulk A_k / Δt)`，并在被截断时记 `sourceExhaustedEvents`；厚度预测值触负时夹到 0，夹零量为 `clampedVolume_m3 = (|Δh| - h_before)·A >= 0`（仅诊断，不是外部输入/边界输出/额外侵蚀，不进入守恒账本公式）；夹零事件次数记 `clampedEvents`。
- **变量与 SI 单位**：`h_k`、`b_k`、`z_k` m；`Q` kg/s；`ρ_bulk` kg/m³；`A_k` m²；`Δt` s。
- **适用范围**：有限厚度的松散沙层；沙丘表面活性层、薄覆盖层与硬质基底；NoData 与零厚度单元不侵蚀。
- **前提假设**：活性层内沙量均一可用；基底不可侵蚀；无外部持续点/面沙源（2D 边界入流固定为 0）。
- **参数来源**：初始厚度分布为合成教学输入（如 `0.05 m` 薄层、`0.02 vs 5 m` 基底厚度）。
- **失效边界**：没有真正的活性层厚度随时间演化（无跃移层质量平衡、无颗粒混合深度）；不区分粒径组分与补给层；无外部沙源。
- **与其他模型关系**：在 M5 更新前截断 M3 的侵蚀通量，保证厚度非负与质量守恒；改变 M2 的局部可用性；CA 中由沙板数量是否为 0 天然实现供给限制。

### M7 简化元胞自动机对照模型（Werner 型沙板，1D 教学子集）
- **资料**：Werner (1995) Geology 23, 1107–1110（R-19）；Nishimori & Ouchi (1993) PRL 71, 197（R-20）；WDUNE 公开摘要/模型规则说明（二级资料，仅用于规则概述）。
- **公式**（本仓库实现的 1D 简化规则，非原文完整算法）：
  - 阴影区：`i` 处于阴影当且仅当存在上风 `k<i` 使 `z_k - z_i > (i-k) dx tan(θ_s)`；用递推 `reach_i = max(z_{i-1}, reach_{i-1}) - dx tan(θ_s)`，`inShadow_i = reach_i > z_i`。
  - 每次轮询：随机选格点 `i`；若 `slab_i>0` 且非阴影，取走 1 个沙板，沿下风向每次跳 `hopLength_cells` 格；落入阴影区立即沉积；否则以概率 `p_sand`（落点有沙）或 `p_bare`（落点裸基底）沉积，未沉积则继续跳跃；越过边界记边界流出；最多 `maxHops` 次后沉积在最后格点。
  - 迭代：`iterations` 轮，每轮 `n` 次随机轮询（有放回）；阴影区按轮次重算。
- **变量与 SI 单位**：沙板数（整数，无物理质量单位，以 `slabThickness_m` m 定义换算 `m³`）；`θ_s` 度；`hopLength_cells` 格；`p_sand`、`p_bare` 无量纲概率；`seed` 整数；`iterations` 轮；`dx` m。
- **初始离散化（FIX-03）**：真实初始状态为整数沙板 `initialSlabs`；`initialThickness_m[i] = initialSlabs[i] · slabThickness_m` 为离散化后的初始厚度；原始平滑剖面保存在独立字段 `requestedInitialThickness_m`。离散化差异记录在 `quantization`（`requestedInitialVolume_m3`、`discretizedInitialVolume_m3`、`quantizationErrorVolume_m3`、`maxAbsThicknessError_m`），它是初始条件表征差异，**不属于沙量输运账本**；输运账本只在整数沙板状态上闭合。
- **适用范围**：与连续模型的结构/方向对照实验；展示离散随机规则也能产生向下风向迁移与质量守恒；不得用于通量、速度或时间尺度预测。
- **前提假设**：沙板不可压缩、每板等量；坡度由板数表示；无风场、无阈值、无黏聚力、无植被、无垮塌（休止角）与横向耦合。
- **参数来源**：`slabThickness_m=0.2 m`、`θ_s=15°`、`p_sand=0.6`、`p_bare=0.4`、`hopLength_cells=1`、`maxHops=12`、`iterations=500`、`seed=42` 均为合成教学值（`config/defaults.json` 与 `validation/stage32_ca_comparison.json`），未经标定。
- **失效边界**：不能与连续模型的米/秒/通量直接定量比较；无 `L_s`、`u*`、`q_sat`；不同随机种子给出不同具体形态；有放回轮询不是严格同步/异步 CA；未实现蠕移/悬移/分选。
- **与其他模型关系**：与 M1–M6 属于不同建模范式（离散概率 vs 连续守恒）；仅共享“沙量守恒账本”验证；对照实验见 `CA-06` 与 `validation/stage32_ca_comparison.json`。元胞自动机按任务书定位为 P0/P1 教学近似；不得用其随机表现代替真实沙量输运证据。

## 1. 风场与通量闭合

### 1.1 风廓线与摩阻速度

\[
U(z)=\frac{u_*}{\kappa}\ln\frac{z-d}{z_0},\qquad
u_*=\sqrt{\tau/\rho_a}
\]

实现：`frictionVelocityFromWindSpeed`、`windSpeedAtHeight`、`frictionVelocityFromShearStress`、`shearStressFromFrictionVelocity`。要求 `z-d>z0`，否则抛错（防止对数律非物理输入）。

### 1.2 起动阈值

\[
u_{*t}=A\sqrt{\frac{(\rho_s-\rho_a)gd}{\rho_a}}
\]

实现：`thresholdFrictionVelocity`。SI：`u*t` m/s，`d` m，`rho_s/rho_a` kg/m³，`g` m/s²。

### 1.3 Bagnold 型饱和质量通量

\[
q_{\mathrm{sat}}=
\begin{cases}
0, & u_*\le u_{*t}\\[2mm]
C_B\dfrac{\rho_a}{g}u_*^3, & u_*>u_{*t}
\end{cases}
\qquad [\mathrm{kg\,m^{-1}s^{-1}}]
\]

体积通量：`q_v,sat = q_sat/rho_bulk` [m²/s]（`rho_bulk` 为干容重 kg/m³），必须与质量账本一致换算。

**已知缺陷（不得隐瞒）**：阈值硬门控在 `u*=u*t` 处不连续，刚过阈值时通量跳变。这是 Stage28 公式直接实现的结果；`C_B` 亦非普适常数。改进需采用连续阈值修正并重新标定，列入未解决事项。

### 1.4 饱和松弛与饱和长度

沿风向坐标 `s`：

\[
\frac{dq}{ds}=\frac{q_{\mathrm{sat}}-q}{L_s}
\quad\Rightarrow\quad
q(s_0+\Delta s)=q_{\mathrm{sat}}+(q(s_0)-q_{\mathrm{sat}})\exp(-\Delta s/L_s)
\]

实现：`relaxSaturatedFlux`；`L_s=0` 视为瞬时饱和极限。解析剖面 `q(s)=q_sat(1-e^{-s/L_s})`（`q(0)=0`）用于测试。`L_s` 单位 m；`q` 单位 kg m⁻¹ s⁻¹。

### 1.5 风向坐标

- 网格坐标：局部 `x` 向东、`y` 向北、`z` 向上；行序 `south_to_north` 沿用 Stage29。
- 气象风向 `fromDeg` 为**来向**（度，顺时针自北）；输沙去向 `towardDeg=(fromDeg+180) mod 360`。
- 输沙单位向量：`cx=sin(towardDeg)`, `cy=cos(towardDeg)`。
- 测试：`fromDeg=270`（西风）→ 向东 `(1,0)`；`fromDeg=0`（北风）→ 向南 `(0,-1)`。

### 1.6 简化迁移速度量级

\[
c_d\approx \frac{q_{\mathrm{sat}}}{\rho_{\mathrm{bulk}} H_d}\quad[\mathrm{m/s}]
\]

仅量级估算，不是完整沙丘动力学。

## 2. 1D 有限体积 Exner 模型（`simulateDune1D`）

### 2.1 控制方程与状态

沿风向 `s` 离散为 `N` 个单元，中心间距 `dx`，单宽 `width_m=1`。状态为可动沙层厚度 `h_i`（m）与固定基底 `b_i`（m），床面高程 `z_i=b_i+h_i`。与 Stage28 的 `dz_b/dt = -(1/rho_bulk) ∂q/∂s` 一致，但用沙层厚度表示有限供给：

\[
\rho_{\mathrm{bulk}} A_i \frac{dh_i}{dt}=Q_i-Q_{i+1},\qquad
Q_i=q_i\,w,\qquad A_i=\Delta x\,w
\]

其中 `Q` 为总质量流率 kg/s，`w` 为单宽（默认 1 m），`q` 为单宽质量通量 kg m⁻¹ s⁻¹。

### 2.2 单步算法（每个时间步）

1. 计算当前床面高程 `z_i` 及风速坡度反馈因子 `f_i=clamp(1+beta·dz/ds, 0.1, 3)`，`u*_i=u*_base f_i`；重算 `q_sat,i`（`u*_i<=u*t` 时 0）。`beta` 默认 0.5，合成教学闭合；`beta=0` 退化为均匀风场。
2. 上游边界：`q_face[0]=upstreamInflow_kg_m_s`（默认 0）。
3. 自上游向下游逐单元：
   - `q_relaxed = relaxSaturatedFlux(q_in=q_face[i], q_sat=q_sat,i, ds=dx, Ls)`
   - 若 `q_relaxed>q_in`（侵蚀需求）：可用最大侵蚀质量流率 `R_erode = h_i rho_bulk A_i / dt`；`q_out = q_in + min(q_relaxed-q_in, R_erode)`；若被截断记 `sourceExhaustedEvents++`。
   - 若 `q_relaxed<=q_in`：`q_out=q_relaxed`（沉积）。
   - `dh_i = dt(q_in-q_out)/(rho_bulk dx)`；`h_i += dh_i`；若预测厚度 `< 0` 则夹到 0：实际侵蚀量记 `|Δh|·A`，超出可用沙量的被夹零部分记 `clampedVolume_m3 = (|Δh| - h_before)·A >= 0`（诊断量），并 `clampedEvents++`；见 §2.5。
4. 记账：`inflow += dt·q_face[0]·w/rho`；`outflow += dt·q_face[N]·w/rho`；侵蚀/沉积按实际更新量累计（由 `src/thickness_update.js` 的 `applyThicknessDelta` 统一返回）。

### 2.5 夹零语义（FIX-01 统一规则）

`applyThicknessDelta` 同时用于 1D/2D：
- 未触零：`erodedVolume_m3 = -Δh·A`（或 `depositedVolume_m3 = Δh·A`），`clampedVolume_m3 = 0`。
- 触零（`h_before + Δh < 0`）：`thickness = 0`，`erodedVolume_m3 = h_before·A`，`clampedVolume_m3 = (-Δh - h_before)·A > 0`。
- `clampedVolume_m3` 恒为非负夹零体积，**不是**边界输入、边界输出、外部沙源或额外侵蚀量，**不进入**账本公式（公式仍为 `residual = initial + inflow - outflow - final`）。夹零造成的真实质量差如实留在 `residual_m3`，不得用改公式掩盖。正常基准实验只出现机器精度级夹零量（~1e−18–1e−16 m³，来自供给截断后浮点舍入）；专项测试同时覆盖纯函数强制超量夹零与真实运行的夹零事件（`D1-14`、`D1-15`、`D2-21`）。

风向 `windDirection=-1` 时数组按风向上游重排计算后逆序还原；`x_m` 保持原坐标系，位移符号按风向记录。

### 2.3 参考步长启发式与真实保证范围（TASK-STAGE32-FIX-02 复核）

1D 使用的步长上限为

\[
\Delta t_{\max} = \mathrm{cfl}\cdot\frac{\Delta x\,h_{\mathrm{ref}}}{q_{\mathrm{sat,bound}}/\rho_{\mathrm{bulk}}},\qquad h_{\mathrm{ref}}=\max_i h_i
\]

`cfl` 默认 0.25；因坡度反馈因子上界 3，`q_sat,bound` 用 `3u*` 的 Bagnold 通量保守估计（`beta=0` 时用基础 `q_sat`）。超过 `dtMax_s` 直接抛 `RangeError`，不降标准（阈值与旧版一致，未借修正放宽）。

**科学口径（必须遵守）**：

- `h_ref = max(h_i)` 是**全局最大沙层厚度**。对任意有效单元 `i`（控制体体积 `A·h_i`、输运距离 `dx`），名义单步周转比 `ratio_i = Δt·q_bound/(ρ_bulk·dx·h_i)`。当 `h_i < h_ref` 时 `ratio_i > cfl`（严格推导：`ratio_i = cfl·(h_ref/h_i) > cfl`）。因此**该公式不能支持“所有控制体的单步沙量周转比例不超过 cfl 倍”的结论**，禁止再作此宣称。
- 该公式保留为**教学参考步长启发式**，定位为对最厚单元的名义周转参考，不是局部稳定性证明，也不是严格 PDE CFL 定理。`numerical.dtMaxGuarantee='none_reference_heuristic_only'`、`providesLocalTurnoverGuarantee=false`。
- 薄层与零厚度单元由**有限沙源截断**防止负厚度（`sourceSupplyTruncationPreventsNegativeThickness=true`，`sourceExhaustedEvents`），这是质量守恒保护而非稳定性证明。
- 诊断字段如实暴露：`hRef_m`、`minPositiveThickness_m`、`zeroThicknessCellCount`、`maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial`、`maxNominalTurnoverRatio`（逐步最大值，含坡度反馈后的局地通量）、`cellsEverExceedingCflTurnover`。
- 未实现方案 A（逐单元局部步长约束 `dt_k = cfl·dx·h_k/(q_bound/ρ)` 取全局最小），已追加记录于 `STAGE32_GAP.md` 第 11 条（仅追加，不改历史 GAP）。

### 2.4 输出与账本

- `numerical`：`dt_s, steps, totalTime_s, dtMax_s, cfl, enforceStability, dtMaxBasis='teaching_reference_step_heuristic_global_max_thickness', dtMaxGuarantee='none_reference_heuristic_only', providesLocalTurnoverGuarantee=false, sourceSupplyTruncationPreventsNegativeThickness=true, hRef_m, minPositiveThickness_m, zeroThicknessCellCount, maxNominalTurnoverRatio_initial, cellsExceedingCflTurnover_initial, maxNominalTurnoverRatio, cellsEverExceedingCflTurnover, timeIntegration`。
- `ledger`: `initialVolume_m3`, `finalVolume_m3`, `boundaryInflowVolume_m3`, `boundaryOutflowVolume_m3`, `erosionVolume_m3`, `depositionVolume_m3`, `clampedVolume_m3`（非负夹零量，诊断用）, `clampedEvents`, `residual_m3`, `sourceExhaustedEvents`。
- `stepLedgers`: 每一步一条记录，字段 `step, time_s, initialVolume_m3, finalVolume_m3, boundaryInflowVolume_m3, boundaryOutflowVolume_m3, erosionVolume_m3, depositionVolume_m3, clampedVolume_m3, residual_m3`；逐步残差 `residual = initial + inflow - outflow - final`。注意：`erosion/deposition` 是过程量（可能大于净变化），且与 `residual` 无直接恒等关系；`clampedVolume_m3` 是非负夹零诊断量（基准实验中量级 ~1e−18 m³，不是质量源，也不计入输入/输出/侵蚀）。
- 闭合关系：`residual = initial + inflow - outflow - final`；另由更新式：`final = initial + inflow - outflow + deposition - erosion`。
- `migration`: 初始/最终质量加权质心、`centroidDisplacement_m`、`centroidVelocity_m_s`、峰值索引位移、`estimateSpeed_m_s`。
- `snapshots`: 每 `sampleEvery` 步记录厚度、床面高程、质心。

## 3. 2D 方向迎风有限体积模型（`simulateDune2D`）

### 3.1 网格与控制体积

输入必须为 Stage29 `terrain-erosion-grid-v1` 网格（`src/grid32.js` 只读复用 `grid_contract.js`）。控制面积 `A_k=getSampleAreaWeights(grid)`：`cell_centered` 为 `dx*dy`；`grid_nodes` 角 `A/4`、边 `A/2`、内部 `A`。控制跨度 `Lx,Ly`（`controlSpans32`）用于面长与流向宽度；面长：东西法向面（x 法向）长 `Ly`，南北法向面（y 法向）长 `Lx`。不得用 `min(dx,dy)/2` 统一代替。

### 3.2 单步方向迎风算法

给定单元风向单位向量 `(cx,cy)` 与每单元 `q_sat,k`（含坡度反馈）：

1. 按投影 `p=i·dx·cx + j·dy·cy` 从小到大排序有效单元（上风先处理），保证上游面通量已确定。
2. 对每个有效单元 `k`：
   - 从上游 x/y 面读取进入质量流率 `Q_in = inX + inY`（kg/s）。边界外侧/NoData 方向入流为 0；不虚构外部沙源。
   - 有效过流宽度 `W_eff=|cx|·Ly+|cy|·Lx`；沿风向单元平均弦长 `ds=A_k/W_eff`。
   - 入流单宽通量 `q_in=Q_in/W_eff`；目标出流 `q_target=relaxSaturatedFlux(q_in, q_sat,k, ds, Ls)`；目标总流率 `Q_target=q_target·W_eff`。
   - 侵蚀需求 `Q_target>Q_in` 时，上限 `R_erode=h_k rho_bulk A_k/dt`；`Q_out=min(Q_target, Q_in+R_erode)`，触发上限记 `sourceExhaustedEvents`；否则 `Q_out=Q_target`。
   - 体积变化 `dV=dt(Q_in-Q_out)/rho_bulk`；`h_k+=dV/A_k`；预测为负时通过 `applyThicknessDelta` 夹零并记非负 `clampedVolume_m3`（§2.5 语义）。
   - 出流按宽度比例分配到下游面：`fracX=|cx|·Ly/W_eff`，`fracY=|cy|·Lx/W_eff`；`Qx_out=Q_out·fracX`，`Qy_out=Q_out·fracY`。若下游为边界外或 NoData，则记入 `boundaryOutflowRate`，不存入内部面；否则写入相应下游面（带符号）。
3. 累加 `boundaryOutflowVolume += dt·boundaryOutflowRate/rho` 与侵蚀/沉积量。每步重置面通量数组。

**近似性质**：方向通量按网格轴分解；`ds` 用平均弦长；`q_in` 用入射面按宽度加权；非严格二维矢量平流/扩散求解。它是守恒的方向教学近似，不能声称完整 CFD/沙丘场模型。

### 3.3 风序列

`windSequence=[{fromDeg, steps, frictionVelocity_m_s|windSpeed_m_s?}, ...]` 按每步展开；总步数不足时重复最后一项，超出截断；每步重新计算方向、`u*`、`q_sat` 与坡度反馈。用于风向旋转/交替实验。

### 3.4 参考步长启发式与真实保证范围（TASK-STAGE32-FIX-02 复核）

实际输运距离由有效过流宽度决定：`W_eff = |cx|·Ly + |cy|·Lx`，`ds_k = A_k / W_eff`（并非固定 `minSpan`）。对风序列中**每一个**不同风状态 `w`（`fromDeg/towardDeg/u*/q_sat` 去重）与**每一个有效控制体** `k` 计算 `ds_k(w)`，取最小值 `ds_min(w)`；结合坡度反馈因子上界 3 的保守通量上界 `q_sat,bound(w) = Bagnold(3u*_w)`（`beta=0` 时用 `q_sat(w)`）：

\[
\Delta t_{\max} = \min_{w \in \text{schedule}} \frac{\mathrm{cfl}\cdot ds_{\min}(w)\cdot h_{\mathrm{ref}}}{q_{\mathrm{sat,bound}}(w)/\rho_{\mathrm{bulk}}},\qquad
ds_k(w)=\frac{A_k}{|c_x|L_y+|c_y|L_x},\qquad h_{\mathrm{ref}}=\max_k h_k
\]

- `cell_centered`、`grid_nodes`（边界角/边单元用各自 `controlSpans32` 的面积与跨度）、非等距 `dx/dy`、NoData（仅有效单元参与）统一通过控制体面积/跨度处理，无 45° 硬编码系数。
- 对轴对齐风：`cx=±1` 时 `ds=dx`，`cy=±1` 时 `ds=dy`，与旧 `minSpan` 一致；斜向风时 `ds` 由实际方向决定（如方形网格 45° 为 `dx/√2`，而 `dx≠dy` 的 45° 可能大于 `min(dx,dy)`）。
- **科学口径（必须遵守）**：`ds` 修正解决的是“输运距离取错”，**不解决** `h_ref = max(h_k)` 的全局厚度问题。对任意 `h_k < h_ref` 的有效单元，名义单步周转比 `ratio_k = Δt·q_bound/(ρ_bulk·ds_k·h_k) = cfl·(ds_min/ds_k)·(h_ref/h_k) ≥ cfl·(h_ref/h_k) > cfl`。因此该式**不能**宣称“所有控制体单步沙量周转 ≤ cfl”，仅为**教学参考步长启发式**；`numerical.dtMaxGuarantee='none_reference_heuristic_only'`、`providesLocalTurnoverGuarantee=false`。负厚度由有限沙源截断防止（`sourceSupplyTruncationPreventsNegativeThickness=true`），属质量守恒保护而非稳定性证明。超限仍抛 `RangeError`，不降标准。
- `numerical` 输出：`dtMax_s`、`dtMaxBasis='teaching_reference_step_heuristic_effective_transport_distance_global_max_thickness'`、`dtMaxGuarantee`、`providesLocalTurnoverGuarantee`、`sourceSupplyTruncationPreventsNegativeThickness`、`hRef_m`、`minPositiveThickness_m`、`zeroThicknessCellCount`、`maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial`、`maxNominalTurnoverRatio`、`cellsEverExceedingCflTurnover`、`minEffectiveTransportDistance_m`、`minSpan_m`（仅参考）与 `dtMaxByWind`（每风状态的 `minEffectiveTransportDistance_m`、限制单元 `limitingCellIndex`、`qSatBound_kg_m_s`、`dtMax_s`）。
- 账本：`residual = initial - boundaryOutflow - final`（`boundaryInflow=0`, `externalSourceInput=0`；有限沙源为初始厚度）。同时记录 `erosionVolume_m3`、`depositionVolume_m3`、`clampedVolume_m3`（非负诊断量，不进入账本）、`clampedEvents`、`sourceExhaustedEvents`。测试同时检查 `initial - outflow - final` 闭合与最终厚度非负。

`stepLedgers` 每步记录 `step, time_s, windFromDeg, initialVolume_m3, finalVolume_m3, boundaryInflowVolume_m3(=0), boundaryOutflowVolume_m3, externalSourceInputVolume_m3(=0), erosionVolume_m3, depositionVolume_m3, clampedVolume_m3, residual_m3`；`residual_m3 = stepVolBefore - stepOutflowVol - stepVolAfter`（双精度量级 ~1e−11 m³ 或更小）。测试 `D2-13` 核对步数完整、逐步残差闭合、逐步汇总等于总账。

## 4. 1D 沙板元胞自动机对照模型（`simulateSlabCA`，`src/ca_compare.js`）

- 工作坐标：`windDirection=1` 时索引 0 为最上风；`-1` 时先镜像数组，计算后还原；`xWork` 保持原坐标用于质心。
- 初始厚度换算：`slabs_i = round(h_i/slabThickness_m)`（整数沙板）。**FIX-03**：输出 `initialSlabs` 为整数初始状态；`initialThickness_m[i] = initialSlabs[i]·slabThickness_m`；原始输入剖面单独保存在 `requestedInitialThickness_m`；`quantization` 记录 `slabThickness_m`、`requestedInitialVolume_m3`、`discretizedInitialVolume_m3`、`quantizationErrorVolume_m3 = requested - discretized`、`maxAbsThicknessError_m`。量化误差只是初始条件表征差异，不进入 `ledger`（`ledger.initialVolume_m3` 始终等于 `initialSlabCount·slabVolume_m3`）。
- 每轮：按 `computeShadowMask` 重算阴影区；做 `n` 次有放回随机轮询；`rng` 为 `mulberry32(seed)`（确定性）。
- 轮询：取走沙板（记侵蚀）；沿下风每次前进 `hopLength_cells` 格；出界记 `outflowSlabs`；阴影区立即沉积；否则按落点有无沙板取 `p_sand`/`p_bare` 判定沉积，未沉积继续；超过 `maxHops` 沉积于最后格点。
- 账本：`initialSlabCount = finalSlabCount + outflowSlabs`；`erosionSlabs = depositionSlabs + outflowSlabs`；`residualSlabs=0`，`residual_m3=0`（整数精确）。
- 对照定位：与连续 Exner 模型不共享时间、通量与参数单位；只比较迁移方向、形态演化趋势与守恒性（`CA-06`）。不得把 CA 的随机结果当作真实输沙证据。

## 5. 数值与物理边界

- 1D/2D 均用时间显式 Euler + 每步准稳态饱和松弛；未做隐式求解、TVD 限制器、多时间尺度子步。
- 沙层厚度达到 0 的单元不再侵蚀（非侵蚀基底），后续通量可穿过或在其上沉积。
- `q_sat` 硬阈值不连续；`C_B`、`A`、`beta` 未标定。
- 未实现：湿度/黏聚力/粗糙元遮蔽、粒径多组分分选、跃移粒子—床面耦合、悬移/粉尘、植被、风场—地形 CFD 反馈、沙丘类型专项验证。
