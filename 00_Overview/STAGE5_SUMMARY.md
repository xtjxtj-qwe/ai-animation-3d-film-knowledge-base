# 第五阶段总结报告 · 轴系传动、万向连接与动力控制

> 阶段：第五阶段（2026-12-14）| 仓库 `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
> 基线：`342bfbfe6fae0a1b3cbe964bf8516e9ac6ea7a29`（`learning/mechanical-indexing-assembly-01`）
> 结论：五项全部完成并推送，`main` 与历史实验未修改。等待审核，未合并。

## 1. 五项分支与提交

| 顺序 | 任务 | 分支 | Commit SHA | 父提交 |
| --- | --- | --- | --- | --- |
| 1 | 十字轴万向节 | `learning/mechanical-universal-joint-01` | `a87f63604341a534a2b7fbf256e40edd556fb0c6` | `342bfbfe…` |
| 2 | 双万向节等速补偿 | `learning/mechanical-double-universal-joint-01` | `58f9198b9f20568fc58a106881237b4cfb94b1df` | `a87f6360…` |
| 3 | Oldham 滑块联轴器 | `learning/mechanical-oldham-coupling-01` | `18bb8002c0abe9cb896d488ec6e7f6d988617656` | `58f9198b…` |
| 4 | 摩擦离合器与盘式制动器 | `learning/mechanical-clutch-brake-01` | `6620f069e7c2a567c56788a8874b5d9dd25edcbc` | `18bb8002…` |
| 5 | 完整轴系动力传动组合 | `learning/mechanical-drivetrain-assembly-01` | `9a353d8b35a19092771ae68056733131b61835ff` | `6620f069…` |

`origin/main` 全程保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`，未有任何一次提交落在 main 上。

## 2. 每项知识文档清单

每项均含 `knowledge/` 四件套 + 实验根 `README.md` + `reusable/README.md` + `examples/minimal_example.py`。

| 任务 | knowledge/ | validation/ | scripts/ |
| --- | --- | --- | --- |
| 1 | PRINCIPLES / GEOMETRY / KINEMATICS / IMPLEMENTATION_GUIDE | VALIDATION_REPORT / KNOWN_LIMITATIONS / source_metrics.json / blender_motion.json / blender_readback.json / test_results.txt / validation_results.json | build_universal_joint.py / check_universal_joint.py |
| 2 | 同上四件 | 同上七件 | build / check |
| 3 | 同上四件 | 同上七件 | build_oldham.py / check_oldham.py |
| 4 | 同上四件 | 同上七件 | build_clutch_brake.py / check_clutch_brake.py |
| 5 | 同上四件 | 同上七件 | build_drivetrain.py / check_drivetrain.py |

## 3. 可调用模块与接口

| 实验 | 入口符号 | 关键方法 |
| --- | --- | --- |
| 1 `MECH-UJ-001` | `UJSpec`、`UniversalJoint` | `ratio(θ)`、`phi_raw`、`phi_unwrapped`、`numeric_ratio`、`max/min/average_ratio`、`sample`；网格：`build_fork`、`build_cross`、`build_tube`、`cross_trunnion_axes` |
| 2 `MECH-DUJ-001` | `DoubleUJSpec`、`DoubleUniversalJoint` | `trunnion_axes`、`yoke_local_roll`、`mid_shaft_rotation`、`out_shaft_rotation` |
| 3 `MECH-OLH-001` | `OldhamSpec`、`OldhamCoupling` | `output_angle`、`output_ratio`、`disc_twist`、`centre`、`slide_input`、`slide_output`、`slot_residual`、`disc_frame`；网格：`mesh_box`、`mesh_cylinder` |
| 4 `MECH-CLB-001` | `ClutchSpec`、`ClutchDrive`、`BrakeSpec`、`BrakeDrive`、`CombinedDrive` | `capacity(mu,F,uniform_pressure)`、`clutch_stack_offsets(spec,closing)`、`run(duration,dt,…)`、`lock_time_estimate`、`stop_time_ideal` |
| 5 `MECH-DRV-001` | `DrivetrainSpec`、`Drivetrain`、`CycleSchedule`、`validate_drivetrain` | `clutch_input_speed`、`torque_capacity`、`brake_torque`、`brake_wins_below`、`run`、`at/window/cycle`；`phase_table`、`engagement`、`braking`；网格：`ring_x`、`box`、`cylinder_x`、`slotted_ring` |

跨实验调用统一写法（唯一可行路径）：

```python
import sys; sys.path.insert(0, REPO)
from experiments.MechanicalDrivetrainAssembly01.reusable import DrivetrainSpec, Drivetrain
```

