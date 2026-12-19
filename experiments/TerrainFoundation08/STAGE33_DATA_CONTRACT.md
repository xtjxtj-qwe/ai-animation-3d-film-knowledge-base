# STAGE33 数据契约（设计）

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**（研究/设计阶段原归属 R0_RESEARCH；实现阶段未标定、未做物理验证）
> 分支：`learning/terrain-foundation-08-fix05`（基线 `7fd2609270b4f1b3a0f31b409ea2f15c407f51a3`）｜日期：2026-12-19
> 原则：单位显式、来源可追溯、适配/标定状态标注、四账本分离、显示缩放与真实几何分离。
> 本文件既是字段口径，也记录当前实现状态；未实现/未验证字段不得被当作已完成。

## 0. 状态总览（FIX-05 同步）

| 类别 | 字段/能力 | 当前状态 | 依据 |
|---|---|---|---|
| 已实现并实测 | 1D 网格、H/bed/surface、`dx`、`cell_area`、closed/flux/open 边界、四账本、SMB/滑动/侵蚀/沉积、逐帧快照、稳定性诊断 | 已实现；42 项回归 41 PASS / 1 NOT_RUN | `outputs/test_log.json`、`STAGE33_IMPLEMENTATION.md` |
| 已实现并实测（FIX-06） | SMB β 对角源项、`R_max` 含 `|β|`、`source_dt_cap=1/β`、β≥0 有限校验、边界函数直接断言、正反馈口径与 safety 对照 | 已实现；FIX05-*/FIX06-* 全 PASS | `src/physics/smb.mjs`、`src/physics/stability.mjs`、`tests/fix05_*.mjs`、`tests/fix06_*.mjs` |
| 设计字段，尚未验证 | `ny`、2D `x/y`、`dy`、`grid_nodes`、`no_data_mask`、`slope_y`、2D 守恒与支撑半径 | **未实现/未验证**；1D 求解器 + 独立 2D 方向函数不等于 2D 求解器 | §1、GAP-214/GAP-192 OPEN |
| 设计字段，尚未验证 | `source_refs`、真实性自动 schema 验收、外部专家审阅、真实冰川数据同化 | **未实现/未验证**；不得声称真实数据验证或 `PHYSICS_VALIDATED` | GAP-198/199/200/211 OPEN |
| 明确 NOT_RUN | Bueler 2005 相似解 / Glimmer-CISM 独立对照（V12） | **NOT_RUN**，不计入 PASS | `STAGE33_TEST_REPORT.md` §6 |

## 1. 空间与网格

| 字段 | 含义 | 单位 | 布局/约束 |
|---|---|---|---|
| `coordinate_system` | 坐标系标识 | 字符串 |  Cartesian ENU（x 东、y 北、z 向上）；须记录基准/投影（如适用） |
| `x`, `y` | 单元中心平面坐标 | m | 1D 仅 `x`；2D `x,y`；原点与方向固定 |
| `origin_m` | 网格原点 | m | `[x0,y0,z0]` |
| `nx`, `ny` | 网格数 | — | 1D 时 `ny=1` |
| `dx`, `dy` | 网格间距 | m | **独立字段，禁止统一 `cell_size`**；非等距支持 `dx≠dy` |
| `cell_area_m2` | 单元面积 | m² | `dx·dy`（1D 用单位宽度 × dx，须声明） |
| `grid_layout` | 网格布局 | 枚举 | `cell_centered` / `grid_nodes`（沿用 Stage29/32 口径） |
| `bed_elevation_m` | 基底高程 `z_b` | m | 数组，与 `x,y` 对齐；初值固定，M4 后可更新 |
| `ice_thickness_m` | 冰厚 `H` | m | 数组，**非负**；无冰区 `H=0` |
| `surface_elevation_m` | 冰面高程 `s` | m | 派生量 `s = z_b + H`；须与两者同基准 |
| `no_data_mask` | 无效单元掩膜 | bool 数组 | 边界/空洞；掩膜单元不参与通量与账本 |
| `non_uniform_strategy` | 非等距支持策略 | 字符串 | 记录"显式 dx/dy + 面积加权 + 邻距 √((Δi dx)²+(Δj dy)²)" |

## 2. 物理参数（每项含：数值/单位/来源/适用范围/是否标定/不确定性/真实性）

