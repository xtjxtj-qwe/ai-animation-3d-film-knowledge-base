# STAGE33 实现说明：冰川运动与侵蚀教学模型（核心求解器）

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**（教学近似，未标定，未做物理验证）
> 分支：`learning/terrain-foundation-08-fix06`（基线 `ad88979`，FIX-06 专用分支）｜代码基线提交：见 Git HEAD｜日期：2026-12-19
> 本版对应 `TASK-STAGE33-02-FIX-06`：SMB 梯度符号契约、显式源项数学口径与 source_dt_cap 冗余性核验。保留 FIX-05 文档一致性/边界断言、FIX-04 完整 Jacobian/共享边界、FIX-03 切线框架、FIX-02 M1–M5 实现与全部历史测试。
> FIX-04 关键修正（保留）：FIX-03 的 `jacobianStability` 只扰动 `i±1`（三对角假设），**漏掉滑动通量链的 `i±2` 依赖**（`slopeCenter1D→slidingAtCenter→qSlideFaceFromCenters→fluxDivergence`）；FIX-04 改为完整扰动所有状态变量并统一 `applyBoundaryFlux`。
> FIX-05 关键修正（保留）：稳定性数值与文档统一；直接测试边界函数行为；SMB=`beta*(bed+H−ELA)` 以旧 H 计算，显式对角导数 `beta` 纳入 `R_max`。
> FIX-06 关键修正：`beta` 契约改为有限非负（0 合法，负数/非有限拒绝）；更正显式反馈放大因子 `g=1+beta*dt`（正 beta 为正反馈增长，不是防反号/防振荡）；保留 `source_dt_cap=1/beta` 作为保守时间分辨率上限，默认 safety 下冗余、高 safety 下生效；仍非严格稳定性证明。
> 依据：`STAGE33_THEORY.md`、`STAGE33_ALGORITHMS.md`、`STAGE33_DATA_CONTRACT.md`、`STAGE33_VALIDATION_PLAN.md`（研究/设计阶段文档，均经 FIX-01 修订）
> 性质：**可运行的教学数据模型**，不是高阶冰川预测模型，不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 已实现 / 已测试 / 未实现 / 失败

