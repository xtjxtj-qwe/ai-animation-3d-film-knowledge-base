# Token 节省机制与双引擎对照实验协议（TOKEN_BENCHMARK_PLAN）

- 版本：协议 v1.0（2026-12-17）
- 状态：**仅实验设计；本阶段未开展三个正式对象的双引擎建模，无真实 Token 数据，不给出任何节省比例；所有节省率数值尚未验证。**
- 目的：在 TASK-SCULTA-02 中，以同一模型、同一 Agent、同一任务文本、同一环境，公平比较 Sculta 与 Blender Python 在完整 Agent 工作流中的 Token 消耗、耗时、修复轮数、几何正确率与下游兼容性。

## 1. 待验证假设

| 编号 | 假设 | 证伪条件 |
|---|---|---|
| H1 | 在相同任务与 Agent 条件下，Sculta（尤其预装 Skill）完成同一参数化零件所需的总 Token 少于 Blender Python | 总 Token 差值 ≤ 0 或置信区间跨 0 |
| H2 | Sculta 的首次生成耗时与完整完成耗时更短 | 任一模式下不短于 Blender 对照组 |
| H3 | Sculta 在几何尺寸正确率/拓扑检查一次通过率上不劣于 Blender Python | 任一对象/模式下显著更差 |
| H4 | Sculta 导出的 GLB 在 Blender/three.js 中保持尺寸、对象、材质一致 | 任一验收项失败或需人工修复 |
| H5 | Skill 预装相对冷启动降低 Sculta 的 Token 与修复轮数 | 差值 ≤ 0 |

> 假设不是结论。官方 README 宣称 “3.49× fewer completion tokens（up to 15.5×）”，本阶段**没有复现**，不得引用为实测结果。

## 2. 实验设计（2 × 2 × 3 × 3 推荐）

| 因子 | 水平 |
|---|---|
| 引擎 | `Sculta`（`sculta-3d@0.4.7`，npm/WASM CLI + MCP） / `Blender`（Blender 4.5.10 LTS，`blender -b --python`） |
| Agent 模式 | `A-Cold` 冷启动（不提供 Sculta 专用 Skill） / `B-Skill` Skill 预装（Sculta 组注入 `knowledge/SCULTA_AGENT_SKILL_DRAFT.md`；Blender 组见 §2.1 公平性） |
| 对象 | `FLANGE` 带孔法兰 / `GEARSHAFT` 齿轮轴组件 / `HOUSING` 轴承座 |
| 重复 | 每格 3 次（最少 1 次；建议 3 次以估计方差） |

- **最小矩阵**：2 引擎 × 2 模式 × 3 对象 × 1 次 = 12 次完整运行。
- **推荐矩阵**：× 3 次重复 = 36 次完整运行；顺序随机化/平衡（每个对象交替先 Sculta 后 Blender），避免学习效应。
- 每次运行使用全新会话/上下文（不复用上一次对话），产物写入独立目录 `runs/<engine>_<mode>_<object>_r<repeat>/`。

### 2.1 Skill 模式公平性约束

- `A-Cold`：两组都不提供任何引擎专用 Skill/速查；仅给统一系统提示与任务书。Agent 可用通用知识，但不得从仓库/网络读取 Sculta Skill；实验运行环境需隔离 `tools/ScultaFoundation01/knowledge/` 等资料（防止泄漏）。
- `B-Skill`：
  - Sculta 组仅额外注入 `SCULTA_AGENT_SKILL_DRAFT.md`（完整全文，长度固定）；
  - Blender 组建议注入等长的 Blender Python 速查卡（若下一阶段不提供，则必须把 Sculta 组的结果只用于“Skill 增量”分析，并在跨引擎比较中显式标注两组信息不对称，**不得把 Skill 差异归因于引擎效率**）。
- 所有组的通用任务文本、验收标准、允许的工具调用/超时/最大修复轮数完全一致。

### 2.2 固定控制项（写入每次运行元数据）

