# 双万向节：实现指南

## 1. 目录

```
experiments/MechanicalDoubleUniversalJoint01/
├── knowledge/        原理、几何、运动学、本文件
├── reusable/
│   ├── double_universal_geometry.py     DoubleUJSpec、轴系、耳轴、叉架 roll
│   ├── double_universal_kinematics.py   DoubleUniversalJoint、DoubleUJState
│   ├── double_universal_validation.py   52 项检查（A/B/C + flat + guard）
│   ├── __init__.py
│   └── README.md
├── examples/minimal_example.py
├── validation/        测试入口、结果、Blender 回读、报告、限制、metrics
├── scripts/build_double_universal_joint.py   场景 + 关键帧 + 渲染
├── scripts/check_double_universal_joint.py   回读校验
├── blend/MechanicalDoubleUniversalJoint01.blend
└── renders/
```

## 2. 调用方式

```python
from experiments.MechanicalDoubleUniversalJoint01.reusable import (
    DoubleUJSpec, DoubleUniversalJoint,
)

spec  = DoubleUJSpec(angle_a_rad=math.radians(20), angle_b_rad=math.radians(20), phase_rad=0.0)
joint = DoubleUniversalJoint(spec)

state = joint.sample(math.radians(30.0))
state.phi_mid_rad              # 中间轴转角（主值）
state.phi_out_unwrapped_rad    # 输出转角（连续，可直接打关键帧）
state.mid_ratio                # 中间轴角速度比
state.out_ratio                # 整链角速度比（等速工况恒为 1）

joint.output_uniformity_error()   # max|ratio-1|，等速判据
joint.output_offset_spread()      # φ_out−θ 的极差，等速判据
joint.ratio_scan()                # {ratio_min, ratio_max, fluctuation}
joint.trunnion_axes(theta)        # a1/b1/a2/b2 世界方向
joint.perpendicularity_errors(t)  # 两节正交性、叉架相位差
```

**必须**用全路径导入（先 `sys.path.insert(0, <repo root>)`）。把 `reusable/` 目录塞进 `sys.path` 再按顶层名导入会触发相对 import 失败。

## 3. 与任务 1 的复用关系

```python
from experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry import (
    UJSpec, build_cross, build_fork, build_tube,
)
```

- **数学**：本模块没有重新推导单节公式，`DoubleUniversalJoint.mid_ratio` 与单节的 `ratio` 形式相同（用同一套 `atan2 + wrap` 写法）。
- **网格**：叉架、十字轴、轴管全部由单节模块构造，用一个 `angle_rad=0`、尺寸替换过的 `UJSpec` 作参数。
- **测试**：单节与双节各有一套独立测试，双节的 A 工况（a=b=0）退化结果与单节等速结论一致。

如果哪天单节模块的 `build_fork` 签名变了，双节的 `MESH_SPEC` 调用会立刻报错——这就是"真复用"和"抄一份"的区别。

## 4. 场景构建要点

1. 三个 `Empty` 作为轴的坐标系根：`input_root`、`middle_root`（原点）、`output_root`（在节心 B）。
2. 中间轴根的四元数取 `Rz(a)·Rx(φ_mid)`；输出轴根取 `Rz(a−b)·Rx(φ_out)`。**不要**分别对 X/Y/Z 欧拉角打帧，轴向复合会算错。
3. 叉架是子物体，本地 `rotation_euler.x` 设成 `yoke_local_roll()` 给出的 roll，之后不再动。
4. 十字轴每帧用 `(b×a, b, a)` 组成世界矩阵；两节各一个。
5. 中间轴的轴管沿本地 +X 从 0 伸到 `middle_length_m`；B 端叉架放在 `middle_length_m − 0.42·fork_radius`，让叉臂正好顶到节心 B。
6. 渲染：Workbench，720×720，24 fps，`color_type="MATERIAL"`，材质必须同时设 `diffuse_color`（否则全灰）。

## 5. 参数选择经验

- `middle_length` 不能太短：短了叉架互相打架，也看不出"中间轴"这件事。`0.190` 大约是叉架半径的 4 倍，画面里两节分得开。
- 夹角 20° 是折中：太小看不出中间轴在摆，太大叉架开始视觉重叠。
- 样片跑 2 圈输入（108 帧 / 4.5 s）：单圈看不出中间轴的两次加速/减速，两圈可以看两遍。
- 输出轴比输入轴短一截更利于构图（输出段被相机挤在右侧）。

## 6. 踩坑记录

1. 一开始用 `(0,-1,0)` 与 `(0,1,0)` 混着取耳轴，`a·b=0` 的式子会多出 `cos(θ−β)` 型项，导致"两轴正交"永远不成立。**固定一个约定**：轴系的局部 `−Y` 是耳轴参考。
2. 中间轴的 `R_mid` 里包含 `Rx(φ)` 的扭转，如果把叉架 roll 写死成 ±90°，ψ=90° 的工况就摆不出来。roll 必须由 `π/2 + ψ` 算。
3. 连续性判据不能写死常数阈值。步长上限应是 `ratio_max·h`；工况 B 的 `ratio_max=1.132`，用 `0.0102` 的阈值会误报失败。
4. 回读 twist 时若忘记先乘 `Rz(−β)`，测出来的角会随布置角漂移，误差看起来像"模型错了"。

## 7. 改动前先看

- 改 `phase_rad` 会同时改变 `is_in_phase`、叉架 roll 与 A/B 工况结论，改完先跑 `A_inphase/uniformity_error_zero` 与 `B_phase90/fluctuation_not_cancelled`。
- 改 `atan2` 的符号（`−cos b·cos s` 写成 `+`）会让 φ_out 反向，`one_turn_out_per_turn_in` 立即失败。
- 改公差前先看量级：Blender 用 float32 存变换，`0.02°` 是正常残差，不是错误。