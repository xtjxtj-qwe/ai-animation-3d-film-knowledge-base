# Whitworth 急回机构：实现指南

## 1. 调用

```python
from reusable import WhitworthSpec, WhitworthDrive

spec = WhitworthSpec(crank_radius_m=0.055, pivot_height_m=0.100)
g = WhitworthDrive(spec)
s = g.sample(0.0)
print(s.phase, s.lever_angle_rad, s.slider_x_m)
print(spec.quick_ratio, g.slider_stroke())
```

## 2. 参数

| 字段 | 默认 | 说明 |
|---|---:|---|
| `crank_radius_m` | 0.055 | 曲柄半径 |
| `pivot_height_m` | 0.100 | 枢轴高度 |
| `lever_length_m` | 0.180 | 摇杆长度 |
| `slider_y_m` | -0.030 | 滑块线高度 |
| `slot_width_m` | 0.016 | 槽宽 |
| `rail_width_m` | 0.010 | 单轨宽 |
| `thickness_m` | 0.018 | 杆厚 |
| `slider_length_m` | 0.060 | 滑块长 |
| `slider_height_m` | 0.034 | 滑块高 |

连杆长度由几何自动导出：`link_length_m = slider_y - (pivot_height - lever_length)`。

## 3. 几何

`build_assembly(spec)` 返回摇杆、曲柄盘、滑块。摇杆局部原点在枢轴，沿 -Z；装配旋转：

```python
lever_root.rotation_euler[1] = -lever_angle - math.pi / 2
```

曲柄销局部在 `(r,0,0)`，随曲柄根旋转。

## 4. 滑块与连杆

滑块根位置 `(slider_x, y, slider_y)`。连杆用两点 E、S 的中点、长度与角度逐帧更新：

```python
link.location = ((ex + sx) / 2, y, (ey + sy) / 2)
link.rotation_euler[1] = -math.atan2(sz - ey, sx - ex)
link.scale.x = math.hypot(sx - ex, sz - ey) / 2
```

## 5. 参数实验

- A 组默认。
- B 组 `WhitworthSpec(crank_radius_m=0.065)`，K 由 2.178 变为 2.639。
- 非法输入抛 `ValueError`：r ≥ h、L ≤ h、滑块线低于摇杆底、槽/轨/厚度非正。

## 6. 复现

```powershell
python examples/minimal_example.py
python validation/run_whitworth_tests.py
blender -b -P scripts/build_whitworth.py -- --render
```

## 7. 复用关系

本实验复用已有曲柄滑块/四连杆的“闭链求解”思想，但几何量、长槽约束和急回比均在本模块重新推导；未复制任何旧模块代码。
