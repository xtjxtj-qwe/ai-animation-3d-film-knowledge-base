# Stage34 数据契约（Gate 2）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19
> 独立 JSON Schema：`visualization/schema/stage34_contract.schema.json`（Draft 2020-12）。本文是契约的人读说明；两者冲突以 Schema 为准并须修正。

## 1. 顶层字段（全部出现在导出 JSON 中）

| 字段 | 类型 | 含义 | 必填 |
|---|---|---|---|
| `schema` | string | 契约版本标识 `stage34-coastal-v1` | 是 |
| `units` | object | 全局单位约定（见 §2） | 是 |
| `time` | object | 时间基准、步长、当前 `t`、帧索引（见 §3） | 是 |
| `grid` | object | 1D 沿岸网格（见 §4） | 是 |
| `shoreline` | object | 岸线序列/当前 `xs`、侵蚀/淤积标记（见 §5） | 是 |
| `wave_conditions` | object | 波浪边界（见 §6） | 是 |
| `transport` | object | CERC 输沙输出（见 §7） | 是 |
| `beach_profile` | object | 简化剖面几何表达（见 §8） | 是 |
| `sediment_ledger` | object | 泥沙收支账本（见 §9） | 是 |
| `sources` | array | 数据来源条目 | 是 |
| `provenance` | object | 生成工具/版本/作者/时间/哈希 | 是 |
| `authenticity` | object | 真实性等级、标定状态、波浪数据来源标签 | 是 |
| `limitations` | array<string> | 模型限制声明（必填，非空） | 是 |

## 2. 单位（SI）

```
length: m      time: s        angle: deg + rad
volume: m^3    mass: kg       transport_bulk: m^3/s
transport_solid: m^3/s        mass_rate: kg/s
area_density: m^3/(s·m)       diffusivity: m^2/s
density: kg/m^3
```
体积口径：`bulk`（含孔隙，CERC `Q`）、`solid`（不含孔隙，`(1−λ)·bulk`）、`mass`（`ρs·solid`）。禁止在不同口径字段间直接赋值。

## 3. 时间与坐标方向

- `time.t0` [s]：时间基准（默认 0）；`time.dt` [s]：步长；`time.t` [s]：当前时刻；`time.frame` [int]：帧索引。
- `y` 沿岸坐标 [m]，`y0` 起点，`dy>0`；`xs` [m] 岸线横岸位置，**向海为正**，侵蚀使 `xs` 减小。
- 剖面 `xc` [m]：水线 0，向海为负，向陆为正；`z` [m]：高程。
- 方向约定（全模型统一）：`theta_wave` = 波传播方向方位角（自 +x 轴逆时针，°）；`theta_shore` = 岸线切线方位角（指向 +y，自 +x 轴逆时针，°）；陆向法线 = `theta_shore + 90`；`alpha_b = wrapTo90(theta_normal_landward − theta_wave)`；`Q>0` = 向 +y。`alpha_b` 输出同时含度数与弧度。

## 4. `grid`

`{n:int, y0:number, dy:number>0, boundary_left:"closed"|"flux"|"open", boundary_right:..., q_left?:number, q_right?:number}`。面坐标 `y_{i+1/2}=y0+(i+0.5)dy`。

## 5. `shoreline`

`{xs:[number], xs_initial:[number], erosion:[number], deposition:[number], dxs:[number]}`；数组长度 = `grid.n`。`erosion[i] = max(−dxs_i,0)`、`deposition[i]=max(dxs_i,0)`（米）。序列快照可由多帧组成。

## 6. `wave_conditions`

`{Hs, T, theta_wave_deg, theta_wave_rad, theta_shore_deg, alpha_b_deg, alpha_b_rad, Hb, cgb, wave_height_convention:"Hs", source, authenticity, interpolated_from?}`。合成波候来自 `wave_series` 插值；来源标签 `SYNTHETIC_TEACHING` 或 `REAL_UNCALIBRATED`。

## 7. `transport`

`{Q_bulk:[number], Q_solid:[number], m_dot:[number], sign:[number], cumulative_volume_m3:number, cumulative_mass_kg:number, K:number, parameters:{rho_w,rho_s,lambda,g,gamma_b,K}, applicability:string, provenance:string}`。`Q_bulk` 为面通量数组（长度 `n+1`）。

## 8. `beach_profile`

`{xc:[number], z:[number], zones:[{name:"backshore"|"foreshore"|"subwater", ...}], sea_level_m:number, Dc:number, hc:number, B:number, driven_by:"one_line_geometry", is_hydrodynamic:false}`。明确标注为几何表达层。

## 9. `sediment_ledger`

`{V_initial, V_in_boundary, V_out_boundary, V_source_in, V_sink_out, V_erosion, V_deposition, V_profile_change, V_error, V_final, solids:{...}, mass:{...}}`。逐步记录，`V_final` 由状态实算，不由复制得到。守恒见 `STAGE34_ALGORITHMS.md` M5。

## 10. 缺省字段与非法输入拒绝策略

- 可选字段（缺省自动填默认值并在 `provenance.defaults_applied` 记录）：`gamma_b=0.78`、`rho_w=1025`、`rho_s=2650`、`lambda=0.4`、`K=0.39`、`CFL=0.4`、`boundary_*='closed'`、`sea_level_m=0`、`q_source_max=...`。
- 必填缺失 → `REJECTED`（配置校验失败，不进入运行）。
- 非法：`NaN`/`Infinity`、负 `Hs/T/Hb/Dc/dy`、非有限角度、`|alpha_b|>90°`、`λ∉(0,1)`、`ρs≤ρw`、`K≤0`、`wave_height_convention` 与 `K` 不匹配、`n<2`、未知边界类型、未知单位 → `REJECTED`，日志含字段路径与原因。
- 运行中检测到 `xs` 非有限 → 立即 `FAIL`（不继续、不改结果掩盖）。
- 波高定义：`Hs` 配 `K≈0.39`；若显式 `Hrms` 配 `K≈0.78`；其它组合拒绝。

## 11. 真实性标签

`authenticity.truth_label = "P2_EMPIRICAL_PROCESS"`；`authenticity.calibrated=false`；`authenticity.wave_source` 标注 `SYNTHETIC_TEACHING`；`limitations` 至少包含"非工程岸线预测/未标定/无真实波浪数据/无跨岸输沙/剖面为几何表达层"五条。Stage27 的 `GEOMETRY_VALIDATED` 不写入本导出真实性字段（不传递）。

## 12. Schema 校验

`visualization/schema/stage34_contract.schema.json` 可由 Node 手工校验脚本或 Python `jsonschema` 校验（后者若不可用则记 NOT_RUN，不伪造）。测试 V12/V14 覆盖结构/字段/单位/方向一致性。
