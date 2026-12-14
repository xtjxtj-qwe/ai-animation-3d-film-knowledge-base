# 外日内瓦机构：实现指南

## 1. 最小调用

```python
from reusable import GenevaSpec, GenevaDrive, validate_geneva

spec = GenevaSpec(slots=4)
drive = GenevaDrive(spec)
state = drive.sample(0.0)
print(state.phase, state.wheel_angle_rad, state.output_omega_ratio)
```

## 2. 参数

`GenevaSpec`：

| 字段 | 默认 | 说明 |
|---|---:|---|
| `slots` | 4 | 槽数 |
| `center_distance_m` | 0.220 | 两轴中心距 |
| `pin_radius_m` | 0.0065 | 驱动销半径 |
| `slot_half_width_rad` | 0.105 | 槽半宽 |
| `thickness_m` | 0.022 | 轮盘厚度 |
| `rim_margin_fraction` | 0.060 | 轮缘相对中心距的余量 |
| `lock_clearance_fraction` | 0.010 | 锁止间隙 |

## 3. 几何

```python
from reusable import build_assembly
asm = build_assembly(spec)
asm["wheel"], asm["lock_cam"], asm["crank_arm"]
```

槽轮网格以轮心为局部原点；装配时把轮心平移到 `(d,0,0)`。锁止凸轮与曲柄臂以曲柄中心为局部原点。

## 4. Blender 装配

```python
wheel_root.location = (spec.center_distance_m, 0.016, 0.0)
wheel_root.rotation_euler[1] = state.wheel_angle_rad
crank_root.rotation_euler[1] = theta
```

驱动销挂在 `crank_root` 下，局部位置 `(r, 0, 0)`，随曲柄旋转。

## 5. 参数实验

- A 组：`GenevaSpec(slots=4)`。
- B 组：`GenevaSpec(slots=6)`。
- 改中心距会同步改变 `r`、`R_w`、`R_lock`，不需要手工重算。
- 非法输入在构造时抛 `ValueError`：槽数 <3、中心距 ≤0、槽宽越界、销半径/厚度 ≤0、轮半径 ≥中心距。

## 6. 复现

```powershell
python examples/minimal_example.py
python validation/run_geneva_tests.py
blender -b -P scripts/build_geneva.py -- --render
```

## 7. 复用关系

本实验独立实现，未复制棘轮模块。`phase`/`dwell` 字段可供任务 5 综合装置直接调用；但任务 5 必须显式加载本模块，不能复制代码改名。