| 字段 | 数值（教学默认） | 单位 | 来源 | 适用范围 | 标定 | 不确定性 | 真实性 |
|---|---|---|---|---|---|---|---|
| `rho_ice_kg_m3` | 910 | kg m⁻³ | 教材常数 | 纯冰；不含碎屑/气泡修正 | 否 | 低（常数）但密度假设有系统误差 | P2 |
| `gravity_m_s2` | 9.81 | m s⁻² | 常数 | 局地重力 | 否 | 可忽略 | 常数 |
| `glen_A` | 依温度（如 −10℃ 量级 10⁻²⁴） | Pa⁻ⁿ s⁻¹（n=3 时 Pa⁻³ s⁻¹） | Glen 1955 / Rutt 2009 | 天然冰需 `A(T)` 标定 | 否 | 高（温度/结构/杂质敏感） | P2 |
| `glen_A_temp_K` | 教学设定 | K | 输入 | 与 `glen_A` 配对 | 否 | 中 | P2 |
| `glen_n` | 3 | — | Glen 1955（实验≈3.2） | 模型常用 3；**FIX-03 支持 [1,4]**，超出配置拒绝 | 否 | 中 | P2 |
| `surface_mass_balance_m_s` | 场/参数 `β(z-z_ELA)` | m ice-eq. s⁻¹ | 教学示例 | 正=积累，负=消融 | 否 | 高（气候简化） | P0/P2 |
| `smb.beta_s_inv`（设计别名 `smb_gradient_beta_s_inv`） | 教学取值 | s⁻¹ | 教学示例 | `SMB=β(z_b+H-z_ELA)` 的斜率；**契约 β∈[0,+∞) 且有限**，β=0 合法（无高程反馈），负 β/非有限 β 由配置拒绝；已实现为显式对角源项导数 | 否 | 高 | P2 |
| `ela_elevation_m` | 教学取值 | m | 教学示例 | 平衡线高度 | 否 | 高 | P2 |
| `basal_melt_m_s` | 0（默认） | m s⁻¹ | 简化 | 底部融化，≥0 | 否 | 高 | P2 |
| `sliding_C` | 教学取值 | 随 `p_s,q_s` 定 | Weertman 型经验 | 置 0 可关闭滑动 | 否 | 高 | P2 |
| `sliding_p_s` | 3（示例） | — | 经验 | 底部剪应力指数；**FIX-03 支持 [1,4]**；`p_s<1` 时坡度趋零导数奇异，配置拒绝 | 否 | 高 | P2 |
| `sliding_q_s` | 1（示例） | — | 经验 | 有效压力指数；**FIX-03 支持 [0,2]** | 否 | 高 | P2 |
| `effective_pressure_min_Pa` | 小正数 | Pa | 数值下限 | 防 `N≤0` 除零；真实水文未解 | 否 | 高 | P2 |
| `basal_water_pressure_Pa` | 0 或给定场 | Pa | 教学简化 | `N=ρ_i g H - P_w` | 否 | 高 | P2 |
| `erosion_K` | 教学取值 | `(m s⁻¹)^(1-p_e)` 等，随 `p_e` | Hallet 1996 综述量级（S-03）；非两篇 2015 研究共同值 | 无普适值；跨尺度不可套；文献个例非本项目已标定参数 | 否 | 极高（跨 3–4 数量级） | P2 |
| `erosion_p_e` | 2（示例） | — | Herman et al. 2015（S-04，阿尔卑斯快速流个例）支持的经验示例 | 非普适；拔蚀/quarrying 指数不同（S-05） | 否 | 高 | P2 |
| `debris_fraction` | 教学取值 | — | 概念 | 岩屑保留比例 | 否 | 极高 | P2 |
| `deposition_params` | 概念参数 | 依规则 | 概念账本 | 不宣称定量粒径关系 | 否 | 极高 | P2 |

> 单位陷阱：`A` 在文献中可能以 a（年）或 s、Pa 或 bar 给出；`K_g` 单位随 `p_e` 变化。实现前必须统一到 SI 并记录换算（验证 V1/V9）。

## 3. 时间与边界

