# spatial_validation — 空间干涉与间隙检查模块

纯 Python（标准库），无 Blender 依赖。长度 m。
分级：AABB 粗筛 → **真实 OBB/SAT**（局部包围盒 + 世界旋转）→ 表面三角面相交 + 封闭流形实体包含。

| 文件 | 职责 |
|------|------|
| `collision_detection.py` | AABB / Sphere / OBB+SAT / Mesh（保留局部系）/ 三角面 SAT / 拓扑与点在体 / 最近点工具 |
| `clearance_check.py` | 最小间隙（AABB 下界 + 顶点—三角面采样） |
| `spatial_validator.py` | `SpatialValidator` 静态、`MotionSpatialValidator` 逐帧运动 |

## 最小调用

```python
from collision_detection import Mesh
from spatial_validator import SpatialValidator

# transform 需提供 .quaternion (xyzw) 与 .apply(p)，例如 assembly_structure.Transform
mesh_a = Mesh.from_local(local_verts, triangles, transform)
v = SpatialValidator(threshold_m=0.005)
r = v.check_pair("gearA", "gearB", mesh_a, mesh_b, frame=12)
assert r.verdict in ("safe", "candidate_only", "collision", "clearance_warning", "unknown")
assert r.exact_collision  # 表面相交或封闭实体包含
assert r.collision_type in (None, "surface_intersection", "partial_volume_overlap",
                            "solid_containment_a_in_b", "solid_containment_b_in_a")
```

## 铁律

- AABB 命中只是候选；真实 OBB 分离可排除假阳性（`safe_by_obb`），但 OBB 命中仍是候选。
- 完全包含的封闭实体必须判为干涉；开放/非流形网格返回 `unknown`，绝不报 `safe`。
- 运动检查是离散帧采样，不是连续扫掠体。
- 间隙是采样值；穿透深度/接触力/动力学不支持。

## 复现

```bash
python ../../validation/run_collision_tests.py
# 原 6: PASS 6 / FAIL 0；新增 9: PASS 9 / FAIL 0
# 产物：validation/collision_test_results.json（两组独立统计）
```
