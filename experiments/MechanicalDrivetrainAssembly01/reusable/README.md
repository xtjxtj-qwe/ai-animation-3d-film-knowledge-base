# reusable · MechanicalDrivetrainAssembly01

四个模块，纯标准库，不需要 Blender 就能跑。Blender 只负责把状态写进场景、再把场景读回来对账。

```
drivetrain_geometry.py     DrivetrainSpec：布局、轴向坐标系、包络筛查、网格助手
drivetrain_motion.py       Drivetrain：UJ -> Oldham -> 离合器/制动 的整链时间历程
drivetrain_controller.py   CycleSchedule：相位表、接合度曲线、制动开关
drivetrain_validation.py   validate_drivetrain：85 项自检，返回 dict
```

依赖方向是单向的：`motion` 与 `geometry` 都只依赖上游实验的公开接口，`controller` 谁都不依赖，`validation` 依赖前三者。没有循环 import。

## 快速上手

```python
import sys
sys.path.insert(0, REPO)          # 仓库根目录，不是本目录

from experiments.MechanicalDrivetrainAssembly01.reusable import (
    DrivetrainSpec, Drivetrain, CycleSchedule, validate_drivetrain,
)

spec = DrivetrainSpec()
drive = Drivetrain(spec=spec, schedule=CycleSchedule())

cap   = drive.torque_capacity(1.0)      # 128.520 N*m
brake = drive.brake_torque()            # 33.696 N*m
thr   = drive.brake_wins_below()        # 0.262185

res = drive.run(7.5, dt=5e-4)
first = res.states[0]
last  = res.states[-1]
```

## DrivetrainSpec

不可变 dataclass（`frozen=True` 风格的校验集中在 `__post_init__`），单位统一 SI：米、弧度、牛、牛·米、千克·米²。

| 参数 | 默认 | 含义 / 约束 |
| --- | --- | --- |
| `alpha_deg` | `12.0` | 万向节工作夹角，`0 <= alpha < 45` |
| `origin` | `(0.115, 0.0, 0.020)` | 万向节中心的绝对位置 |
| `motor_*` | `r 0.048 / L 0.090 / stub 0.065` | 电机外壳与输出轴头长度 |
| `uj` | `UJSpec()` | 上游万向节规格；`__post_init__` 强制 `uj.angle_rad == alpha_rad` |
| `oldham` | `OldhamSpec(offset_m=0.008)` | 必须满足 `jaw_radius_m >= offset_m + disc_radius_m` |
| `clutch` | `ClutchSpec(r_outer 0.055, r_inner 0.030, plates 3, mu 0.28, F 1800)` | 3 片 → `z = 6` |
| `brake` | `BrakeSpec(disc 0.072, pads 0.040–0.064, arc 50°, mu 0.36, F 900, faces 2)` | 摩擦块必须落在盘半径内 |
| `load_inertia_kgm2` | `1.2` | 负载端总惯量（盘 + 飞轮 + 轴） |
| `*_s_m` 站位 | 见下表 | 必须严格递增，且 Oldham 落在中间轴之后 |
| `base_z / base_thickness / base_width` | `-0.115 / 0.018 / 0.150` | 底座不能顶到电机 |

站位（`s` 沿轴线，单位 m，相对 `origin`）：

| 字段 | 值 | 含义 |
| --- | --- | --- |
| `motor_centre_s_m` | −0.0775 | 电机中心 |
| `uj_s_m` | 0.000 | 万向节中心（原点） |
| `mid_shaft_end_s_m` | 0.170 | 中间轴末端 |
| `oldham_s_m` | 0.195 | Oldham 盘中心 |
| `clutch_flange_s_m` | 0.245 | 离合器法兰起始 |
| `brake_s_m` | 0.370 | 制动盘 |
| `flywheel_s_m` | 0.432 | 飞轮 |
| `shaft_end_s_m` | 0.455 | 轴末端 |

派生量（property，无副作用）：

| 名称 | 返回 | 说明 |
| --- | --- | --- |
| `alpha_rad` | `float` | 夹角弧度 |
| `axis` | `(x, y, z)` | 下游轴线单位向量 `Rz(alpha)·X` |
| `perp` | `(x, y, z)` | 横向单位向量 `Rz(alpha)·Y` |
| `origin` | `(x, y, z)` | 万向节中心 |
| `offset_m` | `float` | `e`，下游轴心相对上轴的横向偏移 |
| `stations` | `dict` | 上表（米） |
| `world(s, lateral, lift)` | `(x, y, z)` | 从站坐标转到世界坐标 |
| `downstream_world(s, lift)` | `(x, y, z)` | 带上 `e` 偏置的下游世界坐标 |
| `part_boxes()` | `dict` | 每个零件的 `(s, lateral, lift)` 包围盒 |
| `screen(pairs=None)` | `list` | 两两体积重叠量筛查（mm） |
| `summary` | `dict` | 可直接 `json.dumps` 的快照 |