## 4. 最小示例运行结果

| 任务 | 命令 | 结果 |
| --- | --- | --- |
| 1 | `python experiments\MechanicalUniversalJoint01\examples\minimal_example.py` | 正常，末行 `MINIMAL_EXAMPLE_OK` |
| 2 | `…DoubleUniversalJoint01\examples\minimal_example.py` | 正常，末行 `MINIMAL_EXAMPLE_OK` |
| 3 | `…OldhamCoupling01\examples\minimal_example.py` | 正常，末行 `MINIMAL_EXAMPLE_OK` |
| 4 | `…ClutchBrake01\examples\minimal_example.py` | 4 段输出，末行 `MINIMAL_EXAMPLE_OK` |
| 5 | `…DrivetrainAssembly01\examples\minimal_example.py` | 5 段输出：布局 / 万向节 / Oldham / 容量竞争 / 一个周期 + 自检 85 PASS |

任务 5 关键输出（实测）：`T_cap 128.520 N·m`、`T_brake 33.696 N·m`、`eng* 26.218%`、`ω_clutch_in 5.868886 → 6.134044 rad/s`、制动相 `1.966 s` 停住、周期末负载 481.288°。

## 5. 测试与失败

| 任务 | 测试数 | PASS | FAIL | 分组 |
| --- | --- | --- | --- | --- |
| 1 | 50 | 50 | 0 | 几何 / 运动学 / 验证 / 边界 |
| 2 | 52 | 52 | 0 | 三工况 A(0/等效) B(90° 错相) C(15°/25°) |
| 3 | 48 | 48 | 0 | 运动学 / 几何约束 / 判别 |
| 4 | 76 | 76 | 0 | clutch_geom / cap / run / brake_geom / brake_run / combined / guard |
| 5 | 85 | 85 | 0 | layout 13 / uj_chain 14 / oldham_link 5 / clutch_link 10 / schedule 11 / cycle0-2 各 5 / behaviour 6 / guard 11 |
| **合计** | **311** | **311** | **0** | — |

没有为凑数添加测试；任务 5 的 `cycle1/2` 只各 5 项，与 `cycle0` 同构的部分不重复展开。

## 6. Blender 实际变换回读

| 任务 | 帧数 | 检查项 | 结果 | 最大误差 |
| --- | --- | --- | --- | --- |
| 1 | 108 | 4 | 全 PASS | 叉耳方向 0.0237°、耳轴正交 2.4e-5°、比值误差 4.4e-4、输出轴线偏离 0.0140° |
| 2 | 108 | 7 | 全 PASS | twist 1.8e-5°/1.7e-5°、正交 1.6e-5°、耳轴方向 0.0210°、比值 3e-6 |
| 3 | 108 | 10 | 全 PASS | 扭转 1.1e-5°、盘心/轨道/两向滑动 0.0 mm、榫槽共线 6e-8、两榫正交 0.0 |
| 4 | 108 | 8 | 全 PASS | 输入 1.5e-5°、输出 1.2e-5°、压盘 1e-6 mm、摩擦块间隙 6e-6 mm、同步增量 0.0229°/帧、静止 0.0° |
| 5 | 180 | 14 | 全 PASS | 电机 1.49e-4°、万向节输出 1.93e-4°、离合器输入 1.93e-4°、负载 1.33e-4°、Oldham 盘心 0.0 mm、压盘 1e-6 mm、十字轴残差 7.6e-8、锁死增量 5.46e-4°、静止 0.0° |

全部回读均为"重开 `.blend` 后逐帧读 `matrix_world`"，不是把控制器输入当实测。判定口径统一：角度用垂直平面投影 `atan2`（多圈不解缠），"同步"用角增量、"静止"用零增量。

## 7. 样片与工程文件

| 任务 | 样片 | 帧 / 时长 | 体积 | 工程 |
| --- | --- | --- | --- | --- |
| 1 | `experiments/MechanicalUniversalJoint01/renders/universal_joint_01.mp4` | 108 / 4.5 s | 402 982 B | `blend/MechanicalUniversalJoint01.blend`（619 625 B） |
| 2 | `…DoubleUniversalJoint01/renders/double_universal_joint_01.mp4` | 108 / 4.5 s | 268 269 B | 795 460 B |
| 3 | `…OldhamCoupling01/renders/oldham_coupling_01.mp4` | 108 / 4.5 s | 457 138 B | 745 035 B |
| 4 | `…ClutchBrake01/renders/clutch_brake_01.mp4` | 108 / 4.5 s | 380 818 B | 1 163 154 B |
| 5 | `…DrivetrainAssembly01/renders/drivetrain_assembly_01.mp4` | 180 / 7.5 s | 414 436 B | 1 820 880 B |