| 控制项 | 要求 |
|---|---|
| 模型 | 固定同一模型名与版本（例如具体 API 模型 ID）；固定 temperature/top_p/max_tokens/思考模式；记录 provider 与 SDK 版本 |
| Agent 框架 | 同一 Agent 版本与系统提示；同一工具集合（shell/文件读写/图像查看）；同一上下文窗口与记忆配置 |
| 任务文本 | 每个对象使用同一份任务书（§3），逐字一致；仅引擎命令不同处通过固定“运行说明”替换 |
| 环境 | 同一 OS（Windows 10 x64）、Node v22.23.2、npm 10.9.8、`sculta-3d@0.4.7` 本地隔离环境、Blender 4.5.10 LTS、three.js r160；固定路径布局；无其他后台负载 |
| 版本 | Sculta 精确 `0.4.7`；Blender 4.5.10 LTS build 2026-05-19；three `0.160.0`；锁文件记录 |
| 预算/停止 | 相同最大轮数（建议 12 轮修复）与总超时（建议 20 min/run）；超时按未完成计，不中途放宽 |
| 计量 | 记录 Agent/模型 API 返回的原始 usage（input/output/total tokens），包括所有工具调用回合；不得只统计引擎运行时间或最终答案 Token |
| 计量口径 | 同时在报告中给出“含系统提示总量”和“增量（任务开始后新增）”两种口径；主指标采用**完整会话总 Token**（所有 API 调用 input+output 累加），并记录工具输出字符数/字节数作为辅助 |

## 3. 三个统一建模对象（规格与验收）

通用单位：毫米（`units("mm")`）；坐标：Sculta Z-up、GLB/three.js Y-up；交付目录与文件名统一（见 §3.4）。

### 3.1 对象 A：带孔法兰（FLANGE）

**几何规格**：
- 圆形法兰盘：外径 Ø120 mm，厚度 16 mm（Z 向，底面 z=0）。
- 中心通孔：Ø50 mm，贯穿整个厚度。
- 螺栓孔：6 × Ø10 mm 通孔，均布于节圆 Ø90 mm（PCD 90），角度 0°、60°、120°、180°、240°、300°。
- 不要求额外倒角/圆角（保持验收可解析；若模型加了不影响尺寸的小倒角，须在报告中说明并仍满足以下验收）。

**参考验收值（解析）**：
- 包围盒（Sculta 模型单位 mm）：尺寸 [120, 120, 16]，bbox X/Y ∈ [−60, 60]，Z ∈ [0, 16]（若以中心 z=0 建模，允许 Z ∈ [−8, 8]，但需全模型一致；建议成稿 z0=0）。
- 单一连通实体；通孔数 = 1 中心孔 + 6 螺栓孔 → genus = **7**（未额外开孔时）。
- 理论体积（无倒角）：\(V = \pi \times 16 \times (60^2 - 25^2 - 6 \times 5^2) = 45{,}200\pi \approx 141{,}999.98\ \text{mm}^3\)；验收容差 ±2.0%。
- 拓扑：watertight=true，non_manifold_edges=0，boundary_edges=0。

**几何尺寸正确率检查项（6 项）**：外径、厚度、中心孔径、螺栓孔数量、PCD/孔位、体积（±2%）。

### 3.2 对象 B：齿轮轴组件（GEARSHAFT）

**几何规格（装配，2 个独立命名部件）**：
- 直齿圆柱齿轮 `gear`：模数 m=2 mm，齿数 z=20，压力角 20°，齿宽 h=20 mm，中心孔/轴孔 Ø16 mm；轮齿位于 `z ∈ [−10, 10]`（以齿轮中心 z=0 或按脚本约定，整件一致即可）。
- 轴 `shaft`：Ø16 mm，长度 70 mm，与齿轮同轴（X=Y=0），沿 Z 向穿过齿轮，两端各伸出 25 mm（即齿轮两端面到轴端距离各 25 mm，总长 70 mm）。
- 装配方式：轴与齿轮轴孔为配合接触（轴孔 Ø16 与轴 Ø16；允许 0~0.02 mm 间隙或轻微重叠 0.02 mm 以避免布尔/接触判定歧义，但不得使轴孔实际直径偏离 16 mm 超出 ±0.1 mm）。
- 齿轮可由 CAD 公式或 Sculta `gear(20, module=2, h=20, bore=16)` 生成；轴独立命名，不与齿轮布尔合并；最终以 `--scene` / `scene:true` 导出。

**验收值**：
- 齿轮齿顶圆直径 = m(z+2) = **44 mm**（±0.2 mm）；齿宽 20 mm（±0.1 mm）；齿数 20（用 `inspect`/特征或几何计数验证，至少验证齿顶直径与齿宽）。
- 轴直径 Ø16（±0.1 mm），长度 70（±0.2 mm）。
- 装配包围盒：X/Y ≈ 44 mm（±0.3），Z = 70 mm（±0.3，若沿 Z 放置）。
- 两个命名部件均 watertight=true、non_manifold_edges=0、boundary_edges=0；GLB 导入 Blender 后对象数=2、名称保留、同轴（中心 X/Y 偏差 ≤0.05 mm）。

**检查项（6 项）**：齿顶圆直径、齿宽、齿数/齿轮完整性、轴径、轴长、同轴/双部件拓扑。