网格助手（给 Blender 但不开 Blender 依赖）：`ring_x`、`box`、`cylinder_x`、`slotted_ring`，全部返回顶点/面列表。

## Drivetrain

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `clutch_input_speed(omega_motor, theta_motor)` | `float` | `ω_motor · ratio(θ)`，纹波在这里进入下游 |
| `clutch_input_angle(theta_motor)` | `float` | `phi_unwrapped`（Oldham 1:1，所以等于离合器输入角） |
| `oldham_output_angle(phi)` | `float` | 恒等映射，只为读起来对称 |
| `torque_capacity(engagement=1.0)` | `float` | 容量随接合度线性缩 |
| `brake_torque()` | `float` | `z·μ·F·r_eff` |
| `brake_wins_below()` | `float` | `T_brake / T_capacity(1)`，**算出来的** |
| `run(duration_s, dt, motor_profile=None, schedule=None)` | `DrivetrainResult` | 主入口 |

`run` 的做法：先对 `motor_profile` 做梯形积分得到 `theta_motor` 序列，构造 `ω_clutch_in(t)` 回调，整条交给 `CombinedDrive.run`（上游模块负责离合器打滑/锁死/静止三态），再把结果包成 `DrivetrainState`。因为 `omega` 依赖 `theta`，不能边算边查——这是它必须两遍走的原因。

`DrivetrainState` 字段：`t, theta_motor, omega_motor, phi_uj, omega_clutch_in, uj_ratio, theta_load, omega_load, slip, engagement, braking, locked, phase, cycle`（`ripple` 为派生属性）。

`DrivetrainResult`：`at(t)`、`window(t0, t1)`、`cycle(k)`、`cycles`、`final_load_angle`。

## CycleSchedule

```python
CycleSchedule(cycle_s=2.5, idle=0.30, engage=0.50, drive=0.80,
              release=0.15, brake=0.40, hold=0.35)
```

六个时长之和必须等于 `cycle_s`（`__post_init__` 校验，误差 > 1e-9 直接抛 `ValueError`）。

| 方法 / 属性 | 返回 |
| --- | --- |
| `phase_table` | `[{phase, start_s, end_s, duration_s}]` |
| `boundaries` | `{phase: (t0, t1)}` |
| `phase_at(t)` | `str` |
| `cycle_index(t)` | `int` |
| `engagement(t)` | `0..1`，只在 `engage` 相线性上升，`drive` 保持 1 |
| `braking(t)` | `bool`，只在 `brake` 相为真 |
| `events(duration)` | 相位切换时间点列表 |
| `summary` | `dict` |

## validate_drivetrain

```python
report = validate_drivetrain(spec=DrivetrainSpec())
report["summary"]      # {'total': 85, 'pass': 85, 'fail': 0}
report["groups"]       # layout/uj_chain/oldham_link/clutch_link/schedule/cycle0..2/behaviour/guard
report["checks"]       # [{'group','name','ok','detail'}]
```

不抛异常，坏参数由单独的 `guard` 组用 `pytest.raises` 式断言捕获。

## 错误输入

| 输入 | 结果 |
| --- | --- |
| `alpha_deg` ≤ 0 或 ≥ 45 | `ValueError` |
| 站位不递增 / Oldham 在中间轴之前 | `ValueError` |
| `load_inertia_kgm2 <= 0` | `ValueError` |
| `cycle_s <= 0` 或相位之和 ≠ `cycle_s` | `ValueError` |
| `jaw_radius < e + disc_radius` | `ValueError`（来自 `OldhamSpec`） |
| 摩擦块外径 > 盘半径 | `ValueError` |
| `run(duration<=0)` 或 `dt<=0` | `ValueError` |

## 依赖

- Python ≥ 3.10（用到 `X | None` 与 `dataclasses.field`）；
- 无第三方库；
- 上游实验目录必须与 `experiments/` 同级存在：`MechanicalUniversalJoint01`、`MechanicalOldhamCoupling01`、`MechanicalClutchBrake01`。缺任何一个，`import` 会直接失败——这是有意的，不做静默降级。