| 模块 | 内容 | 状态 | 测试 |
|---|---|---|---|
| 前置 | 字段统一、SI 单位、参数来源/标定/真实性元数据 | 已实现 | V1 量纲链 |
| M1 | 1D 等距 SIA + Glen 核心、守恒面通量、边界、冰缘、非负夹零、**完整离散 Jacobian 稳定性（滑动五点 i±2）+ 自适应子步** | 已实现（FIX-02-A 时间步；FIX-03 切线口径；FIX-04 完整依赖范围 + 共享边界） | V1/V2a/V2b/V3-1D/V4/V6/V7/V8 PASS；A-TIMESTEP/A-STABILITY/FIX03-*/FIX04-* PASS |
| M2 | SMB（ELA/常数）、积累/消融分项、底部融化单列、冰量账本 | 已实现 | V5/M2-LEDGER PASS |
| M3 | Weertman 滑动、标量/向量分离、独立 2D 方向函数、平坡/无冰/N<=0/C_s=0/回归 | 已实现（1D 求解器 + 2D 方向函数） | M3-SLIDE PASS（12 项） |
| M4 | 经验侵蚀 `Ė=K_g|u_b|^p_e`、基底独立更新、磨蚀/拔蚀概念标签、**每子步入账 + stride 累计基底更新** | 已实现（FIX-02-B 修正） | V9/M4-DISTINCT/B-STRIDE(stride=1/2/4) PASS |
| M5 | 碎屑产生—搬运—沉积—输出概念账（底碛/侧碛/终碛/冰水）、独立残差、**每子步产生与侵蚀同步** | 已实现（FIX-02-B 修正） | V10/B-STRIDE PASS |
| 时间序列 | 每快照携带当前时刻账本/诊断，末帧与总账一致 | 已实现（FIX-02-E 修正） | E-SNAPSHOT PASS |
| 稳定性（FIX-03） | 割线→切线、离散 Jacobian 行和上界、指数范围拒绝、6 项独立验证 | 已实现（FIX-04 将独立估计升级为完整扰动） | FIX03-GLEN/SLIDE/COUPLED/STRESS/NEARZERO/REJECT 全 PASS |
| 稳定性（FIX-04） | 完整 Jacobian（滑动五点 i±2）、共享边界通量、独立完整结构核对、时间步扫描+参考解 | 已实现 | FIX04-STRUCT/ROWSUM/DXSTRUCT/BOUNDARY/EDGE/REJECT/SCAN/SCAN-REJECT 全 PASS |
| 稳定性（FIX-05） | 边界函数直接断言、SMB 显式源项对角导数、文档数字统一 | 已实现 | FIX05-BOUNDARY/SMB-DEPENDENCY/SMB-SWEEP/SMB-CONFIG 全 PASS |
| 稳定性（FIX-06） | beta 有限非负契约、正反馈放大因子口径、source_dt_cap 冗余性/生效性对照 | 已实现 | FIX06-SMB-CONTRACT/CAP-REDUNDANCY/GRADIENT 全 PASS |
| 全量 | 42 项自动验证（含 V12 NOT_RUN）、负向测试、日志与残差报告 | 已执行 | **41 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 按原始定义未运行，不计入 PASS；见 `STAGE33_TEST_REPORT.md`） |
| V12 原始定义 | Bueler 2005 相似解 / Glimmer-CISM 独立对照 | **NOT_RUN / PLANNED**（FIX-02-D 恢复定义，静止解独立为 ANALYTIC-STEADY） | 未运行，见测试报告 §6 协议 |
| 完整 2D SIA 求解器 | 二维冰厚演化 PDE | **本轮未实现**（任务要求仅 1D 求解器 + 独立 2D 方向函数） | 未测试 |
| 真实沉积动力学/粒径分选 | — | 未实现（概念账本替代） | 未测试 |
| 高阶冰流（Blatter/POM/Stokes） | — | 未实现（超出 P2 范围） | 未测试 |
| 参数标定、真实冰川数据同化 | — | 未实现（GAP-198 OPEN） | 未测试 |

测试失败记录：最终运行 0 项 FAIL、1 项 NOT_RUN（V12，按原始定义未运行）。FIX-04 开发中 5 项问题均为测试断言/口径问题（FIX03 三点独立估计需升级为完整扰动；ROWSUM 上限断言三目括号笔误；stability_safety 顶层字段误置 params；metric 调用格式；SCAN-REJECT 用"全程最大步长 vs 全程最小上限"比较不同时刻量，改用逐子步 maxDtToLimitRatio），均已定位修正，未放宽物理判据、未删除用例。FIX-03 开发中 2 项问题、FIX-02 开发中 3 项问题、FIX-01 阶段 5 项历史失败详见 `STAGE33_TEST_REPORT.md` §5。

## 2. 代码结构