| 字段 | 含义 | 单位 | 约束 |
|---|---|---|---|
| `t_start_s`, `t_end_s` | 起止物理时间 | s | 总模拟时长；动画加速比另记 |
| `dt_ice_s` | 冰流/冰厚名义时间步 | s | 受动态稳定性上限约束；不足时自动切子步。**FIX-06 上限口径：`R_max = max_i(Σ_j|J_flux,ij| + |β|)`，其中 `J_flux` 为完整离散通量 Jacobian（扰动所有状态，含滑动链 i±2 五点依赖），`β` 为 SMB 显式对角源项导数（有限非负）；实际子步 `dt_sub ≤ min(remaining, safety·2/R_max, source_dt_cap)`，`source_dt_cap = 1/β`（β=0 时 `Infinity`），`safety=0.2`。`source_dt_cap` 仅为显式源项保守时间分辨率上限（放大因子 `1+β·dt≤2`），**不是防反号/防振荡证明**，也不证明耦合系统稳定（见实现说明 §3.8/§3.9/§3.10）** |
| `dt_ero_s` | 侵蚀步（实现保留字段） | s | 当前实现每个实际子步均计算侵蚀，本字段不作为跳过依据 |
| `ero_stride` | 基底刷新 stride | 整数 | 必须为正整数；`>1` 时**侵蚀/碎屑仍每子步累计**，仅把基底更新延迟到 stride 边界（用累计区间侵蚀深度）；末步强制 flush |
| `max_substeps_per_step` | 单主步最大子步数 | 整数 | 必须为正整数；超过则明确报错（`stability.failed=true`），不静默继续 |
| 实际子步长 | 每子步 `dt_sub = min(remaining, dt_limit_current)` | s | 每子步按当前状态重算上限；`dt_sub ≤ 当时上限`；终止时间精确等于 `t_end_s`（末段部分步，禁止 `Math.round` 越界） |
| `time_acceleration_ratio` | 动画加速比 | — | 每帧物理年数；必须标注 |
| `initial_condition` | 初始场集合 | 对象 | `{H0, zb0, s0, T0(若用), seed}` |
| `accumulation_zone` | 积累区定义 | 表达式/掩膜 | `ḃ>0`（通常 `z>z_ELA`） |
| `ablation_zone` | 消融区定义 | 表达式/掩膜 | `ḃ<0` |
| `boundary_flux_in_m2_s` | 上游/侧边界流入通量 | m² s⁻¹ | 进冰量账本；无流入则 0 |
| `boundary_flux_out_m2_s` | 下游/出口流出通量 | m² s⁻¹ | 由 `q_i·n` 计算并出账 |
| `boundary.{left,right}.type` | 边界类型 | 枚举 | `closed`（面通量=0）/ `flux`（固定 `value_m2_s`）/ `open`（复制相邻内部面通量）。**FIX-04：由 `grid.applyBoundaryFlux` 统一实现，求解器推进与稳定性估计共用，禁止稳定性估计单方面固定置零边界面；FIX-05：`FIX05-BOUNDARY` 直接断言左右边界、非法/缺失配置与内部面不变，生产函数未改** |
| `no_ice_rule` | 无冰区处理 | 字符串 | `H=0 ⇒ q_i=0,u_b=0,Ė_g=0` |
| `random_seed` | 随机种子 | 整数/null | 仅概念/扰动过程使用；默认 null（确定性） |
| `clamp_records` | 夹零事件记录 | 数组 | 冰厚/侵蚀/沉积夹零的体积诊断，不进守恒 |

### 3.1 稳定性字段定义（FIX-06 唯一口径）

| 字段 | 含义 | 单位/取值 | 口径 |
|---|---|---|---|
| `J_flux` / `J` | 完整离散通量 Jacobian，`J_ij=∂F_i/∂H_j`，`F_i=-(q_{i+1}-q_i)/dx` | 矩阵 (1/s) | 由 `fullJacobian()` 扰动**所有状态变量**得到，不预设三点/五点模板；滑动开启时实测支撑半径 2，仅 Glen 时为 1。不含 SMB/底融。 |
| `supportRadius` | `jacobianStability()` 观测到的最大非零 `|j-i|` | 整数 | 仅描述 `J_flux` 稀疏结构（Glen=1、滑动=2）；`i±2` 贡献实测约 43.6%，`i±3` 为零；不代表稳定性证明。 |
| `fluxRmax` | `max_i Σ_j|J_flux,ij|` | 1/s | 仅通量散度的 Gershgorin 行和。 |
| `sourceRowSum` | SMB 源项对角绝对值 `|β|` | 1/s | `β=∂SMB/∂H`（有限非负）；constant SMB/模块关闭时为 0。 |
| `Rmax` | `max_i (Σ_j|J_flux,ij|+|β|)` | 1/s | 通量 + 显式 SMB 源项的总行和上界；用于经验步长策略，不是严格谱半径。 |
| `sourceDtCap_s` | 显式源项保守时间分辨率上限 `source_dt_cap = 1/β` | s | β=0 时为 `Infinity`。源项放大因子 `g=1+β·dt`，正 β 下 `g>1` 是正反馈增长；上限仅保证 `g≤2`，不防振荡、不证明稳定。旧字段 `sourceDtLimit_s` 保留为兼容别名。默认 `safety=0.2` 时行和策略 `0.4/β` 更严，源项上限冗余；`safety=0.9` 时源项上限生效。 |
| 实际步长 | `dt_sub = min(remaining, safety·2/Rmax, source_dt_cap)` | s | 每个子步按当前状态重算；`maxDtToLimitRatio≤1`；源项上限与行和策略均非严格稳定性证明。 |