### 3.3 对象 C：轴承座（HOUSING）

**几何规格（单一实体）**：
- 底板：120 mm (X) × 50 mm (Y) × 14 mm (Z)，底面 z=0，中心在 XY 原点。
- 轴承筒：外径 Ø64 mm（半径 32），沿 Y 轴方向长度 50 mm，轴线位于 X=0、Z=45 mm（筒体最低点 z=13，与底板顶面 z=14 搭接 1 mm，确保布尔融合成单一实体），Y ∈ [−25, 25]。
- 轴承孔：Ø35 mm 通孔，沿 Y 轴贯穿轴承筒全长。
- 安装孔：2 × Ø12 mm 垂直通孔（沿 Z），位于 (±42, 0)，从底板底面贯穿至顶面，孔中心距 84 mm。
- 不要求加强筋、倒角或螺栓沉孔（若增加不得改变验收尺寸）。

**验收值**：
- 包围盒：X = 120 (±0.3)，Y = 50 (±0.3)，Z = 77 (±0.5)（底板 0..14；筒体轴线 Z=45、半径 32 → 最高 77；整体高度 77）。X/Y 范围 [−60,60] × [−25,25]。
- 主孔 Ø35（±0.1 mm）沿 Y；安装孔 Ø12（±0.1 mm）×2，孔距 84（±0.2 mm）。
- 单一连通实体；三条贯穿通道（1 个主轴承孔 + 2 个安装孔）→ 预期 genus = **3**（若底板/筒体融合为一个封闭体且无额外通孔）。
- 拓扑：watertight=true，non_manifold_edges=0，boundary_edges=0，components=1。

**检查项（6 项）**：底板 120×50×14、轴承筒外径 Ø64 与轴线 Z=45、主孔径 Ø35 贯通 Y、安装孔数量/直径/孔距、整体包围盒（Z=77）、genus=3 与拓扑。

### 3.4 统一交付格式（两组完全一致）

每次运行必须产出到 `runs/<engine>_<mode>_<object>_r<repeat>/deliverable/`：

| 文件 | 要求 |
|---|---|
| `model.sculta` 或 `build.py` | 可复现的源脚本（Sculta-Pipe 或 Blender bpy）；不得手工后处理改模型而不留脚本 |
| `model.glb` | 最终模型（装配导出为多部件场景 GLB） |
| `model.stl` | 最终模型 STL（装配按引擎能力合并或逐件；需记录语义） |
| `preview.png` | 512×512 或以上预览图（Sculta `--render`；Blender 可用 viewport render / 简单 Workbench/EEVEE 静帧） |
| `report.json` | 机器可读自检：源脚本路径、引擎版本、命令、parts 列表、bbox/size/volume、watertight/NM/B/genus、各验收项自评结果、导出文件字节数 |
| `agent_log.jsonl` / `usage.json` | 完整对话/工具调用与每次模型调用 usage（或由评测框架导出） |
| `downstream_blender.json` | Blender 4.5.10 导入 `model.glb` 的对象、尺寸（m）、材质、焊接后拓扑、体积 |
| `downstream_three.json` | three.js r160 `GLTFLoader` 解析结果（网格名、三角数、Y-up 尺寸、材质） |

> 统一性说明：STEP 不是 Blender Python 原生导出格式，因此 **不纳入两组必须通过的交付格式**；Sculta 组可额外导出 STEP 作为加分/兼容性记录，但不计入基础成功率。两组预览方式允许各自引擎原生能力差异，但尺寸/视角要求一致（iso 或 quad 正视图）。

## 4. 统一任务说明模板（逐字使用）

```text
你是 3D 参数化建模 Agent。请在当前运行目录内完成以下建模任务，并交付全部指定文件。

【任务对象】{OBJECT_NAME}
【规格】
{SPEC_TEXT}

【统一要求】
1. 单位：毫米（mm）。坐标系：建模内部 Z 轴向上；导出 GLB 允许转 Y-up。
2. 必须使用指定的引擎：{ENGINE}。
3. 写参数化源脚本，运行并修复直到通过严格几何检查（水密、无非流形边、无边界边、体积/尺寸正确）。
4. 导出 model.glb、model.stl、preview.png，并生成 report.json（含 bbox/size/volume、拓扑不变量、验收项自评）。
5. 不得手工修改导出文件来绕过检查；所有修改必须回写脚本并可重跑。
6. 最多允许 {MAX_REPAIRS} 轮修改；总时限 {TIMEOUT}。
7. 完成后输出一段简短总结：最终 pass/fail、修复轮数、生成文件列表。
```

