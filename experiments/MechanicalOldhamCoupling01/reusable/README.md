# reusable — MechanicalOldhamCoupling01

纯标准库，不依赖 Blender，可被未来 Agent 直接 import 组合场景。

```python
import sys
sys.path.insert(0, REPO)   # 仓库根目录
from experiments.MechanicalOldhamCoupling01.reusable import OldhamSpec, OldhamCoupling
```

跨实验导入只有这一种可行写法；把 `reusable/` 本身塞进 `sys.path` 会因相对 import 失败。

## `OldhamSpec`（frozen dataclass，单位：米 / 弧度）

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| `offset_m` | 0.005 | 两轴中心距 e（不是半径） |
| `disc_radius_m` | 0.044 | 中间盘半径 |
| `disc_thickness_m` | 0.009 | 盘厚 |
| `tongue_width_m` | 0.013 | 凸榫宽 |
| `tongue_thickness_m` | 0.005 | 凸榫厚（轴向） |
| `jaw_radius_m` | 0.058 | 爪盘半径 |
| `jaw_thickness_m` | 0.012 | 爪盘厚 |
| `slot_clearance_m` | 0.0008 | 单边槽间隙 |
| `shaft_radius_m` | 0.013 | 轴半径 |
| `shaft_length_m` | 0.105 | 轴长 |

派生属性：`slot_width_m`（= 榫宽 + 2c）、`required_slot_length_m`（= 2(e + R_disc)）、`orbit_radius_m`（= e/2）、`input_axis_xy` / `output_axis_xy`（∓e/2）、`axis_offset_m`、`is_collinear`、`kinematic_summary`。

构造时硬校验：`offset ≥ 0`、全部尺寸 > 0、`w_tongue < 2R_disc`、`R_disc ≤ R_jaw`、`R_jaw ≥ e + R_disc`、`c > 0`；违反即 `ValueError`（错误信息带字段名）。

## `OldhamCoupling`

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `output_angle(θ)` | float | 恒等于 θ |
| `output_ratio(θ)` | float | 恒等于 1.0 |
| `disc_twist(θ)` | float | 盘自转角，等于 θ |
| `centre(θ)` | (x, y) | 盘心，半径 e/2、角 2θ |
| `slide_input(θ)` | float | `e·cosθ` |
| `slide_output(θ)` | float | `e·sinθ`（沿 v） |
| `slide_speed_input(θ)` / `slide_speed_output(θ)` | float | 对 θ 的导数 |
| `slot_residual(θ)` | dict | 盘心到两条槽线的有向距离（应 ≈ 0） |
| `tongue_perpendicularity(θ)` | float | 两榫方向点积（应 ≈ 0） |
| `measures(samples, turns)` | dict | 轨道半径实测、盘心极值、滑动幅值、峰值滑速、盘心周期 |
| `numeric_output_ratio(θ, h)` | float | 中心差分，用于交叉验证 |
| `sample(θ)` | `OldhamState` | 一次性打包上述量 |
| `disc_frame(θ)` | dict | `centre`、`tongue_a`/`tongue_b` 两端点（画图用） |

`OldhamState` 字段：`theta_rad`、`centre_xy`、`disc_twist_rad`、`slide_input_m`、`slide_output_m`、`ratio`、`orbit_radius_m`。

## 几何工具

`slot_direction(θ)` → `u`；`cross_slot_direction(θ)` → `v`（`u` 转 +90°）；`disc_centre(spec, θ)`；`slide_in_input_slot` / `slide_in_output_slot`；`rot2(θ)`、`apply2(m, v)`；`mesh_box(centre, size, z0, z1)`、`mesh_cylinder(centre, r, z0, z1)`（沿 Z 的顶点/面片元组，供 Blender 或 matplotlib 直接用）。

## 约定与坑

- **e 是两轴中心距**，盘心轨迹半径是 `e/2`。若把 e 定义成"每轴相对中点的偏移"，半径才等于 e。
- 模块坐标系：两轴平行 `+Z`，`O1 = (-e/2, 0)`、`O2 = (+e/2, 0)`；场景里换成绕 `X`，映射 `(x,y) → (Y,Z)` 且保向。
- `slide_output` 沿 `v = (-sin, cos)` 的正向，是 `+e sinθ`。写成 `-e sinθ` 也对（只是换了槽的正方向），但**同一模块里必须统一**；本模块统一为正向。
- `R_jaw ≥ e + R_disc` 是硬约束：把 e 调大而不动盘径/爪盘径会直接抛异常，这是设计意图。

## 依赖

Python ≥ 3.9（用了 `dataclass`、类型注解与 `tuple` 泛型简化写法）。无第三方包。