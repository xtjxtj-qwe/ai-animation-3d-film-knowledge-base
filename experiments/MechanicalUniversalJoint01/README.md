# MechanicalUniversalJoint01

十字轴万向节的教学实验。含相交轴夹角的闭式运动学、二倍频速度波动、三组夹角（0°/15°/30°）的对照、可编辑 Blender 场景与 4.5 s 样片。

**资产状态**：`VERIFIED` / `E2`。运动学与 Blender 实际变换回读已可重复验证；动力学、承载能力、二次力矩未验证。

## 快速开始

```powershell
cd experiments\MechanicalUniversalJoint01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
python validation\run_universal_joint_tests.py
```

预期输出：三组夹角的 φ/ratio 表，末行 `SUMMARY: 50 PASS, 0 FAIL`。

## 模块

```python
from reusable import UJSpec, UniversalJoint, cross_trunnion_axes

spec  = UJSpec(angle_rad=math.radians(30.0))
joint = UniversalJoint(spec)

state = joint.sample(math.radians(90.0))
state.ratio                   # 1.154701 = 1/cos30°
state.phi_out_unwrapped_rad   # 连续输出角，可直接做关键帧
```

- `universal_joint_geometry.py`：`UJSpec`（参数校验、轴向、`kinematic_summary`）、`cross_trunnion_axes`、`build_tube` / `build_fork` / `build_cross`。
- `universal_joint_kinematics.py`：`UniversalJoint`（`phi_raw` / `phi_unwrapped` / `ratio` / `numeric_ratio` / `fluctuation` / `average_ratio` / `output_turns`）、`UJState`。
- `universal_joint_validation.py`：`validate_universal_joint()`，50 项检查，返回结构化结果。

## 三组夹角

| 组 | 夹角 | ratio 范围 | 特征 |
| --- | --- | --- | --- |
| A | 0° | 1.000000 恒定 | 等速基准，φ≡θ |
| B | 15° | 0.965926 … 1.035276 | 摆动 ±3.4% |
| C | 30° | 0.866025 … 1.154701 | 摆动 ±15.5%，样片使用 |

三组的 `mean(ratio)=1`、输入一圈输出一圈、比值周期 π，全部通过。

## 样片

- `renders/universal_joint_01.mp4`：108 帧 / 4.5 s / 24 fps / 720×720，输入两圈。
- `renders/universal_joint_contact_sheet.png`：6 帧接触表（θ≈0°、23.6°、45°、70.9°、94.5°、141°）。
- `renders/stills/`：6 张静帧。

画面里蓝色是主动叉与输入轴，红色是从动叉与输出轴（抬升 30°），金色是十字轴；两根轴的夹角与十字轴的转动都能直接看出来。

## 验证

| 证据 | 位置 | 等级 |
| --- | --- | --- |
| 纯 Python 单元检查 50 项 | `validation/test_results.txt` | E0 |
| 场景关键帧角度 | `validation/blender_motion.json` | — |
| 108 帧实际变换回读 | `validation/blender_readback.json` | E2 |
| 报告与限制 | `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md` | — |

回读结果：叉耳方向最大偏差 `0.0237°`、耳轴正交性偏差 `0.000024°`、回读比值与模型比值的最大差 `0.00044`。残差来自 float32 存储，不是模型误差。

## 边界

本实验只回答"两根相交的轴怎么转"，不回答"能传多大扭矩""十字轴会不会先坏"。二次力矩、摩擦、间隙、润滑全部未建模，见 `validation/KNOWN_LIMITATIONS.md`。