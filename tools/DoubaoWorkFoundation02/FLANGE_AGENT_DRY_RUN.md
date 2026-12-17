# 独立 Agent 最小法兰建模干跑（TASK-DOUBAO-WORK-02）

## 1. 任务参数

| 参数 | 值 |
|---|---|
| 外径 OD | 100 mm |
| 厚度 | 12 mm |
| 中心孔 | Ø30 mm |
| 安装孔 | 6 × Ø10 mm |
| 分布圆 PCD | 72 mm |
| 角度间隔 | 60° 均布（0°、60°、120°、180°、240°、300°） |
| 倒角 | 1 mm（45° × 1 mm，应用在外圆、中心孔与六个安装孔端面边缘） |

## 2. 独立 Agent 执行

- 执行器：官方 CLI Agent（`@bytedance/doubao-cli@2.41.1`），通过 `run.cjs ... --output-format stream-json --permission-mode always_allow -p <prompt>` 启动；**未使用预制参考脚本替代 Agent**。
- 提示词文件：`evidence/agent/flange_agent_prompt.txt`（明确要求 Agent 自行编写建模脚本、调用本地 Sculta CLI 导出 GLB、不得伪造工具执行）。
- 模型参数：`--model person-deepseek-v4-1-flash-261017`（请求级；响应流未回显模型字段）。
- 工作区：`<TASK_ROOT>`（即 `tools/DoubaoWorkFoundation02/`，占位符为 **REDACTED_FOR_PRIVACY**）
- `session_id`：**`38461048130555138`**
- 开始 / 结束（UTC）：2026-12-17T19:35:04Z / 2026-12-17T19:37:29Z
- 耗时：144721 ms
- 退出码：**0**
- 流式输出：`evidence/agent/flange_agent.stream.jsonl`（94 行合法 JSONL；已路径脱敏；含 20 次工具调用事件）
- stderr：`evidence/agent/flange_agent.stderr.log`
- 原始输出语料中出现的工具调用包括：读取 Sculta 文档、自行写出 `flange_model.sculta`、调用本地 Sculta CLI 进行 `eval --scene --json --out ...glb ...sculta`、额外渲染预览图、回读检查 GLB 头部。
- Token usage：**D 类 UNAVAILABLE**（流中无 usage/token 字段，未估算）。

## 3. Agent 生成物与 Sculta CLI 实际执行

- Agent 编写的源文件：`evidence/agent/flange_model.sculta`（1815 B）
- Agent 调用本地 Sculta CLI 的实际命令（仓库相对）：

```powershell
node ..\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs eval `
  --scene --json --out .local\agent-work\flange_run\flange_model.glb `
  .local\agent-work\flange_run\flange_model.sculta
```

- Sculta CLI 退出码：**0**；stderr 为空（`evidence/agent/sculta_eval.stderr.txt`，0 B）
- 原始输出：`evidence/agent/sculta_eval.stdout.json`（2654 B）
- 导出模型：`evidence/agent/flange_model.glb`（127916 B）
- 预览渲染：`evidence/agent/flange_preview.png`（69464 B，由 Agent 通过 Sculta 渲染生成，未修改几何）

### 3.1 Sculta 几何与特征检查结果

| 检查项 | 实测值 |
|---|---|
| `ok` / `boolean_approximate` | `true` / `false`（非近似布尔） |
| `warnings` | `[]` |
| 顶点 / 边 / 面 / 三角面 | 2112 / 5820 / 3696 / 4248 |
| `watertight` / `consistent_winding` | `true` / `true` |
| `non_manifold_edges` / `non_manifold_verts` | `0` / `0` |
| `boundary_edges` / `degenerate_faces` / `nan_verts` | `0` / `0` / `0` |
| `components` / `genus` | `1` / `7`（中心孔 1 + 安装孔 6） |
| 包围盒尺寸 `size` | `[100, 100, 12] mm`（min `[-50,-50,0]`，max `[50,50,12]`） |
| 体积 / 表面积 | `79478.856132 mm³` / `19825.428258 mm²` |
| 中心孔 | `bore r=15.000 d=30.000 h=10.000 center=[0,0,6]` |
| 六个安装孔 | 6 个 `bore r=5.000 d=10.000 h=10.000`，圆心 `[-36,0,6]`、`[-18,-31.177,6]`、`[-18,31.177,6]`、`[18,-31.177,6]`、`[18,31.177,6]`、`[36,0,6]`（PCD 半径 36 mm，按 60° 均布） |
| 外圆 | `boss r=50.000 d=100.000 h=10.000` |
| 特征平面 | 16 个平面，含上下端面与倒角斜面；倒角 1 mm 对应截面 `z=0.5` 与 `z=11.5` 处 `span=99.000×99.000`、顶部/底部平面 `span=98.000×98.000` |
| 三个高度截面 | `z=0.500`、`z=6.000`、`z=11.500` 均 `loops=8`（外轮廓 1 + 中心孔 1 + 六个安装孔 6） |

说明：外轮廓 `z=0.5/11.5` 为 `99×99 mm`、端面为 `98×98 mm`，与 1 mm × 45° 全周外缘倒角一致；中心孔与六个孔均为贯穿孔，截面积与孔数一致。

## 4. 下游检查

### 4.1 Blender 实际导入

- 工具：Blender 4.5.10 LTS headless（`scripts/check_flange_blender.py`）
- 结果：**PASS**，报告 `evidence/agent/blender_check.json`（exit 0，日志 `blender_import.stdout.log`、`blender_import.stderr.log`）
- 导入对象：1 个，名称 `flange`
- 尺寸：`[0.1, 0.1, 0.012] m` → 排序后 `[12.0, 100.0, 100.0] mm`，与目标一致（`dimensions_match_100x100x12mm=true`）
- 三角面 / 原始顶点：4248 / 4224（glTF 硬边拆分顶点）
- 拓扑检查：在 Blender 中按 1e-7 m 焊合重合顶点后，`welded_vertices=2112`、`welded_edges=6372`、`welded_non_manifold_edges=0`、`welded_boundary_edges=0`
- 有符号体积：`79478.857 mm³`（与 Sculta 体积一致）
- 说明：Blender 原始导入网格因 glTF 材质/硬边拆点会表现为重复顶点；焊合后拓扑闭合，无几何修改。

### 4.2 Three.js 实际解析

- 工具：Three.js **r160** `GLTFLoader`（`scripts/check_flange_three.mjs`）
- 结果：**PASS**，报告 `evidence/agent/three_gltf_check.json`（exit 0，日志 `three_gltf_check.stdout.log`、`three_gltf_check.stderr.log`）
- 解析结果：`mesh_count=1`，mesh 名称 `flange`，顶点 4224，三角面 4248，`scene_size_m=[0.1, 0.012, 0.1]`，排序后 `[12, 100, 100] mm`，`dimensions_match_100x100x12mm=true`

## 5. 边界与结论

- 本次为**一次最小干跑**，用于验证独立 Agent + 本地 Sculta CLI + GLB 导出 + Blender/Three.js 下游链路；未启动正式 12/36 次实验。
- 几何检查仅针对当前脚本的口径；工程公差、材料、制造工艺与标注歧义（倒角仅给“1 mm”未逐边指定）未验证，保持 `DWF02-GAP-07`（OPEN）。
- **G. 法兰 Agent 建模：PASS；H. Blender 导入：PASS；I. Three.js 解析：PASS**。

> 隐私说明：本文中的 `<TASK_ROOT>` 等占位符为 **REDACTED_FOR_PRIVACY** 脱敏标记，不是实际执行路径；原始流式日志已递归脱敏所有盘符绝对路径。