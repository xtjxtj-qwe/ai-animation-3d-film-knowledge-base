# 传动模块接口加固验证报告

## 1. 目标

修复两个审核发现的接口问题：

1. 齿轮副/齿轮齿条允许静默创建几何参数不兼容的组合；
2. `RackPinionPair.sample()` 的 `direction_positive_x` 把位移符号与速度符号混为一谈。

不重新渲染，不修改原始 CSV、`.blend` 或 MP4。

## 2. 修改

### 2.1 `MechanicalGearPair01/reusable/gear_motion.py`

`ExternalGearPair.__post_init__()` 新增检查：

- `pressure_angle_deg`
- `addendum_coeff`
- `dedendum_coeff`

与既有模数、初始相位检查一起，构造不兼容组合时抛 `ValueError`。

### 2.2 `MechanicalRackPinion01/reusable/rack_motion.py`

`RackPinionPair.__post_init__()` 新增检查：

- `pressure_angle_deg`
- `addendum_coeff`
- `dedendum_coeff`

模数不一致继续拒绝。

### 2.3 方向字段

删除 `direction_positive_x`，改为：

```python
"displacement_positive_x": x > 0.0,
"velocity_positive_x": v > 0.0,
```

零位移、零速度均返回 `False`，不把“没有位移”解释成正向。

## 3. 测试参数

### 齿轮副

| 测试 | 输入 |
|---|---|
| 压力角不匹配 | driver 20°, driven 25° |
| 齿顶高系数不匹配 | driver 1.0, driven 0.8 |
| 齿根高系数不匹配 | driver 1.25, driven 1.0 |
| 模数不匹配 | 0.020 vs 0.025 m |
| 初始相位不匹配 | driven phase 0°，应为 180/30° |

### 齿轮齿条

| 测试 | 输入 |
|---|---|
| 压力角不匹配 | pinion 20°, rack 25° |
| 齿顶高系数不匹配 | pinion 1.0, rack 0.8 |
| 齿根高系数不匹配 | pinion 1.25, rack 1.0 |
| 模数不匹配 | 0.020 vs 0.025 m |
| 初始相位不匹配 | pinion phase 0°，应为 −90° |

### 方向边界

| 场景 | `theta` | `omega` | 位移 | 速度 | 结果 |
|---|---|---|---|---|---|
| 正转 | +90° | +π/2 | +0.314159 m | +0.314159 m/s | `True / True` |
| 正位移、负速度 | +90° | −π/2 | +0.314159 m | −0.314159 m/s | `True / False` |
| 负位移、正速度 | −90° | +π/2 | −0.314159 m | +0.314159 m/s | `False / True` |
| 零位零速 | 0° | 0 | 0 | 0 | `False / False` |
| 零位负速 | 0° | −π/2 | 0 | −0.314159 m/s | `False / False` |

## 4. 实际结果

新增接口测试：

```text
22 PASS, 0 FAIL
```

既有测试回归：

| 实验 | 结果 |
|---|---|
| `MechanicalGearPair01` | `21 PASS, 0 FAIL` |
| `MechanicalRackPinion01` | `23 PASS, 0 FAIL` |

A/B/C 组中心距、传动比、方向、自交、局部重叠均未变化。

## 5. 成功条件

- 参数不匹配必须抛 `ValueError`；
- 匹配 A/B/C 组仍通过；
- 位移/速度字段能独立表达换向；
- 旧字段不再出现在 `sample()` 返回字典；
- 不修改任何视频/Blend/CSV。

## 6. 未覆盖

- 变位齿轮/非标准齿顶高、齿根高的真实几何仍需专门建模；
- 这里只检查“参数一致性”，不检查齿侧间隙、齿根过渡曲线或真实接触；
- `displacement_positive_x` 在零位移时定义为 `False`，调用方若需要“零/正/负”三态，应自己判断 `rack_x_m`。
