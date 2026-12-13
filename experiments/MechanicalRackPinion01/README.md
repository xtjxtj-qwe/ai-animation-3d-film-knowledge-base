# MechanicalRackPinion01 — 标准齿轮齿条传动

## 状态

已完成运动学 + 几何筛查 + Blender 样片。**不是**真实接触/动力学验证。

- 仓库：`ai-animation-3d-film-knowledge-base`
- 分支：`learning/mechanical-rack-pinion-01`
- 基于：`learning/mechanical-gear-pair-01` 的 `90ebf32`
- Python：3.13.16
- Blender：4.5.10 LTS
- 视频：1280×720，24 fps，4.000 s，96 帧

## 主参数（A 组）

| 项目 | 值 |
|---|---|
| 模数 `m` | 0.020 m |
| 齿轮齿数 `z` | 20 |
| 分度圆半径 `r=mz/2` | 0.200 m |
| 齿距 `p=πm` | 0.062831853 m |
| 齿条长度 | 1.256637061 m = 20 p |
| 齿条齿数 | 20 |
| 中心高度 | 0.200 m |
| 行程 | ±0.314159 m（±90°） |

核心关系：

\[
x=r\theta,\qquad v=r\omega,\qquad p=\pi m
\]

一圈齿条位移 = `2πr = z p = 1.256637061 m`。

## 目录

```
MechanicalRackPinion01/
├─ knowledge/
│  ├─ RACK_PINION_PRINCIPLES.md
│  ├─ RACK_GEOMETRY.md
│  └─ RACK_KINEMATICS.md
├─ reusable/
│  ├─ rack_geometry.py
│  ├─ rack_motion.py
│  ├─ rack_validation.py
│  ├─ __init__.py
│  ├─ README.md
│  └─ examples/
│     ├─ minimal_example.py
│     └─ minimal_example_result.json
├─ validation/
│  ├─ VALIDATION_REPORT.md
│  ├─ KNOWN_LIMITATIONS.md
│  ├─ test_results.txt
│  ├─ rack_validation_results.json
│  ├─ source_metrics.json
│  ├─ blender_motion.csv
│  └─ run_rack_tests.py
├─ scripts/
│  ├─ build_rack_pinion.py
│  └─ render_rack_pinion.py
├─ blend/
│  └─ MechanicalRackPinion01.blend
├─ renders/
│  ├─ MechanicalRackPinion01_4s.mp4
│  ├─ rack_contact_sheet.png
│  └─ stills/
│     ├─ rack_f001.png
│     ├─ rack_f025.png
│     ├─ rack_f049.png
│     ├─ rack_f073.png
│     └─ rack_f096.png
└─ README.md
```

## 实际测试

```powershell
python validation\run_rack_tests.py
```

结果：`23 PASS, 0 FAIL`。

```powershell
python reusable\examples\minimal_example.py
```

实际输出：`MINIMAL_EXAMPLE_OK`。

## 结果

| 项目 | 结果 |
|---|---|
| 中心高度误差 | 0 |
| 齿距一致性 | PASS |
| `x=rθ` 误差 | 0 |
| `v=rω` 误差 | 0 |
| 齿轮轮廓自交 | 0 |
| 齿条轮廓自交 | 0 |
| 36 相位局部重叠 | 0 |
| 初始相位误差 | 0 |
| Blender 角度跟踪误差 | 3.286e−6° |
| Blender 齿条跟踪误差 | 1.370e−8 m |
| 第 25 帧 x | +0.314159 m |
| 第 73 帧 x | −0.314159 m |

## 样片运动

4 秒：

1. 0–1 s：齿轮 CCW 0→+90°，齿条向 `+X` 移动 0.314 m；
2. 1–2 s：回到 0；
3. 2–3 s：齿轮 CW 0→−90°，齿条向 `−X` 移动 0.314 m；
4. 3–4 s：回到 0。

可直接从 `renders/MechanicalRackPinion01_4s.mp4` 观察方向和位移。

## 快速使用

```python
from rack_motion import standard_rack_pinion
pair = standard_rack_pinion(0.02, 20, 1.25)
print(pair.rack_displacement(1.5707963267948966))  # +0.314159
print(pair.rack_velocity(1.5707963267948966))      # +0.314159
```

## 关联

- `MechanicalGearPair01`：旋转—旋转传动；
- `MechanicalSliderCrank01`：旋转—直线（曲柄滑块，非线性）；
- `MechanicalCamFollower01`：轮廓驱动往复；
- `MechanicalFourBar01`：多构件运动学；
- `MechanicalHingePiston01`：直线运动/连接。

齿轮齿条与曲柄滑块都做“旋转→直线”，但模块必须分开：齿条是 `x=rθ` 的线性关系，曲柄滑块含连杆长度和闭环约束。

## 限制

- 运动学关键帧，无接触/载荷/摩擦/惯性；
- 零侧隙，无导轨间隙；
- 齿根/齿顶简化；
- 只支持标准 20° 直齿条；
- 有限齿条长度；
- 二维离散重叠筛查不等于真实啮合。

详见 `validation/KNOWN_LIMITATIONS.md`。
