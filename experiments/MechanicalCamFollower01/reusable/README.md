# MechanicalCamFollower01 · 可复用模块

本目录把已审核实验中的通用运动学、轮廓几何和接触验证逻辑提取为纯 Python 模块。模块不读取原始 Blender 工程，不依赖本机绝对路径，也不依赖 `Cam`、`Roller`、`FollowerRod` 等场景对象名称。

> 这些模块是**理想刚体运动学**资产，不是弹簧—质量—接触动力学求解器。适用范围和边界见 [`../validation/KNOWN_LIMITATIONS.md`](../validation/KNOWN_LIMITATIONS.md)。

## 1. 文件

| 文件 | 用途 |
|------|------|
| `cam_motion.py` | 3-4-5 多项式 / 简谐运动规律，升程、停歇、回程、低停歇；输出 `s`、`ds/dθ`、`d²s/dθ²`、`v`、`a`。 |
| `cam_profile.py` | 由运动规律生成节曲线、法向、实际工作轮廓；闭合、自交、离散曲率检查；压力角。 |
| `cam_validation.py` | 滚子中心到工作轮廓的最近距离、接触间隙、穿透/分离、实际接触压力角。 |
| `examples/minimal_example.py` | 不依赖 Blender 的最小可运行示例：运动 → 轮廓 → 接触验证。 |

## 2. 依赖

- Python 3.10+，只用标准库：`math`、`dataclasses`、`typing`。
- 不需要 NumPy、SciPy、Blender 或原实验的 CSV。
- 在 Blender 内部使用时，只需把本目录加入 `sys.path`；模块自身不会 import `bpy`。

## 3. 输入与单位

| 参数 | 单位 | 说明 |
|------|------|------|
| `theta_deg` | 度 | 凸轮转角；内部按周期取模。 |
| `lift_m` / `h` | m | 最大从动件升程。 |
| `base_radius_m` / `Rb` | m | 基圆半径；实际工作轮廓的基圆边界。 |
| `roller_radius_m` / `Rr` | m | 滚子半径。 |
| `omega_rad_s` | rad/s | 凸轮角速度；`π` 对应 0.5 rev/s。 |
| `s_m` | m | 从动件位移。 |
| `ds_dtheta_m_per_rad` | m/rad | 位移对角度的导数。 |
| `d2s_dtheta2_m_per_rad2` | m/rad² | 位移对角度的二阶导数。 |
| `v_m_s` | m/s | `omega * ds/dtheta`。 |
| `a_m_s2` | m/s² | `omega^2 * d2s/dtheta^2`。 |
| 轮廓/坐标 | m | 凸轮固定坐标系 X-Z 平面，凸轮中心为原点。 |

## 4. 快速调用

### 4.1 从本目录直接运行

```bash
python examples/minimal_example.py
```

示例会输出几何与接触摘要；退出码 `0` 表示示例自检通过。

### 4.2 在普通 Python 项目中使用

```python
import math
import sys
from pathlib import Path

# 按你复制后的实际目录调整；不要硬编码本机绝对路径。
sys.path.insert(0, str(Path("path/to/reusable").resolve()))

from cam_motion import CamMotion
from cam_profile import CamProfile
from cam_validation import validate_contact

motion = CamMotion(law="345", lift_m=1.0, omega_rad_s=math.pi)
profile = CamProfile(motion, base_radius_m=1.5, roller_radius_m=0.25)

geometry = profile.statistics(count=1440)
points = profile.working_points(count=1440, closed=True)
report = validate_contact(profile, sample_count=720, profile_samples=1440)
print(geometry["profile_self_intersections"])
print(report.max_penetration_m, report.max_separation_m)
```

### 4.3 在另一个 Blender 项目中使用