```
experiments/TerrainFoundation08/
├── package.json                  # ESM 零依赖声明（Node built-ins only）
├── src/
│   ├── config.mjs                # 字段别名归一化、SI 参数元数据、配置校验
│   ├── grid.mjs                  # 1D 网格、坡度、2D 下坡单位向量、applyBoundaryFlux（FIX-04 共享边界）
│   ├── solver.mjs                # Glacier1D：分阶段守恒求解器 + 四账本 + 动态子步 + 快照账本
│   ├── physics/
│   │   ├── glen.mjs              # SIA/Glen 面通量、2D 通量向量、割线参考步长
│   │   ├── sliding.mjs           # Weertman 滑动（标量/向量分离、2D 方向函数）
│   │   ├── stability.mjs         # FIX-04：完整 Jacobian（含滑动 i±2）、结构诊断、切线系数、指数支持
│   │   ├── erosion.mjs           # 经验侵蚀功率律、机制标签
│   │   └── smb.mjs               # SMB 与符号统计
│   └── ledger/
│       ├── ice_ledger.mjs        # 冰量账本（夹零诊断单列）
│       └── sediment_ledger.mjs   # 碎屑/沉积账本 + 侵蚀账本
├── tests/
│   ├── helpers.mjs               # 测试框架（真实执行、禁止预填 PASS）
│   ├── v1_v8_core.mjs            # M1 核心 + 动态 V8 + ANALYTIC-STEADY + V12(NOT_RUN)
│   ├── m2_m5_processes.mjs       # M2-M5 过程验证
│   ├── fix02_stability_timestep.mjs # A1 时间步 + A2 动态稳定性
│   ├── fix02_ledger_series.mjs   # B stride 账本 + E 时间序列账本
│   ├── fix03_stability.mjs       # FIX-03：独立 Jacobian 稳定性验证（6 组，独立估计已升级为完整扰动）
│   ├── fix04_jacobian.mjs        # FIX-04：独立完整 Jacobian 结构/行和/边界验证（6 组）
│   ├── fix04_timestep_scan.mjs   # FIX-04：时间步扫描 + 小步长参考解 + 失稳负向对照（2 组）
│   ├── fix05_boundary.mjs        # FIX-05：applyBoundaryFlux 直接行为断言（1 组）
│   ├── fix05_smb_source.mjs      # FIX-05：SMB beta 依赖/源项时间分辨率/三梯度/账本（3 组）
│   ├── fix06_smb_contract.mjs    # FIX-06：beta 符号契约/放大因子/safety 对照/正反馈（3 组）
│   └── run_all.mjs               # 全量入口，输出 test_log.json / test_summary.md
├── configs/
│   ├── example_m1_core.json      # M1 可复现示例配置
│   └── example_full.json         # M1-M5 全模块示例配置
├── scripts/run_example.mjs       # 可复现示例 + 确定性双跑哈希校验
└── outputs/
    ├── test_log.json             # 真实测试记录（含每项检查/误差/失败）
    ├── test_summary.md           # 测试摘要
    ├── example_m1_core/          # M1 示例输出（无时间戳，可重复生成）
    └── example_full/             # 全模块示例输出
```

## 3. 物理公式与口径（实现唯一口径）

### 3.1 M1 · SIA + Glen
- 冰面：`s = z_b + H`（同基准）
- 面冰厚：`H_face = min(H_left, H_right)`（冰缘稳健；边界外为 0）
- 内变形通量（面，有符号）：`q_def = -[2A/(n+2)](ρg)^n H_face^(n+2) |∇s|^(n-1) ∇s` [m²/s]
- 冰厚演化：`∂H/∂t = -(q_{i+1}-q_i)/dx + SMB - basal_melt`
- 非负夹零：`H<0 ⇒ H=0`，被夹体积作为 `clamp_volume_added_m3` 单列，不隐藏、不充当物理源。
- **时间推进（FIX-02-A1）**：`run()` 以 `while (t < t_end_s)` 推进，末段取部分步 `min(dt_s, t_end_s − t)`；终止时间精确等于 `t_end_s`（无 `Math.round` 越界）。所有账本用**实际步长**累计。
- **动态稳定性（FIX-03 口径；FIX-02-A2 为割线旧式）**：见 §3.7。核心为「离散通量 Jacobian 行和 → 保守步长 `dt ≤ safety·2/R_max`」，按当前状态逐步重算；超限或上限非法明确报错。`A=0` 合法。诊断字段见 `src/physics/stability.mjs`；旧割线值仅留作 `dtLimitGlenSecantOnlyInitial` 参考，**禁止作为步长依据**。

