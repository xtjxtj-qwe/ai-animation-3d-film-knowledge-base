# MechanicalPlanetaryGear01 — 简单行星齿轮机构

本实验研究一个标准简单行星齿轮机构：太阳轮（Sun）、3 个行星轮（Planet）、内齿圈（Ring）和行星架（Carrier）。本轮以运动学、几何生成、相位装配和可视化验证为主，**不是**齿面接触、载荷、摩擦或强度分析。

## 结论先行

- 建立了纯 Python 的行星齿轮几何、Willis 运动学和验证模块，脱离 Blender 与原始实验路径即可调用。
- A 组 `m=0.020 m, Zs=20, Zp=20, Zr=60, 3 行星轮`：`Zr=Zs+2Zp` 成立，`a=0.400 m`；但 `(Zs+Zr)/3=80/3` 不是整数，3 个行星轮不能按 120° 等分同时满足太阳轮与内齿圈的齿槽相位，因此采用显式非等分装配角 `0°/126°/234°`，并作为已记录限制接受。
- B 组 `m=0.025 m, Zs=24, Zp=18, Zr=60, 3 行星轮`：`a=0.525 m`，`(24+60)/3=28`，`0°/120°/240°` 等分通过，三组相位误差为 0。
- 三种固定构件状态的 Willis 公式残差均为 0；A/B 两组的传动比、方向和行星中心圆均通过数值验证。
- 4 秒、96 帧、24 fps、1080×1080 技术样片已生成。样片中太阳轮旋转、3 个行星轮公转与自转、行星架转动均可观察；内齿圈固定。

## 目录

```text
MechanicalPlanetaryGear01/
├── README.md
├── knowledge/
│   ├── PLANETARY_PRINCIPLES.md
│   ├── PLANETARY_GEOMETRY_AND_ASSEMBLY.md
│   └── PLANETARY_KINEMATICS.md
├── reusable/
│   ├── planetary_geometry.py
│   ├── planetary_kinematics.py
│   ├── planetary_validation.py
│   ├── __init__.py
│   ├── README.md
│   └── examples/
│       ├── minimal_example.py
│       └── minimal_example_result.json
├── scripts/
│   ├── build_planetary_gear.py
│   └── render_planetary_gear.py
├── validation/
│   ├── run_planetary_tests.py
│   ├── planetary_validation_results.json
│   ├── test_results.txt
│   ├── blender_motion.csv
│   ├── blender_metrics.json
│   ├── analyze_blender_motion.py
│   ├── source_metrics.json
│   ├── VALIDATION_REPORT.md
│   └── KNOWN_LIMITATIONS.md
├── blend/
│   └── MechanicalPlanetaryGear01.blend
├── frames/                 # 96 张 PNG
└── renders/
    ├── MechanicalPlanetaryGear01_4s.mp4
    ├── planetary_contact_sheet.png
    └── stills/
```

## 最小调用

```python
from planetary_geometry import PlanetaryGearSet
from planetary_kinematics import PlanetaryKinematics
from planetary_validation import validate_planetary

gears = PlanetaryGearSet(
    module_m=0.025,
    sun_teeth=24,
    planet_teeth=18,
    ring_teeth=60,
    planet_count=3,
)
kin = PlanetaryKinematics(gears)
state = kin.ring_fixed(omega_sun=1.0)     # A 工况
print(state.omega_carrier_rad_s)          # 0.285714...
print(kin.willis_residual(state))         # 0.0

result = validate_planetary(gears, interference_steps=24)
print(result["passes"])                   # True
```

实际运行：

```powershell
cd experiments\MechanicalPlanetaryGear01
python reusable\examples\minimal_example.py
python validation\run_planetary_tests.py
```

最小示例实际输出 `MINIMAL_EXAMPLE_OK`；测试实际输出 `34 PASS, 0 FAIL`。

## 两种运行工况

样片采用 **A 工况**：内齿圈固定，太阳轮输入，行星架输出。

- `ωc/ωs = Zs/(Zs+Zr)`
- A 组：`0.25`
- B 组：`0.2857142857`
- 行星轮相对太阳轮反向旋转；A 组 `ωp/ωs = -0.5`。

另外两种状态只做纯 Python 数值验证，未制作样片：

- 太阳轮固定，内齿圈输入，行星架输出：`ωc/ωr = Zr/(Zs+Zr)`。
- 行星架固定，太阳轮输入，内齿圈输出：`ωr/ωs = -Zs/Zr`。

## 视觉与几何边界

- 外齿轮采用渐开线极坐标近似；内齿圈采用**缩窄齿厚、缩短齿顶的示意轮廓**，不是标准内渐开线或展成刀具齿形。这样做的目的是让零侧隙离散筛查不出现多边形交叠，同时保留可读的齿形示意。
- 行星架在样片中以 **前置细辐条** 显示，原因是行星轮和太阳轮会遮住位于后方的实体辐条；这是可视化约定，不改变运动学。
- 二维离散干涉筛查只在 24 个相位采样点做“轮廓点落入另一轮廓”的近似检查，不是共轭齿面接触求解，不能替代重合度、侧隙、齿根强度和动力学分析。

## 关键文件

- 原理：`knowledge/PLANETARY_PRINCIPLES.md`
- 几何与装配：`knowledge/PLANETARY_GEOMETRY_AND_ASSEMBLY.md`
- 运动学：`knowledge/PLANETARY_KINEMATICS.md`
- 模块说明：`reusable/README.md`
- 验证报告：`validation/VALIDATION_REPORT.md`
- 限制：`validation/KNOWN_LIMITATIONS.md`
- 样片：`renders/MechanicalPlanetaryGear01_4s.mp4`
