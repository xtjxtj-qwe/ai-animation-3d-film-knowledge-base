# Differential reusable modules

纯 Python 标准库实现。几何部分复用 `MechanicalBevelGear01/reusable/bevel_geometry.py`。

## 导入

```python
import sys
sys.path.insert(0, "path/to/MechanicalDifferential01")
from reusable import DifferentialSpec, OpenDifferential, build_differential, validate_differential
```

需要同一仓库中的 `experiments/MechanicalBevelGear01/reusable/bevel_geometry.py`；这是显式复用，不是本机绝对路径依赖。

## 单位

- 长度：m。
- 角度：rad。
- 角速度：rad/s。
- 时间：s。

## 最小示例

```python
from reusable import DifferentialSpec, OpenDifferential, build_differential, validate_differential

spec = DifferentialSpec(module_m=0.020, side_teeth=16, planet_teeth=16)
asm = build_differential(spec)
for k in (0.0, -0.5, 0.5, -1.0):
    state = OpenDifferential(spec, 2.0, k).sample(1.0)
    print(k, state.omega_left_rad_s, state.omega_right_rad_s, state.omega_planet_rad_s)
print(validate_differential(spec, asm)["summary"])
```

实际运行 `python examples/minimal_example.py`，输出 `DIFFERENTIAL_EXAMPLE_OK`。

## `DifferentialSpec`

```python
DifferentialSpec(module_m=0.020, side_teeth=16, planet_teeth=16,
                 segments=72, carrier_radius_ratio=1.35,
                 carrier_half_length_ratio=1.12)
```

约束：模数 > 0；齿数 ≥ 8；本教学模型要求 `side_teeth==planet_teeth`；`carrier_radius_ratio∈[1.0,1.8]`。

派生：

- `side_spec` / `planet_spec`：45° 节锥的 `BevelSpec`。
- `side_cone_distance_m`、`planet_cone_distance_m`。
- `side_pitch_radius_m`、`planet_pitch_radius_m`。
- `carrier_radius_m`、`carrier_half_length_m`。

## 几何

`build_differential(spec) -> DifferentialAssembly`

- `right_side`：轴 `+X`。
- `left_side`：轴 `-X`，`right_side` 的 X 镜像。
- `top_planet`：轴 `+Z`。
- `bottom_planet`：轴 `-Z`，`top_planet` 的 Z 镜像。
- `right_shaft` / `left_shaft`。
- `carrier`：开口双环 + 四辐条 + 轮毂。
- `cross_pin`：沿 Z 的十字轴。
- `all_meshes()`。

辅助：`mirror_x(mesh)`、`mirror_z(mesh)`、`build_carrier(spec)`、`build_cross_pin(spec)`。

`MeshData`：`vertices`、`faces`、`vertex_count`、`face_count`、`bounds()`。

## 运动

`OpenDifferential(spec, omega_carrier_rad_s, relative_fraction=0.0)`

- `k=(ω_L-ω_R)/(2ω_C)`，范围 `[-1,1]`。
- `omega_left`、`omega_right`、`omega_relative`、`omega_planet`。
- `theta_carrier(t)`、`theta_left(t)`、`theta_right(t)`、`theta_planet(t)`。
- `sample(t) -> DifferentialState`。

`DifferentialState` 字段：四个角度/角速度、`relative_fraction`、`left_fixed`、`right_fixed`。

辅助：`output_speeds(omega_carrier, k)`。

## 验证

`validate_differential(spec, assembly=None)` 返回 `summary`、`checks[]`、`metrics`。

覆盖：Willis 关系、四种工况、行星轮自转、输出固定、200 点残差、几何轴向、镜像、行星架包络、网格合法性、非法输入。

## 边界

没有扭矩、摩擦、间隙、效率、NVH、寿命或接触模型。`ω_p=-ω_rel` 依赖等节圆半径与等齿数；真实差速器齿数组合不同，需要单独建模。