### 3.2 M2 · SMB 与冰量账
- `SMB = β(s - z_ELA) = β(z_b + H - z_ELA)`（**β∈[0,+∞) 且有限**；β=0 无高程反馈，β>0 高处积累/低处消融）或常数；底融单独项 `basal_melt_m_s≥0`。β<0/非有限 β 由 `config.mjs` 拒绝，模块关闭时也拒绝负 β。
- FIX-06 源项口径：`computeSMB(sOld, …)` 使用**旧冰面**，子步内 `z_b` 固定，故 `∂SMB_i/∂H_j = β·δ_ij`；常数 SMB 与模块关闭时导数为 0。
- 显式更新：`H^{k+1}=H^k+dt(F_flux+β(z_b+H^k-z_ELA)-melt)`。源项扰动放大因子 `g=1+β·dt`；β>0 时 `g>1`，是**正反馈增长**，不是衰减或反号振荡。保留 `source_dt_cap=1/β` 仅作保守时间分辨率限制（`g≤2`），不证明耦合系统稳定，也不替代通量 Jacobian 的经验步长策略。
- 账本：`V_end = V_init + 积累 + 消融(负) - 底融 + 流入 - 流出 + 夹零诊断`；残差单列。

### 3.3 M3 · 底部滑动（标量/向量严格分离）
- `τ_b = ρgH|∇s|`；`N = ρgH - P_w`；`u_b = C_s·τ_b^p_s/N^q_s`（标量大小，≥0）
- 方向：`ê_↓ = -∇s/|∇s|`；`u_b_vector = u_b·ê_↓`；`q_slide = H·u_b_vector`
- 总通量：`q_i = q_def + q_slide`（1D 保留有符号 `q_x`；2D 分量由独立方向函数给出）
- 边界：`N≤0` 按 `pressure_policy` 拒绝或显式截断；平坡/无冰 `u_b=0`；`C_s=0` 退化到 M1。

### 3.4 M4 · 侵蚀（FIX-02-B 修正）
- `Ė_g = K_g·|u_b|^p_e` [m/s]（仅标量大小）；`∂z_b/∂t = -Ė_g`
- **每个实际子步**的侵蚀体积都进侵蚀账本（abrasion/plucking 同步）；`ero_stride>1` 时基底更新使用累计区间侵蚀深度 `Σ E·dt`（仅刷新频率延迟，不丢弃中间步）；碎屑每子步产生 `E_vol·debris_fraction` 并与侵蚀同步转移，沉积不得遗漏中间步。
- 互核：`erosion_volume_m3 = 平均基底下切 × (n·dA)`；`debris_produced = erosion_volume × debris_fraction`；`erosion_volume = abrasion + plucking`。
- 磨蚀/拔蚀仅作概念标签分账（`abrasion_fraction`），**不宣称统一物理定律**。

### 3.5 M5 · 碎屑/沉积概念账
- `produced = E_vol·debris_fraction`；`produced = Δtransit + Σdeposit + export`（残差单列）
- 分类：底碛/侧碛/终碛/冰水；转移比例/权重可配置；沉积≤可用存量，禁止凭空产生。

### 3.6 时间序列输出（FIX-02-E）
- 每个快照含：`time_s`、`bed_elevation_m`、`ice_thickness_m`、`surface_elevation_m`、`volume_m3`、`ice_residual_now_m3`、`ledgers.{ice,erosion,sediment}`（**当前时刻**累计快照）、`diagnostics.*`（速度/通量/SMB/侵蚀率等过程场）。
- 末帧 `final=true`，账本为最终总账（含 `ice_residual_m3`/`sediment_residual_m3`）；禁止把最终账本复制到所有历史帧。真实物理单位与显示缩放分离。

### 3.7 FIX-03 非线性通量稳定性推导（实现唯一口径）

**3.7.1 割线与切线（必须区分）**

令面坡度 `g = ∂s/∂x`，通量写成 `q = -D_sec(g)·g`：
- Glen：`q_def = -C_g H_f^(n+2)|g|^(n-1) g`，`C_g = 2A/(n+2)(ρg)^n` ⇒ **割线** `D_def_sec = C_g H_f^(n+2)|g|^(n-1)`。
- 滑动：`q_slide = -D_slide_sec(g) g`，`D_slide_sec = H C_s(ρgH)^p_s |g|^(p_s-1)/N^q_s`。

