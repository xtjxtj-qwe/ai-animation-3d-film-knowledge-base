# TASK-SCULTA-02 引擎对比与可复用任务选择知识

- 生成日期：2026-12-18
- 证据基础：第一阶段 `tools/ScultaFoundation01/`（只读） + 本轮 6 个冻结参考模型与 18 次引擎级参考运行 + 下游 Blender/three.js 解析。
- 证据分级：`[实测]` 本轮/第一阶段实际运行；`[文档]` 仅官方文档或 API 说明；`[未验证]` 尚未有本实验证据。**不把理论能力或官方声明写成已实测。**

## 1. 一句话结论

Sculta 0.4.7 适合**参数化硬表面几何、严格水密/拓扑门禁和快速几何导出**；Blender 4.5.10 LTS 适合**完整 3D 场景、复杂曲面/雕刻、骨骼动画、灯光摄影机、材质节点与渲染**。Sculta **不是** Blender 的全面替代品；是否节省 Agent Token 本轮无真实数据（0/36 Agent 运行，`UNAVAILABLE`），不得作结论。

## 2. 能力边界对比（摘要，完整见第一阶段 `CAPABILITY_MATRIX.md`）

| 能力 | Sculta 0.4.7 | Blender 4.5.10 Python | 本轮证据 |
|---|---|---|---|
| 参数化硬表面图元/尺寸 | 原生支持（`box/cyl/gear/extrude2d/...`） | 原生支持（bpy 图元/from_pydata） | `[实测]` 3 对象两引擎均生成通过 |
| 布尔运算 | 原生支持（严格模式，失败自动回滚） | 原生布尔修改器 EXACT | `[实测]` 法兰孔、轴合并、轴承座多布尔均通过 |
| 倒角 | 原生 `bevel`，选择器受限、紧邻边有折叠风险 | bmesh/Bevel 修改器，可精确选边 | `[实测]` 法兰外缘/底座竖棱 1 mm 倒角通过；第一阶段 L 支架 bevel 边界失败仍保留 |
| 壳体/薄壁 | 原生 `shell`/`solidify` | 原生修改器/手工 | `[文档/第一阶段部分实测]` 本阶段对象未使用壳体 |
| 螺纹 | 原生 `thread` | 无单 API，可用阵列/曲线/脚本近似 | `[文档]` 本轮未测正式对象 |
| 阵列/重复结构 | 原生 `array/radial` + 列表批量 `cut(at=[])` | 列表循环/Array 修改器 | `[实测]` 6 螺栓孔、30 齿齿轮重复结构通过 |
| 真实齿形 | 原生渐开线 `gear` | 需脚本生成轮廓（本轮用渐开线方程自建） | `[实测]` 两引擎 30 齿、齿顶/齿根/模数检查通过，齿廓体积差约 0.97% |
| 复杂曲面 | 部分（放样/扫掠/细分，非 NURBS 精修） | 原生强项（曲线/NURBS/雕刻/修改器） | `[未验证]` 本轮未做复杂自由曲面 |
| 拓扑检查 | 原生严格不变量（WT/NM/B/退化/genus/lint） | 需 bmesh 自检（本实验提供验证脚本） | `[实测]` 两引擎 116/116 检查通过 |
| 材质/贴图 | 简单 PBR 参数 `mat()`；无复杂节点贴图验证 | 原生节点材质/UV/贴图/渲染 | `[实测]` 简单 Principled 材质导出；颜色编码差异见 §6 |
| 骨骼/绑定/动画 | 不支持 | 原生支持 | `[文档/第一阶段探针]` 本轮未测试动画对象 |
| 灯光/摄影机/渲染 | 无场景灯光/相机对象；仅 CPU 预览 PNG/SVG | 完整支持 | `[第一阶段实测]` Blender API 存在；本轮未做渲染 |
| 导出 | GLB/STEP/STL/OBJ/3MF/PNG/SVG | GLB/STL/OBJ 等，无原生 STEP | `[实测]` Sculta 导出 STEP/STL/GLB 非空；Blender 导出 GLB/STL，18 次参考运行均成功 |
| Agent 自动化 | CLI/WASM 轻量、单次 eval 批量操作；无 native `inspect` | 需写较长 Python 脚本、启动 Blender 进程 | `[实测]` 冻结参考脚本；**Token 优势未验证** |

