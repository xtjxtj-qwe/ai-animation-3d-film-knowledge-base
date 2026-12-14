# reusable — MechanicalDoubleUniversalJoint01

三个模块，纯 Python 标准库；网格构造从 `MechanicalUniversalJoint01` 导入。

| 模块 | 职责 | 关键导出 |
| --- | --- | --- |
| `double_universal_geometry.py` | 参数、轴向、节心、耳轴、叉架 roll、3×3 工具 | `DoubleUJSpec`、`trunnion_axes`、`yoke_local_roll`、`mid_shaft_rotation`、`out_shaft_rotation`、`rot_x`、`rot_z`、`matmul`、`apply`、`unit`、`wrap` |
| `double_universal_kinematics.py` | 两节串联的角度与速度比 | `DoubleUniversalJoint`、`DoubleUJState` |
| `double_universal_validation.py` | 52 项自检（A/B/C + flat + guard） | `validate_double_universal_joint`、`spec_summary` |

## 参数（`DoubleUJSpec`，SI 单位）

| 参数 | 单位 | 默认 | 约束 |
| --- | --- | --- | --- |
| `angle_a_rad` | rad | 15° | `[0, 45°]` |
| `angle_b_rad` | rad | 15° | `[0, 45°]` |
| `phase_rad` | rad | 0 | `[0, 2π]`；0 与 π 等价（同相位） |
| `middle_length_m` | m | 0.190 | `≥ 4·fork_radius_m` |
| `fork_radius_m` | m | 0.044 | `>0` |
| `fork_arm_width_m` | m | 0.014 | `>0` |
| `cross_pin_radius_m` | m | 0.008 | `>0` |
| `cross_half_span_m` | m | 0.058 | `> fork_radius_m` |
| `tube_radius_m` | m | 0.016 | `< fork_radius_m` |
| `end_length_m` | m | 0.120 | `>0` |

## 语义约定

- 输入轴 `+X`；中间轴 `Rz(a)·X`；输出轴 `Rz(a−b)·X`（a=b 时为 `+X`）。
- 轴系的局部 `−Y` 是耳轴参考方向；叉架 roll = `π/2 + ψ`（中间轴 B 端）。
- `ratio()` 是 `dφ_out/dθ`；`mid_ratio()` 是 `dφ_mid/dθ`。
- `phi_out_unwrapped()` 连续、可直接打关键帧；`phi_out_raw()` 返回 `(−π, π]` 主值。

## 错误输入

- 夹角越界、尺寸非正、中间轴过短、十字轴跨距不足、轴管过粗、相位越界 → `ValueError`，消息带字段名；
- `unit()` 收到零向量 → `ValueError`。

## 依赖

Python 3.10+，标准库 `math`、`dataclasses`。网格另需 `experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry`（同仓库，非第三方）。