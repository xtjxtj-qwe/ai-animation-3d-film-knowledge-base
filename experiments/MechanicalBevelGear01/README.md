# MechanicalBevelGear01 — 标准直齿锥齿轮

本实验研究 90° 相交轴标准直齿锥齿轮：节锥、锥距、传动比、空间轴关系与转向。交付教学几何、可复用运动学、验证记录与 4 s 样片。

## 研究结论

- 节锥角满足 `tanδ1=z1/z2`、`tanδ2=z2/z1`、`δ1+δ2=90°`。
- 节锥距 `R=m/2*sqrt(z1²+z2²)`；节圆半径 `r=m z/2`。
- 传动比 `i=z2/z1`；两轮转向相反，啮合点节圆线速度相等。
- A 组 `m=0.020, z1=20, z2=40`：`δ1=26.565°`、`δ2=63.435°`、`R=0.447214 m`、`i=2`。
- B 组 `m=0.025, z1=30, z2=30`：`δ1=δ2=45°`、`R=0.530330 m`、`i=1`。
- 样片 A 组：主动轮 2 圈、从动轮 -1 圈；720×720、24 fps、96 帧、4.000 s；角度误差最大 `3.81e-5°`。

## 目录

```
experiments/MechanicalBevelGear01/
├── knowledge/                 # 原理、几何、运动学
├── reusable/                  # 独立 Python 模块 + README
├── examples/minimal_example.py
├── validation/                # 测试、JSON、报告、Blender 数据
├── scripts/build_bevel_gear.py
├── blend/MechanicalBevelGear01_A.blend
└── renders/                   # 4 s MP4、5 帧接触表、静帧
```

## 运行

最小示例（无 Blender）：

```powershell
python examples/minimal_example.py
```

测试：

```powershell
python validation/run_bevel_tests.py
```

Blender 重建与渲染：

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/build_bevel_gear.py -- --render
```

## 资产

- 知识：`knowledge/BEVEL_PRINCIPLES.md`、`BEVEL_GEOMETRY.md`、`BEVEL_KINEMATICS.md`
- 代码：`reusable/bevel_geometry.py`、`bevel_motion.py`、`bevel_validation.py`、`README.md`
- 验证：`validation/run_bevel_tests.py`、`bevel_validation_results.json`、`bevel_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`
- 样片：`renders/MechanicalBevelGear01_A_4s.mp4`

## 证据等级

- 理论成立：公式。
- 代码验证：`108 PASS, 0 FAIL`。
- Blender 实测：A 组 96 帧角度与理论一致。
- 工程验证：**无**。

## 限制

齿为矩形/梯形块，不是共轭直齿锥齿轮齿面；没有接触、强度、效率、噪声、寿命验证。样片只用于理解 90° 相交轴与节锥关系。
