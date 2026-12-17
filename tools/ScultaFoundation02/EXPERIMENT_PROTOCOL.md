# TASK-SCULTA-02 实验协议（冻结）

- 协议版本：`sculta02-protocol-v1`
- 冻结日期：2026-12-18
- 基线分支：`tools/sculta-foundation-02`，从第一阶段验收基线 `6f0cfdf88e8432bd561bb62571f0415e736bce58` 创建
- 范围：R1 双引擎建模与 Agent Token 实测对照；不是生产工具链接入，不启动 TASK-SCULTA-03，不修改 Stage26～Stage32 / Stage33 / 其它领域 GAP。

## 1. 冻结的运行环境与版本

| 项 | 冻结值（2026-12-18 本机检测） |
|---|---|
| 操作系统 / 架构 | Windows 10 中文家庭版 10.0.19045，AMD64，PowerShell 7.6.4 |
| Node.js / npm | v22.23.2 / 10.9.8 |
| Sculta 引擎 | npm `sculta-3d@0.4.7`（WASM CLI，隔离环境：`tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs`，只读复用第一阶段环境，不全局安装） |
| Blender | 4.5.10 LTS（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`） |
| three.js | 0.160.0（r160，只读复用第一阶段 `.sculta-env/node_modules/three`，Node 端 GLTFLoader.parse，无浏览器 WebGL） |
| Rust / Cargo | 未安装（本轮不需要原生编译） |
| 磁盘空闲（检测时） | C 2.0 GB / D 6.6 GB / E 39.2 GB / F 21.3 GB / G 15.0 GB |

- 上述版本为本轮基准；若重跑时环境版本不同，必须先记录差异，不得与当前批次混合统计。
- 模型提供方/Agent 平台若变化，必须建立新批次，不能直接合并。

## 2. 冻结的 Skill 文件

| 引擎使用模式 | 文件 | 版本标识 | SHA256（由 `validation/experiment_manifest.json` 在最终冻结时记录） |
|---|---|---|---|
| Sculta B-Skill | `tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md`（只读引用，不修改） | `phase1-SCULTA_AGENT_SKILL_DRAFT` | 见 `experiment_manifest.json.frozen.skills.sculta.sha256` |
| Blender B-Skill | `tools/ScultaFoundation02/skills/BLENDER_AGENT_SKILL_DRAFT.md` | `sculta02-blender-skill-draft-v1` | 见 `experiment_manifest.json.frozen.skills.blender.sha256` |

- 两个 Skill 均保持“通用工作流 + API/语法速查 + 检查门禁 + 常见错误”，不包含三个测试对象的专用完整建模脚本或尺寸解法；信息量目标相当。
- Skill 只存在于隔离研究目录；**未安装**到任何生产 Agent、未修改其他 Agent 的 MCP/默认配置。

## 3. 实验矩阵与运行 ID

- 2 引擎（`sculta` / `blender`）× 2 模式（`A-Cold` / `B-Skill`）× 3 对象（`flange` / `gearshaft` / `bearing_housing`）× 3 重复 = **36 次 Agent 实验**。
- ID 规则：`ENGINE-MODE-OBJECT-REPEAT`，全大写，例如 `SCULTA-COLD-FLANGE-01`、`BLENDER-SKILL-GEARSHAFT-03`、`SCULTA-SKILL-HOUSING-02`（对象 C 简写 `HOUSING`）。全部 36 条见 `validation/experiment_manifest.json` 的 `agent_runs`，逐项记录 `order / status / blocker_code`。
- 执行顺序：按 `experiment_manifest.json` 的 `order` 交错安排引擎与模式（按 repeat 分层、模式交替；同一 repeat 内轮换引擎顺序）减少模型状态与环境时间偏差。每次运行使用独立工作目录 `evidence/agent_runs/<RUN_ID>/`、独立会话、独立输出。
- 禁止把同一轮结果复制为三次；彻底删除的失败运行也不允许删除记录，须保留失败样本。

## 4. 两种 Agent 运行模式

### A. Cold Start（冷启动）
Agent 只获得统一任务书 + 对象规格 + 验收标准；**不提供** Sculta 专用 Skill、Blender 专用建模 Skill、预写脚本或对象专用代码。允许读取引擎自身 `--help`、`spec` 与官方文档，但读取/调用过程必须记录并纳入 Token 统计。

### B. Skill Prepared（预装 Skill）
Agent 在工作区可获得对应引擎的冻结 Skill：
- Sculta：`SCULTA_AGENT_SKILL_DRAFT.md`（第一阶段研究成果，只读）
- Blender：`BLENDER_AGENT_SKILL_DRAFT.md`（本轮标准化通用说明）

Skill 在隔离实验目录提供，不安装到生产 Agent。

## 5. 统一 Agent 任务流程（每次运行）

1. 理解任务规格。
2. 选择建模方式。
3. 编写建模脚本。
4. 运行建模。
5. 检查几何尺寸。
6. 检查拓扑与几何完整性。
7. 修复错误（**最多 5 轮修复**；超过仍未合格计为失败，不允许人工修改模型伪装成功）。
8. 重新运行检查。
9. 导出 GLB。
10. 导出适用中间格式（Sculta：STEP/STL；Blender：STL）。
11. Blender 4.5.10 LTS 导入 GLB 检查对象数/名称/尺寸/位置/材质/拓扑。
12. three.js r160 `GLTFLoader.parse` 解析 GLB（只解析，不宣称 WebGL 渲染）。
13. 输出最终验收报告。

统一任务书文本见 `MODEL_SPECIFICATIONS.md` 第 4 节；三个对象规格见同文件第 1～3 节。

## 6. 必须记录的 Token 与效率指标

### 6.1 Token（必须优先真实 usage，禁止估算）
- 输入 Token、输出 Token、总 Token = 输入 + 输出（如平台单独提供缓存 Token，单独记录，不重复累加）。
- 平台支持时记录缓存 Token、工具调用相关 Token。
- 记录模型名称/版本、Agent 运行环境、会话 ID 或可追溯运行标识。
- 若平台不提供某字段，必须写 `UNAVAILABLE`，不得用估算填充。当前执行环境的模型提供商/Agent 平台真实 usage API 不可访问，因此全部 36 条运行 Token 字段为 `UNAVAILABLE`。

### 6.2 时间
记录：首次有效脚本生成耗时、首次运行耗时、几何检查耗时、修复耗时、导出耗时、Blender 导入耗时、three.js 解析耗时、完整任务耗时；区分 Agent 思考时间、工具实际运行时间、等待时间。当前 36 条运行未执行，时间字段全部 `UNAVAILABLE`。引擎级参考运行墙钟时间另存 `validation/reference_timing_stats.json`，**不是** Agent 时间、不可替代本表。

### 6.3 修复统计
记录首次建模是否成功、首次几何检查是否通过、修复次数、最终是否通过、失败原因、是否拓扑错误/尺寸偏差/下游导入失败。当前无 Agent 运行数据，留空 `null`，不填猜测值。

### 6.4 Token 节省率公式
以 Blender Python 为基准：

\[
\text{节省率} = \frac{\text{Blender Python 总 Token} - \text{Sculta 总 Token}}{\text{Blender Python 总 Token}} \times 100\%
\]

分别计算：Cold Start 节省率、Skill Prepared 节省率、两模式间 Token 变化、每个对象变化、三对象整体平均；同时报告每次原始数据、中位数、均值、离散程度，不得只选最好一次。当前无真实 Token 数据，所有节省率与统计量 = `UNAVAILABLE`，不得编造。

## 7. 统一质量与下游兼容检查

### 7.1 几何尺寸
主要/孔位误差 ≤0.1 mm；角度误差 ≤0.1°；报告零件间相对位置误差；离散近似（多边形/齿廓采样）必须单独说明。实现见 `scripts/geometry_validation/validate_geometry.py`（Blender 重导入 + 焊接 1e-6 m + bmesh + BVH 射线/最近点探测）。

### 7.2 拓扑质量
对多部件逐个检查，并检查装配整体：边界边、非流形边、退化面、自相交/明显穿插（BVH 非相邻三角形相交计数）、重叠面/空壳、零体积部件、布尔残留（连通分量/体积/内部结构探测）。统一记录在 `evidence/geometry_checks/geometry_results.json`。

### 7.3 下游兼容
- Blender 4.5.10：导入 GLB、对象数量/名称/尺寸/位置/材质/明显破面/拓扑。
- three.js r160：GLTFLoader.parse 成功、网格数量、三角数、层级、材质、坐标和尺寸；渲染未跑必须标 `webgl_render_tested=false`。
- 不得把“能导出 GLB”或“GLTFLoader 解析成功”写成“Blender/Three.js 完整兼容或 WebGL 渲染验证通过”。

## 8. 公平性与失败的诚实边界

- 两个引擎必须使用同一 Agent 模型/版本、相同任务书/验收标准；不允许给 Sculta 更简单任务；不允许把人工完整 Blender 脚本当冷启动基准；不允许给 Sculta 预置对象专用脚本。
- 本轮执行环境限制：**单 MainAgent 会话，无法为 36 次实验创建 36 个隔离 Agent 会话，也无法取得真实模型 usage Token**。因此：
  - **36 次 Agent 实验全部标记 BLOCKED（0 完成 / 0 失败 / 36 阻塞）**，未制造任何数据；
  - 额外执行了 **18 次引擎级参考运行**（3 对象 × 2 引擎 × 3 次独立目录，`evidence/raw/reference_engine_runs/`），仅用于验证冻结参考脚本的几何、导出、下游与墙钟耗时可复现性，**不计入 36 次 Agent 实验、不提供 Token 节省结论**；
  - 参考脚本为冻结参考实现，不能被当作 Cold Start Agent 输出或计分样本。
- 剩余 36 次 Agent 实验的完整阻塞说明与恢复计划见 `TOKEN_RESULTS.md`、`GAP.md`。

## 9. 分析可复现性

```powershell
# 从原始证据重建质量/清单/基准占位与统计摘要（不产生任何伪造 Token）
node scripts/downstream_validation/summarize_downstream.mjs
node scripts/token_analysis/build_validation_data.mjs
node scripts/token_analysis/analyze_tokens.mjs
# 验证脚本（文档/路径/保护/一致性）
node scripts/run_validation_checks.mjs
```

- Token 分析由 `scripts/token_analysis/analyze_tokens.mjs` 从 `validation/benchmark_results.json` 重新计算；当前因 0 条真实 usage 输出 `INSUFFICIENT_DATA_ALL_UNAVAILABLE`。
- 实验前冻结：本协议、模型规格、Skill 文件、版本与依赖均记录在 `validation/experiment_manifest.json`（SHA256 在文档冻结后重算写入）。