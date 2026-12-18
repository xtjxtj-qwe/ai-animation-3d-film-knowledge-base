# BLENDER_VALIDATION — Blender 导入验证（环节A：模板，待阶段B GLB 后执行）

## 当前状态：NOT_TESTED

环节A 未运行 Blender，无导入证据。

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

验证脚本 item 9 要求 `blender_version` 以 `4.5.10` 开头且 `glb_path` 非空才判 PASS。无真实执行记录则保持 NOT_TESTED，不得编造日志。
