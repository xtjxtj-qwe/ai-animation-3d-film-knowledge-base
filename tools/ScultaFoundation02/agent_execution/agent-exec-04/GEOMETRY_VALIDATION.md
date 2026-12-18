# GEOMETRY_VALIDATION — 几何检查口径（环节A：模板，待阶段B GLB 后填真实值）

## 当前状态：NOT_TESTED（阶段C 确认，无 GLB）

真实 Agent 会话（01a286a2）独立写出 `flange_model.sculta`（规格描述正确），但 Sculta CLI 被 Agent 工具权限层拒绝，未导出 GLB（`find` 确认任务目录无任何 .glb）。因此无任何几何实测数值——未用参考脚本、旧模型或估算替代。阻塞详情见 `evidence/agent/permission_blocker.txt`（可提交证据，逐字复制自未跟踪原件 permission_blocker.log）与 `GAP_REGISTER.md`（SCULTA-GAP-050）。待允许 Agent 调用 Sculta 后补验。

## 目标规格（mm）

| 项 | 规格 | 容差 |
|---|---|---|
| 外径 | 100 | ±0.5 |
| 厚度 | 12 | ±0.5 |
| 中心贯穿孔 | Ø30 | ±0.5 |
| 螺栓孔 | 6 × Ø10 | 数量精确，孔径 ±0.5 |
| 分布圆 PCD | 72 | ±0.5 |
| 孔间角度 | 60° 等角均布 | ±1° |
| 倒角 | 1 × 45° | 记录实际处理边集合 |

## 必检项（需数值证据，不能只看截图）

- 外径、厚度、中心孔直径
- 六个螺栓孔直径、PCD、角度与对称性
- 倒角尺寸与实际处理边集合
- 连通体数量（预期 1）
- 边界边数量（预期 0）
- 非流形边数量（预期 0）
- 退化面数量（预期 0）
- 自相交情况
- 体积（> 0）
- 水密性 / 封闭实体（watertight = true）

## 阶段C 填写方式

把真实数值写入 `evidence/geometry/geometry_metrics.json`，字段名对应验证脚本 item 8：

```
outer_diameter_mm, thickness_mm, center_hole_diameter_mm,
bolt_hole_count, bolt_hole_diameter_mm, pcd_mm, angular_spacing_deg,
watertight, non_manifold_edges, boundary_edges, degenerate_faces,
connected_components, volume_mm3, chamfer_edges
```

验证脚本（FIX-03 item 10）按上表逐项判定 PASS/FAIL，并强制检查全部 15 个必需字段（含 `self_intersections` 与 `chamfer_edges`）；任一必需字段缺失或不符规格即 FAIL，不得放宽阈值过检。倒角若 Sculta 无法可靠完成，`chamfer_edges` 须如实记录实际处理的边集合证据（或明确标记无法完成），不得用外观假象冒充。GLB 结构本身由 item 9 按文件头/版本/声明长度/JSON+BIN Chunk 边界校验，不是只看魔数。
