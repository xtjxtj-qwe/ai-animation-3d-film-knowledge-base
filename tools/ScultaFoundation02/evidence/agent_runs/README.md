# Agent 运行原始证据目录（本批次：全部 BLOCKED）

- 目录：`tools/ScultaFoundation02/evidence/agent_runs/`
- 生成日期：2026-12-18
- 当前内容：**无任何 Agent 运行原始记录**；36 次计划运行的 `expected_artifacts_dir` 均未创建实际运行子目录。

## 阻塞说明

- 当前执行环境为单一 MainAgent 会话，无法为 36 次 Agent 实验（2 引擎 × 2 模式 × 3 对象 × 3 重复）创建相互隔离的独立 Agent 会话，也无法保证 Cold Start / Skill Prepared 公平性与独立运行 ID。
- 按任务要求不得用预写参考脚本冒充 Agent 冷启动/预装 Skill 结果，也不得复制同一轮结果充作三次重复。因此 36 条运行全部标记 `BLOCKED`，原因代码 `AGENT_SESSION_AND_TOKEN_USAGE_UNAVAILABLE`。

## 可追溯索引

- 36 条运行 ID / 执行顺序 / 期望目录 / 状态：`validation/experiment_manifest.json` → `agent_runs[]`
- 基准占位（Token/时间/修复均为 UNAVAILABLE/null）：`validation/benchmark_results.json` → `runs[]`
- 阻塞与恢复条件：`GAP.md` `SCULTA-GAP-023`～`SCULTA-GAP-026`
- 引擎级参考运行证据（**不是 Agent 实验，不计入 36 次**）：`evidence/raw/reference_engine_runs/`

## 解除阻塞后的目录约定

每次运行以唯一 ID（如 `A-COLD-FLANGE-01` / 本阶段统一使用 `SCULTA-COLD-FLANGE-01`）在 `evidence/agent_runs/<RUN_ID>/` 保存：原始任务书/提示、会话标识、脚本、stdout/stderr、Token usage 原始导出、几何检查 JSON、导出模型、下游导入检查、最终验收报告。失败样本必须保留。