## 3. 参考运行实测对比（引擎级，不是 Agent Token 基准）

### 3.1 几何质量与输出规模

| 对象 | Sculta 检查/拓扑 | Blender 检查/拓扑 | Sculta GLB 三角数 / 字节 | Blender GLB 三角数 / 字节 |
|---|---|---|---|---:|
| flange | 17/17；水密 0 异常；vol 79782.927（-0.0196% vs 解析） | 17/17；水密 0 异常；vol 79749.432（-0.0615%） | 2584 / 78,220 B | 3114 / 192,552 B |
| gearshaft | 23/23；3 部件水密；齿数 30；vol(gear) 29520.274 | 23/23；3 部件水密；齿数 30；vol(gear) 29806.892 | 3996 / 128,632 B | 5152 / 225,252 B |
| bearing_housing | 18/18；水密 0 异常；vol 118356.523 | 18/18；水密 0 异常；vol 118356.526 | 1730 / 51,664 B | 1664 / 88,816 B |

### 3.2 引擎运行墙钟时间（3 次参考重复，ms；不含 Agent 思考/写代码/修复）

| 对象 | Sculta 均值 / 中位数 | Blender 均值 / 中位数 | Sculta/Blender 均值比 |
|---|---:|---:|---:|
| flange | 676.33 / 664.45 | 3963.50 / 3974.72 | 0.171 |
| gearshaft | 637.88 / 621.77 | 3038.10 / 3030.27 | 0.210 |
| bearing_housing | 522.24 / 524.98 | 3823.21 / 3737.14 | 0.137 |

- 仅证明“参考脚本已存在时”Sculta WASM CLI 进程墙钟更快；**不能外推为 Agent 总耗时或 Token 更低**。
- Token 对照结果：**无数据（0/36 Agent 运行，全部 UNAVAILABLE）**；冷启动与 Skill 预装是否有差异本轮无法回答。

## 4. 可复用任务选择规则

1. **优先 Sculta** `[实测/规则]`：纯参数化机械零件、建筑/桥梁标准构件、规则孔阵列/法兰/板/轴/套筒/支架/简单壳体、齿轮/螺纹/放样/扫掠初模；要求严格水密/非流形/边界/退化/体积门禁；需要快速几何导出给下游；Agent 运行环境偏轻量、需要确定性 CLI。
2. **优先 Blender Python** `[实测/规则]`：需要骨骼绑定、动画关键帧、灯光/摄影机、材质节点/贴图、复杂自由曲面/雕刻、场景装配与渲染成片；需要 Blender 原生对象层级/修改器栈；或者后续动画/影视工作流是主要目标。
3. **Sculta + Blender 混合** `[实测/规则]`：Sculta 生成/校验参数化硬表面零件（GLB/STEP/STL）→ Blender 导入做场景级装配、材质、动画、灯光与渲染。交接时注意：① GLB 单位是米（mm→m）；② 多部件 GLB 的 Sculta 节点原点全为 0（顶点烘焙世界坐标），Blender 部件保留对象原点；需要 pivot 时在 Blender 重新设原点或按对象包围盒定位；③ 导入后拓扑检查前焊接 `1e-6 m`；④ 材质颜色需按视觉校准；⑤ STEP 未经 CAD 内核回读前不用于工程级交换。
4. **暂不应交给 Sculta 单独完成**：角色/有机雕刻、NURBS/复杂艺术曲面精修、骨骼/蒙皮/动画、灯光/相机/成片渲染、需要高精度 STEP 工程认证的交付。
5. **Token 决策规则**：在拿到 36 次真实 Agent usage 前，不对“Sculta 会降低 Token”作承诺；当前仅可按引擎运行速度/几何确定性/能力边界选型。

## 5. 不同几何操作的成功率与风险（本轮冻结参考实现观察）

