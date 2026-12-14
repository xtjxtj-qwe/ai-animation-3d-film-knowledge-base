# BevelGear reusable modules

纯 Python 标准库实现，不依赖 Blender、本机绝对路径或原实验对象名。

## 导入

```python
import sys
sys.path.insert(0, "path/to/MechanicalBevelGear01")
from reusable import BevelSpec, BevelPair, build_bevel_pair, validate_bevel_pair
```

## 单位

- 长度：m。
- 角度：rad；`*_deg` 属性为度。
- 角速度：rad/s。
- 时间：s。

## 最小示例

```python
from reusable import BevelSpec, BevelPair, build_bevel_pair, validate_bevel_pair

spec = BevelSpec(module_m=0.02, pinion_teeth=20, wheel_teeth=40)
asm = build_bevel_pair(spec)
pair = BevelPair(spec, omega_pinion_rad_s=3.141592653589793)
state = pair.sample(1.0)
print(spec.pinion_cone_angle_deg, spec.wheel_cone_angle_deg)
print(spec.cone_distance_m, spec.ratio)
print(state.theta_pinion_rad, state.theta_wheel_rad)
print(validate_bevel_pair(spec, asm)["summary"])
```

实际运行 `python examples/minimal_example.py`，输出 `BEVEL_EXAMPLE_OK`。

## `BevelSpec`

```python
BevelSpec(module_m, pinion_teeth, wheel_teeth,
          face_width_ratio=0.33, inner_ratio=0.55, segments=96)
```

派生：

- `ratio = z2/z1`
- `pinion_cone_angle_rad` / `_deg`
- `wheel_cone_angle_rad` / `_deg`
- `cone_distance_m`
- `pitch_radius_pinion_m`、`pitch_radius_wheel_m`
- `face_width_m`、`inner_cone_distance_m`
- `addendum_m`
- `shaft_angle_deg = 90`

输入约束：模数 > 0；齿数 ≥ 6；`face_width_ratio∈[0.15,0.45]`；`inner_ratio∈[0.30,1.0)`。

## 几何

`build_bevel_pair(spec, pinion_phase_rad=0, wheel_phase_rad=0) -> BevelAssembly`

- `pinion`、`wheel`：齿轮网格；节锥顶点在原点。
- `pinion_shaft`、`wheel_shaft`：轴网格。
- 主动轮轴 `+X`；从动轮轴 `+Z`。
- `all_meshes()`、`bounds()`。

`build_bevel_gear(spec, "pinion"|"wheel", phase_rad)` 单独生成；`build_shaft(...)` 生成轴。

`MeshData`：`vertices`、`faces`、`vertex_count`、`face_count`、`bounds()`。

## 运动

`BevelPair(spec, omega_pinion_rad_s, direction_sign=1)`

- `theta_pinion(t)`、`theta_wheel(t)`
- `omega_wheel()`、`pitch_speed()`
- `sample(t) -> BevelState`

`BevelState`：

- `theta_pinion_rad`、`theta_wheel_rad`
- `omega_pinion_rad_s`、`omega_wheel_rad_s`
- `pitch_speed_m_s`
- `ratio_wheel_to_pinion`
- `pinion_revolutions`、`wheel_revolutions`
- `direction_sign`、`shaft_angle_deg`

辅助：`wheel_turn_per_pinion_turn_deg(spec)`、`pitch_line_speed(spec, omega)`。

## 验证

`validate_bevel_pair(spec, assembly=None)` 返回 `summary`、`checks[]`、`metrics`。

覆盖：节锥角、锥距、节圆半径、传动比、反向、节圆线速度、轴正交、网格轴向、包围盒粗筛、非法输入。

## 边界

不包含共轭齿面、接触、承载、效率、噪声、寿命或制造数据。齿为教学块，`BevelPair` 是刚性理想运动学。
