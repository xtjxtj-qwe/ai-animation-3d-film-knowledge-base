# WormDrive reusable modules

纯 Python 标准库实现，不依赖 Blender、本机绝对路径或原实验对象名。

## 导入

```python
import sys
sys.path.insert(0, "path/to/MechanicalWormGear01")
from reusable import WormSpec, WormDrive, build_worm_assembly, validate_worm
```

## 单位

- 长度：m。
- 角度：rad；`lead_angle_deg` 为度。
- 角速度：rad/s。
- 时间：s。

## 最小示例

```python
from reusable import WormSpec, WormDrive, build_worm_assembly, validate_worm

spec = WormSpec(pitch_m=0.012, starts=2, worm_diameter_m=0.022,
                worm_length_m=0.120, wheel_teeth=40,
                wheel_radius_m=0.075, wheel_width_m=0.020)
asm = build_worm_assembly(spec)
drive = WormDrive(spec, omega_worm_rad_s=6.283185307179586)
state = drive.sample(1.0)
print(spec.ratio, state.theta_wheel_rad, state.omega_wheel_rad_s)
print(validate_worm(spec, asm)["passes"])
```

实际运行 `python examples/minimal_example.py`，输出 `WORM_EXAMPLE_OK`。

## `WormSpec`

```python
WormSpec(pitch_m, starts, worm_diameter_m, worm_length_m,
         wheel_teeth, wheel_radius_m, wheel_width_m,
         hand="right", worm_thread_depth_m=None,
         wheel_tooth_depth_override_m=None, segments=64)
```

派生：

- `lead_m = starts*pitch_m`
- `hand_sign`
- `worm_radius_m`、`worm_depth_m`、`worm_root_radius_m`
- `lead_angle_rad` / `lead_angle_deg`
- `center_distance_m = worm_radius_m + wheel_radius_m`
- `wheel_tooth_depth_m`、`wheel_root_radius_m`
- `ratio = wheel_teeth/starts`
- `self_locking_margin(mu)`

## 几何

`build_worm_assembly(spec) -> WormAssembly`：

- `core`：蜗杆主体，轴 `+X`，`x=0..worm_length`。
- `threads`：每个头一条梯形带。
- `wheel_disc`：蜗轮盘，轴 `+Y`，厚度沿 `Y`。
- `wheel_teeth`：`wheel_teeth` 个挤出齿块，轴 `+Y`。
- `all_meshes()`、`bounds()`。

`MeshData` 字段：`vertices`、`faces`、`vertex_count`、`face_count`、`bounds()`。

辅助函数：

- `worm_helix_point(theta, radius, spec, start_index=0)`
- `worm_thread_ribbon(spec, start_index, steps_per_turn=40)`
- `worm_core(spec)`
- `wheel_disc(spec)` / `wheel_teeth(spec)`

## 运动

`WormDrive(spec, omega_worm_rad_s, input_member="worm", direction_sign=1)`

- `input_member="worm"`：默认蜗杆输入。
- `input_member="wheel"`：蜗轮输入，仅做几何反算。
- `direction_sign`：整体换向。

方法：

- `theta_worm(t)`、`theta_wheel(t)`
- `omega_worm(t)`、`omega_wheel(t)`
- `sample(t) -> WormState`

`WormState` 字段：

- `theta_worm_rad`、`theta_wheel_rad`
- `omega_worm_rad_s`、`omega_wheel_rad_s`
- `ratio_wheel_to_worm`
- `worm_revolutions`、`wheel_revolutions`
- `hand`、`lead_angle_deg`、`wheel_positive`
- `input_member`

辅助：`wheel_turn_per_worm_turn_deg`、`worm_turn_per_wheel_turn_deg`、`worm_lead_angle`。

## 验证

`validate_worm(spec, assembly=None)` 返回 `passes`、`checks[]`、`metrics`。

覆盖：

- `i=z/starts`、导程、导程角；
- 每圈角度、角速度；
- 正转、反转、左旋；
- 蜗轮输入几何反算；
- 简化自锁指示；
- 主体/螺纹/轮盘/轮齿/中心距/轴关系。

## 边界

不包含真实共轭蜗轮齿面、接触、摩擦、效率、温升、磨损、寿命、振动或自锁实验。蜗杆螺纹和蜗轮齿都是教学近似；`tanλ<μ` 只能作为指示。`input_member="wheel"` 不证明真实反驱可行性。
