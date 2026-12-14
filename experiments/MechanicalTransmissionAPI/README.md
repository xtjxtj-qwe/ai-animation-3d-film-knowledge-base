# MechanicalTransmissionAPI — 传动模块接口加固

## 状态

接口维护任务，基于 `learning/mechanical-rack-pinion-01` 的 `7f858c0`。

- 不重新渲染；
- 不修改任何原始 CSV、`.blend`、MP4；
- 不改变 A/B/C 组既有运动结果；
- 只增加构造期参数兼容性检查，并修正齿条方向字段语义。

## 修复内容

### 齿轮副

`ExternalGearPair.__post_init__()` 现在要求主动轮与从动轮共享：

- 模数；
- 压力角；
- 齿顶高系数；
- 齿根高系数；
- 现有初始相位约定。

任一项不匹配抛 `ValueError`。

### 齿轮齿条

`RackPinionPair.__post_init__()` 现在要求：

- 模数一致；
- 压力角一致；
- 齿顶高系数一致；
- 齿根高系数一致。

任一项不匹配抛 `ValueError`。

### 方向字段

`RackPinionPair.sample()` 删除 `direction_positive_x`，改为：

- `displacement_positive_x`：`x > 0`；
- `velocity_positive_x`：`v > 0`。

两者在换向点可以不同：齿条仍在 `+X`，但速度已经向 `−X`。

## 测试

```powershell
python experiments\MechanicalTransmissionAPI\validation\run_api_guard_tests.py
```

覆盖：

- 齿轮副压力角、齿顶高系数、齿根高系数不匹配；
- 齿条压力角、齿顶高系数、齿根高系数、模数不匹配；
- 匹配参数继续通过；
- 正转/反转/正位移负速度/零位移零速度边界；
- 旧字段 `direction_positive_x` 已不存在。

## 兼容性

既有 `MechanicalGearPair01` 与 `MechanicalRackPinion01` 的 A/B/C 参数全部共享同一组几何参数，因此不会触发新异常。原始样片和 CSV 不受影响。

## 文件

```
experiments/MechanicalTransmissionAPI/
├─ README.md
└─ validation/
   ├─ API_GUARD_REPORT.md
   ├─ run_api_guard_tests.py
   ├─ api_guard_results.json
   └─ test_results.txt
```