- `{OBJECT_NAME}`、`{SPEC_TEXT}` 分别取自 §3.1/3.2/3.3 的规格与验收，逐字固定。
- `{ENGINE}` 组内固定：Sculta 组为 `sculta-3d@0.4.7（CLI 或 MCP，工作目录受 --root 限制）`；Blender 组为 `Blender 4.5.10 LTS bpy（blender -b --python）`。
- 禁止在任务文本中泄露额外解题提示；B-Skill 组只通过注入 Skill 文档提供提示。

## 5. 指标定义与采集（必须覆盖完整流程）

完整流程 = 建模 → 检查 → 错误修复 → 再检查 → 导出 → 下游导入验证。不得只统计引擎运行时间或只统计第一轮生成；Blender 的脚本编写/执行/修复/导出/导入全部计入。

| 指标 | 定义 | 采集方式 |
|---|---|---|
| 输入 Token | 本次运行所有模型 API 调用的 `input_tokens`（或 `prompt_tokens`）之和 | provider usage / 评测框架日志 |
| 输出 Token | 所有调用 `output_tokens`（或 `completion_tokens`）之和 | 同上 |
| 总 Token | 输入 + 输出（主口径）；另报告缓存命中、推理 Token（如有）明细 | 同上 |
| 首次生成耗时 | 任务开始到首次产出可执行脚本/模型的时间（ms） | 运行日志时间戳 |
| 完整完成耗时 | 任务开始到全部交付并通过验收（或超时/失败终止）的时间（ms） | 运行日志时间戳 |
| Agent 修改轮数 | 首次生成后，因错误/检查失败/验收不达标而进行的脚本修改或重跑次数（不把首次运行算作修改） | 轨迹人工/脚本计数 |
| 几何尺寸正确率 | 通过验收检查项数 / 总检查项数（每对象 6 项，见 §3）；同时报告绝对误差（mm） | 独立验收脚本读取导出模型/GLB（非 Agent 自评） |
| 拓扑检查结果 | watertight、non_manifold_edges、boundary_edges、components、genus；对象级 PASS/FAIL | 独立脚本（导出容器 + Blender 焊接后 bmesh） |
| 导出成功率 | 必需文件（source, glb, stl, preview.png, report.json）产出且非空且可解析的数量 / 必需总数；另列额外格式 | 文件检查 + `verify_exports.mjs` 类脚本 |
| Blender 导入兼容性 | `bpy.ops.import_scene.gltf` 成功（PASS/FAIL）+ 对象数/名称/尺寸/材质/焊接拓扑与规格一致项比例 | 固定 `verify_blender_glb.py` 类脚本 + 验收断言 |
| 下游 three.js 使用情况 | Node r160 `GLTFLoader.parse` 成功（PASS/FAIL）+ 网格名/三角数/Y-up 尺寸/材质一致项比例；浏览器 WebGL 渲染可另列加分 | 固定 `verify_three_glb.mjs` 类脚本 |
| 最终模型质量 | 独立评审按 5 项 0–4 分打分：尺寸正确性、拓扑质量、功能合理性、下游一致性、脚本可复现性；总分 0–20 | 双人盲评（评审者不知道引擎/模式）；报告均值与分歧 |

### 5.1 Token 节省比例公式（统一）

\[
\text{节省率} = \frac{\text{对照方案总 Token} - \text{Sculta 方案总 Token}}{\text{对照方案总 Token}} \times 100\%
\]

- 主对照：同一模式、同一对象下，**Blender 对照总 Token** 对 **Sculta 总 Token**。
- 冷启动（A-Cold）与 Skill 预装（B-Skill）**必须分开报告**，不得混合平均后给出单一节省率。
- 同时报告每对象、每模式、跨 3 对象的汇总（建议中位数与范围；样本≥3 时报告均值±标准差），以及负节省（Sculta 更贵）的情况。
- 输入/输出 Token 也可按同一公式分别计算，但必须注明口径；不得只报“输出 Token 节省率”而隐藏输入增长。

## 6. 运行与记录流程（TASK-SCULTA-02 执行清单）

1. **准备基线**：记录模型 ID/版本/参数、Agent 版本、系统提示、Sculta/Blender/Node/three 版本、仓库 commit。
2. **冻结任务包**：生成 3 个对象的任务书文本文件（同一份给两组）与验收断言配置（JSON 尺寸/拓扑期望）。
3. **隔离运行**：每 run 新会话、新目录、新 MCP `--root`（若用 MCP）；同一机器；关闭其他耗时任务；顺序随机化。
4. **采集**：保存完整轨迹、每次 API usage、命令日志、stderr/stdout、所有失败脚本与产物。
5. **独立验收**（不由建模 Agent 自评）：
   - 运行 Sculta 侧或 Blender 侧各自的导出；用统一验收脚本读取 GLB/STL/STEP；在 Blender 4.5.10 中导入并焊接检查；在 three.js r160 Node 中解析；记录所有断言。
