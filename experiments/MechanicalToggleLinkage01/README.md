# MechanicalToggleLinkage01

肘节机构与过中心锁止的教学级实验。含平面两杆肘节的闭式运动学、死点分支处理、机械增益、过中心锁止工况，以及可编辑 Blender 场景与 4.5 s 样片。

## 快速开始

```powershell
cd experiments\MechanicalToggleLinkage01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
python validation\run_toggle_tests.py
```

预期：`TOGGLE_EXAMPLE_OK`、`SUMMARY: 69 PASS, 0 FAIL`。

## 模块

```python
from reusable import ToggleSpec, ToggleDrive, validate_toggle

spec = ToggleSpec()
drive = ToggleDrive(spec, allow_over_center=True)
state = drive.sample(0.08)
```

- `toggle_geometry.py`：参数、死点位置、夹紧垫尺寸、几何自检。
- `toggle_motion.py`：曲柄销、两圆交点、分支选择、增益、限位、锁止状态。
- `toggle_validation.py`：参数、闭环、增益、限位、连续性和退化几何检查。

## A/B 工况

| 工况 | 曲柄范围 | 停止位置 | 特征 |
| --- | --- | --- | --- |
| A | `-0.004…0 rad` | 死点 `φ=0` | 到达理论峰值但不保持 |
| B | `-0.300…+0.160 rad` | 过中心 `0.160 rad` | `Jx=+0.00857 m`，进入止挡 |

默认几何：`F=(0,0.105)`、`O=(0,-0.030)`、`r=0.035`、`a=0.095`、`b=0.075`，死点 `J=(0,0.010)`。

## 样片

- `renders/toggle_linkage_01.mp4`：720×720、24 fps、108 帧、4.5 s；
- 前 3.0 s 从 `-0.300 rad` 扫到 `+0.160 rad`，后 1.5 s 锁止保持；
- `renders/toggle_contact_sheet.png`：5 帧接触表；
- `renders/stills/toggle_f001/035/048/060/090/108.png`。

红色竖线是固定死点参考线，肘节铰越过它即表示过中心。

## 验证摘要

- 69 项测试全通过；
- Blender 回读最大肘节销误差 `4.63e-10 m`；
- 最大曲柄角误差 `6.83e-7°`；
- 机械增益：`φ=-0.3 → 3.747`，`-0.01 → 115.346`，死点封顶 `1e6`。

## 边界

理论增益不是实测夹紧力；场景无摩擦、无弹性、无间隙；`0.160 rad` 是运动学限位，不是碰撞体。详见 `validation/KNOWN_LIMITATIONS.md`。

## 目录

```text
knowledge/     PRINCIPLES GEOMETRY KINEMATICS IMPLEMENTATION_GUIDE
reusable/      toggle_geometry toggle_motion toggle_validation
examples/      minimal_example.py
validation/    tests, JSON, report, limits, blender_motion.json
scripts/       build_toggle.py, check_blender.py
blend/         MechanicalToggleLinkage01.blend
renders/       mp4, contact sheet, stills
```
