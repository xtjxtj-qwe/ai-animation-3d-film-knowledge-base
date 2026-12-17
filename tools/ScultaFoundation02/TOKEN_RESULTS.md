# TASK-SCULTA-02 Token 与效率结果（真实数据边界）

- 生成日期：2026-12-18
- 数据文件：`validation/benchmark_results.json`、`validation/token_analysis_summary.json`、`validation/experiment_manifest.json`
- 统计脚本：`scripts/token_analysis/analyze_tokens.mjs`（可从原始数据重新生成分析）

## 1. 结论先行

**本轮没有完成任何可计分的 Agent 双引擎对照运行（0/36），也没有任何真实 Token usage 数据；所有 Token 指标与节省率均为 `UNAVAILABLE`，不给出任何百分比或均值。**

- 阻塞原因：当前执行环境是单一 MainAgent 会话，无法为 36 次实验分别创建相互隔离的独立 Agent 会话，也无法访问模型提供商/Agent 平台的真实 usage Token 统计接口；按任务要求不能估算或编造 Token，也不能用预写参考脚本冒充 Agent 冷启动/预装 Skill 结果。
- 因此以下问题本轮**不能**用实测证据回答，只能明确标记未解决：
  - Sculta 冷启动是否节省 Token：**UNKNOWN / UNAVAILABLE**；
  - 预装 Skill 后 Sculta 是否体现 Token 优势：**UNKNOWN / UNAVAILABLE**；
  - 相对 Blender Python 的实际节省率：**UNKNOWN / UNAVAILABLE**；
  - 冷启动与 Skill 预装之间的 Token 变化：**UNKNOWN / UNAVAILABLE**。
- 36 条 Agent 运行记录全部保留在 `validation/benchmark_results.json`，状态统一为 `BLOCKED`，每条 Token、时间、修复统计字段为 `UNAVAILABLE` 或 `null`，未删除、未伪造样本。

## 2. 36 次 Agent 运行汇总（全部 BLOCKED）

| 引擎 | 模式 | 计划运行时 | 完成/失败/阻塞 | 真实 Token usage 运行数 | 输入/输出/总 Token 统计 | 相对 Blender 节省率 |
|---|---|---:|---|---:|---|---|
| Sculta | A-Cold | 9 | 0 / 0 / 9 | 0 | UNAVAILABLE | UNAVAILABLE |
| Blender Python | A-Cold | 9 | 0 / 0 / 9 | 0 | UNAVAILABLE | 基准 |
| Sculta | B-Skill | 9 | 0 / 0 / 9 | 0 | UNAVAILABLE | UNAVAILABLE |
| Blender Python | B-Skill | 9 | 0 / 0 / 9 | 0 | UNAVAILABLE | 基准 |
| **总计** | — | **36** | **0 / 0 / 36** | **0** | — | — |

统一节省率公式（尚未有数据代入）：

\[
\text{节省率} = \frac{\text{Blender Python 总 Token} - \text{Sculta 总 Token}}{\text{Blender Python 总 Token}} \times 100\%
\]

按任务要求，真实数据可用时必须同时报告每次原始值、均值、中位数、离散程度，并分别报告 Cold Start 与 Skill Prepared；当前 `analyze_tokens.mjs` 已验证无一条数值 Token（`runs_with_numeric_token_usage=0`），输出状态 `INSUFFICIENT_DATA_ALL_UNAVAILABLE`。

## 3. 未完成的指标字段

每条运行的以下字段均为 `UNAVAILABLE`（原因：无 Agent 会话与真实平台 usage）：
- Token：输入、输出、总 Token、缓存 Token（如平台独立统计）、工具调用相关 Token；
- 模型名称/版本、会话 ID、可追溯运行标识：本轮未产生 Agent 会话；
- 时间：首次有效脚本生成、首次运行、几何检查、修复、导出、Blender 导入、three.js 解析、完整任务耗时，以及思考/工具/等待拆分；
- 修复统计：首次建模成功、首次几何检查通过、修复次数、最终通过、失败原因、拓扑/尺寸/下游失败；
- 每个对象的几何/拓扑/导出/Blender/Three.js/最终质量指标：未作为 Agent 样本执行。

## 4. 引擎级参考运行墙钟时间（不是 Token 结果，也不是 Agent 时间）

为验证冻结参考脚本与导出链可复现，在独立目录执行了 **18 次引擎级参考运行**（3 对象 × 2 引擎 × 3 重复；不含 Agent 写作/思考/修复）。原始记录：`evidence/raw/reference_engine_runs/`；统计文件：`validation/reference_timing_stats.json`。

| 引擎 | 对象 | 3 次墙钟值（ms） | 均值 | 中位数 | 标准差 |
|---|---|---|---:|---:|---:|
| Sculta 0.4.7 | flange | 634.35 / 664.45 / 730.18 | 676.33 | 664.45 | 49.01 |
| Sculta 0.4.7 | gearshaft | 621.77 / 673.55 / 618.31 | 637.88 | 621.77 | 30.94 |
| Sculta 0.4.7 | bearing_housing | 524.98 / 511.90 / 529.84 | 522.24 | 524.98 | 9.28 |
| Blender 4.5.10 | flange | 4040.71 / 3875.08 / 3974.72 | 3963.50 | 3974.72 | 83.38 |
| Blender 4.5.10 | gearshaft | 3030.27 / 3091.57 / 2992.46 | 3038.10 | 3030.27 | 50.02 |
| Blender 4.5.10 | bearing_housing | 3734.88 / 3997.61 / 3737.14 | 3823.21 | 3737.14 | 151.04 |

**解释限制**：
- 这些数值只包含 Node/Blender 进程启动、脚本执行、布尔/导出时间；**不包含** Agent 编写脚本的思考时间、Token、错误修复轮次，也不是 Token 节省率证据。
- 只能说明在参考脚本已给定的前提下，Sculta WASM CLI 的引擎运行墙钟时间约为 Blender 无头进程的 0.14～0.21 倍（约快 4.8～7.3 倍），不能外推为 Agent 完整任务 Token/耗时优势。
- Sculta 参考运行每次输出含大体积 STEP（flange 1,468,267 B / gearshaft 482,150 B / bearing_housing 39,259 B），Blender 参考运行只输出 GLB+STL；输出字节不可直接比较。

## 5. 恢复 36 次 Agent 实验的最小条件

1. 具备可调用同一固定模型/版本的独立 Agent 会话接口（每次运行独立 session/工作区，能读取真实 usage），并能导出每轮输入/输出/缓存/工具调用 Token 与轮次时间。
2. 冻结本协议、模型规格、两个 Skill（SHA256）与依赖版本后，按 `experiment_manifest.json` 的 36 条 `order` 顺序执行；每次运行在独立 `evidence/agent_runs/<RUN_ID>/` 保存脚本、日志、检查、导出与报告。
3. 真实 usage 写入 `validation/benchmark_results.json` 的每条 run；重新运行 `node scripts/token_analysis/analyze_tokens.mjs` 自动计算均值/中位数/离散度/节省率。
4. 若平台只提供部分 usage，缺失字段保持 `UNAVAILABLE`，并在报告中区分可计算与不可计算项；不得用估算值补齐。