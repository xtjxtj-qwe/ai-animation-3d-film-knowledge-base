# VALIDATION_REPORT · MechanicalDrivetrainAssembly01

> 资产 `MECH-DRV-001` · 日期 2026-12-14 · 分支 `learning/mechanical-drivetrain-assembly-01`
> 结论：**85 项 Python 测试全 PASS，14 项 Blender 实际变换回读全 PASS。** 运动学链、相位调度、几何布局通过；摩擦动力学、热、承载未验证（GAP-035）。

## 0. 证据等级声明

本阶段所有结论分四档，混用即视为违规：

| 档 | 含义 | 本报告中的例子 |
| --- | --- | --- |
| **A. 理论推导** | 闭式公式，可手算复核 | `tan φ = cos α tan θ`、`T = zμFr`、`eng* = T_b/T_c` |
| **B. 纯 Python 模型** | 同一套公式的数值实现，测试比对 | 85 项测试、`minimal_example.py` |
| **C. Blender 实际变换回读** | 重开 `.blend`，逐帧 `matrix_world` 反解 | 14 项回读，角度误差 ≤ 1.93e−04° |
| **D. 未验证** | 明确不声明 | 摩擦动力学、热、磨损、强度、寿命 |

本报告**只**声明 A + B + C 的结论。没有任何一条结论来自"控制器输入值直接当成实测"。

## 1. 测试总览

```
python experiments\MechanicalDrivetrainAssembly01\validation\run_drivetrain_tests.py
```

| 组 | 项数 | PASS | 覆盖内容 |
| --- | --- | --- | --- |
| `layout` | 13 | 13 | 夹角上限、`axis`/`perp` 单位与正交、站位递增、Oldham 在中间轴之后、离合器在制动之前、世界坐标原点、沿轴步进、下游偏置 = e、包络不重叠、底座低于电机 |
| `uj_chain` | 14 | 14 | 五组 `tan` 定律（0/37/90/123/271°）、`ratio_min = cos α`、`ratio_max = sec α`、转角平均 = 1、`φ` 连续、一圈进一圈出、纹波界内、`ω_clutch_in = ω·r`、零夹角等速、零夹角负载跟随 |
| `oldham_link` | 5 | 5 | 速比 1、盘心半径 = e/2、滑动幅值 = e、离合器输入角 = Oldham 输出角、盘自转与轴一致 |
| `clutch_link` | 10 | 10 | 容量 = `zμFr`、制动转矩 = spec、制动阈值 = 转矩比、满接合容量 > 制动、锁死判据、锁死增量、打滑存在、仅在容量不足时打滑、负载不跑飞、负载非负 |
| `schedule` | 11 | 11 | 六段占比和为 1、相位顺序、边界连续、idle 接合度 0、drive 接合度 1、release 后归零、engage 单调、制动只在 brake 相、3 个周期、六相位全覆盖、事件数 19 |
| `cycle0` / `cycle1` / `cycle2` | 各 5 | 15 | 每个周期独立检查：负载达到万向节峰值速度 6.134044、制动后停住、制动相内单调减速、锁死前有打滑、周期起点静止 |
| `behaviour` | 6 | 6 | 电机角单调、`θ(7.5) = 45 rad`、`φ` 符合 UJ 定律、行驶中负载角不减、无 NaN、末态负载角 25.4589 rad |
| `guard` | 11 | 11 | 11 类非法输入必须抛 `ValueError` |
| **合计** | **85** | **85** | **0 FAIL** |

测试数量不是质量标准：`guard` 组占 11 项，是为了防止"参数改坏了仍静默运行"；`cycle1/2` 只各 5 项，是因为它们与 `cycle0` 同构，不做无意义的重复展开（重复展开会让 PASS 数虚高）。

## 2. Blender 实际变换回读

```
blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\check_drivetrain.py
```

做法：**重新打开** `blend\MechanicalDrivetrainAssembly01.blend`（不是内存里的场景），逐帧读 `matrix_world`，用垂直平面投影反解扭转角，与同一时刻的模型状态比较。180 帧全覆盖。

| # | 检查项 | 实测 | 判据 |
| --- | --- | --- | --- |
| 1 | `motor_angle_deg` | 1.49e−04 | 电机实际转角 vs 模型 θ |
| 2 | `joint_output_deg` | 1.93e−04 | 万向节输出 vs `φ(θ)` |
| 3 | `clutch_input_deg` | 1.93e−04 | 离合器主动侧 vs 万向节输出 |
| 4 | `load_angle_deg` | 1.33e−04 | 负载轴 vs 模型 `θ_L` |
| 5 | `flywheel_vs_disc_deg` | 0.0 | 飞轮与制动盘必须刚性同轴 |
| 6 | `oldham_disc_centre_mm` | 0.0 | 盘心位置 vs `OldhamCoupling.centre` |
| 7 | `oldham_disc_spin_deg` | 1.93e−04 | 盘自转 vs 轴转角 |
| 8 | `pressure_plate_mm` | 1e−06 | 压盘位移 vs `clutch_stack_offsets` |
| 9 | `pad_gap_mm` | 0.0 | 摩擦块间隙 vs 制动状态 |
| 10 | `cross_axis_residual` | 7.6e−08 | 十字轴四耳轴两两正交残差 |
| 11 | `locked_increment_deg` | 5.46e−04 | 锁死帧内输入/输出角增量一致 |
| 12 | `stalled_increment_deg` | 0.0 | 静止帧内负载角增量必须为 0 |
| 13 | 打滑帧 | 91 帧 | 必须存在打滑段（否则离合器没起作用） |
| 14 | 周期覆盖 | `[0, 1, 2]` | 至少 3 个完整周期 |

