# 多片摩擦离合器与盘式制动器：实现指南

> 资产 ID：`MECH-CLB-K4` | 实验：`MechanicalClutchBrake01` | 阶段：第五阶段任务 4
> 面向"要在 Blender / Three.js / Remotion 里复现一台离合器 + 制动器试验台"的 Agent。

## 1. 目录

```
experiments/MechanicalClutchBrake01/
├── knowledge/            4 份文档（本文件 + PRINCIPLES/GEOMETRY/KINEMATICS）
├── reusable/             5 个模块 + __init__.py + README.md（纯标准库）
├── examples/minimal_example.py
├── validation/           测试入口、结果、回读 JSON、报告、限制、指标
├── scripts/              build_clutch_brake.py（建场景+渲染）、check_clutch_brake.py（回读）
├── blend/                MechanicalClutchBrake01.blend
└── renders/              clutch_brake_01.mp4、接触表、stills/
```

## 2. 五分钟上手

```python
import sys
sys.path.insert(0, REPO)
from experiments.MechanicalClutchBrake01.reusable import (
    ClutchSpec, BrakeSpec, CombinedDrive, ClutchDrive, BrakeDrive,
)

# 只要容量
print(ClutchSpec().capacity())            # 251.16 N*m

# 只要"接合要多快"
ClutchDrive().run(0.2, 1e-5, lambda t: 25.0, lambda t: 1.0).time_to_lock_s

# 只要"制动多久停"
BrakeDrive().run(0.1, 1e-5, 25.0, lambda t: True).stop_time_s

# 要一根轴上两者共同作用
run = CombinedDrive(ClutchSpec(), BrakeSpec(), inertia_kgm2=0.045).run(
    4.5, 1e-4,
    omega_in_profile=lambda t: 6.0,
    engagement_profile=lambda t: min(1.0, max(0.0, (t - 0.4) / 0.6)),
    brake_profile=lambda t: 2.2 <= t <= 3.35,
)
run.at(1.0).omega, run.at(3.2).omega
```

## 3. 三个模块的职责边界（不要在错误的层里找答案）

| 想知道 | 用哪个层 | 不要用 |
| --- | --- | --- |
| 能承受多大转矩 | `ClutchSpec.capacity()` / `BrakeSpec.torque()` | 不要用 `run()` 反推容量 |
| 同步/停止要多久、转多少、发多少热 | `ClutchDrive.run()` / `BrakeDrive.run()` | 不要拿 `t = IΔω/T` 当"仿真结果"（那是解析估计） |
| 一根轴上两者互相牵制 | `CombinedDrive.run()` | 不要自己写 if/else 调度——那就是"关键帧假装" |

## 4. Blender 场景怎么搭（`build_clutch_brake.py`）

1. **单轴布局**：所有件沿 `+X` 排，绕 X 旋转。旋转件挂两个空物体 `input_root` / `output_root`，关键帧只打在这两个空物体上（`rotation_quaternion`），子网格不写旋转——这样回读只需要读两个矩阵，不会漏。
2. **片包按奇偶挂父级**：偶数片（主动）挂 `input_root`，奇数片（从动）挂 `output_root`。挂错父子关系，片包会"整体刚性旋转"，看起来对，实际没有相对滑动。
3. **轴向位置逐帧来自 `clutch_stack_offsets`**，不手写：`obj.location.x = PACK_X0 + offsets[i]`。改片数/气隙后自动跟着变。
4. **摩擦块夹紧用位移**：`pad_up.location.x = -gap`、`pad_dn.location.x = +gap`，`gap = 0.008·(0 if braking else 1)`。**两块方向必须相反**，写成同号会看到两块一起平移穿模。
5. **必须给旋转件加可读特征**：光轴、光盘转起来和一个静止的圆柱没有区别。本场景加了输入轴径向键、制动盘 6 个螺栓凸台、主动盘外缘 4 个鼓齿。没有这些特征，验收时"看不出在转"就不能算通过。
6. **相机不要正对轴线**：正对能看到盘面但看不到片包压缩，侧视能看到压缩但盘变成一条线。取 45–50°（本场景 `(0.345, -0.315, 0.190)`、lens 48、看向 `(0.045, 0, 0.015)`），两头都能读。
7. **材质必须设 `diffuse_color`**：Workbench 的 `color_type="MATERIAL"` 读的是 `mat.diffuse_color`，只设 Principled BSDF 的 Base Color 会渲染成一片灰。

## 5. 回读脚本怎么写（`check_clutch_brake.py`）

- **从 build 脚本 import 全部参数与调度**（`engagement` / `braking` / `CLUTCH` / `BRAKE` / `FRAMES` / `DT`），保证"报告里的期望值"和"场景里的实际值"不可能漂移；
- 逐帧 `scene.frame_set(f)` 后读 `obj.matrix_world`，**不要**用 `obj.rotation_euler`（欧拉分解在主值附近跳变）；
- 角度比较：
  - 绝对角 vs 模型 → 用 `atan2(sin Δ, cos Δ)`，容差 0.05°；
  - 同步状态 → 比较**相邻帧角增量**（见 KINEMATICS §7）；
  - 静止状态 → 比较**相邻两个静止帧之间的角增量**（不能拿"静止帧 vs 上一转帧"比）；
- 位置比较：片包压力盘 vs `offset[-1]`、摩擦块间隙 vs `0.008·(1−braking)`；
- 结果同时落 `validation/blender_readback.json` 与追加到 `test_results.txt`，报告里的每个数字都能从这里复现。

## 6. 换参数怎么重跑

改 `build_clutch_brake.py` 顶部的 `CLUTCH` / `BRAKE` / `INERTIA` / `OMEGA_IN` / `FRAMES`，然后：

```powershell
blender -b -P scripts\build_clutch_brake.py -- --render
blender -b -P scripts\check_clutch_brake.py
ffmpeg -y -framerate 24 -i renders\frames\clutch_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 renders\clutch_brake_01.mp4
```

`check` 会自动用新参数重算期望值，不需要手改阈值。**注意**：改 `clamp_force_n` 或 `mu` 后要复核 `T_brake / T_cap` 比值，它决定"制动能不能赢"；比值跨过 1 时，样片里"先滑后停"的节奏会整体变。

## 7. 自检清单（提交前）

- [ ] `z` 是摩擦面数，`stack_members = z+1`；
- [ ] `piston_travel = z·gap` 与布置的气隙数一致；
- [ ] 片包成员 0（背板）位置固定，不随接合移动；
- [ ] 制动器 `faces` 已含两侧，没有乘 2；
- [ ] 报告里"理想容量（代数）"与"接合过程（教学近似）"两段分开写；
- [ ] 样片能看出：片包压缩、摩擦块夹紧、输出轴转/停；有可读特征（键/螺栓/鼓齿）；
- [ ] 回读用增量判同步/静止，误差量级 1e−05°；
- [ ] 场景放大参数（气隙 4 mm、惯量 2.5、行程 8 mm）在 README 与 VALIDATION_REPORT 都声明；
- [ ] 没有把 251 N·m 的容量说成"实测夹紧力"；
- [ ] INDEX / CHANGELOG / GAPS 已更新，新 GAP 编号顺延。