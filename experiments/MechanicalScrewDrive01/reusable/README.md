# ScrewDrive reusable modules

纯 Python 标准库实现，不依赖 Blender、本机绝对路径或原实验对象名。

## 导入

把 `reusable/` 复制到项目，或把实验根目录加入 `sys.path`：

```python
import sys
sys.path.insert(0, "path/to/MechanicalScrewDrive01")
from reusable import ScrewSpec, ScrewDrive, build_screw_assembly, validate_screw
```

## 最小示例

```python
from reusable import ScrewSpec, ScrewDrive, build_screw_assembly, validate_screw

spec = ScrewSpec(pitch_m=0.004, starts=4, major_diameter_m=0.030,
                 length_m=0.160, nut_length_m=0.030)
asm = build_screw_assembly(spec)
drive = ScrewDrive(spec, omega_rad_s=6.283185307179586)
state = drive.sample(0.5)
print(spec.lead_m, state.nut_displacement_m, state.nut_speed_m_s)
print(validate_screw(spec, asm)["passes"])
```

实际运行 `python examples/minimal_example.py`，输出 `SCREW_EXAMPLE_OK`。

## 单位

- 长度：m。
- 角度：rad；`lead_angle_deg` 为度。
- 角速度：rad/s。
- 速度：m/s。
- 时间：s。

## `ScrewSpec`

```python
ScrewSpec(pitch_m, starts, major_diameter_m, length_m, hand="right",
          thread_depth_m=None, nut_length_m=0.030, nut_wall_m=0.010,
          radial_clearance_m=0.0008, segments=72)
```

派生量：

- `lead_m = starts*pitch_m`
- `hand_sign`：right `+1`，left `-1`
- `depth_m`、`major_radius_m`、`root_radius_m`、`mean_diameter_m`
- `lead_angle_rad` / `lead_angle_deg`
- `self_locking_margin(mu)`

`starts` 必须为整数 `>=1`；`hand` 只接受 `right/left`；非法参数抛 `ValueError`。

## 几何

### `build_screw_assembly(spec, steps_per_turn=48) -> ScrewAssembly`

返回：

- `core`：闭合圆柱 `MeshData`。
- `threads`：每个头一条梯形带 `MeshData`。
- `nut`：空心环 `MeshData`。
- `nut_thread`：简化内螺纹带。
- `all_meshes()`、`bounds()`、`thread_axial_span_m()`。

`MeshData` 提供 `vertices`、`faces`、`vertex_count`、`face_count`、`bounds()`。坐标：轴线 `+X`，丝杆 `x=0..length`。

### `helix_point(theta, radius, spec, start_index=0)`

返回螺旋线点；`x=lead*theta/(2π)+k*p`，右/左旋只改变绕角方向。

### `thread_ribbon(spec, start_index, steps_per_turn=48, thread_width_m=None)`

单头梯形带网格；两端封口，轴向留在 `0..length`。

### `nut_ring(spec)` / `nut_internal_thread(spec)`

螺母环与 clearance-biased 内螺纹带；内螺纹不是共轭接触。

## 运动

### `ScrewDrive(spec, omega_rad_s, mode="nut_moving", backlash_m=0.0, initial_theta_rad=0.0)`

- `mode="nut_moving"`：丝杆固定，螺母平移。
- `mode="screw_moving"`：螺母固定，丝杆平移并旋转。
- `backlash_m`：换向空程，简化死区。

方法：

- `theta(t)`
- `relative_displacement(theta)`
- `nut_displacement(t)` / `screw_displacement(t)`
- `sample(t) -> ScrewState`

`ScrewState` 字段：

- `theta_rad`, `theta_effective_rad`
- `relative_displacement_m`, `nut_displacement_m`, `screw_displacement_m`
- `relative_speed_m_s`, `nut_speed_m_s`, `screw_speed_m_s`
- `relative_positive_x`, `nut_positive_x`, `screw_positive_x`
- `mode`, `hand`, `lead_m`, `lead_angle_deg`

### 函数

- `rotation_to_linear(theta, lead_m)`
- `linear_to_rotation(x, lead_m)`
- `linear_speed(omega, lead_m)`

## 验证

`validate_screw(spec, assembly=None)` 返回：

- `passes`
- `checks[]`（name/passed/detail）
- `metrics`

覆盖：

- 导程、根径、中径、导程角；
- 一圈位移、半圈、线速度；
- 右/左旋、正反转；
- 两种安装方式；
- 背隙死区；
- 简化自锁指示；
- 主体/螺纹/螺母/内螺纹网格与边界；
- 螺纹轴向跨度和站距。

`validate_screw_spec(spec)` 与 `validate_screw_geometry(spec, assembly)` 可单独调用。

## 边界

不包含真实螺纹接触、牙侧共轭、摩擦、效率、温升、磨损、寿命、振动、临界转速或滚珠丝杆预压。几何为教学近似，不能用于加工或选型。
