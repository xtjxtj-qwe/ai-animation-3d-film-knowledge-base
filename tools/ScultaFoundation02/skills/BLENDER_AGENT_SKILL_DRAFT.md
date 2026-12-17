---
name: blender-python-agent-draft
description: 使用 Blender 4.5.10 LTS 无头 Python API（bpy/bmesh）进行参数化硬表面建模、布尔/倒角、网格检查、材质与 GLB/STL 导出的标准工作流草稿；用于 TASK-SCULTA-02 Skill Prepared 对照，未安装到任何生产 Agent。
version: sculta02-blender-skill-draft-v1
frozen_date: 2026-12-18
---

# Blender Python Agent Skill（TASK-SCULTA-02 冻结草稿，未安装）

> 适用版本：Blender 4.5.10 LTS，Windows x64，无头模式（`-b --factory-startup`）。
> 证据等级：`[实测]` 在本机 Blender 4.5.10 验证；`[文档]` 为 Blender API 常规能力；不含任何测试对象的专用建模脚本或尺寸方案。

## 1. 何时用 / 何时不用

**适合**：
- 需要完整 3D 场景能力：复杂曲面/雕刻、骨骼绑定、关键帧动画、灯光、摄影机、材质节点与渲染。
- 需要 Blender 原生对象层级、修改器、曲线、NURBS、网格编辑与 glTF/STL/OBJ 导出。
- 机械零件参数化脚本建模、装配体分对象导出，或需要后续进入动画制作流程。

**不适合**：
- 只需要快速、确定性的水密硬表面初模且要求极低启动时间：Blender 启动与 bmesh/布尔开销通常更高。
- 需要严格的 CAD 实体 STEP 导出（Blender 无原生 STEP 导出）。
- 用脚本强行修手工模型：所有几何必须由脚本可重复生成。

## 2. 固定调用方式

```powershell
# 固定路径与版本（不得混用其它 Blender 版本）
$blender = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'
& $blender -b --factory-startup --python script.py -- --out-dir out --prefix model
```

- 脚本参数通过 `sys.argv[sys.argv.index('--')+1:]` 解析。
- 每次运行在独立工作目录执行，输出唯一前缀，避免覆盖。
- 必须先 `bpy.ops.wm.read_factory_settings(use_empty=True)` 清空默认场景 `[实测]`。
- 不在脚本中依赖 UI/鼠标/键盘事件；所有操作通过 `bpy`/`bmesh` 完成。

## 3. 单位与坐标硬规则

1. Blender 内部与 glTF 导出以**米**为基准；机械尺寸从 mm 输入时统一乘 `0.001` 建模，避免下游 1000 倍缩放误差 `[实测]`。
2. Blender 内部 Z-up；glTF 导出器转 Y-up；GLTFLoader 读回后 Y-up 尺寸轴与 Blender 的 X/Z 对应 `[实测]`。
3. 单零件默认将几何中心或设计基准放在世界原点；装配体每个零件使用独立对象并设置正确对象原点/位置，导出 GLB 保留节点变换 `[实测]`。
4. 所有尺寸以脚本参数变量表达，不要硬编码魔法数到每个操作中。

## 4. 基础建模 API 速查

### 4.1 场景与对象

```python
import bpy, bmesh, math
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
obj = bpy.context.active_object
obj.name = 'part'
obj.scale = (sx, sy, sz)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
```

- 圆柱/圆锥：`primitive_cylinder_add(vertices=64, radius=r, depth=h, location=..., rotation=...)`（默认轴 Z；沿 X 旋转 `(0, pi/2, 0)`）`[实测]`。
- 自定义网格：`mesh.from_pydata(verts, [], faces)` + `mesh.update()`，适合旋转体、带真实齿形的轮廓等参数化几何 `[实测]`。
- 自定义网格生成后检查面绕序；闭合网格可用 `bmesh.ops.recalc_face_normals(bm, faces=bm.faces)` 统一法线 `[实测]`。

### 4.2 变换与修改器

- 布尔前统一 `transform_apply` 对象变换，避免局部/世界矩阵导致的切割偏移 `[实测]`。
- 布尔修改器：`mod = obj.modifiers.new(name, 'BOOLEAN'); mod.operation = 'UNION'|'DIFFERENCE'|'INTERSECT'; mod.solver='EXACT'; mod.object=tool`，随后 `bpy.ops.object.modifier_apply(modifier=mod.name)` `[实测]`。
- 布尔完成后删除临时工具对象，避免导出多余节点 `[实测]`。
- 倒角可用 Bevel 修改器，或对选定边执行 `bmesh.ops.bevel(bm, geom=edges, offset=..., offset_type='OFFSET', segments=1, affect='EDGES', clamp_overlap=True)` `[实测]`。
- 倒角顺序：先做布尔孔位/台阶，再对需要的外缘倒角；对窄边/相邻面减少宽度或避免该处倒角，防止夹挤折叠 `[实测]`。

