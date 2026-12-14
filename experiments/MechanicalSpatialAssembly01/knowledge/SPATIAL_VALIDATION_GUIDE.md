# 空间干涉与碰撞检查指南

> 第八阶段 · `MECH-ASP-K4` · 补充修正版
> 代码：`reusable/spatial_validation/`。证据：`validation/collision_test_results.json`（原 6/6 + 新增 9/9 PASS）。

## 0. 最重要的规则

**包围盒相交 ≠ 真实几何碰撞。** 所有结果保留分级字段，粗筛命中只能写 `candidate_only`。

| 级别 | 方法 | 能否作为碰撞结论 |
|---|---|---|
| broad | AABB / Bounding Sphere | 否；仅用于排除"不可能碰撞" |
| narrow | 真实 OBB + SAT（15 轴） | 否；OBB 是局部包围盒的旋转盒，不是真实网格 |
| exact | 三角面相交（SAT 13 轴） | 是；表面级结论 |
| exact | 封闭流形点在体判定（3 射线多数投票） | 是；实体包含 / 体积重叠 |

`verdict`：`collision`（表面相交 / 实体包含 / 部分体积重叠）、`candidate_only`、`safe`、`unknown`、`clearance_warning`。
`collision_type` 明确区分 `surface_intersection`、`partial_volume_overlap`、`solid_containment_a_in_b`、`solid_containment_b_in_a`。

## 1. 四类检查

| 类型 | 定义 | 实现 |
|---|---|---|
| A 静态干涉 | 某一固定姿态的几何重叠 | `SpatialValidator.check_pair()` |
| B 运动干涉 | 运动区间逐帧检查 | `MotionSpatialValidator` / 场景逐帧脚本 |
| C 安全间隙 | 两零件采样最小距离 < 阈值 | `mesh_clearance()` |
| D 包围盒 vs 精确 | 记录粗筛与精确差异 | `PairResult` 同时给出 AABB / OBB / surface / containment |

## 2. 真实 OBB 构造（补充修正重点）

旧实现把**世界 AABB** 当作 OBB 输入，旋转信息被抹掉。修正后：

1. `Mesh.from_local(local_vertices, triangles, transform)` 同时保存局部顶点、局部 AABB 与真实世界变换。
2. `Mesh.obb()` → `OBB.from_local_aabb(local_aabb, transform)`：
   - 中心：`transform.apply(local_center)`；
   - 三个轴：`quat_rotate(transform.quaternion, local_axis)`，保留物体真实旋转方向；
   - 半尺寸：局部包围盒半尺寸，不被世界 AABB 替代。
3. `obb_sat_overlap()` 使用上述真实轴做 15 轴 SAT。
4. `apply_transform(inverse)` 可把 OBB 转回局部系，用于往返验证（T15）。

Blender 场景通过 `BlenderWorldTransform` 适配器把 `obj.matrix_world` 转成 `quaternion + apply()`；不是从世界顶点反推 AABB。

**禁止**：把世界 AABB 传入 `from_local_aabb()`；那会静默退化成旧缺陷。

## 3. 实体包含与开放网格（补充修正重点）

1. `mesh_topology()` 按三角形共享索引统计边：每条边恰好 2 次且无退化面 → `closed`；存在 1 次边 → `open`；>2 次或退化面 → `nonmanifold`。
2. `point_in_closed_mesh()` 用三条非退化射线做奇偶判定：同 t 的多次命中只计一次（穿过棱/顶点不会翻转奇偶）；点在表面计入闭合实体内部。
3. `point_in_solid_multi()` 三射线多数投票；不足 2 票一致 → `None`。
4. `analyze_containment()`：顶点采样（上限 128，超过标 `checked_sampled`）判断实体包含与部分体积重叠。
5. 规则：
   - 两封闭实体表面不相交但一方顶点全部在另一方内部 → `collision`，`solid_containment_*`（T7）。
   - 表面相交且双方都有顶点进入对方 → `partial_volume_overlap`（T8）。
   - 表面相交但无内部顶点 → `surface_intersection`（T9）。
   - 开放/非流形网格 → `containment.status = unknown_open_mesh / unknown_nonmanifold`，`verdict = unknown`，**绝不报 SAFE**（T10）。
   - OBB 分离可排除 AABB 假阳性 → `safe` + `safe_by_obb=true`（T12）。

范围：只做**几何闭壳判定**，不做体积积分、穿透深度、接触力或布尔运算。非凸实体依赖顶点采样，结果标 `APPROXIMATION`。

## 4. 测试矩阵

原测试（T1–T6）与补充测试（T7–T15）分两组统计：

| ID | 场景 | 期望 / 实测 |
|---|---|---|
| T1 | 完全分离 | safe |
| T2 | 轻微相交 | 表面碰撞 |
| T3 | 完全包含 | `solid_containment_b_in_a`（已修正） |
| T4 | 平行斜杆 AABB 假阳性 | candidate_only |
| T5 | 运动某一帧碰撞 | 第 4–6 帧命中 |
| T6 | 全区间安全间隙 | 0 碰撞 / 0 警告 |
| T7 | 小实体完全在大实体内 | 实体干涉，表面不相交 |
| T8 | 两封闭实体部分体积重叠 | `partial_volume_overlap` |
| T9 | 两封闭实体表面相交 | `surface_intersection` |
| T10 | 开放网格 | `unknown_open_mesh` + `unknown` |
| T11 | 分离的封闭实体 | safe |
| T12 | 旋转 OBB 分离、AABB 重叠 | `safe_by_obb` 排除假阳性 |
| T13 | 两个旋转 OBB 相交 | obb=true + 表面碰撞 |
| T14 | OBB 相交、真实网格不相交 | candidate_only（不得升级） |
| T15 | 旋转往返 | OBB 中心/轴正确 |

实测：原 6/6 PASS；新增 9/9 PASS。

## 5. 与 Blender BVH 的关系

本模块是独立几何检查器，输入顶点/三角面，不依赖 Blender。`mathutils.bvhtree.BVHTree` 可加速但口径必须一致：粗筛≠碰撞。本阶段未实现 BVH 版本（GAP）。

## 6. 限制（必须随结果声明）

- **运动碰撞是离散帧采样**，不是连续扫掠体检测；高速穿越可能漏检（GAP）。
- 间隙是顶点到三角面采样，非连续精确最短距离（APPROXIMATION）。
- 三角面 SAT 是表面级判定；实体包含依赖闭合流形假设与顶点采样。
- 自交网格、非索引共享焊接网格、退化面返回 UNKNOWN 或降级，不冒充精确结论。
- 不做体积穿透深度、接触力、摩擦、弹性变形与动力学。

## 7. 检索词

静态干涉 / static interference · 运动碰撞 / motion collision · 安全间隙 / clearance · AABB · 真实 OBB / oriented bounding box · SAT · BVH · 三角网格相交 · 实体包含 / point-in-solid · 封闭流形 / closed manifold · 开放网格 / open mesh · 粗筛 / 精确检测 · 离散采样 / swept volume。
