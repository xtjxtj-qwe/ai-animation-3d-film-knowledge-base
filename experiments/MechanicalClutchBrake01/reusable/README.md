# reusable — MechanicalClutchBrake01

纯标准库，不依赖 Blender。三层内容，**不要混用**：

1. `clutch_geometry` / `brake_geometry`：几何与**理想转矩容量**（纯代数，无动力学）。
2. `clutch_torque` / `brake_torque`：**教学级 1 自由度**接合与制动过程（库仑摩擦、单惯量、原动机定速）。
3. `clutch_brake_drive`：同一根轴上离合器 + 制动器共同作用（任务 5 轴系组合的最小内核）。

```python
import sys
sys.path.insert(0, REPO)   # 仓库根目录
from experiments.MechanicalClutchBrake01.reusable import (
    ClutchSpec, ClutchDrive, BrakeSpec, BrakeDrive, CombinedDrive,
)
```

跨实验导入只有这一种可行写法；把 `reusable/` 本身塞进 `sys.path` 会因相对 import 失败。

单位统一：长度 m、角度 rad、力 N、转矩 N·m、转动惯量 kg·m²。

## `ClutchSpec`（frozen dataclass）

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| `friction_plates` | 3 | 摩擦片（从动盘）数 |
| `driving_faces` | 0 | 0 = 由 `friction_plates` 派生 `2×plates`；>0 时强制覆盖 |
| `r_outer_m` / `r_inner_m` | 0.075 / 0.040 | 摩擦环外/内半径 |
| `mu` | 0.28 | 摩擦系数（对偶平均） |
| `clamp_force_n` | 2600 | 轴向压紧力 F |
| `plate_thickness_m` / `plate_gap_m` | 0.0035 / 0.0012 | 单片厚、分离时片间气隙 |
| `hub_radius_m` / `drum_radius_m` | 0.024 / 0.082 | 内毂、外鼓（装配用） |
| `input_inertia_kgm2` / `output_inertia_kgm2` | 0.020 / 0.045 | 主动侧、从动侧惯量 |

派生：`friction_faces`（z）、`stack_members`（z+1 片）、`r_mean_uniform_wear`、`r_mean_uniform_pressure`、`mean_radius_spread`（两个假设的相对差）、`capacity_uniform_wear`、`capacity_uniform_pressure`、`contact_area_m2`、`nominal_pressure_pa`、`pack_length_open_m`、`pack_length_closed_m`、`piston_travel_m`、`summary`（dict，供 JSON 落盘）。

| 方法 | 说明 |
| --- | --- |
| `capacity(mu=None, force_n=None, uniform_pressure=False)` | `T = z·mu·F·r_mean`，可临时换 mu / F / 换半径假设 |

构造硬校验（违反即 `ValueError`，信息带字段名）：`friction_plates ≥ 1`、`0 < r_inner < r_outer`、`0 < mu ≤ 1.5`、`F > 0`、`plate_thickness > 0`、`plate_gap ≥ 0`、`drum > r_outer`、`hub < r_inner`、两侧惯量 > 0。

## `ClutchDrive`

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `capacity(engagement=1.0, mu=None, force_n=None, uniform_pressure=False)` | float | 乘以 `engagement∈[0,1]` 的有效容量 |
| `capacity_slope("mu" \| "force" \| "r_outer")` | float | 解析灵敏度，供测试免有限差分 |
| `run(duration_s, dt, omega_in_profile, engagement_profile, omega_out0=0.0, load_torque_nm=0.0)` | `ClutchResult` | 只积分从动侧；主动侧被原动机钳在给定转速 |
| `lock_time_estimate(omega0_slip, engagement=1.0)` | float | `I·|Δω| / T`，用于和积分结果对表 |

`ClutchResult`：`time_to_lock_s`（首次 slip=0 的时刻）、`slip_energy_j`（Σ T_slip·|Δω|·dt）、`peak_slip_rad_s`、`final_slip`、`states`（`ClutchState`：`t/omega_in/omega_out/slip/engagement/torque/locked/slip_power`）。

