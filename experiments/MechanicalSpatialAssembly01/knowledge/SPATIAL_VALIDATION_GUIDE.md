# 空间干涉与碰撞检查指南

> 第八阶段 · `MECH-ASP-K4`
> 代码：`reusable/spatial_validation/`。测试证据：`validation/collision_test_results.json`（6/6 PASS）。

## 0. 最重要的规则（必须遵守）

**包围盒相交 ≠ 真实几何碰撞。粗筛命中只能叫 candidate，不能叫 collision。**

本模块把每次判定分成三级，结果里始终保留 `level`：

| 级别 | 方法 | 能否作为碰撞结论 |
|------|------|-----------------|
| broad 粗筛 | AABB / Bounding Sphere | 否（只能排除"不可能碰撞"） |
| narrow 窄筛 | OBB + SAT（15 轴） | 否（旋转盒仍非真实网格） |
| exact 精确 | 三角面相交（SAT 13 轴） | 是（针对给定网格表面） |

`verdict` 只有 `exact_collision=True` 才是 `collision`；粗筛命中但精确未命中是 `candidate_only`。

## 1. 四类检查

| 类型 | 定义 | 实现 |
|------|------|------|
| A 静态干涉 | 某一固定姿态下几何重叠 | `SpatialValidator.check_pair()` 单帧调用 |
| B 运动干涉 | 运动区间逐帧检查 | `MotionSpatialValidator.add_frame()` + `summary()` |
| C 安全间隙 | 两零件最小距离 < 阈值 | `mesh_clearance()`，报告 `below_threshold` |
| D 包围盒 vs 精确几何 | 记录粗筛与精确差异 | `PairResult` 同时给出 aabb/obb/exact 三个布尔量 |

## 2. 优先实现的四级（全部完成 VERIFIED）

1. AABB 快速筛查：`AABB.overlaps()` / `aabb_overlap()`。
2. OBB / SAT：`OBB.from_aabb_transform(transform)` + `obb_sat_overlap()`。
3. 精确网格：`Mesh` + `mesh_triangles_intersect()`（逐三角面，带 AABB 预筛）。
4. 最小间隙：`mesh_clearance()`（顶点—三角面双向采样）+ `AABB.distance()`（下界）。

## 3. 测试矩阵（全部实际运行）

| ID | 场景 | 期望 | 实测 |
|----|------|------|------|
| T1 | 两物体完全分离 | AABB 不命中、无碰撞 | PASS |
| T2 | 轻微相交（10 mm） | AABB 命中 + 精确碰撞 | PASS |
| T3 | 一物体完全包含另一物体 | AABB 命中；嵌套闭合壳不共享表面 → 精确未命中 | PASS |
| T4 | 两平行斜杆 AABB 相交但网格不相交 | `candidate_only`，不报碰撞 | PASS |
| T5 | 运动物体第 4–6 帧碰撞 | 精确碰撞帧 [4,5,6] | PASS |
| T6 | 全区间安全间隙（0.11 m > 阈值） | 0 碰撞、0 间隙警告 | PASS |

T3 的"包含不算碰撞"是刻意边界：闭合嵌套壳的表面不相交；若需体积包含判定，须另做点在体测试（GAP）。T4 是防"把 AABB 当碰撞"的核心回归用例。

## 4. 与 Blender BVH 的关系

- 本模块是**独立几何检查器**，输入是顶点/三角面列表，不依赖 Blender。
- 综合场景的网格从程序化几何导出；在 Blender 中可用 `mathutils.bvhtree.BVHTree` 做更快的精确查询，但结论口径必须与本模块一致（粗筛≠碰撞）。
- 本阶段未实现 BVH 加速版本（GAP）；精确检测采用三角形 SAT，规模小、可复现。

## 5. 限制（必须随结果声明）

- 间隙是**离散采样**（顶点到三角面），不是连续精确最短距离（APPROXIMATION）。
- 三角形 SAT 检测表面相交；体积包含、穿透深度、接触力、摩擦、动力学均不支持。
- 网格必须是闭合或明确定义的表面；自交/退化面未专门处理。
- 运动检查的帧率/采样密度决定能否捕捉高速穿越（tunneling）；帧间穿越需补采样（GAP）。

## 6. 检索词

静态干涉 / static interference · 运动碰撞 / motion collision · 安全间隙 / clearance · AABB · OBB · 包围盒 / bounding box · BVH · 三角网格相交 / triangle mesh intersection · 最近点距离 / closest point distance · 粗筛 / broad phase · 精确检测 / narrow/exact phase · 假阳性 / false positive。