## 4. 质量账本（四类分离，字段口径）

### 4.1 冰体积账本 `[m³]`

| 字段 | 含义 |
|---|---|
| `ice_volume_initial_m3` | `∫H₀ dA` |
| `surface_accumulation_m3` | `∫_{ḃ>0} ḃ dA dt` |
| `surface_ablation_m3` | `∫_{ḃ<0} ḃ dA dt`（负值） |
| `basal_melt_m3` | `∫ḃ_b dA dt` |
| `boundary_inflow_m3`, `boundary_outflow_m3` | `∮q_i·n dl dt` |
| `ice_volume_final_m3` | `∫H_end dA` |
| `ice_residual_m3` | `V_end - (V_init + 累积+消融+底部融+流入−流出)` |

### 4.2 基岩侵蚀账本 `[m³]`

| 字段 | 含义 |
|---|---|
| `erosion_volume_m3` | `∫Ė_g dA dt`，`Ė_g ≥ 0`；**每个实际子步**累计，`ero_stride>1` 不丢弃中间步 |
| `erosion_by_abrasion_m3`, `erosion_by_plucking_m3` | 若分机制记账（概念分离）；和 = `erosion_volume_m3` |
| `bed_elevation_change_m` | `Δz_b = -∫Ė_g dt + Ḋ_b·dt`；`ero_stride>1` 时用累计区间侵蚀深度在 stride 边界一次性刷新 |
| 互核约束 | `erosion_volume_m3 = bed_elevation_change_m × (n·dA)`；`debris_produced_m3 = erosion_volume_m3 × debris_fraction`（stride=1/2/4 均须成立） |

### 4.3 碎屑/沉积账本 `[m³]`

| 字段 | 含义 |
|---|---|
| `debris_produced_m3` | 侵蚀产生岩屑（概念系数） |
| `debris_in_transit_m3` | 搬运中存量 |
| `deposit_ground_m3`, `deposit_lateral_m3`, `deposit_terminal_m3`, `deposit_outwash_m3` | 底碛/侧碛/终碛/冰水（概念分类） |
| `deposit_export_m3` | 边界输出 |
| `sediment_residual_m3` | `produced - (Δtransit + Σdeposit + export)` |

### 4.4 约束

- 三个残差（冰/侵蚀/碎屑）**分别**报告；禁止用冰量残差吸收侵蚀/沉积误差。
- 夹零量 `clamp_records` 单独报告，不并入任何账本公式（参照 Stage32 FIX-01 教训）。
- 账本字段随时间序列输出，逐帧可核对。

## 5. 输出场与元数据

