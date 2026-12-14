# SPATIAL_LAYOUT_GUIDE · 机械空间布局与安装位置规划

> 证据等级：**APPROXIMATION**（布局算法为第九阶段设计；尺寸来自注册参数的近似推导）
> 实现：`../reusable/layout_solver.py` · `layout_constraints.py` · `layout_validation.py`

## 1. 复用的第八阶段资产

| 复用项 | 路径 | 用途 |
|---|---|---|
| `Transform` / `quat_rotate` | `MechanicalSpatialAssembly01/reusable/assembly_structure/transform.py` | 局部↔世界变换概念；本阶段输出四元数方向 |
| `Node` / `AssemblyTree` | 同目录 `assembly_tree.py` | 任务 5 生成装配树 |
| `AABB` / `OBB` / `obb_sat_overlap` | `reusable/spatial_validation/collision_detection.py` | 布局粗筛 + 真 OBB SAT |
| `SpatialValidator` / `MotionSpatialValidator` | 同目录 `spatial_validator.py` | Blender 阶段逐帧检查 |

**不复制**碰撞检测框架，只调用。

## 2. 坐标与基准

米制；X 向右、Y 进深、Z 向上。XZ 为机构主动平面，Y 为层深。

| 基准 | 来源 | 说明 |
|---|---|---|
| `device_origin` | computed | 计算包络中心投影到机架底面 |
| `frame_mount` | project_parameter | 机架厚度默认 0.04 m，非行业定律 |
| `input_axis` / `output_axis` | computed | 取自链条首/末机构位置 |
| `worktable` / `workpiece` / `maintenance_zone` | undetermined | 需求数据不足，明确标未确定 |

每个 placement 强制带 `position_source ∈ {computed, user_specified, project_parameter, undetermined}`。
**手工世界坐标禁止标成 computed**。当前解析器不产生 `user_specified` 位置；未来补入时必须保留原值。

## 3. 自动布局算法（constraint_bbox_graph_layout_v1）

1. 把规划器链条转成显式装配图（`Connection`，含 `axis_relation`）。
2. BFS 分层：根为首个机构，层号 = 图深度。
3. 从注册参数推导每个机构的近似 footprint（如曲柄滑块 `4r·scale+0.10`）。
4. 沿 X 按 `累积 footprint + gap` 计算中心；Y 按层深居中；Z 取统一轴高 `frame_thickness + max(half_z)`。
5. 把包络居中到原点，Z 不平移（机构底面保持在 FRAME_TOP）。
6. 若计算包络超出用户空间限制，用更小 gap **重新求解**；仍超出则保留冲突，不改数据。
7. 运行轴线、安装面、维护空间、工件通道约束检查。
8. 输出 `layout_schema.json` 兼容结构 + 证据边界。

算法对 gap 参数敏感且可复现——测试用"改 gap 必改位置"证明位置是算出来的。

## 4. 冲突检测（7 类）

| 类型 | 检查 |
|---|---|
| 零件空间重叠 | AABB 粗筛 → 真 OBB SAT 确认；OBB 分离可驳回 AABB 假阳性 |
| 工作空间重叠 | 静态包络 AABB；重叠只报"需逐帧检查" |
| 运动范围冲突 | 由 workspace 包络粗筛；连续碰撞未覆盖 |
| 轴线无法连接 | `coaxial` 要求 Z 高度一致；`parallel` 要求方向一致 |
| 安装面不匹配 | 安装基准必须属于 FRAME_TOP / FRAME_SIDE / WORKTABLE |
| 维护空间不足 | 边界余量 < 配置值，severity=warning |
| 工件进出受阻 | +X 工作台通道与机构 footprint 相交，severity=warning |

`severity=blocking` 触发 `verdict=FAIL`；warning 不改变 verdict 但必须保留。

## 5. 必须保留的已知限制

- AABB 粗筛不是真实碰撞检测；OBB 只对盒体精确。
- 运动碰撞是**离散采样**，不是连续碰撞检测。
- 实体包含存在非凸网格近似边界，可能 `unknown`。
- 间隙检测是采样估计。
- footprint 尺寸是注册参数近似，不是真实网格包络。
- 几何可行 ≠ 动力学/工程可行。

## 6. 验证

`../validation/layout_test_results.json`：10 案例 / 234 检查 / 234 PASS。
含确定性、位置来源、7 个基准、gap 参数敏感性、第八阶段限制保留、空间限制传参。
