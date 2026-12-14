# MechanicalDifferential01 — 开放式锥齿轮差速器

本实验研究汽车开放式锥齿轮差速器：`ω_L+ω_R=2ω_C`、直线/左转/右转/单侧固定四种工况、行星轮自转与公转，并复用任务 4 的直齿锥齿轮几何。

## 研究结论

- 开放式对称差速器满足 `ω_L+ω_R=2ω_C`；两侧平均速度等于壳体速度。
- 直线行驶两侧同速；转弯时两侧差速，但平均值不变。
- 行星轮随壳体公转，并相对壳体自转；本教学模型等齿数时 `ω_p=-ω_rel`。
- 一侧固定时，另一侧以 `2ω_C` 转动，行星轮相对壳体以 `ω_C` 自转。
- 样片工况 B（左转，`k=-0.5`）：壳体 2 圈、左 1 圈、右 3 圈、行星轮相对自转 1 圈；720×720、24 fps、96 帧、4.000 s。
- 扭矩分配未建模；不能据此得出真实 `T_L≈T_R` 的工程结论。

## 目录

```
experiments/MechanicalDifferential01/
├── knowledge/                 # 原理、几何、运动学
├── reusable/                  # 独立模块 + README
├── examples/minimal_example.py
├── validation/                # 测试、JSON、报告、Blender 数据
├── scripts/build_differential.py
├── blend/MechanicalDifferential01.blend
└── renders/                   # 4 s MP4、接触表、静帧
```

## 运行

```powershell
python examples/minimal_example.py
python validation/run_differential_tests.py
```

Blender 重建与渲染：

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/build_differential.py -- --render
```

## 复用关系

`reusable/differential_geometry.py` 运行时加载：

`experiments/MechanicalBevelGear01/reusable/bevel_geometry.py`

复用 `BevelSpec`、`build_bevel_gear`、`build_shaft`、`MeshData`；本实验只新增镜像、行星架、十字轴和差速器装配。

## 资产

- 知识：`knowledge/DIFFERENTIAL_PRINCIPLES.md`、`DIFFERENTIAL_GEOMETRY.md`、`DIFFERENTIAL_KINEMATICS.md`
- 代码：`reusable/differential_geometry.py`、`differential_motion.py`、`differential_validation.py`、`README.md`
- 验证：`validation/run_differential_tests.py`、`differential_validation_results.json`、`differential_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`
- 样片：`renders/MechanicalDifferential01_4s.mp4`

## 证据等级

- 理论成立：`ω_L+ω_R=2ω_C`、`ω_p=-ω_rel`。
- 代码验证：`157 PASS, 0 FAIL`。
- Blender 实测：96 帧，最大残差 `2.73e-5°`。
- 工程验证：**无**。

## 限制

齿块为教学近似，非共轭齿面；无扭矩、摩擦、间隙、效率、寿命、NVH。行星架为开口观察框架，不是真实壳体。
