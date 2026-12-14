# MechanicalDrivetrainAssembly01 · 完整轴系动力传动组合

> 第五阶段任务 5（阶段综合）| 分支 `learning/mechanical-drivetrain-assembly-01` | 资产 ID `MECH-DRV-001` | 状态 `VERIFIED`（布局、运动学链、相位调度、Blender 回读）/ `LIMITED`（摩擦动力学、承载、结构强度未验证）

一条完整的教学级轴系：电机 → 十字轴万向节 → 中间轴 → Oldham 联轴器 → 多片离合器 → 负载轴（制动盘 + 飞轮）→ 三个轴承座 + 底座。

前四项能力在这里不再单独演示，而是**串成一条有因果的链**：万向节的 2 倍频纹波经 Oldham 原样传到离合器输入端；离合器按接合度给负载一个转矩上限；制动器用另一个转矩在同一根轴上抢。谁赢由转矩比算出，不是脚本里写死的阈值。

- 轴线夹角 12°，下游整段绕 Z 偏转 12°（轴线真实折弯，不是贴图）；
- Oldham 偏置 e = 8 mm：下游轴心相对上轴横向偏移 8 mm，全链只在这里偏一次；
- 离合器 3 片 / `z = 6` 摩擦面，容量 128.520 N·m（μ=0.28, F=1800 N）；
- 制动器单盘两侧 `z = 2`，转矩 33.696 N·m（μ=0.36, F=900 N）；
- 周期 2.5 s，样片 3 个完整周期共 7.5 s。

## 快速开始

```powershell
python experiments\MechanicalDrivetrainAssembly01\examples\minimal_example.py          # 布局/纹波/容量竞争/一个周期
python experiments\MechanicalDrivetrainAssembly01\validation\run_drivetrain_tests.py   # 85 项
blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\build_drivetrain.py -- --render
blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\check_drivetrain.py   # 180 帧回读
```

```python
import sys; sys.path.insert(0, REPO)
from experiments.MechanicalDrivetrainAssembly01.reusable import DrivetrainSpec, Drivetrain, CycleSchedule

spec = DrivetrainSpec()                    # alpha 12 deg, e 8 mm, 0.5775 m 长
drive = Drivetrain(spec=spec)
drive.torque_capacity(1.0)                 # 128.520 N*m
drive.brake_torque()                       # 33.696 N*m
drive.brake_wins_below()                   # 0.262185 -> 接合度低于 26.2% 制动才赢
res = drive.run(2.5, dt=5e-4)              # 一个周期 5001 个状态
res.states[-1].theta_load                  # 8.400 rad
```

## 数字速览

| 项目 | 值 |
| --- | --- |
| 总长 / 站位数 | 577.5 mm / 9 站 |
| 轴线夹角 | 12.0°（`cos α = 0.978148`，`sec α = 1.022341`） |
| 万向节瞬时比 min / max / 平均 | 0.978148 / 1.022341 / 1.000000 |
| Oldham e / 盘心轨道 / 滑动幅值 | 8 / 4 / 8 mm |
| 离合器容量 磨损 / 压力 | 128.520 / 132.226 N·m（差 2.884%） |
| 制动转矩 磨损 / 压力 | 33.696 / 34.294 N·m（差 1.775%） |
| 制动获胜阈值 | 接合度 26.218% |
| 负载惯量 | 1.2 kg·m² |
| 周期 / 相位 | 2.5 s；idle 0.30 + engage 0.50 + drive 0.80 + release 0.15 + brake 0.40 + hold 0.35 |
| 测试 | 85 PASS / 0 FAIL |
| Blender 回读 | 14 PASS / 0 FAIL，角度 1.93e−04°，位置 1e−06 mm |
| 样片 | 180 帧 / 7.5 s / 720×720 / 24 fps / 405 KiB |

## 三类资产

