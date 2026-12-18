# STAGE33 实现说明：冰川运动与侵蚀教学模型（核心求解器）

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**（教学近似，未标定，未做物理验证）
> 分支：`learning/terrain-foundation-08`｜代码基线提交：见 Git HEAD｜日期：2026-12-19
> 本版对应 `TASK-STAGE33-02-FIX-03`：非线性通量切线稳定性推导与离散 Jacobian 行和实现、指数范围收紧、独立稳定性验证、V8 解释修订。保留 FIX-02 的 M1–M5 实现；FIX-02 对应修正 A（时间步）、B（stride 账本）、C（V8）、D（V12 定义恢复）、E（时间序列账本）。
> 依据：`STAGE33_THEORY.md`、`STAGE33_ALGORITHMS.md`、`STAGE33_DATA_CONTRACT.md`、`STAGE33_VALIDATION_PLAN.md`（研究/设计阶段文档，均经 FIX-01 修订）
> 性质：**可运行的教学数据模型**，不是高阶冰川预测模型，不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 已实现 / 已测试 / 未实现 / 失败

| 模块 | 内容 | 状态 | 测试 |
|---|---|---|---|
| 前置 | 字段统一、SI 单位、参数来源/标定/真实性元数据 | 已实现 | V1 量纲链 |
| M1 | 1D 等距 SIA + Glen 核心、守恒面通量、边界、冰缘、非负夹零、**切线口径离散 Jacobian 稳定性 + 自适应子步** | 已实现（FIX-02-A 时间步；FIX-03 A 稳定性口径修订） | V1/V2a/V2b/V3-1D/V4/V6/V7/V8 PASS；A-TIMESTEP/A-STABILITY/FIX03-* PASS |
| M2 | SMB（ELA/常数）、积累/消融分项、底部融化单列、冰量账本 | 已实现 | V5/M2-LEDGER PASS |
| M3 | Weertman 滑动、标量/向量分离、独立 2D 方向函数、平坡/无冰/N<=0/C_s=0/回归 | 已实现（1D 求解器 + 2D 方向函数） | M3-SLIDE PASS（12 项） |
| M4 | 经验侵蚀 `Ė=K_g|u_b|^p_e`、基底独立更新、磨蚀/拔蚀概念标签、**每子步入账 + stride 累计基底更新** | 已实现（FIX-02-B 修正） | V9/M4-DISTINCT/B-STRIDE(stride=1/2/4) PASS |
| M5 | 碎屑产生—搬运—沉积—输出概念账（底碛/侧碛/终碛/冰水）、独立残差、**每子步产生与侵蚀同步** | 已实现（FIX-02-B 修正） | V10/B-STRIDE PASS |
| 时间序列 | 每快照携带当前时刻账本/诊断，末帧与总账一致 | 已实现（FIX-02-E 修正） | E-SNAPSHOT PASS |
| 稳定性（FIX-03） | 割线→切线、离散 Jacobian 行和上界、指数范围拒绝、6 项独立验证 | 已实现 | FIX03-GLEN/SLIDE/COUPLED/STRESS/NEARZERO/REJECT 全 PASS |
| 全量 | 27 项自动验证（含 V12 NOT_RUN）、负向测试、日志与残差报告 | 已执行 | **26 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 按原始定义未运行，不计入 PASS；见 `STAGE33_TEST_REPORT.md`） |
| V12 原始定义 | Bueler 2005 相似解 / Glimmer-CISM 独立对照 | **NOT_RUN / PLANNED**（FIX-02-D 恢复定义，静止解独立为 ANALYTIC-STEADY） | 未运行，见测试报告 §6 协议 |
| 完整 2D SIA 求解器 | 二维冰厚演化 PDE | **本轮未实现**（任务要求仅 1D 求解器 + 独立 2D 方向函数） | 未测试 |
| 真实沉积动力学/粒径分选 | — | 未实现（概念账本替代） | 未测试 |
| 高阶冰流（Blatter/POM/Stokes） | — | 未实现（超出 P2 范围） | 未测试 |
| 参数标定、真实冰川数据同化 | — | 未实现（GAP-198 OPEN） | 未测试 |

测试失败记录：最终运行 0 项 FAIL、1 项 NOT_RUN（V12，按原始定义未运行）。FIX-03 开发中 2 项问题（非法压力构造期即拒绝需适配测试 try 范围；倾斜床面下 H_max 上升是物理而非振荡，改用数值爆炸跳变判据）均已定位修正，未放宽判据、未删除用例。FIX-02 开发中 3 项问题（A-STABILITY 断言口径错误并暴露"子步间未重算上限"的真实缺陷、高滑动激励不足、V8 初始离散偏差致 L2 非单调）亦记录于 `STAGE33_TEST_REPORT.md` §5。FIX-01 阶段 5 项历史失败同节可查。