| 类别 | 字段 |
|---|---|
| 状态场（时间序列） | `bed_elevation_m`、`ice_thickness_m`、`surface_elevation_m` |
| 派生场（速度） | `ub_magnitude_m_s`（滑动速度标量大小，≥0）、`ux_velocity_m_s`、`uy_velocity_m_s`（二维速度向量分量，沿冰面下坡） |
| 派生场（通量，有符号向量分量） | `flux_def_x_m2_s`、`flux_def_y_m2_s`、`flux_slide_x_m2_s`、`flux_slide_y_m2_s`；1D 时 `y` 分量缺省，`x` 为**有符号**唯一通量 `q_x` |
| 派生场（其他） | `effective_pressure_Pa`、`slope_x`、`slope_y`（`∇s` 分量，供 V3 方向校验） |
| 过程场 | `smb_m_s`、`erosion_rate_m_s`、`deposition_thickness_m` |
| 账本 | §4 全部字段（逐步/总账） |
| 时间序列快照 | 每帧含 `time_s`、状态场、`volume_m3`、`ice_residual_now_m3`、`ledgers.{ice,erosion,sediment}`（**当前时刻**累计快照，非最终账本复制）、`diagnostics.*`（过程场）、末帧 `final=true` 且账本=总账 |
| 稳定性诊断 | `stability.{dtLimitInitial,dtLimitMin_s,dtActualMax_s,dtLimitGlenSecantOnlyInitial(仅参考,禁作步长依据),nSubstepsTotal,maxSubstepsPerStep,substepEvents,maxDtToLimitRatio,Rmax,fluxRmax,sourceRowSum,sourceDtCap_s,sourceDtLimit_s(兼容别名),tangentRatioMax,basis,failed,failureReason}`；`maxDtToLimitRatio ≤ 1`；`basis='FIX-06 empirical conservative Jacobian row-sum + source_dt_cap (beta>=0; not a proof)'`。**FIX-04/05/06：`jacobianStability()` 返回 `supportRadius`（Glen=1、滑动=2）、`structure[i].deps`、`J`（完整通量 Jacobian）、`fluxRowSums`/`rowSums`、`empiricalDtLimit`/`sourceDtCap`/`dtLimit`（`sourceDtLimit` 为兼容别名）；`grid.applyBoundaryFlux` 为共享边界实现。字段含义见 §3.1。** |
| 元数据 | `version`、`schema_version`、`params`、`source_refs`、`truth_label`（P0/P1/P2）、`status`（PLANNED/…）、`time_acceleration_ratio`、`seed`、`hash` |

> 速度/通量口径（强制）：`ub_magnitude_m_s` 是标量大小；`ux/uy_velocity_m_s` 是向量分量，方向由底部驱动剪应力向量 `τ_b_vector`（沿冰面下坡 `ê_↓ = -∇s/|∇s|`）确定。约束 `q_slide = H·u_b_vector`、`q_i = q_def + q_slide` 为**向量关系**；禁止把二维标量速度直接当作向量参与通量计算。1D 必须保留有符号 `q_x`（与 `-∂s/∂x` 同号），不得用 `|q_x|` 覆盖方向。

> 时间序列口径（FIX-02-E）：快照账本为该时刻累计值，逐帧可核对；末帧账本与最终总账一致；真实物理单位与显示缩放分离。

## 6. 显示缩放分离

| 字段 | 含义 | 约束 |
|---|---|---|
| `display_vertical_exaggeration` | 显示垂直夸张系数 | 默认 1；**不得**用于声称真实侵蚀深度 |
| `display_units` | 显示单位 | 与物理单位分离标注 |
| `real_scale_m` | 真实米制剖面开关 | U 形谷前后对照须 1:1 真实米制 |

## 7. 兼容性与保护

- 沿用 `terrain-erosion-grid-v1` 的 `dx/dy`/控制面积/账本口径；1D 为 2D 的 `ny=1` 特例。
- **不修改** Stage27 DEM 与 Stage29/30/31/32 数据契约；本契约为 Stage33 独立契约。
- 非等距/多过程耦合守恒仍属 GAP-214（OPEN）；1D 等距字段已实现并实测，2D/非等距字段仍为设计且未验证（见 §0）。
- 原始 V12 整体占位保持 NOT_RUN；拆分后 `V12-BUELER-1D` 已单独 PASS（32 项，见 `STAGE33_V12_BUELER_VALIDATION.md`），`V12-CISM` NOT_RUN（见 `STAGE33_V12_CISM_RESEARCH.md`）；不得因 Bueler 子项 PASS 把原始整体改写为 PASS。真实数据验证、参数标定、`PHYSICS_VALIDATED` 均未完成/不允许声称。
- FIX-06 SMB 契约：β 有限非负（0 合法，负数/非有限拒绝），`R_max` 使用 `|β|`，`source_dt_cap=1/β` 仅作保守时间分辨率上限；不宣称防振荡或严格稳定。

## 8. 关联

- 理论：`STAGE33_THEORY.md`｜算法：`STAGE33_ALGORITHMS.md`｜设计：`STAGE33_MODEL_DESIGN.md`
- 验证：`STAGE33_VALIDATION_PLAN.md`｜GAP：`STAGE33_GAP.md`
- M6 表现层接口：`STAGE33_VISUALIZATION_DATA_CONTRACT.md`（`stage33-visualization-v1`，不改变本求解器契约）