```python
import sys
from pathlib import Path

# 将 reusable 目录复制/挂载到项目可访问位置后，按相对位置加入路径。
sys.path.insert(0, str(Path("path/to/reusable").resolve()))

from cam_motion import CamMotion
from cam_profile import CamProfile

motion = CamMotion(law="345", lift_m=1.0, omega_rad_s=math.pi)
profile = CamProfile(motion, base_radius_m=1.5, roller_radius_m=0.25)
points = profile.working_points(count=1440, closed=True)

# 下面是你自己的 Blender 网格构建代码；模块不假设对象名。
# 生成网格时，建议让凸轮对象原点位于凸轮中心，并使用 X-Z 平面轮廓。
```

在 Blender 中不要把模块的 `profile_points` 当成已经绑定到某个对象的约束；它只生成坐标。网格、旋转关键帧、从动件平移和接触测量需要由调用方按项目结构实现。

## 5. 返回结构

### `CamMotion.sample(theta_deg)`

返回 `MotionSample`：

- `phase`: `rise` / `dwell_high` / `return` / `dwell_low`
- `s_m`, `ds_dtheta_m_per_rad`, `d2s_dtheta2_m_per_rad2`
- `v_m_s`, `a_m_s2`

### `CamProfile.sample(theta_deg)`

返回 `CamProfileSample`：

- `pitch_radius_m`, `pitch_x_m`, `pitch_z_m`
- `normal_x`, `normal_z`
- `profile_x_m`, `profile_z_m`, `profile_radius_m`
- `pressure_angle_deg`（无符号锐角）

`working_points(count, closed=True)` 返回 `[(x, z), ...]`；闭合列表首尾相同，可直接用于闭合网格或折线测量。

### `CamProfile.statistics(count)`

返回字典：`profile_samples`、`closure_error_m`、`profile_self_intersections`、`min_curvature_radius_m`、轮廓/节曲线半径范围、最大压力角及对应角度、滚子半径是否大于最小离散曲率半径。

### `validate_contact(...)`

`sample_count` 表示区间数，返回 `sample_count + 1` 个接触采样点。`ContactReport.summary()` 包含：

- `max_penetration_m`: `max(0, -(distance - Rr))`
- `max_separation_m`: `max(0, distance - Rr)`
- `max_gap_m`, `min_gap_m`
- `max_pressure_angle_deg` 及对应角度
- `passes_tolerance`

## 6. 方法约定

1. 从动件轴线在凸轮固定坐标系中为 `(sin θ, cos θ)`。
2. 节曲线半径 `R(θ) = Rb + Rr + s(θ)`。
3. 节曲线点 `P(θ) = R(θ)(sin θ, cos θ)`。
4. 外法向 `n` 由切向 `dP/dθ` 旋转 90° 得到。
5. 实际工作轮廓 `C(θ) = P(θ) - Rr n(θ)`。
6. 压力角按接触法向与从动件运动方向 `(sin θ, cos θ)` 的夹角计算；当前为无符号锐角 `0°–90°`，实现统一使用 `acos(abs(dot))`。点积为负时不会输出钝角。

## 7. 已知限制

- 只支持平面径向凸轮 + 直动滚子从动件，默认相位是 0-90/90-150/150-270/270-360；其他相位可通过 `PhaseConfig` 修改，但尚未做独立工程验证。
- 不模拟弹簧预紧、接触力、摩擦、惯性、滚子自转动力学、轴承或制造公差。
- 离散轮廓采样（默认 1440）会引入曲率与最近点误差；`cam_validation` 的接触值是离散几何值，不是连续解析最近距离。
- 压力角为无符号锐角，不能直接给出有符号侧向力方向。
- `CamProfile.statistics` 的自交计数是二维折线近似检查，不替代 CAD 或制造级轮廓检查。
- 这些限制不阻止运动学复用；但在机器人、机械臂或工业设备中直接用于结构设计前，必须做动力学与工程校核。详见 [`../validation/KNOWN_LIMITATIONS.md`](../validation/KNOWN_LIMITATIONS.md)。
