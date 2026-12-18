# STAGE33 实现说明：冰川运动与侵蚀教学模型（核心求解器）

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**（教学近似，未标定，未做物理验证）
> 分支：`learning/terrain-foundation-08`｜代码基线提交：见 Git HEAD｜日期：2026-12-19
> 依据：`STAGE33_THEORY.md`、`STAGE33_ALGORITHMS.md`、`STAGE33_DATA_CONTRACT.md`、`STAGE33_VALIDATION_PLAN.md`（研究/设计阶段文档，均经 FIX-01 修订）
> 性质：**可运行的教学数据模型**，不是高阶冰川预测模型，不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 已实现 / 已测试 / 未实现 / 失败

| 模块 | 内容 | 状态 | 测试 |
|---|---|---|---|
| 前置 | 字段统一、SI 单位、参数来源/标定/真实性元数据 | 已实现 | V1 量纲链 |
| M1 | 1D 等距 SIA + Glen 核心、守恒面通量、边界、冰缘、非负夹零、稳定性检查 | 已实现 | V1/V2a/V2b/V3-1D/V4/V6/V7/V8/V12 全 PASS |
| M2 | SMB（ELA/常数）、积累/消融分项、底部融化单列、冰量账本 | 已实现 | V5/M2-LEDGER PASS |
| M3 | Weertman 滑动、标量/向量分离、独立 2D 方向函数、平坡/无冰/N<=0/C_s=0/回归 | 已实现（1D 求解器 + 2D 方向函数） | M3-SLIDE PASS（12 项） |
| M4 | 经验侵蚀 `Ė=K_g|u_b|^p_e`、基底独立更新、磨蚀/拔蚀概念标签 | 已实现 | V9/M4-DISTINCT PASS |
| M5 | 碎屑产生—搬运—沉积—输出概念账（底碛/侧碛/终碛/冰水）、独立残差 | 已实现 | V10 PASS |
| 全量 | 16 项自动验证、负向测试、测试日志与残差报告 | 已执行 | 16/16 PASS（见 `STAGE33_TEST_REPORT.md`） |
| 完整 2D SIA 求解器 | 二维冰厚演化 PDE | **本轮未实现**（任务要求仅 1D 求解器 + 独立 2D 方向函数） | 未测试 |
| 真实沉积动力学/粒径分选 | — | 未实现（概念账本替代） | 未测试 |
| 高阶冰流（Blatter/POM/Stokes） | — | 未实现（超出 P2 范围） | 未测试 |
| 参数标定、真实冰川数据同化 | — | 未实现（GAP-198 OPEN） | 未测试 |

测试失败记录：最终运行 0 项失败。开发过程中曾出现 5 项失败（V2b 网格中心错位、V7 消融量不足、M3 滑动系数量级致数值发散、M4 平坦基底无坡度、V10 同源），均通过**修正测试配置/数值量级**解决，未修改物理公式、未放宽判据、未删除失败用例；过程详见 `STAGE33_TEST_REPORT.md` §5。

## 2. 代码结构

```
experiments/TerrainFoundation08/
├── package.json                  # ESM 零依赖声明（Node built-ins only）
├── src/
│   ├── config.mjs                # 字段别名归一化、SI 参数元数据、配置校验
│   ├── grid.mjs                  # 1D 网格、坡度、2D 下坡单位向量
│   ├── solver.mjs                # Glacier1D：分阶段守恒求解器 + 四账本
│   ├── physics/
│   │   ├── glen.mjs              # SIA/Glen 面通量、2D 通量向量、稳定性步长
│   │   ├── sliding.mjs           # Weertman 滑动（标量/向量分离、2D 方向函数）
│   │   ├── erosion.mjs           # 经验侵蚀功率律、机制标签
│   │   └── smb.mjs               # SMB 与符号统计
│   └── ledger/
│       ├── ice_ledger.mjs        # 冰量账本（夹零诊断单列）
│       └── sediment_ledger.mjs   # 碎屑/沉积账本 + 侵蚀账本
├── tests/
│   ├── helpers.mjs               # 测试框架（真实执行、禁止预填 PASS）
│   ├── v1_v8_core.mjs            # M1 核心验证
│   ├── m2_m5_processes.mjs       # M2-M5 过程验证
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
- 稳定性：`dt ≤ safety·dx²/(2·D_max)`，`D=C·H^(n+2)|∇s|^(n-1)`，`safety=0.2`；初始化时检查，超限拒绝。

### 3.2 M2 · SMB 与冰量账
- `SMB = β(s - z_ELA)`（`β>0` 高处积累）或常数；底融单独项 `basal_melt_m_s≥0`。
- 账本：`V_end = V_init + 积累 + 消融(负) - 底融 + 流入 - 流出 + 夹零诊断`；残差单列。

### 3.3 M3 · 底部滑动（标量/向量严格分离）
- `τ_b = ρgH|∇s|`；`N = ρgH - P_w`；`u_b = C_s·τ_b^p_s/N^q_s`（标量大小，≥0）
- 方向：`ê_↓ = -∇s/|∇s|`；`u_b_vector = u_b·ê_↓`；`q_slide = H·u_b_vector`
- 总通量：`q_i = q_def + q_slide`（1D 保留有符号 `q_x`；2D 分量由独立方向函数给出）
- 边界：`N≤0` 按 `pressure_policy` 拒绝或显式截断；平坡/无冰 `u_b=0`；`C_s=0` 退化到 M1。

### 3.4 M4 · 侵蚀
- `Ė_g = K_g·|u_b|^p_e` [m/s]（仅标量大小）；`∂z_b/∂t = -Ė_g`
- 磨蚀/拔蚀仅作概念标签分账（`abrasion_fraction`），**不宣称统一物理定律**。

### 3.5 M5 · 碎屑/沉积概念账
- `produced = E_vol·debris_fraction`；`produced = Δtransit + Σdeposit + export`（残差单列）
- 分类：底碛/侧碛/终碛/冰水；转移比例/权重可配置；沉积≤可用存量，禁止凭空产生。

## 4. 适用范围与红线

- 适用：缓坡、浅冰、慢速谷冰川的**教学演示**；SIA 为降阶近似，**不是高阶冰流模型**。
- 侵蚀功率律、滑动参数化、沉积账本均为 P2 经验/概念表达，**不是普适物理定律**，未标定、跨尺度不可套用。
- 冰面下降 ≠ 基岩侵蚀：`∂s/∂t=∂z_b/∂t+∂H/∂t`，三贡献（SMB/通量/侵蚀）分账显示。
- 高度场单值面：不表达冰体倒悬、冰崖崩解、洞穴。
- 不做影视渲染；导出的场/账本供后续 Blender/Three.js 表现层消费；显示缩放与真实米制分离，禁止垂直夸张/贴图凹陷伪造侵蚀（见数据契约 §6、`STAGE33_MODEL_DESIGN.md` §7）。

## 5. 参数与真实性

- 全部教学默认参数 `calibrated=false`（见 `src/config.mjs` `PARAM_DEFS` 与导出元数据 `param_metadata`）。
- `glen_A` 时间单位 s、应力单位 Pa（SI），禁止与年/bar 混用；`erosion_K` 单位随 `p_e` 变化。
- 参数来源：R-14/R-15（Glen/SIA）、S-02（Bueler）、S-03（Hallet）、S-04（Herman）；均为归属说明，非本项目标定。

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