显式格式的线性化需要的是通量对状态的导数，即 **切线**：
- `∂(-q_def)/∂g = n·C_g H_f^(n+2)|g|^(n-1) = n·D_def_sec`（n=3 时切线是割线的 3 倍）。
- `∂(-q_slide)/∂g = p_s·D_slide_sec`（p_s=3 时 3 倍）。
- 另有冰厚依赖：面冰厚 `min(H_L,H_R)` 与滑动前因子 `H^(p+1)/N^q` 使 `∂q/∂H ≠ 0`；折算为扩散量纲 `T_H = |∂(-q)/∂H|·dx`，与 `T_g` 相加保守并入。
- FIX-02 使用割线 `D_eff` 会系统性低估 n/p_s 倍所需约束，**不是乘一个随意安全系数能修正**。

**3.7.2 离散 Jacobian 行和界限（FIX-04 修正依赖范围）**

1. 离散更新：`F_i(H) = -(q_{i+1}(H)-q_i(H))/dx`，`H^{k+1} = H^k + dt·F(H^k)`。
2. `J_ij = ∂F_i/∂H_j` 由**数值前向差分对所有状态变量 `j=0..n-1` 扰动**（`fullJacobian`），不预设稀疏模板。FIX-03 曾只取三对角 `j∈{i-1,i,i+1}`，**漏掉滑动链 `i±2`**（见 §3.8.1），FIX-04 已修正。
3. Gershgorin 行和上界 `R = max_i Σ_j |J_ij|`；`dt ≤ safety·2/R`（`safety=0.2`）。注意该式在本非线性算子上**不是严格充分条件**（见 §3.8.2），定位为经验性保守策略。
4. `J_ij` 由数值差分对实际离散通量函数取值，自动覆盖 `min(H_L,H_R)`、面/中心坡度差异、滑动 H 依赖与边界。
5. 每子步重算 `R`；`R=0` 时上限 `Infinity`。不满足时明确抛错。
6. 边界面通量由 `grid.applyBoundaryFlux` 统一处理（closed/flux/open），**求解器推进与稳定性估计共用同一实现**，修复 FIX-03 中稳定性估计固定置零边界面（open/flux 下与实际推进不一致）的问题。

**3.7.3 数值依据（真实日志 `outputs/test_log.json`）**

| 场景 | 切线/割线（T_g） | 含 T_H 总比 | 独立界限 vs 求解器上限 |
|---|---|---|---|
| 仅 Glen n=1/2/3/4 | 1.00 / 2.00 / 3.00 / 4.00（精确 n 倍） | 3.51 / 5.87 / 8.21 / 10.39 | 相对差 < 1e-3 |
| 仅滑动 p_s=1/2/3 | 1.00 / 2.00 / 3.00（精确 p_s 倍） | 4.33 / 5.33 / 8.00 | 相对差 < 1e-3 |
| 高坡高厚 dx=50/100/200 m | 3.00（Glen 主导） | 3.50 / 4.00 / — | 上限 0.0192 / 0.0744 / ~0.30 s |

**3.7.4 指数范围与限制**

- `glen_n ∈ [1,4]`；`sliding_p_s ∈ [1,4]`；`sliding_q_s ∈ [0,2]`；`stability_safety ∈ (0,1)`。
- `p_s < 1` 时 `|g|^(p_s-1)` 在 `g→0` 发散、离散切线无界，**明确拒绝**；不允许"配置通过、计算 NaN/Inf"。
- 超范围指数由配置校验拒绝并在 FIX03-REJECT 验证；数据契约同步记录（非事后缩小测试范围）。

**3.7.5 结论边界**

该界限是**经验性保守稳定性界限**，不是严格全局稳定性证明：非线性通量、面冰厚 `min` 分支、边界通量、底融与多过程耦合未做全局谱分析；未宣称无条件稳定。独立测试自行用前向差分 Jacobian 估计界限，不读取求解器返回的界限。FIX-05 起 SMB 的 `βI` 对角源项显式计入行和；FIX-06 将 `1/β` 更正为保守时间分辨率上限（非防振荡上限）；适用范围见 §3.9/§3.10，仍不构成严格稳定性定理。