## 5. 参数化几何建议

- 圆柱分段数 `vertices` 根据直径与精度需求选择（例如 64/96/128）；分段多边形会带来直径/体积的轻微弦高偏差，验证时区分“设计整数尺寸”和“顶点实测值” `[实测]`。
- 孔阵列/环形特征用列表循环计算位置，再逐个或合并布尔；每个孔刀具高度应大于板厚，确保贯穿 `[实测]`。
- 多部件装配：保持三个对象独立（不要 join），对象名稳定（`shaft`/`gear`/`ring` 之类），导出 GLB 时 `use_selection=True` 选择全部目标部件 `[实测]`。
- 回转体/阶梯轴可用闭合环序列 `(x, r)` 构建 `from_pydata` 网格，避免多次布尔合并的风险 `[实测]`。
- 真实齿形/复杂重复轮廓不要用简单圆柱替代；用参数方程生成 2D 轮廓并拉伸，或使用精确布尔/阵列。轮廓点应避免重复角度导致零面积面 `[实测]`。

## 6. 材质与导出

- 材质：`mat = bpy.data.materials.new(name); mat.use_nodes = True`，设置 `Principled BSDF` 的 `Base Color`、`Metallic`、`Roughness` `[实测]`。
- 所有目标对象赋予材质；同名不同参数会在 glTF 产生 `.001` 重命名，需避免 `[实测]`。
- 导出 GLB：

```python
bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB', use_selection=True, export_apply=True)
```

- 导出 STL（Blender 4.5）：`bpy.ops.wm.stl_export(filepath=stl_path, export_selected_objects=True, apply_modifiers=True)` `[实测]`。
- 导出前取消多余选择、隐藏/删除刀具，只选中最终部件。

## 7. 必须执行的自检门禁

每次脚本生成后必须验证（脚本内或独立验证脚本）：
1. 退出码 0，目标对象数量/名称正确，无多余 cutter/tool 对象。
2. 世界空间包围盒与关键尺寸（按米换算回 mm）在公差内；孔/轴/位置用射线探测或顶点统计验证。
3. bmesh 拓扑：`non_manifold_edges == 0`、`boundary_edges == 0`、退化面（面积接近 0）== 0、连通分量符合设计、体积 > 0。
4. 自相交/重叠面检查：可用三角化后的 `BVHTree.overlap`，排除共享顶点邻面后统计非相邻相交 `[实测]`。
5. 多部件装配：逐零件拓扑合格；检查对象位置、包围盒与配合关系（同径配合为设计接触，不是穿插）。
6. GLB 导出文件存在且非空；用 Blender 重新导入或 three.js `GLTFLoader.parse` 复核对象数/名称/尺寸/材质 `[实测]`。
7. 导入 GLB 后拓扑检查前先 `bmesh.ops.remove_doubles(dist=1e-6)`，因为 glTF 会按法线/材质拆分顶点 `[实测]`。

## 8. 常见错误与修复

| 错误/症状 | 原因 | 修复 |
|---|---|---|
| 布尔后对象为空或丢面 | 网格非闭合、法线不一致、工具与目标共面/太小 | 统一法线、加长刀具、避开零厚度共面；优先用闭合 `from_pydata` 网格直接构建孔/空腔 |
| 出现大量边界边 | glTF 法线拆分或对象开口 | 导入后 weld 1e-6；生成时确保每个面闭合连接 |
| 退化面/自相交 | 轮廓重复点、半径/角度重复或倒角过宽 | 去重角度/顶点、检查轮廓单调性、减小倒角宽度 |
| 尺寸小 1000 倍 | 直接以 mm 数值建模但导出器按米 | 统一 `MM=0.001` 转换 |
| 多部件导出丢部件 | 只选中一个对象或未选择全部 | 导出前遍历选中全部最终对象；`use_selection=True` |
| 多部件位置错乱 | 未应用变换或对象原点/位置混淆 | 建模后明确对象位置，导出前核对世界包围盒 |
| 倒角失败/几何折叠 | 相邻边过近、布尔交界复杂 | 减小 offset 或分段，选择限定边集，避免在薄交线倒角 |
| GLB 材质颜色偏移 | Blender 线性颜色与 glTF/显示 sRGB 管线差异 | 记录导出颜色因子，不把颜色数值差异当几何失败 |

## 8.1 常用 API 速查（Blender 4.5）

