# MechanicalGenevaDrive01 — reusable 模块

教学级外日内瓦机构：连续输入、间歇输出、停歇保持。

## 文件

| 文件 | 内容 |
|---|---|
| `geneva_geometry.py` | `GenevaSpec`、槽轮、锁止凸轮、曲柄臂 |
| `geneva_motion.py` | `GenevaDrive`、`GenevaState`、速度比 |
| `geneva_validation.py` | 几何/运动自检 |
| `__init__.py` | 导出 |

## 最小调用

```python
from reusable import GenevaSpec, GenevaDrive

spec = GenevaSpec(slots=4)
g = GenevaDrive(spec)
print(g.sample(0.0).phase, g.sample(0.0).wheel_angle_rad)
```

## 单位

长度 m；角度弧度；`sample()` 输入曲柄角弧度。

## 边界

理想运动学；锁止凸轮为近似圆弧；不含接触、间隙、冲击、摩擦、惯性。