统计：`locked_frames 89 / slipping_frames 92 / stalled_frames 60`（含边界帧，与检查项的 91 帧口径差在归一化方式，不影响判据）。

误差量级说明：1.9e−04° 相当于 180 帧里累计 0.035° 的舍入，来源是关键帧四元数用 float32 存储。这个量级远低于"肉眼可辨"（720 px 下约 0.0005 px），因此可以作为"模型与场景一致"的证据。

## 3. 关键数值交叉验证

### 3.1 万向节

| 量 | 解析 | 数值 | 差 |
| --- | --- | --- | --- |
| `ratio(0°)` | `cos 12° = 0.978148` | 0.978148 | < 1e−12 |
| `ratio(90°)` | `sec 12° = 1.022341` | 1.022341 | < 1e−12 |
| `∫₀^{2π} r dθ` | 2π | 6.2831853072 | < 1e−09 |
| `mean(r)` | 1 | 1.000000 | < 1e−12 |
| `mean(1/r)` | 1.000244 | 1.000244 | < 1e−12 |

### 3.2 Oldham

| 量 | 解析 | 数值 |
| --- | --- | --- |
| 速比 | 1 | 1（`ratio_is_one`） |
| 盘心轨道半径 | `e/2 = 4 mm` | 4.000 mm |
| 滑动幅值 | `e = 8 mm` | 8.000 mm |
| 峰值滑速 | `e·ω` | 8.000 mm/rad |
| 离合器输入角 | `= Oldham 输出` | 完全相等（float 相等） |

### 3.3 离合器 / 制动

| 量 | 解析 | 数值 |
| --- | --- | --- |
| `T_cap`（均匀磨损） | 6 × 0.28 × 1800 × 0.0425 = 128.520 N·m | 128.520 |
| `T_cap`（均匀压力） | 6 × 0.28 × 1800 × 0.043725 = 132.226 N·m | 132.226 |
| `T_brake` | 2 × 0.36 × 900 × 0.052 = 33.696 N·m | 33.696 |
| `eng*` | 33.696 / 128.520 = 0.262185 | 0.262185 |
| `t_stop`（ω=6，I=1.2） | 0.214 s | 0.216 s（离散步长） |

### 3.4 相位

六个时长 0.30 + 0.50 + 0.80 + 0.15 + 0.40 + 0.35 = 2.50 s，与 `cycle_s` 严格相等；7.458 s 内覆盖 `[0, 1, 2]` 三个周期，采样点 15001（`dt = 5e-4`）。

状态计数（7.5 s / `dt = 5e-4`）：`locked 7390 / slipping 7609 / stalled 4919`。三个数不相等是正常的——它们按"每个采样点属于哪个状态"计数，打滑与锁死的切换发生在接合/分离的斜边上。

## 4. 复现步骤

```powershell
cd <repo>
$env:PYTHONDONTWRITEBYTECODE="1"

python experiments\MechanicalDrivetrainAssembly01\examples\minimal_example.py
python experiments\MechanicalDrivetrainAssembly01\validation\run_drivetrain_tests.py

blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\build_drivetrain.py -- --render
blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\check_drivetrain.py
```

环境：Windows 11 / PowerShell 7.6.4 / Python 3.13.16 / Blender 4.5.10 LTS / ffmpeg 8.x。

产物：`validation/test_results.txt`（85 PASS + 回读块）、`validation/validation_results.json`（结构化，含 spec/schedule/run/groups/checks）、`validation/blender_motion.json`（逐帧模型状态）、`validation/blender_readback.json`（逐帧回读 + 误差）、`validation/source_metrics.json`（样片与工程文件度量）。

## 5. 没有验证的部分（明确边界）

1. **摩擦动力学**：离合器按库仑片式离合器处理，`T_cap` 是代数值，没有压力建立曲线、没有 Stribeck 效应、没有温升与衰退；
2. **承载能力**：128.520 N·m 是"这个尺寸在理想假设下能传多少"，不是疲劳许可转矩；
3. **结构强度**：所有零件是刚体网格，未做应力、变形、轴承寿命；
4. **轴系动力学**：未算临界转速、横向振动、陀螺效应；
5. **热**：制动能量 22.6 J/次只用于定性说明，未算温升与热衰退；
6. **装配工艺**：未做公差链、未验证可装配性（包络筛查只是体积粗筛）。

详见 [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) 与 [GAP-035](../../../00_Overview/GAPS.md)。

## 6. 与前序阶段的口径一致性

| 口径 | 沿用自 | 本实验的做法 |
| --- | --- | --- |
| 角度回读用垂直平面投影 | 任务 3/4 | `twist()` 单一实现，多圈不解缠 |
| "同步"用角增量而非绝对角 | 任务 4 | `locked_increment_deg` |
| "静止"用增量而非帧差 | 任务 4 | `stalled_increment_deg = 0.0` |
| `phi_unwrapped = θ + wrap(φ−θ)` | 任务 1 | 直接复用 `UniversalJoint.phi_unwrapped` |
| 容量区分 `r_mean` 两种假设 | 任务 4 | 同时给出 128.520 / 132.226 与差 2.884% |
| 复用必须真 import | 阶段规则 | 见 README 复用表，无复制改名 |