## `BrakeSpec`（frozen dataclass）

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| `disc_radius_m` / `disc_thickness_m` | 0.095 / 0.012 | 制动盘 |
| `pad_r_outer_m` / `pad_r_inner_m` | 0.085 / 0.052 | 摩擦块径向范围 |
| `pad_arc_deg` | 55 | 单块摩擦块包角 |
| `mu` / `clamp_force_n` | 0.38 / 1800 | 摩擦系数 / 法向夹紧力 |
| `faces` | 2 | 有效摩擦面（两侧各一块） |
| `disc_inertia_kgm2` | 0.045 | 盘 + 同轴负载惯量 |
| `hub_radius_m` | 0.030 | 轮毂（须小于 `pad_r_inner`） |

派生：`r_effective_uniform_wear`、`r_effective_uniform_pressure`、`mean_radius_spread`、`torque_wear`、`torque_pressure`、`pad_area_m2`、`pad_pressure_pa`、`summary`。

| 方法 | 说明 |
| --- | --- |
| `torque(mu=None, force_n=None, uniform_pressure=False)` | `T = z·mu·F·r_eff` |
| `stop_energy_j(omega0)` | `0.5·I·ω0²` |

`caliper_span_m(spec)` 给出卡钳需要跨的轴向距离（盘厚 + 两侧间隙）。

## `BrakeDrive`

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `torque(clamp_fraction=1.0, ...)` | float | 夹紧力按比例缩放 |
| `stop_time_ideal(omega0, clamp_fraction=1.0)` | float | `I·ω0 / T` |
| `stop_angle_ideal(...)` | float | `0.5·ω0·t` |
| `run(duration_s, dt, omega0, applied_profile, driven_torque_nm=0.0)` | `BrakeResult` | 单盘积分；`applied_profile(t)->bool`；释放后**不再施加转矩** |

`BrakeResult`：`stop_time_s`、`stopping_angle_rad`（梯形积分）、`heat_j`（梯形积分）、`final_omega`、`speed_never_increases`。

## `CombinedDrive`

```python
combo = CombinedDrive(clutch_spec, brake_spec, inertia_kgm2=0.045)
run = combo.run(duration_s, dt, omega_in_profile, engagement_profile, brake_profile)
run.at(1.75)        # DriveState
run.window(2.0, 3.4)  # 区间切片
```

`DriveState`：`t/omega_in/omega/theta/slip/engagement/braking/clutch_torque/brake_torque/locked`。
`DriveResult`：`final_omega`、`final_angle`、`at(t)`、`window(t0, t1)`。

两个判定不是写死的调度，而是从转矩比算出来的：

- 若 slip≈0 且 `T_brake ≤ T_clutch`，轴被离合器钳住（制动器只是加载），`locked=True`；
- 若 `T_brake > T_clutch`，即使 engagement=1 也会持续打滑，轴按净转矩减速；
- 轴停住后若 `T_brake ≥ T_clutch` 进入**静态保持**，不会每步被离合器推着走一点。

## 约定与坑

- **z 是摩擦面数，不是片数**：`z = 2n`（全封闭片包）或 `2n−1`（一端为固定端面）。差一时容量直接差 `1/z`（本库默认 z=6，差一是 17%）。
- **两种平均半径不可混写**：均匀磨损 `(ro+ri)/2`，均匀压力 `(2/3)(ro³−ri³)/(ro²−ri²)`；本库默认磨损假设，两者差约 3%（`mean_radius_spread`）。
- **`clutch_stack_offsets` 的成员 0 是固定背板**，停在 x=0，其余向 +x 堆叠；关闭行程全部累计在压力盘端。
- **`BrakeSpec.faces` 默认 2 已含两侧**，不要再乘 2；夹紧力 F 是单侧法向力，经盘体由另一侧平衡，不是 2F。
- **教学级 1-DOF 不等于摩擦动力学仿真**：没有粘滑、热衰退、压力建立曲线、扭转弹性。任何报告不得据此宣称真实接合时间或真实夹紧力。

## 依赖

Python ≥ 3.10（`X | None` 注解）。无第三方包。