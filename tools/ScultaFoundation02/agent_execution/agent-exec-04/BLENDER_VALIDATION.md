# BLENDER_VALIDATION — Blender 导入验证（环节A：模板，待阶段B GLB 后执行）

## 当前状态：NOT_TESTED（阶段C 确认，无 GLB 可导入）

真实 Agent 未生成 GLB（Sculta CLI 被工具权限拒绝，见 `permission_blocker.txt` 与 SCULTA-GAP-050），因此未运行 Blender 4.5.10 导入。无导入证据，不伪造日志。待 GLB 产出后按下方方式执行。

## 阶段C 执行方式（Blender 4.5.10 LTS）

```powershell
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' -b --python-expr "<import GLB, inspect, write evidence/blender/import_result.json>" 2>&1 | Tee-Object evidence/blender/import.log
```

## 检查项

- 实际导入本次 Agent 生成的 GLB（`evidence/agent/flange_model.glb`）。
- 模型完整性、对象数量。
- 包围盒尺寸（应匹配 100 × 100 × 12 mm 量级，含孔与倒角）。
- 网格拓扑（顶点/面数、non-manifold、边界边）。
- 保存原始运行日志 `evidence/blender/import.log`。

## 证据格式（`evidence/blender/import_result.json`）

```
blender_version: "4.5.10 LTS"
glb_path: "evidence/agent/flange_model.glb"
object_count: <int>
mesh_stats: { vertices, faces, non_manifold_edges, boundary_edges }
bbox_mm: [x, y, z]
```

验证脚本（FIX-03 item 11）要求：真实运行记录 `evidence/blender/import.log` 存在、`blender_version` 以 `4.5.10` 开头、`glb_path` 指向本次 GLB、`exit_code === 0`、`object_count` 为数字、`mesh_stats` 与 `bbox_mm` 齐全，才判 PASS。不得仅凭手工填写一个 JSON 布尔值判定通过；无真实执行记录保持 NOT_TESTED，不得编造日志。