### 3.8 FIX-04 完整离散依赖、判据审查与时间步扫描

**3.8.1 完整离散通量依赖范围（核心修正）**

| 机制 | 计算链 | `F_i` 依赖 | 支撑半径 |
|---|---|---|---|
| Glen 变形 | `q_def[j]←H_f[j]=min(H[j-1],H[j])`、`g_f[j]=(s[j]-s[j-1])/dx` | `H[i-1],H[i],H[i+1]` | 1（三点） |
| 底部滑动 | `slopeCenter1D`(依赖 `H[i±1]`) → `slidingAtCenter`(依赖 `H[i-1,i,i+1]`) → `qSlideFaceFromCenters`(面 `j` 依赖中心 `j-1,j`) → `F_i` | `H[i-2..i+2]` | **2（五点）** |

FIX-03 的三对角假设对纯 Glen 正确，但对滑动**漏掉 `i±2`**。实测（`FIX04-STRUCT`，日志 `slide_i2_fraction=0.43556058535458014`）：滑动内点行 `i±2` 项非零、贡献占该行雅可比绝对值约 **43.6%**（不可忽略），`i±3` 精确为零。生产 `jacobianStability` 的 `supportRadius` 与独立完整 Jacobian 一致（Glen=1、滑动=2）。修正后行和增大 ⇒ 步长上限更保守（更安全）。

**3.8.2 稳定性判据的数学审查（B 阶段）**

- `J = ∂F/∂H` 由非线性通量产生，一般为**非对称实矩阵**；不能先验保证对称负定或实谱。
- `dt ≤ 2/R`（`R`=Gershgorin 行和）的严格充分性依赖：全部特征值实部 ≤0 且 `R ≥ max|Re λ|`。Gershgorin 只给出**模的上界** `|λ| ≤ R`，对复特征值 `2/R` 并非严格充分；本算子含 `min` 分支、有效压力截断与滑动非线性，**无法给出全局严格证明**。
- 因此 `dt ≤ safety·2/R`（`safety=0.2`）明确定位为**经验性保守步长控制策略**，通过独立完整 Jacobian 行和一致性（<1%）与时间步扫描（§3.8.3）建立适用范围；**不称无条件稳定、不称已证明**。
- 边界（closed/flux/open）改变边界行结构：`open` 复制相邻面通量 ⇒ 边界行雅可比全零（`FIX04-BOUNDARY` 验证）。共享 `applyBoundaryFlux` 保证估计与推进同口径。

**3.8.3 时间步扫描与参考解对照（D 阶段，`FIX04-SCAN`）**

方法：固定步长直接调用 `_substep`（绕过自适应子步），三场景（Glen-only / Sliding-only A=0 / Coupled）× 比例 0.25/0.5/1.0/1.5/2.0×上限，与 0.05×上限小步长参考解比较。判据执行前声明，不事后放宽。

下表数字直接取自 `outputs/test_log.json` 的 `FIX04-SCAN.metrics.scenarios`（未四舍五入到与日志冲突）：

| 场景 | `dt_limit_s`（日志） | 参考步数 | L2 vs 参考解（0.25× / 0.5× / 1× / 1.5× / 2×） | 峰值相对误差(2.0×) | NaN/负厚 |
|---|---|---|---|---|---|
| Glen-only | `6.268784567524497` | 320 | `0.000009004440293194946` / `0.00002032838592617397` / `0.00004320879683697849` / `0.00006512603737408968` / `0.00008993473668818994` | `0.00000894444920109517` | 无 |
| Sliding-only | `3.8941607366229585` | 514 | `0.00006669976287148914` / `0.00015034787144109144` / `0.00031889441641417177` / `0.0004919168478661505` / `0.0006645665757528834` | `0.00015203662327698057` | 无 |
| Coupled | `2.850047453637622` | 702 | `0.000054177634569683516` / `0.00012222565973276237` / `0.0002595322460648765` / `0.0003957793934686017` / `0.0005336882370802859` | `0.00014646630725429044` | 无 |

