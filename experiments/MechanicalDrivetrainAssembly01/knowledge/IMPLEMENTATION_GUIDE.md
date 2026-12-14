# IMPLEMENTATION_GUIDE · 怎么把这条轴系跑起来、改起来

> 资产 `MECH-DRV-001` · 面向 Agent 与后来的人：接口怎么调、Blender 场景怎么建、哪里最容易错

## 1. 三步跑通

```powershell
# 1) 纯 Python（无依赖，秒级）
python experiments\MechanicalDrivetrainAssembly01\examples\minimal_example.py
python experiments\MechanicalDrivetrainAssembly01\validation\run_drivetrain_tests.py

# 2) 建场景并渲染（约 3 分钟，720x720 x 180 帧）
blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\build_drivetrain.py -- --render

# 3) 重开 .blend 逐帧回读，与模型对账
blender -b -P experiments\MechanicalDrivetrainAssembly01\scripts\check_drivetrain.py
```

`build_drivetrain.py` 不加 `--render` 时只建场景 + 写关键帧 + 存 `.blend`（约 10 s），适合反复调参；加 `--render` 才会出台词帧。

编码：

```powershell
ffmpeg -y -framerate 24 -i renders\frames\drive_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 renders\drivetrain_assembly_01.mp4
```

## 2. 代码结构

```
reusable/
  drivetrain_geometry.py    DrivetrainSpec（布局 + 包络 + 网格助手）
  drivetrain_motion.py      Drivetrain（两遍走的整链时间历程）
  drivetrain_controller.py  CycleSchedule（相位表 = 唯一调度真源）
  drivetrain_validation.py  validate_drivetrain（85 项）
scripts/
  build_drivetrain.py       读 Spec/State -> 建网格 -> 写关键帧 -> 存 .blend -> 可选渲染
  check_drivetrain.py       重开 .blend -> 逐帧 matrix_world -> 反解角度 -> 与模型比
examples/minimal_example.py 五段自解释输出，末行 MINIMAL_EXAMPLE_OK
validation/                 test_results.txt / validation_results.json / blender_*.json
```

职责边界是硬的：`scripts/` 里**不允许出现新的运动学公式**。所有角度、偏移、行程都必须来自 `Drivetrain` 或上游模块。这样回读对账才有意义——否则就是拿两套实现互相印证。

## 3. 改参数的正确顺序

1. 改 `DrivetrainSpec` 的字段（或传自定义 `UJSpec` / `OldhamSpec` / `ClutchSpec` / `BrakeSpec`）；
2. 跑 `validate_drivetrain()` 看 `guard` 组是否仍在 PASS；
3. 跑 `build_drivetrain.py`（不带 `--render`）确认场景建得出来；
4. 跑 `check_drivetrain.py` 确认回读仍对得上；
5. 最后才 `--render`。

顺序反过来（先渲染再看对数）会浪费时间：90% 的参数错误在前三步就报出来。

### 3.1 常见改动

| 想改什么 | 改哪 | 连带影响 |
| --- | --- | --- |
| 轴线夹角 | `alpha_deg` | `axis`/`perp` 变；所有下游世界坐标变；`uj.angle_rad` 被自动同步 |
| 轴心偏置 | `oldham.offset_m` | 必须满足 `jaw_radius_m ≥ e + disc_radius_m`，否则 `ValueError` |
| 传扭能力 | `clutch.mu / clamp_force_n / r_outer_m` | `T_cap` 与 `eng*` 变，制动是否赢跟着变 |
| 制动强度 | `brake.clamp_force_n / pad_arc_deg` | 同上，且 `t_stop` 变 |
| 节拍 | `CycleSchedule(...)` 六个时长 | 六段之和必须等于 `cycle_s` |
| 负载惯性 | `load_inertia_kgm2` | `t_stop`、`t_lock` 线性变 |

## 4. Blender 侧的两个硬约定

### 4.1 旋转一律写成 `Rz(α) @ Rx(φ)` 的四元数

下游三个根对象（`uj_out_root`、`clutch_in_root`、`load_root`）的父级是空对象，世界朝向必须自己带轴线偏转：

```python
obj.rotation_quaternion = (Matrix.Rotation(spec.alpha_rad, 4, "Z")
                           @ Matrix.Rotation(angle, 4, "X")).to_quaternion()
```

**只写 `Rx(φ)` 会把初始化时的 `Rz(α)` 覆盖掉**，下游整段瞬间歪回 0°，而画面看起来"还是在转"——这是本任务最难找的一个 bug（现象与原因在 §6）。

四元数顺序：Blender 的 `rotation_quaternion` 是 `(w, x, y, z)`。任务 3 曾把关键帧写成 `(x, y, z, w)`，结果三个对象整体差 180°。

### 4.2 Oldham 中间盘每帧重算位姿

盘不是绕固定轴转，它的中心在动：

```python
centre = spec.downstream_world(s_oldham, 0.0)     # 已含 e 偏置
c = oldham.centre(phi)                            # (x, y) 在轴系平面内
matrix = T(centre + c) @ Rz(alpha) @ Rx(phi)
```

