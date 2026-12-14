# 十字轴万向节：实现指南

## 1. 目录

```
experiments/MechanicalUniversalJoint01/
├── knowledge/            原理、几何、运动学、本文件
├── reusable/
│   ├── universal_joint_geometry.py      UJSpec + 网格构造 + 耳轴相位
│   ├── universal_joint_kinematics.py    φ(θ)、ratio、展开、数值微分
│   ├── universal_joint_validation.py    50 项检查
│   └── __init__.py                      公开导出
├── examples/minimal_example.py          纯 Python 最小示例
├── validation/
│   ├── run_universal_joint_tests.py     测试入口
│   ├── test_results.txt                 逐条 PASS/FAIL
│   ├── validation_results.json          结构化结果
│   ├── blender_motion.json              场景写入的关键帧角度
│   ├── blender_readback.json            108 帧实际变换回读
│   ├── VALIDATION_REPORT.md
│   └── KNOWN_LIMITATIONS.md
├── scripts/
│   ├── build_universal_joint.py         场景 + 关键帧 + 渲染
│   └── check_universal_joint.py         回读校验
├── blend/MechanicalUniversalJoint01.blend
└── renders/                             样片、接触表、静帧
```

## 2. 调用方式

```python
from reusable import UJSpec, UniversalJoint, cross_trunnion_axes

spec  = UJSpec(angle_rad=math.radians(30.0))
joint = UniversalJoint(spec)

state = joint.sample(math.radians(40.0))
state.phi_out_rad             # 主值，(−π, π]
state.phi_out_unwrapped_rad   # 连续量，用于关键帧
state.ratio                   # 瞬时角速度比

joint.ratio(theta)            # 单点解析比值
joint.numeric_ratio(theta)    # 中心差分
joint.min_ratio(), joint.max_ratio(), joint.fluctuation()
joint.average_ratio()         # 按 θ 均匀的平均，收敛到 1
joint.output_turns(2*math.pi) # 输入一圈对应几圈输出，恒为 1.0

a, b = cross_trunnion_axes(spec, theta, state.phi_out_rad)  # 两根耳轴的世界方向
```

跨实验调用（任务 2 会这么用）：

```python
import sys
sys.path.insert(0, "<repo root>")
from experiments.MechanicalUniversalJoint01.reusable.universal_joint_kinematics import UniversalJoint
```

必须把**仓库根**加入 `sys.path` 后用 `experiments.X.reusable.Y` 全路径导入；把 `reusable/` 目录本身塞进 `sys.path` 再按顶层名导入会因为模块内部的相对 import 失败（`attempted relative import with no known parent package`）。

## 3. 依赖

- Python 标准库：`math`、`dataclasses`、`json`、`pathlib`。**无 numpy**。
- Blender 4.5.10 LTS（仅生成 .blend 与样片时需要，纯模块不需要）。
- ffmpeg（编码 mp4 与接触表）。

## 4. 构建与渲染

```powershell
cd experiments\MechanicalUniversalJoint01
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\build_universal_joint.py -- --render
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\check_universal_joint.py
```

`build_universal_joint.py` 做三件事：建场景并写 108 帧关键帧、保存 `.blend`、写出 `validation/blender_motion.json`（记录写入模型的角度，供对照）。它**不**负责验证。

`check_universal_joint.py` 重新打开 `.blend`，逐帧 `frame_set()` 后读 `matrix_world`，与模型比角度，写出 `validation/blender_readback.json`。两个文件必须分开：一个是"我打算让它怎么动"，另一个是"它实际怎么动"。

## 5. 场景要点（教学动画的坑）

1. **渲染引擎**：`BLENDER_WORKBENCH`，快，适合结构可读性优先的验证样片。
2. **颜色**：Workbench 的 `color_type="MATERIAL"` 只认材质上的 `diffuse_color`。只设 `Principled BSDF` 的 `Base Color` 会得到一片灰。`material()` 里两者都设。
3. **画面**：720×720、24 fps、`show_shadows` + `show_cavity`、`render_aa="8"`。
4. **四元数关键帧**：输出叉与十字轴用 `rotation_quaternion`，避免欧拉角在 ±π 附近插值时出现"绕远路"。
5. **输入叉用欧拉角**：只绕单轴转，欧拉角没有歧义，且便于回读 `rotation_euler.x`。
6. **不要靠转相机造运动**：相机固定，唯一的时间变化来自 θ。

## 6. 参数选择的经验

- 叉耳半径 `0.042`、轴管半径 `0.018`：轴管约为叉耳的 43%，画面里既分得清又不像"牙签"。
- 十字轴半跨距要比叉耳半径大 `0.010` 左右，让销端露出来，观众才能看出"十字"是两根销。
- 若把轴长做到 `0.230`，为了装进 720×720 画面必须拉远相机，节心细节会缩到 130 px 左右；缩到 `0.145` 并配合 47 mm 镜头可以把节心放到约 200 px，结构更清楚。**轴长不影响任何运动学结果**，只为构图服务。
- 样片用 108 帧跑 2 圈输入：单圈在 24 fps 下太快，两圈既能把"每圈两次速度波动"看两遍，又仍落在 4.5 s。

## 7. 改动前先看

- 改相位（`cross_trunnion_axes`）会同时影响运动学公式与几何正交性检查。改完先跑 `trunnions_perpendicular` 与 `atan2_matches_tan_reference`。
- 改 `phi_unwrapped` 会立刻影响关键帧连续性，跑 `output_continuous`。
- 改公差前先确认残差量级：Blender 用 float32 存变换，`1e-4 rad ≈ 0.006°` 是下限，把公差压到 `0.001°` 只会得到恒定失败。