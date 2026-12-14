# spatial_validation — 空间干涉与间隙检查模块

纯 Python（标准库），无 Blender 依赖。长度 m。分级：AABB 粗筛 → OBB/SAT → 三角面精确。

| 文件 | 职责 |
|------|------|
| `collision_detection.py` | AABB / Sphere / OBB+SAT / Mesh / 三角面 SAT / 最近点工具 |
| `clearance_check.py` | 最小间隙（AABB 下界 + 顶点—三角面采样） |
| `spatial_validator.py` | `SpatialValidator` 静态、`MotionSpatialValidator` 逐帧运动 |

## 最小调用

```python
from collision_detection import Mesh
from spatial_validator import SpatialValidator

v = SpatialValidator(threshold_m=0.005)
r = v.check_pair("gearA", "gearB", mesh_a, mesh_b, frame=12)
assert r.verdict in ("safe", "candidate_only", "collision", "clearance_warning")
assert r.exact_collision  # 只有它为 True 才是真实网格碰撞
```

## 铁律

- AABB/OBB 命中 = candidate，**不是** collision。
- 结果始终带 `level` 与三级布尔量；不要向上包装。
- 间隙是采样值；包含/穿透深度/动力学不支持。

## 复现

```bash
python ../../validation/run_collision_tests.py   # TOTAL 6: PASS 6 / FAIL 0
# 产物：validation/collision_test_results.json
```
