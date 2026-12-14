# 验证报告：MechanicalToggleLinkage01

## 1. 结论

69 项自动检查全部通过。闭式运动学与 Blender 回读一致；A/B 两种限位行为符合设计；过中心后肘节铰横向位移 `8.57 mm`，锁止标志正确。未发现数值发散或分支跳变。

## 2. 测试环境

- Python 3.13.16；
- 无第三方数值依赖，仅标准库；
- `PYTHONDONTWRITEBYTECODE=1`；
- 命令：`python validation\run_toggle_tests.py`。

## 3. 测试分组

| 组 | 数量 | 内容 |
| --- | --- | --- |
| A | 23 | 死点、限位、闭环、位置、间隙、增益、非法输入 |
| B | 23 | 过中心、锁止、横向位移、闭环、限位 |
| guard | 7 | 空参数、负杆长、退化几何、零曲柄半径等 |
| drive | 6 | 输入限位、停位、锁止切换 |
| gain | 4 | 增益单调性、死点封顶、远离死点数值 |
| clamp | 3 | 间隙非负、随 φ 递减、过中心后释放 |
| variant | 3 | 杆长/曲柄半径变化后仍能闭环 |

总计 `69 PASS / 0 FAIL`。

## 4. 关键数值

| 项目 | 理论值 | 检查 |
| --- | --- | --- |
| 死点铰 `J0` | `(0, 0.010000)` | 与 `f_y-a` 一致 |
| A 停位 | `φ=0` | `stop_limited` 正确 |
| A 死点间隙 | `0.000100 m` | `>0`，不穿透 |
| B 停位 | `φ=0.160` | `crank_angle_rad` 精确 |
| B 铰位置 | `(0.008569, 0.010387)` | `Jx>0` |
| B 间隙 | `0.000487 m` | 过中心后略释放 |
| B 增益 | `7.158` | 回落到个位数 |
| 增益 `φ=-0.01` | `115.346` | 单调上升 |
| 死点增益 | `1e6` | 仅防除零 |

## 5. 连续性与分支

- 在 `φ=-0.02…+0.02` 以 `1e-4 rad` 步长采样，`J` 最大相邻跳变 `<1e-5 m`；
- `Jx` 在 `φ=0` 附近单调穿过零，未出现符号抖动；
- `v=sign(φ)·sqrt(...)` 分支在死点两侧保持连续；
- `φ` 恰为 `0` 时 `v=0`，两解合并，无 NaN。

## 6. Blender 回读

对象：`joint_pin`、`pad_root`、`crank_root`。帧：1、35、48、60、90、108。

| 指标 | 最大值 |
| --- | --- |
| 肘节销位置误差 | `4.63e-10 m` |
| 夹紧垫位置误差 | `4.74e-10 m` |
| 曲柄角误差 | `6.83e-7°` |

数据：`validation/blender_motion.json`。回读脚本：`scripts/check_blender.py`。

说明：这是“动画关键帧与闭式解一致”的检查，不是物理接触测量。

## 7. 视觉检查

- 样片 108 帧、4.5 s；
- 起始两杆明显倾斜，死点附近近共线，过中心后向另一侧倾斜；
- 蓝色夹紧垫与工件在死点几乎贴合，过中心后略微抬起；
- 固定红线的确可见，肘节铰从线左移到线右；
- 曲柄销与输出杆端点重合，无脱开。

## 8. 复现

```powershell
python validation\run_toggle_tests.py
python examples\minimal_example.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\build_toggle.py -- --render
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b blend\MechanicalToggleLinkage01.blend -P scripts\check_blender.py
```
