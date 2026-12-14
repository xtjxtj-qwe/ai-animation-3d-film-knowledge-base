# reusable — MechanicalUniversalJoint01

三个模块，纯 Python 标准库，不依赖 Blender。

| 模块 | 职责 | 关键导出 |
| --- | --- | --- |
| `universal_joint_geometry.py` | 参数、校验、耳轴相位、网格 | `UJSpec`、`cross_trunnion_axes`、`build_tube`、`build_fork`、`build_cross`、`MeshData` |
| `universal_joint_kinematics.py` | 角度关系与速度比 | `UniversalJoint`、`UJState` |
| `universal_joint_validation.py` | 50 项自检 | `validate_universal_joint` |

`__init__.py` 重导出上述全部公开名字。

## 参数（`UJSpec`，全部 SI）

| 参数 | 单位 | 默认 | 约束 |
| --- | --- | --- | --- |
| `angle_rad` | rad | 15° | `0 ≤ α ≤ 45°` |
| `fork_radius_m` | m | 0.042 | `>0` |
| `fork_arm_width_m` | m | 0.016 | `>0` |
| `fork_arm_thickness_m` | m | 0.014 | `>0` |
| `cross_pin_radius_m` | m | 0.008 | `>0` |
| `cross_half_span_m` | m | 0.052 | `> fork_radius_m` |
| `tube_radius_m` | m | 0.018 | `>0` 且 `< fork_radius_m` |
| `input_length_m` / `output_length_m` | m | 0.230 | 和 `≥ 2·fork_radius_m` |
| `phase_rad` | rad | 0 | 输入叉相位偏置，用于串联时对相位 |

## 错误输入

- 夹角越界、尺寸非正、跨距不足、轴管过粗、轴长不足 → `ValueError`，消息内含字段名；
- `normalize()` 收到零向量 → `ValueError("cannot normalize a zero vector")`；
- `build_fork(arm_axis=...)` 只接受 `"Y"` / `"Z"`，其余抛 `ValueError`；
- `average_ratio(samples=...)` 的 `samples` 必须是整数。

## 语义约定（调用方必须知道）

- 输入轴 `+X`，输出轴 `(cosα, sinα, 0)`，节心为原点；
- `phi_raw` 返回主值 `(π, π]`；做关键帧要用 `phi_unwrapped`；
- `ratio` 是 `dφ/dθ`（输出角速度 / 输入角速度）；
- `average_ratio()` 按 θ 均匀采样，收敛到 1；`mean(dθ/dφ)` 不是 1，见 `knowledge/KINEMATICS.md`。

## 依赖

Python 3.10+（用到 `X | None` 类型语法），仅标准库 `math`、`dataclasses`。