# STAGE33 数据契约（设计）

> 阶段：Stage 33 · ERO-05｜真实性：**R0_RESEARCH**（契约设计，未实现、未验证）
> 分支：`learning/terrain-foundation-08`｜日期：2026-12-18
> 原则：单位显式、来源可追溯、适配/标定状态标注、四账本分离、显示缩放与真实几何分离。
> 本文件是后续模型实现任务必须遵守的字段口径；本轮不创建配置文件/数据资产。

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
| `glen_n` | 3 | — | Glen 1955（实验≈3.2） | 模型常用 3 | 否 | 中 | P2 |
| `surface_mass_balance_m_s` | 场/参数 `β(z-z_ELA)` | m ice-eq. s⁻¹ | 教学示例 | 正=积累，负=消融 | 否 | 高（气候简化） | P0/P2 |
| `smb_gradient_beta_s_inv` | 教学取值 | s⁻¹ | 教学示例 | `ḃ=β(z-z_ELA)` 的斜率 | 否 | 高 | P2 |
| `ela_elevation_m` | 教学取值 | m | 教学示例 | 平衡线高度 | 否 | 高 | P2 |
| `basal_melt_m_s` | 0（默认） | m s⁻¹ | 简化 | 底部融化，≥0 | 否 | 高 | P2 |
| `sliding_C` | 教学取值 | 随 `p_s,q_s` 定 | Weertman 型经验 | 置 0 可关闭滑动 | 否 | 高 | P2 |
| `sliding_p` | 3（示例） | — | 经验 | 底部剪应力指数 | 否 | 高 | P2 |
| `sliding_q` | 1（示例） | — | 经验 | 有效压力指数 | 否 | 高 | P2 |
| `effective_pressure_min_Pa` | 小正数 | Pa | 数值下限 | 防 `N≤0` 除零；真实水文未解 | 否 | 高 | P2 |
| `basal_water_pressure_Pa` | 0 或给定场 | Pa | 教学简化 | `N=ρ_i g H - P_w` | 否 | 高 | P2 |
| `erosion_K` | 教学取值 | `(m s⁻¹)^(1-p_e)` 等，随 `p_e` | Hallet 1996 综述量级（S-03）；非两篇 2015 研究共同值 | 无普适值；跨尺度不可套；文献个例非本项目已标定参数 | 否 | 极高（跨 3–4 数量级） | P2 |
| `erosion_p` | 2（示例） | — | Herman et al. 2015（S-04，阿尔卑斯快速流个例）支持的经验示例 | 非普适；拔蚀/quarrying 指数不同（S-05） | 否 | 高 | P2 |
| `debris_fraction` | 教学取值 | — | 概念 | 岩屑保留比例 | 否 | 极高 | P2 |
| `deposition_params` | 概念参数 | 依规则 | 概念账本 | 不宣称定量粒径关系 | 否 | 极高 | P2 |

> 单位陷阱：`A` 在文献中可能以 a（年）或 s、Pa 或 bar 给出；`K_g` 单位随 `p_e` 变化。实现前必须统一到 SI 并记录换算（验证 V1/V9）。

## 3. 时间与边界

| 字段 | 含义 | 单位 | 约束 |
|---|---|---|---|
| `t_start_s`, `t_end_s` | 起止物理时间 | s | 总模拟时长；动画加速比另记 |
| `dt_ice_s` | 冰流/冰厚时间步 | s | 受非线性扩散稳定性限制（启发式） |
| `dt_ero_s` | 侵蚀步 | s | 可 `=k·dt_ice`，`k` 记录 |
| `time_acceleration_ratio` | 动画加速比 | — | 每帧物理年数；必须标注 |
| `initial_condition` | 初始场集合 | 对象 | `{H0, zb0, s0, T0(若用), seed}` |
| `accumulation_zone` | 积累区定义 | 表达式/掩膜 | `ḃ>0`（通常 `z>z_ELA`） |
| `ablation_zone` | 消融区定义 | 表达式/掩膜 | `ḃ<0` |
| `boundary_flux_in_m2_s` | 上游/侧边界流入通量 | m² s⁻¹ | 进冰量账本；无流入则 0 |
| `boundary_flux_out_m2_s` | 下游/出口流出通量 | m² s⁻¹ | 由 `q_i·n` 计算并出账 |
| `no_ice_rule` | 无冰区处理 | 字符串 | `H=0 ⇒ q_i=0,u_b=0,Ė_g=0` |
| `random_seed` | 随机种子 | 整数/null | 仅概念/扰动过程使用；默认 null（确定性） |
| `clamp_records` | 夹零事件记录 | 数组 | 冰厚/侵蚀/沉积夹零的体积诊断，不进守恒 |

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
| `erosion_volume_m3` | `∫Ė_g dA dt`，`Ė_g ≥ 0` |
| `erosion_by_abrasion_m3`, `erosion_by_plucking_m3` | 若分机制记账（概念分离） |
| `bed_elevation_change_m` | `Δz_b = -Ė_g·dt + Ḋ_b·dt` |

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

> 速度/通量口径（强制）：`ub_magnitude_m_s` 是标量大小；`ux/uy_velocity_m_s` 是向量分量，方向由底部驱动剪应力向量 `τ_b_vector`（沿冰面下坡 `ê_↓ = -∇s/|∇s|`）确定。约束 `q_slide = H·u_b_vector`、`q_i = q_def + q_slide` 为**向量关系**；禁止把二维标量速度直接当作向量参与通量计算。1D 必须保留有符号 `q_x`（与 `-∂s/∂x` 同号），不得用 `|q_x|` 覆盖方向。
| 账本 | §4 全部字段（逐步/总账） |
| 元数据 | `version`、`schema_version`、`params`、`source_refs`、`truth_label`（P0/P1/P2）、`status`（PLANNED/…）、`time_acceleration_ratio`、`seed`、`hash` |

## 6. 显示缩放分离

| 字段 | 含义 | 约束 |
|---|---|---|
| `display_vertical_exaggeration` | 显示垂直夸张系数 | 默认 1；**不得**用于声称真实侵蚀深度 |
| `display_units` | 显示单位 | 与物理单位分离标注 |
| `real_scale_m` | 真实米制剖面开关 | U 形谷前后对照须 1:1 真实米制 |

## 7. 兼容性与保护

- 沿用 `terrain-erosion-grid-v1` 的 `dx/dy`/控制面积/账本口径；1D 为 2D 的 `ny=1` 特例。
- **不修改** Stage27 DEM 与 Stage29/30/31/32 数据契约；本契约为 Stage33 独立契约。
- 非等距/多过程耦合守恒仍属 GAP-214（OPEN）；本契约仅设计字段，未验证。

## 8. 关联

- 理论：`STAGE33_THEORY.md`｜算法：`STAGE33_ALGORITHMS.md`｜设计：`STAGE33_MODEL_DESIGN.md`
- 验证：`STAGE33_VALIDATION_PLAN.md`｜GAP：`STAGE33_GAP.md`
