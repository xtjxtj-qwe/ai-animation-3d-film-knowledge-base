# MechanicalOldhamCoupling01

Oldham（十字滑块）联轴器实验：两根平行但不同心的轴，用一片带两条垂直凸榫的浮动盘把扭矩 1:1 传过去。三组偏心（2 / 5 / 10 mm）用同一套闭式模型对照，配 108 帧 Blender 样片与逐帧变换回读。

**资产状态**：`VERIFIED` / `E2`。理想运动学与 Blender 回读已验证；摩擦、磨损、承载、间隙冲击未验证。

## 快速开始

```powershell
cd experiments\MechanicalOldhamCoupling01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
python validation\run_oldham_tests.py
```

预期：三工况对照表 + C 组一圈的盘心/滑动表，末行 `SUMMARY: 48 PASS, 0 FAIL`。

## 模块

```python
import sys
sys.path.insert(0, REPO)
from experiments.MechanicalOldhamCoupling01.reusable import OldhamSpec, OldhamCoupling

spec  = OldhamSpec(offset_m=0.010)
joint = OldhamCoupling(spec)

joint.output_ratio(0.7)          # 1.0（与 e 无关）
joint.centre(0.3)                # 盘心，半径恒为 e/2
joint.slide_input(0.3)           # e·cosθ
joint.slide_output(0.3)          # e·sinθ（沿 v，u 转 +90°）
joint.measures(samples=720)      # 轨道半径、幅值、峰值滑速、盘心周期
joint.disc_frame(0.3)            # 盘心 + 两条榫端点，供 2D/Blender 绘制
```

- `oldham_geometry.py`：`OldhamSpec`（含 `slot_width_m`、`required_slot_length_m`、`orbit_radius_m`、尺寸硬约束）、`slot_direction`、`cross_slot_direction`、`disc_centre`、`slide_in_*`、`rot2`/`apply2`、`mesh_box`/`mesh_cylinder`。
- `oldham_motion.py`：`OldhamCoupling`（`output_angle`、`output_ratio`、`disc_twist`、`centre`、`slide_*`、`slot_residual`、`tongue_perpendicularity`、`measures`、`numeric_output_ratio`、`sample`、`disc_frame`）、`OldhamState`。
- `oldham_validation.py`：`validate_oldham()`，48 项检查。

## 三工况

| 工况 | e | 轨道半径 | 滑动幅值 | 输出比值 | 最小槽长 |
| --- | --- | --- | --- | --- | --- |
| A | 2 mm | 1.0 mm | 2.0 mm | 1.000000 | 92 mm |
| B | 5 mm | 2.5 mm | 5.0 mm | 1.000000 | 98 mm |
| C | 10 mm | 5.0 mm | 10.0 mm | 1.000000 | 108 mm |

偏心只管"滑多远"，不管"转多快"：三组比值都是 1。盘心位置周期恒为 `π`（轴半圈），即公转频率是轴的**两倍**。

## 样片

- `renders/oldham_coupling_01.mp4`：108 帧 / 4.5 s / 24 fps / 720×720，输入两圈，**C 组 e=10 mm**（A/B 组偏移太小看不清）；
- `renders/oldham_contact_sheet.png`：6 帧接触表；
- `renders/stills/`：6 张静帧。

蓝色=输入轴，红色=输出轴，钢灰=两个带直槽的爪盘，金色=中间盘、两条凸榫与转角标记。两爪盘的槽严格相差 90°，不靠手调角度。

## 验证

| 证据 | 位置 | 等级 |
| --- | --- | --- |
| 48 项 Python 检查 | `validation/test_results.txt` | E0 |
| 场景关键帧期望值 | `validation/blender_motion.json` | — |
| 108 帧实际变换回读 | `validation/blender_readback.json` | E2 |
| 报告与限制 | `validation/VALIDATION_REPORT.md`、`validation/KNOWN_LIMITATIONS.md` | — |

回读：三个旋转件扭转误差 `1.1e-5°`、盘心位置/轨道半径/两向滑动误差 `0.0 mm`、榫—槽共线误差 `6e-08`、两榫正交 `0.0`。

## 边界

"等速"只对**平行轴 + 理想刚体 + 无间隙无摩擦**成立，且它吸收的是**偏心**，不是**夹角**——要拐弯请用万向节。详见 `validation/KNOWN_LIMITATIONS.md`。

## 本轮修掉的两个坑

1. `slide_in_output_slot` 曾返回 `−e sinθ`（与自身"沿 v 投影"的声明差 2e），Blender 回读差 20 mm 才暴露；
2. 关键帧四元数顺序写错（`(x,y,z,w)` vs Blender 的 `(w,x,y,z)`），三个对象 twist 全差 180°，画面却仍"在转"。

两条都记在 `VALIDATION_REPORT.md` §6 与 `KNOWN_LIMITATIONS.md` §4。