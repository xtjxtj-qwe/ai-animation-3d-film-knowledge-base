# MechanicalScenePlanningLayout01 · 机械场景智能规划与空间布局

> 分支 `learning/mechanical-scene-planning-layout-01` · 基线 `bbdba1d` · 状态：实验验证（待 GPT 审核）
> 所有能力标记见 `knowledge/*.md`。核心结论：**需求→规划→布局→装配链路已打通；定位能力诚实缺失。**

## 1. 目录

| 路径 | 内容 |
|---|---|
| `knowledge/` | 5 份知识文档：需求模型、功能分解、机构规划、空间布局、冲突处理 |
| `schema/` | 3 个 JSON Schema：需求 / 机构能力 / 空间布局 |
| `reusable/` | 8 个可调用模块 + 4 个回归测试 + `examples/` |
| `scenes/` | 两个案例的**纯功能需求**与场景配置（无机构名/坐标） |
| `validation/` | 需求/规划/布局/冲突/回读/渲染证据 |
| `scripts/` | 案例构建、Blender 生成、Blender 回读 |
| `blend/` · `renders/` | Blender 场景与 6 s / 720p 样片、关键帧 |

## 2. 最小运行示例（无需 Blender）

```bash
python experiments/MechanicalScenePlanningLayout01/reusable/examples/minimal_example.py
```

```python
from requirement_parser import parse_requirement
from mechanism_planner import plan
from layout_solver import solve_layout

req = parse_requirement(
    "旋转输入，输出直线往复运动，目标行程 100mm，工作节拍 2 秒，空间 400×300×250mm",
    "DEMO")
p = plan(req)
layout = solve_layout(p, req)
print(p["status"], p["recommended"]["mechanisms"])
print(layout["computed_envelope"])
```

完整链路（含冲突迭代）：
```python
from planning_iteration import iterate
result = iterate(req)
print(result["final_status"], result["unresolved_conflicts"])
```

## 3. 模块接口

| 模块 | 入口 | 输入 → 输出 |
|---|---|---|
| `requirement_parser.py` | `parse_requirement(text, id)` / `parse_batch(cases)` | 自然语言 → 结构化需求（13 参数 + provenance + 5 分类桶） |
| `candidate_evaluation.py` | `evaluate_candidate(cap, req, wanted, weights)` | 能力视图 → 7 维启发式评分（权重可配） |
| `mechanism_planner.py` | `plan(req, weights, registry)` | 需求 → 推荐/备选/拒绝/UNMET/置信度 |
| `layout_constraints.py` | `estimate_footprint` / `check_*` | 注册参数 → footprint 与 7 类约束 |
| `layout_solver.py` | `solve_layout(plan, req, config)` | 机构链 → 位置/方向/基准/包络/冲突 |
| `layout_validation.py` | `validate_layout(layout)` | 布局 → AABB/OBB 粗筛 + 限制声明 |
| `conflict_resolver.py` | `detect_conflicts` / `resolve_conflict` / `classify_status` | 11 类冲突 → 策略与 5 状态 |
| `planning_iteration.py` | `iterate(req, max_iterations=3)` | 规划→布局→验证→迭代闭环 |

依赖：Python 3.11+ 标准库；Blender 4.5（仅场景/回读/渲染）；ffmpeg（仅 MP4 合成）。**无新增 npm/pip 依赖**。

## 4. 复用的既有资产

- `MechanicalSceneAutoAssembly01/reusable`：`load_registry` / `discover_assets` / `search_assets` / `assets_with_capability`（24 条注册资产）。
- `MechanicalSpatialAssembly01/reusable/assembly_structure`：`Transform` / `Node` / `AssemblyTree` / `AssemblySolver` / `Joint` / `datum`。
- `MechanicalSpatialAssembly01/reusable/spatial_validation`：`AABB` / `OBB` / `obb_sat_overlap` / `SpatialValidator`。
- `MechanicalSliderCrank01/scripts/slider_kinematics.py`：曲柄滑块闭环求解（案例 A 运动源）。
- `MechanicalSceneAutoAssembly01/scripts/build_scene.py`：`recipe_mesh` / `material`（Blender 网格配方）。

未复制机构公式、未新建检索框架、未新建装配树框架。

## 5. 测试

```bash
python .../reusable/test_requirement_parser.py     # 10 需求 / 61 检查
python .../reusable/test_mechanism_planner.py      # 10 案例 / 120 检查
python .../reusable/test_layout_solver.py          # 10 案例 / 234 检查
python .../reusable/test_conflict_resolver.py      # 9 冲突 / 52 检查
python .../scripts/build_planning_scene.py         # 两综合案例数据
```

Blender 验证：
```bash
blender -b --python .../scripts/build_blender_scene.py -- --case CASE_A --render
blender -b blend/CASE_A.blend --python .../scripts/readback_blender.py -- --case CASE_A --frames 144
```
回读要求：144 帧（>96）真实 `matrix_world`，位置误差 8.1e-9 m / 1.88e-8 m，角度误差 <1e-5°。

## 6. 失败案例与诚实边界

| 现象 | 根因 | 处理 |
|---|---|---|
| REQ-005 / CASE_B 无法完整规划 | 注册资产中 `workpiece_locating` = 0 候选 | 保留 `UNMET_REQUIREMENT`，`INFEASIBLE`，不把夹紧冒充定位 |
| 需求只有"设计一台设备" | 无功能/参数 | 13 参数全 UNKNOWN，`NEEDS_INPUT` |
| 停歇 ≥ 节拍、行程 > 包络 | 需求内部冲突 | 登记 CONFLICT，只报告不静默修正 |
| 凸轮固定升程 0.11 m 对 0.5 m 行程 | 资产参数不兼容 | 评分降至不兼容，改选丝杆/齿条 |
| 资产非可执行 / UNVERIFIED | 证据不足 | 拒绝进入候选，不升级等级 |
| 布局 AABB 重叠但 OBB 分离 | AABB 粗筛假阳性 | OBB SAT 驳回，记录 `safe_by_obb` |

**不得**：把手工坐标称自动布局、把评分当工程结论、把离散运动检查称连续碰撞、把运动学可行称动力学可行。

## 7. 调用指南（迁移到新项目）

1. 写纯功能需求文本（不写机构名/世界坐标）→ `parse_requirement`。
2. `iterate()` 得到最终 `plan` / `layout` / `validation`。
3. 若 `status != INFEASIBLE`，把 `plan["recommended"]["chain"]` 与 `layout["placements"]` 交给第八阶段装配模块；局部变换来自 `layout` 基准，世界位姿来自运动模块。
4. 把 UNMET 项原样上报用户，请求新增资产或补充参数；禁止伪造结果。
5. 新项目不得继承 TC-001 的 QC 参数；本阶段 QC 都是通用几何粗筛。