| 类型 | 位置 |
| --- | --- |
| 可复用知识 | [PRINCIPLES](knowledge/PRINCIPLES.md) · [GEOMETRY](knowledge/GEOMETRY.md) · [KINEMATICS](knowledge/KINEMATICS.md) · [IMPLEMENTATION_GUIDE](knowledge/IMPLEMENTATION_GUIDE.md) |
| 可调用模块 | [reusable/README.md](reusable/README.md)（`DrivetrainSpec` / `Drivetrain` / `CycleSchedule` / `validate_drivetrain`）+ [minimal_example.py](examples/minimal_example.py) |
| 验证证据 | [VALIDATION_REPORT](validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS](validation/KNOWN_LIMITATIONS.md) · [test_results.txt](validation/test_results.txt) · [validation_results.json](validation/validation_results.json) · [blender_motion.json](validation/blender_motion.json) · [blender_readback.json](validation/blender_readback.json) · [source_metrics.json](validation/source_metrics.json) |

## 复用关系（真 import，不复制改名）

| 本实验模块 | 复用的上游实验 | 复用的符号 |
| --- | --- | --- |
| `drivetrain_geometry.py` | `MechanicalUniversalJoint01` | `UJSpec`（作为 `DrivetrainSpec.uj` 的类型） |
| `drivetrain_motion.py` | `MechanicalUniversalJoint01` | `UniversalJoint`（`ratio` / `phi_unwrapped`） |
| `drivetrain_motion.py` | `MechanicalOldhamCoupling01` | `OldhamCoupling`（`output_angle` / `centre` / `slide_*`） |
| `drivetrain_motion.py` | `MechanicalClutchBrake01` | `ClutchSpec` / `BrakeSpec` / `CombinedDrive` |
| `scripts/build_drivetrain.py` | `MechanicalUniversalJoint01` | `build_fork` / `build_cross` / `build_tube` / `cross_trunnion_axes` |
| `scripts/build_drivetrain.py` | `MechanicalOldhamCoupling01` | `mesh_box` / `mesh_cylinder` |
| `scripts/build_drivetrain.py` | `MechanicalClutchBrake01` | `clutch_stack_offsets` |

`DrivetrainSpec.__post_init__` 用 `dataclasses.replace()` 把 `uj.angle_rad` 强制等于 `alpha_rad`，避免"夹角"在两处各存一份真源（这条是踩过坑之后加的，见 IMPLEMENTATION_GUIDE 的排错表）。

## 样片

`renders/drivetrain_assembly_01.mp4`（7.5 s，3 个周期）。单周期画面读法：

1. **idle**（0.00–0.30 s）电机已转、片包张开、负载静止 → 看得出"输入在转、输出不动"；
2. **engage**（0.30–0.80 s）压盘推进、片包从 34.1 mm 关到 24.5 mm（行程 9.6 mm），负载被拖着起步并打滑；
3. **drive**（0.80–1.60 s）片包闭合锁死，输入/输出同角速度，制动盘 6 个螺栓与飞轮同步走；
4. **release**（1.60–1.75 s）压盘退回，片间出现气隙；
5. **brake**（1.75–2.15 s）卡钳夹住两侧摩擦块，负载减速到停（模型里 1.966 s 停住）；
6. **hold**（2.15–2.50 s）仍夹住、确认静止，下一周期开始。

判定"在转"靠可读特征：输入轴径向键、Oldham 盘上的榫、片包鼓齿、制动盘 6 个螺栓凸台、飞轮上的配重块——不是靠光轴的自转。

## 明确不声明的事

- **Oldham 不是视觉主角**：e = 8 mm 时盘心只走 ±4 mm，全景构图下榫槽滑动基本看不清。任务 3 的样片专门放大到 10 mm 并单机演示；本任务的 Oldham 只负责"真实产生 8 mm 轴心偏移 + 1:1 传扭"，运动细节见 [MechanicalOldhamCoupling01](../MechanicalOldhamCoupling01/)。
- 容量/转矩都是**理想代数值**（均匀磨损假设），不是实测夹紧力，也不是承载能力；
- 接合与制动曲线是**教学级 1-DOF 模型**，不是摩擦动力学仿真；未验证热、磨损、粘滑、压力建立（GAP-034 / GAP-035）；
- 未做强度、轴承寿命、动平衡、轴系临界转速。