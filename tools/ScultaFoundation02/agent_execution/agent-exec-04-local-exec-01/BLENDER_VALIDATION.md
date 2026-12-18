# BLENDER_VALIDATION — 阶段 D Blender 4.5.10 真实导入

## 执行证据

| 项 | 值 |
|---|---|
| 命令 | `blender.exe --background --python scripts/import_blender.py -- evidence/blender/import_result.json` |
| Blender 版本 | **4.5.10 LTS**（build 2026-05-19，实测 `--version`）|
| 导入操作 | `bpy.ops.import_scene.gltf(filepath=<output/flange_model.glb>)` |
| 退出码 | 0 |
| 结构化结果 | `evidence/blender/import_result.json` |
| 运行日志 | `evidence/blender/run.log` |

## 结果

| 项 | 值 |
|---|---|
| 导入对象数 | 1（mesh `flange`）|
| 顶点 / 边 / 面 | 2304 / 4644 / 2328 |
| 材质 | `steel` |
| bbox（glTF 米） | [-0.05,-0.05,0] .. [0.05,0.05,0.012] m |
| bbox（mm 换算） | [100.0000015, 100.0000015, 12.0000001] mm |
| glTF 导入日志 | `glTF import finished in 0.01s`，`Blender create Mesh node flange` |

## 判定

**PASS** — Blender 4.5.10 真实导入本次用户生成的 GLB，几何对象与尺寸与 Sculta stdout 一致。
注意：Blender 导入 ≠ WebGL 渲染；本项只证明模型可被 Blender glTF importer 正确读取。
