# 拱桥建模方法：拱轴线、分段拱圈与拱上结构

## 1. 拱轴线生成

`src/core/arch_axis.js` 支持：

- `circle`：通过起拱点与拱顶的圆弧，参数半径 `R`；
- `parabola`：`z = f(1 − (2x/L)²)`；
- `catenary`：倒置悬链线 `z = f − a(cosh(x/a) − 1)`，`a` 由二分法满足端点 z=0。

输出样本数 = `arch_segments + 1`，首尾 x=±L/2、z=0，拱顶 x=0、z=f。`ARCH01` 逐点代入方程，误差阈值 1 mm；`ARCH02` 检查 f 与矢跨比；`variant_tests` 覆盖 A/P × 3 种拱轴 × 3 种矢跨比（0.12/0.20/0.28）。

## 2. 离散旋转拱段（避免 AABB 冒充曲面）

每个拱段由两端轴线点计算：

- 弦长 `L = hypot(Δx, Δz)`；
- 旋转角 `rotation_rad[1] = −atan2(Δz, Δx)`；
- 局部尺寸 `[L, 拱肋宽, 拱圈厚]`；
- bbox 由 8 个旋转后的角点求 min/max。

Blender 创建盒体后设置 `rotation_euler[1] = ry` 并应用旋转/缩放，检查世界包围盒与模型 bbox 一致（误差 ≤ 2 mm）。Three.js 设置 `mesh.rotation.y`；SVG 立面按旋转多边形绘制。这样拱圈由沿拱轴线排列的旋转分段组成，而不是用一个大矩形盒子冒充拱。

> 仍属离散分段近似，不是光滑曲面壳体或实体有限元；见 GAP-160。

## 3. 实腹式与空腹式生成

- 实腹式（A）：每片拱肋 N=16 段；沿跨径分 8 个切片生成 `spandrel_fill`，底标高取该切片内拱圈外缘最高点，顶标高对齐桥面板底；每个填充块 `support` 到两片对应拱段，桥面板 `support` 到填充块。
- 空腹式（P）：每片拱肋 N=20 段；按 8 个比例位置布置立柱，每根立柱由对应主拱圈段支承并支承桥面板；每对位置设置横向联系；两侧端部各设置一组 4 段小腹拱，首尾 springing 支承到相邻立柱。
- 检查：`ARCH03~07` 通用拱检查；`AS01~03` 实腹式；`P01~04` 空腹式。

## 4. 支承与关系网络

- 首尾拱段 → 左右桥台：`support / springing`（`ARCH04`）。
- 相邻拱段：`connect / joint`（`ARCH05`）。
- 桥台 → 基础：`support / fixed`；桥面板 → 桥台：`support / surface`（`ARCH06`）。
- 实腹填充 → 拱段：`support / surface`（`AS02`）。
- 空腹立柱 → 拱段：`support / surface`；桥面板 → 立柱：`support / surface`；横向联系 → 两片立柱：`connect / fixed`；腹拱首尾 → 立柱：`support / springing`。

## 5. 负向测试对应

- 删除拱脚 springing → `ARCH04` FAIL（NEG-13）。
- 修改拱轴样本 → `ARCH01` FAIL（NEG-14）。
- 实腹填充上移穿入桥面 → `AS02` FAIL（NEG-15）。
- 删除横向联系 → `P02` FAIL（NEG-16）。
- 删除桥面板对立柱的支承关系 → `P01` FAIL（NEG-17）。
- 删除腹拱 springing → `P03` FAIL（NEG-18）。
- 拱段退化为普通 box → `OV03`/`ARCH03` FAIL（NEG-22）。

## 6. 边界

只表达几何、构件组成与支承关系；不计算推力、轴力、弯矩、稳定、基础抗滑/抗倾覆、温度收缩或施工过程（GAP-157、GAP-158、GAP-160）。