结论：**步长增大（0.25×→2.0×）L2 误差单调增大；步长减小时 L2 误差下降**，符合一阶 Euler 特征。2.0×上限仍稳定且峰值误差 <0.02%，说明该经验上限**保守**（`safety=0.2` 含 5×余量）。超上限稳定不算错误，如实记录。负向对照（`FIX04-SCAN-REJECT`）：高滑动+陡坡下固定 `dt=0.5`（远超上限 ~6e-5s）产生 NaN；生产自适应子步（名义 dt=10s）干净完成、逐子步 `maxDtToLimitRatio≤1`。适用范围结论：本经验策略在扫描比例内对 1D 守恒 SIA 显式格式有效；**不是严格/无条件稳定证明**。

### 3.9 FIX-05 边界行为与 SMB 显式源项范围核验

**3.9.1 边界函数直接行为（`FIX05-BOUNDARY`，15 项检查）**

- `applyBoundaryFlux` 直接断言：**closed** 左/右面通量均=0；**flux** 左/右面通量分别等于输入 `value_m2_s`；**open** 左面=面 1、右面=面 n−1，且左右取不同内部值。
- 左右边界分别测试；混合 `closed+open` 独立生效；未知类型、缺失 `left`/`right`、flux 缺失 `value_m2_s` 均明确拒绝。
- 内部面 `q[1..n-1]` 在处理前后逐项相同；生产边界函数**未做无意义改动**，本轮只增加直接测试。

**3.9.2 SMB 显式源项（`FIX05-SMB-DEPENDENCY/SWEEP/CONFIG`，36 项检查；FIX-06 更正数学解释）**

- 依赖：`SMB_i=β(bed_i+H_i−z_ELA)` 用旧冰面计算 ⇒ `∂SMB_i/∂H_j=βδ_ij`；数值导数与 β 相对差 <1e-6（实测 β=1e-3 时 derivative≈0.000999999999994）。
- 总行和：`R_max=max_i(Σ_j|J_flux,ij|+|β|)`；通量关闭时旧口径上限为 `Infinity`，新口径有限。β=1e-3 时 `R_max=0.001`、`dt_limit=400s`。
- 实际步长统一为 `dt_sub=min(remaining, safety·2/R_max, source_dt_cap)`，`source_dt_cap=1/β`（β=0 为 `Infinity`）。**不再描述为"防反号/防振荡"**：β>0 时放大因子 `g=1+β·dt>1`，是正反馈增长；上限只保证源项单独作用时 `g≤2`。
- 三梯度实测（`beta=1e-6/1e-4/1e-2 s⁻¹`）：上限 `400000.0/4000.0/40.0 s`；粗步长 20s 的 L2 误差 `9.999867652775054e-10 / 0.000009986636768011531 / 0.08459822894427647`，细步长 5s 的误差 `2.499990003523528e-10 / 0.0000024991638564028594 / 0.023906322970000123`；冰厚全程有限非负、β>0 时单调增长（正反馈）、冰账本残差 ≤9.1e-13 m³、逐子步 `maxDtToLimitRatio≤1`。
- 适用条件：`β` 有限非负（配置校验，0 合法，负数拒绝）、`z_b` 在子步内固定、`basal_melt` 与 H 无关、非负夹零仅作诊断；不覆盖真实气候反馈、水文耦合或高阶冰流。该限制不证明全局/耦合系统稳定。

**3.10 FIX-06 符号契约与 source_dt_cap 冗余性**

