# MechanicalBeltDrive01 验证报告

日期：2026-12-14（Asia/Shanghai）

## 1. 验证对象

两带轮、同平面、理想无滑动的开口带与交叉带传动：切线/圆弧闭合路径、包角、带长、速度比、方向、Blender 带标记运动。

## 2. 参数

| 组 | R1 | R2 | C | 开口带长 | 交叉带长 |
|---|---:|---:|---:|---:|---:|
| A | 0.10 m | 0.20 m | 0.50 m | 1.962545 m | 2.128578 m |
| B | 0.15 m | 0.25 m | 0.65 m | 2.572052 m | 2.811631 m |

## 3. 自动测试

命令：

```powershell
python experiments\MechanicalBeltDrive01\validation\run_belt_tests.py
```

实际结果：**66 PASS, 0 FAIL**。

日志：`validation/test_results.txt`；结构化结果：`validation/belt_validation_results.json`。

覆盖项：

- A/B 两组、开/交叉两种模式；
- 路径闭合；
- 四个连接点的切向连续；
- 四个切点位于对应带轮圆上；
- 两条切线在两端与半径垂直；
- 切线长度解析值；
- 路径与两轮的最小间隙；
- 圆弧数量与段长求和；
- 开口近似带长误差；
- 无滑动速度大小；
- 传动比符号与方向标签；
- 周期采样 `point_at(0)==point_at(L)`；
- 单位切向量；
- 标记数量；
- 非法中心距的构造期拒绝。

## 4. 包角与长度结果

### A 组

| 模式 | α | θA | θB | L | 单段切线 |
|---|---:|---:|---:|---:|---:|
| 开口 | 11.537° | 156.926° | 203.074° | 1.962545 m | 0.489898 m |
| 交叉 | 36.870° | 253.740° | 253.740° | 2.128578 m | 0.400000 m |

开口带近似公式：

\[
L_{approx}=2C+\pi(R1+R2)+(R1-R2)^2/C=1.962478\ m
\]

实际 `1.962545 m`，相对误差 `3.4386e-5`。

### B 组

| 模式 | θA | θB | L |
|---|---:|---:|---:|
| 开口 | 162.300° | 197.700° | 2.572052 m |
| 交叉 | 255.960° | 255.960° | 2.811631 m |

## 5. 运动学结果

A 组 `ω1=2π rad/s`：

| 模式 | `ω2` | `ω2/ω1` | `v` |
|---|---:|---:|---:|
| 开口 | `+π rad/s` | `+0.5` | `0.628319 m/s` |
| 交叉 | `-π rad/s` | `-0.5` | `0.628319 m/s` |

B 组：

| 模式 | 传动比 |
|---|---:|
| 开口 | `+0.6` |
| 交叉 | `-0.6` |

无滑动时 `|ω1 R1| = |ω2 R2|`，四组均通过。

## 6. Blender 实测

样片：

- `renders/MechanicalBeltDrive01_open_4s.mp4`
- `renders/MechanicalBeltDrive01_crossed_4s.mp4`

元数据：1080×1080，24 fps，96 帧，时长 4.000 s。

### 带轮角度

| 模式 | A 最大误差 | B 最大误差 | 末帧 A | 末帧 B |
|---|---:|---:|---:|---:|
| 开口 | `5.225e-5°` | `2.613e-5°` | `1425.000°` | `712.500°` |
| 交叉 | `5.225e-5°` | `2.613e-5°` | `1425.000°` | `-712.500°` |

A 在 4 s 内 2 转；B 开口同向 1 转，交叉反向 -1 转。末帧时间为 `3.9583 s`，所以 A 为 `1425°` 而不是 1440°；视频时长为 4.000 s。

### 带标记

每个样片有 20 个带标记，沿闭合路径循环。标记 0 的实测位置与 `path.point_at(offset)` 对比：

| 模式 | 帧数 | 最大位置误差 |
|---|---:|---:|
| 开口 | 96 | `2.9449e-8 m` |
| 交叉 | 96 | `2.9263e-8 m` |

这证明标记在 Blender 中确实沿理论路径运动，不是静止装饰。

## 7. 视觉验证

`renders/belt_open_contact_sheet.png` 与 `renders/belt_crossed_contact_sheet.png`：

- 两个带轮均转动，B 轮转角与 A 轮成半径比；
- 开口带两轮同向，交叉带两轮反向；
- 20 个标记沿切线、包角弧连续移动；
- 交叉带两条切线在中间交叉，形成“8”字形；
- 带路径始终位于带轮外缘切点，没有穿过轮体。

## 8. 证据等级

- **理论成立**：`v=ωR`、开口/交叉带传动比符号、切线切点、包角公式、长度分解。
- **代码验证**：A/B 两组的切点、切线垂直、闭合、包角、带长、速度、方向、路径间隙。
- **Blender 实测**：两个 4 s 样片的带轮角度与标记点位置。
- **未验证 / GAP**：带体弹性、打滑、初张力、摩擦、张紧轮、横向振动、功率、效率、寿命、噪声。

## 9. 复现命令

```powershell
cd experiments\MechanicalBeltDrive01
python reusable\examples\minimal_example.py
python validation\run_belt_tests.py
$env:BELT_MODE='open'
blender -b --python scripts\build_belt_drive.py
blender -b blend\MechanicalBeltDrive01_open.blend --python scripts\render_belt_drive.py
$env:BELT_MODE='crossed'
blender -b --python scripts\build_belt_drive.py
blender -b blend\MechanicalBeltDrive01_crossed.blend --python scripts\render_belt_drive.py
python validation\analyze_belt_motion.py
```

编码视频需 ffmpeg；标记测量可分别用 `validation/measure_belt_markers.py`。