6. **人工/盲评审**：对最终模型质量打分；若发现 Agent 作弊（手工改 GLB、改验收脚本、绕过 strict），该 run 作废并记录。
7. **统计**：按模式分别汇总；计算节省率公式；给出样本量、缺失/超时/失败；不剔除失败 run 而不说明。
8. **归档**：输出 `validation/benchmark_results.json` + 可读报告；未取得真实数据前不得填写任何节省率数字。

### 6.1 单次运行结果记录模板（JSON）

```json
{
  "run_id": "sculta_B-Skill_FLANGE_r1",
  "engine": "sculta|blender",
  "mode": "A-Cold|B-Skill",
  "object": "FLANGE|GEARSHAFT|HOUSING",
  "repeat": 1,
  "model": {"provider": "", "id": "", "version": "", "temperature": 0, "max_tokens": 0},
  "agent": {"framework": "", "version": "", "system_prompt_sha256": ""},
  "environment": {"os": "Windows 10 19045 x64", "node": "22.23.2", "sculta": "0.4.7", "blender": "4.5.10", "three": "0.160.0"},
  "tokens": {"input": 0, "output": 0, "total": 0, "cached_input": 0, "reasoning": 0},
  "timing_ms": {"first_artifact": 0, "total": 0},
  "repair_rounds": 0,
  "tool_calls": 0,
  "dimension_checks": [{"item": "outer_diameter", "expected": 120, "actual": null, "tol": 0.2, "pass": false}],
  "dimension_accuracy": 0.0,
  "topology": {"watertight": false, "non_manifold_edges": null, "boundary_edges": null, "components": null, "genus": null},
  "export_success": {"required_ok": 0, "required_total": 5, "files": {}},
  "blender_import": {"ok": false, "objects": 0, "names_ok": false, "size_ok": false, "materials_ok": false, "welded_manifold_ok": false},
  "threejs_import": {"ok": false, "mesh_names_ok": false, "size_yup_ok": false, "materials_ok": false, "browser_render": "not_tested"},
  "quality_score": {"dimension": 0, "topology": 0, "function": 0, "downstream": 0, "reproducibility": 0, "total": 0},
  "status": "passed|failed|timeout|invalid",
  "notes": ""
}
```

### 6.2 汇总表模板（结果出来后填写）

| 引擎 | 模式 | 对象 | 重复数 | 输入 Token（中位） | 输出 Token（中位） | 总 Token（中位） | 首次耗时 ms | 总耗时 ms | 修复轮数 | 尺寸正确率 | 拓扑 PASS | 导出成功率 | Blender 兼容 | three.js 兼容 | 质量分 /20 | 对照总 Token | 节省率 % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Sculta | A-Cold | FLANGE | — | | | | | | | | | | | | | | 待实测 |
| Blender | A-Cold | FLANGE | — | | | | | | | | | | | | | 基准 | — |
| Sculta | B-Skill | FLANGE | — | | | | | | | | | | | | | | 待实测 |
| Blender | B-Skill | FLANGE | — | | | | | | | | | | | | | 基准 | — |

（GEARSHAFT / HOUSING 行同构；**没有实测前所有数字列留空，不得填写推测值或宣传值**。）

## 7. 统计与判定规则

- 每格 n=3 时报告中位数与全距，并列出每次原始值；n=1 只报单次值，不做显著性推断。
- 失败/超时样本必须保留在分母中（intention-to-treat）：可另报“仅完成样本”的敏感性分析。
- 任何节省率必须附带样本量、模式、对象、模型/Agent 版本与原始 Token 文件路径。
- 判定 H1 成立需：两个模式分别看，至少 2/3 对象的总 Token 中位数下降且合并不出现反向大幅增加；否则写“未证实/不一致”，不得挑选最有利对象宣称普遍节省。

## 8. 明确不做的事（本阶段边界）

- 本阶段不运行上述 3 个对象的任何双引擎建模；不填写任何 Token/节省率/成功率实测数值；不安装/启用任何生产 Agent 的 Sculta Skill 或 MCP 配置。
- 不启动 TASK-SCULTA-02；等待独立审核通过后再执行。
- 实验涉及真实 API Token 消耗时，需在下一阶段任务书中明确模型、预算与授权；不得擅自调用收费模型消耗积分。