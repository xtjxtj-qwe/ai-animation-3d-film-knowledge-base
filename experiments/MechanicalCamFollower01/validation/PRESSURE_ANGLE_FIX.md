# 压力角接口修正记录

> 实验：`MechanicalCamFollower01`
> 修正对象：`reusable/cam_profile.py`、`reusable/cam_validation.py`
> 约束：不修改原始 CSV、`.blend`、视频或历史实验数据

## 1. 问题

文档约定压力角为**无符号锐角** `0°–90°`，但旧实现直接使用：

```python
acos(dot)
```

当接触法向与从动件运动方向点积为负时，`acos(dot)` 会返回 `90°–180°` 的钝角，违反接口约定。正常参数下点积为正，因此旧结果没有暴露该问题；但这是一个可触发的接口不一致。

## 2. 修正

统一使用：

```python
acos(abs(dot))
```

- `dot` 先做 `abs`，再限制到 `[0, 1]`。
- 结果只表达两条无向线的锐角，不表达偏向哪一侧。
- 新增 `unsigned_acute_pressure_angle_deg(dot)` 作为单一入口，供 `cam_profile` 和 `cam_validation` 共用。
- 没有改变节曲线、工作轮廓、法向、接触距离或运动规律。

## 3. 边界测试

`validation/run_asset_tests.py` 新增 Test F：

| 输入点积 | 期望角度 | 实际 |
|----------|----------|------|
| `-1.0` | `0°` | PASS |
| `-0.5` | `60°` | PASS |
| `0.0` | `90°` | PASS |
| `0.5` | `60°` | PASS |
| `1.0` | `0°` | PASS |

同时检查：

- 1440 个轮廓采样点的压力角全部落在 `0°–90°`；
- A 组解析最大压力角仍为 `28.4772226848801°`；
- 实际接触报告的最大压力角仍为约 `28.4758°`（721 点采样）。

## 4. 回归结果

- 原有 A–E 测试仍全部 PASS。
- 原始 192 帧、1440 点轮廓、接触误差和 A/B 参数均未被修改。
- 新测试记录见 [`test_results.txt`](./test_results.txt)，Test F 为 PASS。