| 任务 | 常用 API | 说明 |
|---|---|---|
| 清空场景 | `bpy.ops.wm.read_factory_settings(use_empty=True)` | 无头脚本第一步 `[实测]` |
| 添加方块 | `bpy.ops.mesh.primitive_cube_add(size=1, location=...)` + `obj.scale` | 应用变换后尺寸为单位大小 `[实测]` |
| 添加圆柱 | `bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=..., rotation=...)` | 默认轴 Z；沿 X 用 `(0, pi/2, 0)` `[实测]` |
| 自定义网格 | `bpy.data.meshes.new(name)`; `mesh.from_pydata(verts, [], faces)` | 适合回转体/轮廓拉伸/参数方程齿形 `[实测]` |
| 布尔 | `modifiers.new(type='BOOLEAN')`; `operation="UNION"/"DIFFERENCE"/"INTERSECT"`; `solver='EXACT'` | 布尔前应用变换；布尔后删除刀具 `[实测]` |
| 修改器应用 | `bpy.ops.object.modifier_apply(modifier=mod.name)` | 确保激活对象正确 `[实测]` |
| bmesh 倒角 | `bmesh.ops.bevel(bm, geom=edges, offset=w, offset_type='OFFSET', segments=1, affect='EDGES', clamp_overlap=True)` | 只选目标边，防夹挤 `[实测]` |
| 顶点焊接 | `bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)` | 用于导入 GLB 的顶点拆分还原 `[实测]` |
| 法线统一 | `bmesh.ops.recalc_face_normals(bm, faces=bm.faces)` | 闭合网格向外 `[实测]` |
| 体积统计 | `bm.calc_volume(signed=True)` | 单位 m³，转 mm³ 乘 1e9 `[实测]` |
| 射线/最近点 | `mathutils.bvhtree.BVHTree.FromBMesh(bm)`; `ray_cast`; `find_nearest` | 尺寸/孔径/倒角无损探测 `[实测]` |
| 自相交检查 | 三角化后 `tree.overlap(tree)`，排除共享顶点邻面 | 只作非相邻三角形相交计数 `[实测]` |
| 材质 | `mat.use_nodes=True`; `Principled BSDF` 输入 | Base Color / Metallic / Roughness `[实测]` |
| GLB 导出 | `bpy.ops.export_scene.gltf(filepath=..., export_format='GLB', use_selection=True, export_apply=True)` | 导出选中对象 `[实测]` |
| STL 导出 | `bpy.ops.wm.stl_export(filepath=..., export_selected_objects=True, apply_modifiers=True)` | Blender 4.5 API `[实测]` |
| 多对象导出 | 导出前选中全部最终对象 | 每个对象应保留独立对象名与位置 `[实测]` |

## 8.2 脚本结构建议

1. `reset_scene()` 清场并创建材质。
2. 用参数变量定义全部设计尺寸（mm→m 转换在入口统一）。
3. 分别构造基础体；布尔/倒角/合并；删除所有临时刀具。
4. 赋予材质、统一法线；打印对象摘要（顶点/面/世界包围盒）。
5. 选中最终对象导出 GLB/STL；确保输出目录存在。
6. 另写独立验证脚本：重新导入 GLB，焊接顶点后统计拓扑、体积、尺寸与关键探测，输出 JSON 证据。

## 8.3 能力边界（相对 Sculta 类多边形建模器）

- Blender 额外原生支持（本轮未作为实验对象测试）：曲线/NURBS、修改器栈、粒子、骨骼/蒙皮、动画关键帧、约束、灯光、摄影机、节点材质、渲染引擎（EEVEE/Cycles）。
- Blender 不原生导出 STEP；STL 为三角网格；GLB 带节点层级与材质，但 glTF 会拆分顶点，重新导入做拓扑判断前必须焊接。
- Blender 4.5 无头脚本有固定启动开销（秒级），小零件单纯几何生成时启动/导出耗时通常高于轻量 WASM 引擎；复杂场景与动画能力则不可替代。

## 9. 已实测 / 未验证边界

- `[实测]`：Blender 4.5.10 无头脚本建模、EXACT 布尔、bmesh 倒角、材质节点、GLB/STL 导出、bmesh 拓扑与 BVH 射线检查、重新导入 GLB、three.js r160 GLTFLoader 解析。
- `[未验证]`：动画/骨骼/渲染在本轮 TASK-SCULTA-02 未作为实验对象；浏览器 WebGL 渲染未运行；STEP 导出 Blender 不支持。
- 来源：Blender 4.5.10 LTS 本地可执行文件与 Python API；TASK-SCULTA-02 证据目录。