## 2. 代码结构

```
experiments/TerrainFoundation08/
├── package.json                  # ESM 零依赖声明（Node built-ins only）
├── src/
│   ├── config.mjs                # 字段别名归一化、SI 参数元数据、配置校验
│   ├── grid.mjs                  # 1D 网格、坡度、2D 下坡单位向量
│   ├── solver.mjs                # Glacier1D：分阶段守恒求解器 + 四账本 + 动态子步 + 快照账本
│   ├── physics/
│   │   ├── glen.mjs              # SIA/Glen 面通量、2D 通量向量、割线参考步长
│   │   ├── sliding.mjs           # Weertman 滑动（标量/向量分离、2D 方向函数）
│   │   ├── stability.mjs         # FIX-03：切线扩散系数、离散 Jacobian 行和上界、指数支持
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
│   ├── fix03_stability.mjs       # FIX-03：独立 Jacobian 稳定性验证（6 组）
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
- `SMB = β(s - z_ELA)`（`β>0` 高处积累）或常数；底融单独项 `basal_melt_m_s≥0`。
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

**3.7.2 离散 Jacobian 行和界限**

1. 离散更新：`F_i(H) = -(q_{i+1}(H)-q_i(H))/dx`，`H^{k+1} = H^k + dt·F(H^k)`。
2.  Jacobian `J_ij = ∂F_i/∂H_j`；只取三对角 `j∈{i-1,i,i+1}`（1D 显式模板的实际耦合范围）。
3.  Gershgorin 行和上界 `R = max_i Σ_j |J_ij|`；通量扩散项的特征值实部 ≤0，显式 Euler 的稳定条件为 `dt ≤ 2/R`（再乘 `safety=0.2` 留余量）。
4.  `J_ij` 由**数值前向/中心差分**对实际离散通量函数取值，不依赖解析切线假设；因此自动覆盖 `min(H_L,H_R)`、面/中心坡度差异与滑动 H 依赖。
5.  每子步重算 `R`；`R=0`（静止/无通量）时上限为 `Infinity`。不满足（`n_sub > cap`、上限非有限）时明确抛错。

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

该界限是**经验性保守稳定性界限**，不是严格全局稳定性证明：非线性通量、面冰厚 `min` 分支、边界通量、SMB/底融与多过程耦合未做全局谱分析；未宣称无条件稳定。独立测试自行用前向差分 Jacobian 估计界限，不读取求解器返回的界限。

## 4. 适用范围与红线

- 适用：缓坡、浅冰、慢速谷冰川的**教学演示**；SIA 为降阶近似，**不是高阶冰流模型**。
- 侵蚀功率律、滑动参数化、沉积账本均为 P2 经验/概念表达，**不是普适物理定律**，未标定、跨尺度不可套用。
- 冰面下降 ≠ 基岩侵蚀：`∂s/∂t=∂z_b/∂t+∂H/∂t`，三贡献（SMB/通量/侵蚀）分账显示。
- 高度场单值面：不表达冰体倒悬、冰崖崩解、洞穴。
- 不做影视渲染；导出的场/账本供后续 Blender/Three.js 表现层消费；显示缩放与真实米制分离，禁止垂直夸张/贴图凹陷伪造侵蚀（见数据契约 §6、`STAGE33_MODEL_DESIGN.md` §7）。
- 稳定性结论为经验性保守界限（§3.7），**不是无条件稳定证明**，也不宣称已完成严格全局谱分析。
- 指数支持范围见 §3.7.4；`sliding_p_s<1` 等奇异参数被明确拒绝，不进入计算。

## 5. 参数与真实性

- 全部教学默认参数 `calibrated=false`（见 `src/config.mjs` `PARAM_DEFS` 与导出元数据 `param_metadata`）。
- `glen_A` 时间单位 s、应力单位 Pa（SI），禁止与年/bar 混用；`erosion_K` 单位随 `p_e` 变化。
- 参数来源：R-14/R-15（Glen/SIA）、S-02（Bueler）、S-03（Hallet）、S-04（Herman）；均为归属说明，非本项目标定。
- FIX-03 指数支持范围：`glen_n∈[1,4]`、`sliding_p_s∈[1,4]`、`sliding_q_s∈[0,2]`。其中 `p_s<1` 因坡度趋零时导数奇异被拒绝，非"通过校验却在计算中产生 NaN/Inf"；范围写入 `param_metadata.scope` 与数据契约。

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