| 操作 | 本轮结果 | 主要风险 / 建议 |
|---|---|---|
| 圆柱孔阵列（法兰 6×Ø10） | 两引擎成功；6 孔直径 10.000、角度误差 0.0001° | Sculta 多孔用 `cut(tool, at=[...])` 一次批量；Blender 逐孔布尔或合并刀具较慢但稳健 |
| 外缘倒角 1 mm（法兰） | 两引擎成功；探针 z=5.5 半径约 49.5 | Sculta `bevel` 选择器容易选到紧邻边导致折叠（第一阶段 L 支架反例）；Blender 需按坐标谓词选边 |
| 阶梯轴（回转体） | 两引擎成功；半径/位置全部通过 | Sculta 用圆柱 add 合并；Blender 用闭合环 `from_pydata` 最稳；避免零厚度共面 |
| 渐开线齿轮（30 齿） | 两引擎成功；30 齿/齿顶 32/齿根≈27.5 | Sculta `gear()` 直接可用；Blender 需自己生成齿廓，需避免重复顶点/零面积面（本轮修复后才通过）；齿廓离散方式不同导致体积差约 0.97% |
| 多部件装配（3 部件） | 两引擎成功；GLB 3 节点对象 | Sculta 必须 `--scene`，辅助体 `_` 前缀；Blender 不要 join 目标部件；Sculta 节点 origin 烘焙到世界坐标 |
| 复杂布尔（轴承座：底座+支撑+凸台+2 筋+1 大孔+4 小孔） | 两引擎成功；水密/单一连通；volume 一致到 0.003 mm³ | 布尔顺序与重叠量需设计（底座/凸台搭接 1 mm，筋与底座/主体重叠）；Sculta 严格模式失败会自动回滚；Blender 布尔工具需先应用变换 |
| 壳体/螺纹/扫掠/复杂曲面 | 本轮未作为正式对象执行 | 只能依据阶段一能力矩阵/文档；需下一阶段专门验证，不写成已实测 |
| 自相交/退化面检测 | 两引擎验证脚本均能检出（Blender 几何脚本） | 必须三角化后 BVH 非相邻相交检测；不要把 glTF 拆顶点造成的边界误判为破面 |

## 6. 导出到 Blender / Three.js 注意事项（可复用）

### Sculta → Blender
- `units("mm")` 后 GLB 以**米**导出；Blender 导入后 40 mm 显示 0.04 m（本轮 100 mm→0.1 m）`[实测]`。
- 多部件必须 `--scene` 或 MCP `scene:true`；否则只导出最后部件并可能警告 `[实测/第一阶段]`。
- GLB mesh 节点 origin 为 (0,0,0)（顶点烘焙世界位置）；Blender 若需独立 pivot，按对象 bounding box/几何中心重设 origin `[实测]`。
- 导入 GLB 后 glTF 按法线拆分顶点导致 bmesh 边界边 >0；用 `remove_doubles(dist=1e-6)` 后再做拓扑判定 `[实测]`。
- 本实验 Sculta `mat("steel", color=(0.55,0.68,0.85), metallic=0.9, roughness=0.25)` 导出后 three 显示 `#8cadd9`；同参数 Blender 显示 `#c4d7ed`。颜色需下游视觉校准 `[实测]`。
- Sculta 导出的 STEP 未做 OCCT/FreeCAD 回读，不能称为工程级 CAD 已验证 `[未验证]`。

### Sculta → Three.js
- GLTFLoader.parse 可直接读取单部件和多部件 GLB（本实验 6/6 成功，r160，Node 环境）`[实测]`。
- 世界尺寸以米计；glTF 为 Y-up，与 Blender/Sculta 的 Z-up 轴映射：`three.size = [Blender X, Blender Z, Blender Y]`（本实验 housing Blender 100×60×65 → three 0.1×0.065×0.06）`[实测]`。
- 多部件 `mesh_count` 与名称正确（`gear/ring/shaft` vs `shaft/gear/ring` 顺序按遍历），但 Sculta 节点 world_position 均为 0；若动画需要部件自身 pivot/旋转轴，建议在 three 中按包围盒中心或网格顶点重设 pivot `[实测]`。
- 无动画/相机/灯光数据（`animations=0, cameras=0`）；本轮未做 WebGL 浏览器渲染，不得宣称渲染兼容通过 `[未验证]`。
- 材质金属度/粗糙度解析为 0.9/0.25；颜色差异如上。

