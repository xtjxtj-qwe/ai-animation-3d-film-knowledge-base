# MechanicalBeltDrive01 — 开口带 / 交叉带传动

本实验研究两带轮、同平面、理想无滑动的带传动：开口带与交叉带的切线几何、包角、带长、速度比、方向和带标记运动。**不是**带体柔性、打滑、张力、摩擦或寿命分析。

## 结论先行

- 建立了纯 Python 的带路径几何、无滑动运动学和验证模块，不依赖 Blender。
- 路径由**真实公切线 + 包角圆弧**构成，不用椭圆或样条冒充；闭合、切点、切线垂直、连接切向连续性均通过。
- A 组 `R1=0.10, R2=0.20, C=0.50`：
  - 开口带：`L=1.962545 m`，包角 `156.926°/203.074°`，`ω2/ω1=+0.5`。
  - 交叉带：`L=2.128578 m`，包角 `253.740°/253.740°`，`ω2/ω1=-0.5`。
- B 组 `R1=0.15, R2=0.25, C=0.65`：
  - 开口带：`L=2.572052 m`，`ω2/ω1=+0.6`。
  - 交叉带：`L=2.811631 m`，`ω2/ω1=-0.6`。
- 自动测试 `66 PASS, 0 FAIL`；开口带近似长度相对误差 `3.44e-5`（A 组）。
- 2 条 4 s / 96 帧 / 24 fps / 1080×1080 样片：开口带同向、交叉带反向；两个带轮和 20 个带标记均在连续运动。

## 目录

```text
MechanicalBeltDrive01/
├── README.md
├── knowledge/
│   ├── BELT_PRINCIPLES.md
│   ├── BELT_GEOMETRY.md
│   └── BELT_KINEMATICS.md
├── reusable/
│   ├── belt_geometry.py
│   ├── belt_motion.py
│   ├── belt_validation.py
│   ├── __init__.py
│   ├── README.md
│   └── examples/
│       ├── minimal_example.py
│       └── minimal_example_result.json
├── scripts/
│   ├── build_belt_drive.py
│   └── render_belt_drive.py
├── validation/
│   ├── run_belt_tests.py
│   ├── belt_validation_results.json
│   ├── test_results.txt
│   ├── blender_motion_open.csv
│   ├── blender_motion_crossed.csv
│   ├── blender_markers_open.json
│   ├── blender_markers_crossed.json
│   ├── blender_metrics.json
│   ├── analyze_belt_motion.py
│   ├── measure_belt_markers.py
│   ├── source_metrics.json
│   ├── VALIDATION_REPORT.md
│   └── KNOWN_LIMITATIONS.md
├── blend/
│   ├── MechanicalBeltDrive01_open.blend
│   └── MechanicalBeltDrive01_crossed.blend
└── renders/
    ├── MechanicalBeltDrive01_open_4s.mp4
    ├── MechanicalBeltDrive01_crossed_4s.mp4
    ├── belt_open_contact_sheet.png
    ├── belt_crossed_contact_sheet.png
    └── stills/
```

## 最小调用

```python
from belt_geometry import make_belt_path
from belt_motion import BeltDrive
from belt_validation import validate_belt

path = make_belt_path(0.10, 0.20, 0.50, "open")
drive = BeltDrive(path, 2.0 * 3.141592653589793)
print(path.length_m)            # 1.962545...
print(drive.state().ratio_signed)  # 0.5
print(validate_belt(0.10, 0.20, 0.50, "open")["passes"])  # True
```

实际运行：

```powershell
cd experiments\MechanicalBeltDrive01
python reusable\examples\minimal_example.py
python validation\run_belt_tests.py
```

最小示例输出 `MINIMAL_EXAMPLE_OK`；测试输出 `66 PASS, 0 FAIL`。

## 两个样片

- 开口带：`renders/MechanicalBeltDrive01_open_4s.mp4`
- 交叉带：`renders/MechanicalBeltDrive01_crossed_4s.mp4`

样片为技术示意：带轮用半径标记条显示转角；皮带用 20 个交替色标记显示沿闭合路径的运动。带体本身是静态中心线网格，标记点沿路径连续移动；这不是柔性带仿真。

## 关键文件

- 原理：`knowledge/BELT_PRINCIPLES.md`
- 几何：`knowledge/BELT_GEOMETRY.md`
- 运动学：`knowledge/BELT_KINEMATICS.md`
- 模块：`reusable/README.md`
- 验证：`validation/VALIDATION_REPORT.md`
- 限制：`validation/KNOWN_LIMITATIONS.md`
