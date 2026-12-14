# ChainDrive reusable modules

纯 Python 标准库实现，不依赖 Blender、不依赖本实验路径或对象名。

## 安装/导入

把 `reusable/` 复制到任意项目，或把实验根目录加入 `sys.path`：

```python
import sys
sys.path.insert(0, "path/to/MechanicalChainDrive01")
from reusable import make_chain_path, ChainDrive, validate_chain_pair
```

## 最小示例

```python
import math
from reusable import make_chain_path, ChainDrive, validate_chain_pair

path = make_chain_path(pitch_m=0.0127, z1=15, z2=30,
                       nominal_center_distance_m=0.30)
drive = ChainDrive(path, omega_a_rad_s=2 * math.pi)
result = validate_chain_pair(path, drive, samples=24)

print(path.link_count, path.length_m, path.center_distance_m)
print(drive.speed_ratio, drive.chain_speed_avg, result["passes"])
```

实际运行 `python reusable/examples/minimal_example.py`，输出 `MINIMAL_EXAMPLE_OK`。

## API

### `pitch_radius(pitch_m, teeth) -> float`

`R = p/(2 sin(π/z))`，单位 m。`teeth >= 6`，`pitch_m > 0`。

### `Sprocket(pitch_m, teeth, center_m=(0,0), phase_deg=0)`

- `pitch_radius_m`
- `polygon_side_m`（应等于 p）
- `pitch_polygon()` / `profile_points()`（示意齿形）

### `make_chain_path(pitch_m, z1, z2, nominal_center_distance_m=0.30, link_count=None) -> ChainPath`

- 自动取最近偶数链节（或显式 `link_count`，必须偶数 ≥8）；
- 反求中心距，使精确路径长度 `N*p`；
- 记录 `nominal_center_distance_m` 与 `center_distance_error_m`。

`ChainPath` 提供：

- `length_m`, `target_length_m`
- `point_at(s)`, `tangent_at(s)`
- `link_centres(offset_m=0)`, `link_tangents(offset_m=0)`
- `closure_error_m()`
- `sprocket_a`, `sprocket_b`, `wrap_a_rad`, `wrap_b_rad`
- `center_distance_m`, `center_distance_error_m`

### `ChainDrive(path, omega_a_rad_s)`

- `omega_b`（同向，`= omega_a*z1/z2`）
- `speed_ratio`
- `chain_speed_avg`（正负随主动轮方向）
- `chain_offset(t)`
- `sample(t) -> ChainState`
- `instantaneous_speed(t)`（主动轮处的多边形瞬时速度）
- `polygon_metrics`

### `average_chain_speed(omega, pitch_m, teeth)`

`p*z*omega/(2π)`。

### `polygon_instantaneous_speed(omega, pitch_m, teeth, phase_rad=0)`

`omega*R*cos(phi)`，`phi` 自动折到 `[-π/z, π/z]`。

### `polygon_effect_metrics(omega, pitch_m, teeth, samples=720)`

返回 `v_max`、`v_min`、数值平均、理论平均、误差、`max_over_avg`、`min_over_avg`。

### 验证

`validate_chain(path, drive)` / `validate_chain_pair(path, drive, samples=24)` 返回：

- `passes`
- `checks[]`（name/passed/detail）
- `metrics`
- `samples`（validate_chain_pair）

检查项包括节圆半径、节圆多边形边长、路径长度、闭合、链节间距、中心距、传动比、同向、平均速度、多边形瞬时速度的极值与平均值。

## 边界

不包含滚子接触、销轴间隙、张力、摩擦、下垂、张紧轮、噪声、寿命或动力学。`profile_points()` 不是标准滚子链轮齿形。