统一 720×720 / 24 fps / `BLENDER_WORKBENCH`。每项另附 6 帧接触表与 6 张静帧；`renders/frames` 均已删除不入库。

## 8. 未解决 GAP

| GAP | 内容 | 来源 |
| --- | --- | --- |
| GAP-031 | 万向节二次力矩、轴承载荷、摩擦间隙与面级干涉 | 任务 1 |
| GAP-032 | 双万向节中间轴弯振、二次力矩、非等夹角工况 | 任务 2 |
| GAP-033 | Oldham 榫槽摩擦磨损、间隙空程、盘不平衡、卡死风险 | 任务 3 |
| GAP-034 | 摩擦离合器/制动器真实摩擦动力学、热、磨损、夹紧力标定 | 任务 4 |
| GAP-035（新增） | 轴系组合的转子动力学、承载、结构与装配验证 | 任务 5 |

五项都没有夸大验证等级：全部为 `VERIFIED`（运动学/几何）+ `E2`（模型与场景一致），动力学与承载均为 `LIMITED` 或标注"未验证"。GAP-035 已补入 GAPS.md 的 P1 行，编号顺延未覆盖旧号。

## 9. 复用关系图

```
MechanicalUniversalJoint01 ──UJSpec / UniversalJoint / build_fork / build_cross / build_tube / cross_trunnion_axes
        │                              ▲
        ▼                              │ (任务2 用公开接口调用单节)
MechanicalDoubleUniversalJoint01 ──────┘   (任务2 自身导出 trunnion_axes / out_shaft_rotation)
        │
        │  (无直接 import，沿用四元数与回读约定)
        ▼
MechanicalOldhamCoupling01 ──OldhamSpec / OldhamCoupling / mesh_box / mesh_cylinder
        │                              ▲
        ▼                              │
MechanicalClutchBrake01 ──ClutchSpec / BrakeSpec / CombinedDrive / clutch_stack_offsets
        │                              ▲
        ▼                              │
MechanicalDrivetrainAssembly01 ────────┘   DrivetrainSpec 把三者作为字段持有，全部真 import
        │
        └─► 对外：Drivetrain.run() 逐帧状态 / CycleSchedule / validate_drivetrain
```

没有一处"复制源码后改名"。任务 5 的 `DrivetrainSpec.__post_init__` 还承担了跨模块一致性职责（强制 `uj.angle_rad == alpha_rad`）。

## 10. 综合装置动作相位图（任务 5）

周期 2.5 s，样片 3 个周期共 7.5 s（180 帧 / 24 fps）。

```
t/s      0.0      0.3         0.8              1.6   1.75        2.15      2.5
         │ idle   │  engage    │   drive        │rel. │   brake    │  hold   │
电机     ████████████████████████████████████████████████████████████████████  6 rad/s 匀速
万向节   ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  连续（纹波 ±2.2%）
Oldham   ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  1:1 + 盘心 4 mm 公转
离合器   ────0────╱1──────────────────1────╲0──────────────────────────────  接合度
压盘     ░░退░  ▓▓▓▓进 9.6 mm▓▓▓▓▓  闭           ░░░退░░
负载轴   ────静──────────▓▓ 打滑→锁死 ▓▓─────────▓▓ 减速 ▓▓──静───────────
制动     ──────────────────────────────────────██ 夹紧 ██─────────────────  33.696 N·m
状态     静止        打滑 89 帧          锁死       减速       静止
```

关键判据：接合度低于 26.218% 时制动才有能力压过离合器（`brake_wins_below()` 算出）；本相位把 `release` 排在 `brake` 之前，故制动阶段容量为 0，负载必然停住（实测 1.966 s 停住）。

## 11. 阶段边界与下一步建议

**已声称**：几何布局、运动学链、相位自洽、场景与模型一致（E2）。

**未声称**：承载、寿命、热、转子动力学、结构强度、装配工艺、效率与噪声。

**下一阶段建议**（不自动启动，等审核）：

1. 把 GAP-035 拆成可执行子项：先做"三支撑不同轴度 → 轴的附加弯矩"的静力学估算，代价小、收益直接；
2. 若要进 Three.js / Remotion，建议把 `Drivetrain.run()` 的输出改为"逐帧 JSON 通道"（位置/四元数/状态标志），避免每个前端各写一套角度公式；
3. 齿轮副/差速器若要入链，新建 `MechanicalDrivetrainAssembly02`，不要改本资产；
4. 历史实验（第四阶段 12 项）本轮零改动，可作为基线继续引用。