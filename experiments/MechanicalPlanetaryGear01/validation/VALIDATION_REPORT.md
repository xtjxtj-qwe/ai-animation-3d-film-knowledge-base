# MechanicalPlanetaryGear01 验证报告

日期：2026-12-14（Asia/Shanghai）

## 1. 验证对象

标准简单行星齿轮排，A/B 两组参数；纯 Python 几何 + Willis 运动学 + 二维离散几何筛查 + Blender 样片角度实测。

## 2. 参数

### A 组

| 项 | 值 |
|---|---:|
| 模数 `m` | 0.020 m |
| 太阳轮 `Zs` | 20 |
| 行星轮 `Zp` | 20 |
| 内齿圈 `Zr` | 60 |
| 行星轮数 | 3 |
| 装配角 | 0° / 126° / 234° |
| 中心距 | 0.400 m |
| `(Zs+Zr)/3` | 26.666…（非整数） |
| 等间距 | 否 |
| 齿数关系 | 60 = 20 + 2×20，通过 |

### B 组

| 项 | 值 |
|---|---:|
| 模数 `m` | 0.025 m |
| 太阳轮 `Zs` | 24 |
| 行星轮 `Zp` | 18 |
| 内齿圈 `Zr` | 60 |
| 行星轮数 | 3 |
| 装配角 | 0° / 120° / 240° |
| 中心距 | 0.525 m |
| `(Zs+Zr)/3` | 28（整数） |
| 等间距 | 是 |
| 齿数关系 | 60 = 24 + 2×18，通过 |

## 3. 自动测试

命令：

```powershell
python experiments\MechanicalPlanetaryGear01\validation\run_planetary_tests.py
```

实际结果：**34 PASS, 0 FAIL**。

日志：`validation/test_results.txt`；结构化结果：`validation/planetary_validation_results.json`。

覆盖项：

- A/B 齿数关系；
- A/B 中心距；
- A/B 行星轮数量；
- A 组非等分装配限制被显式记录；
- B 组等间距与整数条件；
- 24 个相位点的太阳侧/齿圈侧相位误差；
- 太阳轮、行星轮、内齿圈自交检查；
- 太阳-行星与齿圈-行星的 24 步离散重叠；
- Willis 三种状态残差；
- A/B/C 三组传动比；
- 行星轮/内齿圈相对太阳轮的方向；
- 初始刚体转角为零；
- 行星中心半径；
- 非法 `Zr` 构造期拒绝。

## 4. 运动学结果

### A 组

| 状态 | 传动比 | 行星轮角速度比 | Willis 残差 |
|---|---:|---:|---:|
| 内齿圈固定 | `ωc/ωs = 0.25` | `ωp/ωs = -0.5` | 0 |
| 太阳轮固定 | `ωc/ωr = 0.75` | `ωp/ωr = 1.5` | 0 |
| 行星架固定 | `ωr/ωs = -1/3` | `ωp/ωs = -1` | 0 |

### B 组

| 状态 | 传动比 | 行星轮角速度比 | Willis 残差 |
|---|---:|---:|---:|
| 内齿圈固定 | `ωc/ωs = 0.2857142857` | `ωp/ωs = -0.6666666667` | 0 |
| 太阳轮固定 | `ωc/ωr = 0.7142857143` | `ωp/ωr = 1.6666666667` | 0 |
| 行星架固定 | `ωr/ωs = -0.4` | `ωp/ωs = -1.3333333333` | 0 |

## 5. 几何/相位结果

A 组三个行星轮角度 `0°/126°/234°`：

- 太阳轮齿槽相位误差：0°/0°/0°
- 内齿圈齿槽相位误差：0°/0°/0°
- 24 步最大离散重叠：太阳-行星 `0`，齿圈-行星 `0`
- 自交：太阳轮 0，行星轮 0/0/0，内齿圈 0

B 组三个行星轮角度 `0°/120°/240°`：

- 太阳轮/内齿圈相位误差均为 0
- 24 步最大离散重叠：`0/0`
- 自交：全部 0

A 组 `validate_planetary(..., allow_non_equal_spacing=True)` 返回 `passes=True`，但 `checks.equal_spacing=False` 被保留；这不是“等分通过”，是“非等分限制已被显式接受”。

## 6. Blender 实测

样片：`renders/MechanicalPlanetaryGear01_4s.mp4`

- 1080×1080，24 fps，96 帧，时长 4.000 s。
- A 工况：内齿圈固定，太阳轮输入 `ωs=π rad/s`，行星架 `ωc=0.25π`，行星轮 `ωp=-0.5π`。
- 96 帧逐帧记录：`validation/blender_motion.csv`。
- 分析脚本：`validation/analyze_blender_motion.py`；结果：`validation/blender_metrics.json`。

实测误差：

| 指标 | 误差 |
|---|---:|
| 太阳轮角度 | `2.6125e-5 deg` |
| 行星架角度 | `6.5313e-6 deg` |
| 行星轮 0 自转角度 | `1.3063e-5 deg` |
| 行星轮 0 中心半径 | `1.8442e-8 m` |
| 内齿圈角度（固定） | `0` |

末帧：太阳轮约 `712.5°`，行星架约 `178.125°`，行星轮 0 约 `-356.25°`。视频为 4.000 s、96 帧；第 96 帧的时间是 `95/24=3.9583 s`，所以末帧不是整 720°。这是采样终点，不是运动学错误。

## 7. 视觉验证

`renders/planetary_contact_sheet.png` 的五帧显示：

- 太阳轮上的白点随时间转动；
- 三个行星轮中心绕太阳轮公转；
- 行星轮上的白点相对行星轮中心转动，表示自转；
- 青色行星架辐条和外侧橙色标记随行星架转动；
- 内齿圈保持固定。

行星架辐条被放在齿轮表面前方，原因是实体辐条会被太阳轮和行星轮遮挡；这是可视化约定，不改变运动学。

## 8. 结论与证据等级

- **理论成立**：`Zr=Zs+2Zp`、Willis 公式、三种状态传动比与方向关系。
- **代码验证**：A/B 组几何、相位、自交、24 步离散重叠、Willis 残差、传动比。
- **Blender 实测**：角度和行星中心半径与设定值的误差量级。
- **未验证 / GAP**：真实内渐开线、共轭接触、重合度、侧隙、齿根强度、载荷分配、摩擦、效率、制造公差。

## 9. 复现命令

```powershell
cd experiments\MechanicalPlanetaryGear01
python reusable\examples\minimal_example.py
python validation\run_planetary_tests.py
blender -b --python scripts\build_planetary_gear.py
blender -b blend\MechanicalPlanetaryGear01.blend --python scripts\render_planetary_gear.py
python validation\analyze_blender_motion.py
```

最后一步编码视频需要 ffmpeg（见 README / 知识库环境记录）。
