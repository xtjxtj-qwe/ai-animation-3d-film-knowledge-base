# MechanicalWhitworthQuickReturn01 — reusable 模块

教学级 Whitworth 急回机构：曲柄—长槽摇杆—连杆—滑块。

## 文件

| 文件 | 内容 |
|---|---|
| `whitworth_geometry.py` | `WhitworthSpec`、长槽摇杆、曲柄盘、滑块 |
| `whitworth_motion.py` | `WhitworthDrive`、极位、急回比、滑块闭链 |
| `whitworth_validation.py` | 几何/运动自检 |
| `__init__.py` | 导出 |

## 最小调用

```python
from reusable import WhitworthSpec, WhitworthDrive
g = WhitworthDrive(WhitworthSpec())
print(g.phase(0.0), g.slider_x(0.0), WhitworthSpec().quick_ratio)
```

## 单位

长度 m；角度 rad；输入曲柄角。

## 边界

理想刚性平面机构；不含间隙、摩擦、弹性、惯性、负载。