### 多部件装配处理建议
- 每部件独立对象、名称稳定、位置明确；SCULTA 用 `_` 前缀隐藏辅助体（如 `_base`, `_boss`），最终仅保留目标部件名；Blender 不要 join 独立部件，删除所有 cutter 后再导出。
- 导出前检查：对象数量、名称、每个对象世界包围盒中心、部件间设计接触（同径配合）与无意外体积穿插。
- 同径配合（轴与齿轮孔、挡圈孔与轴颈）是设计接触面，不应被误报为穿插；应在任务验收标准中明确公差与接触关系。

## 7. 标准 Agent 提示模板（可直接复用）

### 7.1 Sculta 建模任务模板
```text
你正在使用 Sculta 0.4.7（WASM CLI，固定版本，禁止 latest）完成参数化硬表面建模任务。
必读：tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md（Skill Prepared 模式提供）。
任务规格：<粘贴 MODEL_SPECIFICATIONS.md 对应对象规格与公差>。
要求：
1. 写一份 .sculta 脚本（units("mm")，中间体 `_` 前缀，最终部件稳定命名）。
2. 运行 `node <phase1>/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs eval --strict --json --critique --scene --out model.glb --out model.step --out model.stl model.sculta`。
3. 严格检查 exit 0、WT ok、NM=0、B=0、退化面=0、components=1、体积/尺寸/genus 符合规格；多部件必须 --scene。
4. 最多 5 轮修复；超过则如实报告失败，不得手工改模型。
5. 导出后必须用 Blender 4.5.10 导入 GLB（焊接 1e-6 m）做拓扑/尺寸检查，并用 three.js r160 GLTFLoader.parse 解析检查；不要在未焊定时把边界边当破面，不要宣称未执行的 WebGL 渲染。
6. 输出全部命令、日志、检查 JSON 与最终验收报告。
```
### 7.2 Blender Python 建模任务模板
```text
你正在使用 Blender 4.5.10 LTS 无头 Python API（bpy/bmesh）完成参数化硬表面建模任务。
必读：tools/ScultaFoundation02/skills/BLENDER_AGENT_SKILL_DRAFT.md（Skill Prepared 模式提供）。
任务规格：<粘贴 MODEL_SPECIFICATIONS.md 对应对象规格与公差>。
要求：
1. 写 Blender Python 脚本（-b --factory-startup --python script.py -- --out-dir ... --prefix ...），从 mm 统一换算 m。
2. 每步建模脚本可重复；布尔后删除刀具；保持独立部件不 join；脚本内打印对象摘要。
3. 导出 GLB 与 STL；不得手工修改模型弥补脚本错误。
4. 最多 5 轮修复；超限如实报告失败。
5. 导出后必须用独立验证脚本/Blender 重导入（焊接 1e-6 m）检查拓扑、尺寸、体积、自相交，并用 three.js r160 GLTFLoader.parse 解析；不要宣称未执行的 WebGL 渲染。
6. 输出全部命令、日志、检查 JSON 与最终验收报告。
```

## 8. 结论：为什么现在还不能宣称“Sculta 优于 Blender Python”

- 几何/导出/下游：**6 个冻结参考模型全部通过**，两引擎几何质量均达到统一公差；Sculta 在固定参考脚本下引擎墙钟更快（均值约 0.14～0.21 倍），但这只是引擎时间。
- Token：**没有真实 36 次 Agent experiments 数据**，冷启动/预装 Skill 的 Token 成本、节省率均 `UNAVAILABLE`；因此不能用本轮结果断言 Sculta 更省 Token，也不能断言预装 Skill 显著降本。
- 任务选择：硬表面参数化零件/严格检查→优先 Sculta；动画/渲染/复杂曲面→Blender；生产级组合→Sculta 生成初模 + Blender 装配动画（按 §4 注意事项交接）。
- 进入正式知识库工具链/建立长期 Skill：**等待独立审核与后续真实 Agent 实验后再决定**，本阶段不宣布正式纳入。