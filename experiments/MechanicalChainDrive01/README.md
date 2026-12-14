# MechanicalChainDrive01 — 链传动学习实验

## 目的

研究两链轮开口链传动的**几何、运动学与多边形效应**，并建立可脱离 Blender 调用的纯 Python 模块。

本实验交付：

- 知识文档：链传动原理、链轮/链条几何、链传动运动学与多边形效应。
- 可复用模块：`chain_geometry.py`、`chain_motion.py`、`chain_validation.py`。
- 验证：A/B 两组参数、旧平均速度模型 54 项测试、多边形细化 62 项测试、整数链节与中心距误差记录、Blender 96 帧样片与实测。

## 关键结论

- 链轮节圆半径 `R = p / (2 sin(π/z))`；节圆多边形边长严格等于链节距 `p`。
- 理想平均传动比 `ω2/ω1 = z1/z2`；开口链两轮**同向**旋转。
- 平均链条速度 `v_avg = p z ω / (2π)`。
- 链条瞬时速度不是常数：刚性多边形模型 `v(φ)=ωR cos φ`，`φ ∈ [-π/z, +π/z]`；一个齿距内平均值严格回到 `p z ω/(2π)`。
- 链条路径采用两段节圆弧 + 两段公切线，链节数取偶数整数；通过反求中心距使路径长度严格等于 `N p`，并记录与标称中心距的误差。

## 目录

```
knowledge/         链传动原理、几何、运动学
reusable/          独立 Python 模块、README、最小示例
validation/        自动测试、结构化结果、报告、限制
scripts/           Blender 构建与渲染
blend/             Blender 工程
renders/           4 s MP4、关键帧、contact sheet
```

## 运行

```powershell
cd experiments/MechanicalChainDrive01
python validation/run_chain_tests.py
python validation/run_polygon_tests.py
python reusable/examples/minimal_example.py
python examples/polygon_minimal_example.py
```

最小示例实际输出 `MINIMAL_EXAMPLE_OK`。

## 参数

| 组 | p (m) | z1 | z2 | 标称 C (m) | N | 拟合 C (m) | C 误差 (mm) | L=Np (m) |
|---|---|---|---|---|---|---|---|---|
| A | 0.0127 | 15 | 30 | 0.300 | 70 | 0.299576 | -0.424 | 0.889000 |
| B | 0.015875 | 18 | 36 | 0.400 | 78 | 0.401703 | +1.703 | 1.238250 |

两组均为 `ω1 = 2π rad/s`，`i=2.0`，开口链同向。

## 第三批细化：相位一致的多边形位移

本分支新增 `PolygonChainPath` 与 `PolygonChainDrive`，把链节位置推进与瞬时多边形速度积分对齐；旧的平均速度模型保留为 `AverageSpeedChainDrive` / `ChainDrive` 供对照。

```powershell
python validation/run_polygon_tests.py
```

| 组 | p (m) | z1 | z2 | N | L=Np (m) | 拟合 C (m) | C 误差 (mm) |
|---|---|---|---|---|---|---|---|
| A | 0.0127 | 15 | 30 | 70 | 0.889000 | 0.300092 | +0.092 |
| B | 0.015875 | 18 | 36 | 78 | 1.238250 | 0.402230 | +2.230 |

A 组在 `ω1=2π rad/s` 时：一齿位移严格 `0.0127 m`，一圈位移 `0.1905 m`，数值积分误差 `< 1e-6 m`；多边形位移相对平均速度模型的最大位置修正约 `±1.79e-5 m`。细节见 `knowledge/POLYGON_REFINEMENT.md` 与 `validation/POLYGON_REFINE_REPORT.md`。

## 边界

- 这是**刚体中心线运动学 + 刚性多边形效应**，不是滚子链接触、销轴间隙、张力、摩擦或动力学仿真。
- 链条路径是节圆弧，不是滚子中心真实多边形坐齿路径。
- 链轮齿形是示意轮廓，不是标准滚子链轮齿形。
- 不能用于链节强度、磨损、功率、寿命或许用张力结论。