用 `OldhamCoupling.centre(φ)` 而不是自己写三角函数——任务 3 就是在这里有过一个 `slide_in_output_slot` 的符号错误（差 2e = 20 mm，只在 Blender 回读时暴露）。

## 5. 回读脚本怎么写

`check_drivetrain.py` 的全部工作就是三件事：

1. 从 `build_drivetrain.py` **import** 参数（`SPEC`、`SCHEDULE`、`FPS`、`FRAMES`、`DT`、`MOTOR_SPEED`），不复制常数；
2. 用同一份 `Drivetrain.run` 生成模型状态；
3. 打开 `.blend`，逐帧取 `matrix_world`，反解角度/位置，与模型比。

反解角度用垂直平面投影（多圈无需解缠）：

```python
def twist(obj, axis, perp):
    y = (obj.matrix_world.to_3x3() @ Vector((0, 1, 0))).normalized()
    up = axis.cross(perp)
    return math.atan2(y.dot(up), y.dot(perp))
```

判定"同步"必须用**角度增量**而不是绝对角：绝对角差包含打滑期间累计的滑差角（任务 4 曾因此读出 161° 的假误差）。判定"静止"同理不能用帧差（会把四元数插值的小抖动当成爬行）。

## 6. 排错表（本任务真实踩过的）

| 现象 | 根因 | 修法 |
| --- | --- | --- |
| 回读 `joint_output_deg = 0.633°`，整机看起来"轴歪了" | `uj_out_root` / `clutch_in_root` / `load_root` 只写 `Rx(φ)`，覆盖了初始 `Rz(α)` | 改成 `(Rz(α) @ Rx(φ)).to_quaternion()` |
| `blender_locked_frames_turn_together` 报 0.2417° | 同上（锁死期用增量判据时，错的那一帧露出来） | 修 `Rz` 后降到 0.000546° |
| `zero_angle_is_constant_velocity` FAIL | `alpha_deg = 0` 与 `uj.angle_rad = 12°` 两处真源 | `__post_init__` 用 `replace()` 强制 `uj.angle_rad == alpha_rad` |
| `no_envelope_overlap` 报 0.08（8 mm） | 电机轴头太短、叉架包络盒太大，两者体积重叠 | `motor_stub_m 0.028 → 0.065`；`uj` 盒收到 ±0.020；`mid_shaft` 起点 0.020 |
| `load_never_exceeds_clutch_input` 偶发 FAIL | 万向节纹波让"负载 ≤ 输入"在一帧上有滞后 | 改成 `load_does_not_run_away_above_input`，容差 = 纹波幅 × 1.2 |
| 样片里电机被裁掉、底座占半屏 | 首版相机太近太低 | 机位 `(-0.010, -0.560, 0.330)`、lens 42、看向 `(0.270, 0.040, 0.010)` |
| 最后一帧多出一个"第 4 周期" | `FRAMES = 181`，`t = 7.5` 正好落在周期边界 | `FRAMES = 180`，`DURATION = (FRAMES−1)/FPS = 7.458 s`，视频仍为 7.5 s |

## 7. 加一个新部件（比如齿轮副旁路）

1. 在 `DrivetrainSpec` 加站位字段并写进 `__post_init__` 的递增校验；
2. 在 `part_boxes()` 加包围盒，在 `screen()` 的"允许接触对"里决定是否豁免；
3. 如果新部件改变下游速度，**必须**在 `Drivetrain.clutch_input_speed` 里乘上它的比，不能在 `scripts/` 里补；
4. 在 `validate_drivetrain` 加一组 `xxx_link`，至少 3 项：比、相位、反例；
5. 在 `build_drivetrain.py` 加网格与关键帧，在 `check_drivetrain.py` 加一项回读；
6. 跑一遍全链，把新数字写进 README 的"数字速览"。

## 8. 渲染设置（保持与仓库其它实验一致）

| 项 | 值 |
| --- | --- |
| 分辨率 / fps | 720 × 720 / 24 |
| 引擎 | `BLENDER_WORKBENCH` |
| 着色 | `color_type = "MATERIAL"`，`show_shadows` / `show_cavity` 开 |
| 抗锯齿 | `render_aa = "8"` |
| 世界色 | `(0.030, 0.035, 0.045)` |

材质必须在 `material()` 助手内**同时**设 `mat.diffuse_color`——WORKBENCH 不读节点树。

## 9. 交付前自检

- [ ] `minimal_example.py` 末行 `MINIMAL_EXAMPLE_OK`，且不依赖任何绝对路径
- [ ] `run_drivetrain_tests.py` 全 PASS，`test_results.txt` 末尾附 Blender 回读块
- [ ] `check_drivetrain.py` 打印 `BLENDER_READBACK_ALL_PASS`
- [ ] `renders/frames` 已删（不入库），`*.blend1`、`__pycache__` 已清
- [ ] INDEX / CHANGELOG / GAPS 已更新，GAP 编号顺延未覆盖旧号
- [ ] `git status` 只含本实验目录与 `00_Overview` 三文件；`main` 未动