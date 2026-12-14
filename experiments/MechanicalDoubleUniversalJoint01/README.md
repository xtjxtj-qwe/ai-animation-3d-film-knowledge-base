# MechanicalDoubleUniversalJoint01

双十字轴万向节的等速补偿实验。三个工况（同相等角、相位错 90°、角度不等）用同一套闭式模型对照，配 108 帧 Blender 样片与逐帧变换回读。

**资产状态**：`VERIFIED` / `E2`。运动学与 Blender 回读已验证；动力学、二次力矩、中间轴临界转速未验证。

## 快速开始

```powershell
cd experiments\MechanicalDoubleUniversalJoint01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
python validation\run_double_universal_joint_tests.py
```

预期：三工况对照表，末行 `SUMMARY: 52 PASS, 0 FAIL`。

## 模块

```python
from experiments.MechanicalDoubleUniversalJoint01.reusable import DoubleUJSpec, DoubleUniversalJoint

spec  = DoubleUJSpec(angle_a_rad=math.radians(20), angle_b_rad=math.radians(20), phase_rad=0.0)
joint = DoubleUniversalJoint(spec)

joint.output_uniformity_error()   # 4.4e-16 -> 等速
joint.sample(math.radians(30.0)).out_ratio  # 1.000000
```

- `double_universal_geometry.py`：`DoubleUJSpec`、轴系与节心、`trunnion_axes`、`yoke_local_roll`、3×3 旋转工具。
- `double_universal_kinematics.py`：`DoubleUniversalJoint`（`phi_mid_*`、`phi_out_*`、`mid_ratio`、`ratio`、`numeric_ratio`、`ratio_scan`、`output_uniformity_error`、`output_offset_spread`、`perpendicularity_errors`）、`DoubleUJState`。
- `double_universal_validation.py`：`validate_double_universal_joint()`，52 项检查。

## 三工况

| 工况 | 夹角 | ψ | 输出比值范围 | 波动 | 结论 |
| --- | --- | --- | --- | --- | --- |
| A | 20°/20° | 0° | 1.000000…1.000000 | 0.000000 | 等速，偏移恒为 −90° |
| B | 20°/20° | 90° | 0.883022…1.132474 | 0.249452 | 相位错，波动是单节的两倍 |
| C | 15°/25° | 0° | 0.938279…1.065781 | 0.127502 | 角度不等，残留波动 |

等速工况的中间轴仍不匀速：`0.9397…1.0642`，摆幅 0.1245——波动被限制在中间轴上，样片里绿色轴上的金色标记可见明显忽快忽慢。

## 样片

- `renders/double_universal_joint_01.mp4`：108 帧 / 4.5 s / 24 fps / 720×720，输入两圈。
- `renders/double_universal_joint_contact_sheet.png`：6 帧接触表。
- `renders/stills/`：6 张静帧。

蓝色=输入轴，绿色=中间轴，红色=输出轴（与输入轴平行），金色=两个十字轴与转角标记。

## 验证

| 证据 | 位置 | 等级 |
| --- | --- | --- |
| 52 项 Python 检查 | `validation/test_results.txt` | E0 |
| 场景关键帧期望值 | `validation/blender_motion.json` | — |
| 108 帧实际变换回读 | `validation/blender_readback.json` | E2 |
| 报告与限制 | `VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md` | — |

回读：中间轴扭转误差 `1.8e-5°`、输出轴 `1.7e-5°`、十字轴正交性 `1.6e-5°`、耳轴方向 `0.021°`、整链比值 `3e-6`，两根轴轴线零漂移。

## 边界

"等速"只在**平行轴 + 夹角相等 + 叉架同相位**时成立，且是理想刚体结论。夹角一改就退化，不能当 CV 万向节用。详见 `validation/KNOWN_LIMITATIONS.md`。