- 配置契约：`smb.type∈{constant,ela_linear}`；`ela_linear` 的 `beta_s_inv` 必须有限且 `≥0`（β=0 合法，无高程反馈；β<0/NaN/Inf 拒绝，模块关闭时也拒绝负 β）。`ela_elevation_m`/`constant_m_s` 必须有限。
- 默认 `safety=0.2`（通量关闭、β=1e-3）：行和上限 `0.4/β=400s`，`source_dt_cap=1/β=1000s`，实际 `dtLimit=400s`；实测最大子步长 `400s`、10 子步 ⇒ 源项上限冗余。
- 高 `safety=0.9`（合法 <1，通量关闭、β=1e-3）：行和上限 `1.8/β=1800s`，`source_dt_cap=1000s`，实际 `dtLimit=1000s`；实测最大子步长 `1000s`、4 子步 ⇒ 源项上限实际生效。两组均满足 `maxDtToLimitRatio≤1`。
- 正向反馈核验：三档 β 的首步放大比分别为 `1.00002 / 1.002 / 1.2`，等于 `1+β·dt`；H 单调增长，作为正反馈，不作为振荡误报。

## 4. 适用范围与红线

- 适用：缓坡、浅冰、慢速谷冰川的**教学演示**；SIA 为降阶近似，**不是高阶冰流模型**。
- 侵蚀功率律、滑动参数化、沉积账本均为 P2 经验/概念表达，**不是普适物理定律**，未标定、跨尺度不可套用。
- 冰面下降 ≠ 基岩侵蚀：`∂s/∂t=∂z_b/∂t+∂H/∂t`，三贡献（SMB/通量/侵蚀）分账显示。
- 高度场单值面：不表达冰体倒悬、冰崖崩解、洞穴。
- 不做影视渲染；导出的场/账本供后续 Blender/Three.js 表现层消费；显示缩放与真实米制分离，禁止垂直夸张/贴图凹陷伪造侵蚀（见数据契约 §6、`STAGE33_MODEL_DESIGN.md` §7）。
- 稳定性结论为经验性保守界限（§3.7、§3.8、§3.9、§3.10），**不是无条件稳定证明**，也不宣称已完成严格全局谱分析；完整 Jacobian 依赖含滑动五点 `i±2`，SMB 以 `βI` 加入行和并叠加保守时间分辨率上限 `source_dt_cap`（非防振荡上限）（§3.8.1、§3.9.2、§3.10）。
- 指数支持范围见 §3.7.4；`sliding_p_s<1` 等奇异参数被明确拒绝，不进入计算。

## 5. 参数与真实性

- 全部教学默认参数 `calibrated=false`（见 `src/config.mjs` `PARAM_DEFS` 与导出元数据 `param_metadata`）。
- `glen_A` 时间单位 s、应力单位 Pa（SI），禁止与年/bar 混用；`erosion_K` 单位随 `p_e` 变化。
- 参数来源：R-14/R-15（Glen/SIA）、S-02（Bueler）、S-03（Hallet）、S-04（Herman）；均为归属说明，非本项目标定。
- FIX-03 指数支持范围：`glen_n∈[1,4]`、`sliding_p_s∈[1,4]`、`sliding_q_s∈[0,2]`。其中 `p_s<1` 因坡度趋零时导数奇异被拒绝，非"通过校验却在计算中产生 NaN/Inf"；范围写入 `param_metadata.scope` 与数据契约。
- FIX-06 SMB 配置：`smb.type∈{constant,ela_linear}`；`beta_s_inv` 必须有限且 `≥0`（负数/NaN/Inf 拒绝，模块关闭时也拒绝负 β），`ela_elevation_m`/`constant_m_s` 必须有限；非法值明确拒绝，不进入显式源项时间分辨率上限计算。constant SMB 与模块关闭时源项导数为 0。

## 6. 复现

```bash
cd experiments/TerrainFoundation08
node tests/run_all.mjs                    # 全量验证 -> outputs/test_log.json
node scripts/run_example.mjs              # 全模块示例 -> outputs/example_full/
node scripts/run_example.mjs configs/example_m1_core.json outputs/example_m1_core
```
环境：Node ≥18（实测 v22.23.4），零外部依赖。同配置两次独立运行场/账本/历史 SHA-256 一致（见各 `simulation_result.json` 的 `reproducibility`）。

## 7. 关联
`STAGE33_TEST_REPORT.md`（测试结果与残差）｜`STAGE33_GAP.md`（缺口）｜`README.md`（入口）｜`STAGE33_DATA_CONTRACT.md`（字段口径）
