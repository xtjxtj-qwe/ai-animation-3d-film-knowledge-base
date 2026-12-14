# PLANNING_CONFLICT_GUIDE · 规划冲突处理与方案迭代

> 证据等级：**DERIVED**（冲突分类与迭代策略为第九阶段设计）
> 实现：`../reusable/conflict_resolver.py` · `planning_iteration.py`

## 1. 状态分类（严格）

| 状态 | 含义 |
|---|---|
| FEASIBLE | 当前约束下可行，无警告 |
| FEASIBLE_WITH_WARNINGS | 可行但有已知警告（如空间限制未提供） |
| NEEDS_INPUT | 缺必要输入（目标行程、需求内部冲突） |
| INFEASIBLE | 当前约束下无可行方案（如资产缺失） |
| UNVERIFIED | 尚无足够验证证据 |

**禁止**为让任务"成功"把 `INFEASIBLE` 改为 `FEASIBLE`。

## 2. 冲突类别（9 种代码）

| 代码 | 类别 | 自动可解 |
|---|---|---|
| FUNCTION_AXIS_CONTENTION | 功能：两个机构独占输入轴 | 是（加联轴器/相位调度后重规划） |
| PARAMETER_INCOMPATIBLE | 参数：传动比/行程不兼容 | 是（换候选） |
| SPATIAL_OVERLAP | 空间：包络超限/维护空间不足 | 是（压缩 gap 重算；仍超限则保留） |
| AXIS_MISALIGNMENT | 空间：轴线不共轴 | 是（统一轴高） |
| MOUNTING_FACE_MISMATCH | 安装面不匹配 | 是（映射 FRAME_TOP） |
| MOTION_ENVELOPE_CONFLICT | 运动：工作空间重叠 | 是（增大层深后逐帧重验） |
| WORKPIECE_PATH_BLOCKED | 运动：工件通道受阻 | 是（抬高安装高度后重验） |
| ASSET_MISSING | 资产缺失 | **否**（必须向用户请求资产） |
| INSUFFICIENT_CONSTRAINTS | 约束不足 | **否**（必须向用户请求参数） |
| REQUIREMENT_CONFLICT | 需求内部冲突 | **否** |
| IO_KIND_MISMATCH | 端口轴族不匹配 | 是（换候选） |

## 3. 处理流程

```
检测（requirement + plan + layout + validation）
  → 分类（blocking / warning）
  → 可自动解：应用策略 → 重新布局/重验
  → 不可自动解：保留冲突 + 明确 status
  → 最多 3 轮；资产缺失立即停止
```

自动解只改**求解器配置**（gap、层深）或重选候选，不改需求、不伪造资产、不改写验证结论。
warning 级未解项（如未提供空间限制）允许 `FEASIBLE_WITH_WARNINGS`，但仍写入报告。

## 4. 关键保证

- `ASSET_MISSING` 永远 `auto_resolved=false`、`remaining=true`、`INFEASIBLE`。
- `workpiece_locating` 缺失时即使输出了夹紧方案，也只是**不完整方案**。
- 诊断来自哪里：`Conflict.source ∈ {requirement, planner, layout, validation}`。
- 迭代日志保留每轮配置、冲突、策略、状态，可回溯。

## 5. 验证

`../validation/conflict_test_results.json`：9 种冲突场景 / 52 检查 / 52 PASS。
包含"资产缺失不可升级"与真实迭代（REQ-002 → 可行；REQ-005 → INFEASIBLE）。
