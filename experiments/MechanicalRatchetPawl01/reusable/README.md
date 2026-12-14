# MechanicalRatchetPawl01 — reusable 模块

教学级棘轮与棘爪：理想分度、单向锁止运动学、几何生成。

## 文件

| 文件 | 内容 |
|---|---|
| `ratchet_geometry.py` | `RatchetSpec`、锯齿轮、棘爪、装配 |
| `ratchet_motion.py` | `RatchetDrive`、`RatchetState`、反向请求 |
| `ratchet_validation.py` | 几何/运动自检与指标 |
| `__init__.py` | 对外导出 |

## 最小调用

```python
from reusable import RatchetSpec, RatchetDrive, build_assembly

spec = RatchetSpec(teeth=24)
drive = RatchetDrive(spec, teeth_per_step=1)
s = drive.sample(0.30)
mesh = build_assembly(spec)["wheel"]
```

## 单位

长度 m；时间 s；角度对外用度，内部用弧度。

## 边界

仅理想运动学，不含接触力、冲击、弹跳、摩擦和疲劳。
