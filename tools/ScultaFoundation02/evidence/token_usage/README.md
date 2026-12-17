# Token usage 原始证据目录（本批次：UNAVAILABLE）

- 目录：`tools/ScultaFoundation02/evidence/token_usage/`
- 生成日期：2026-12-18
- 当前内容：**无真实 Token usage 原始文件**。

## 状态说明

- 当前执行环境无法访问模型提供商或 Agent 平台的真实 usage 统计（输入/输出/缓存/工具调用 Token 均不可得）。按任务要求标记 `UNAVAILABLE`，**未估算、未编造**。
- 36 次 Agent 实验全部 `BLOCKED`（0 完成），因此不存在可归档的每次运行 Token 原始导出。
- `validation/benchmark_results.json` 中每条 run 的 `token_usage.* = "UNAVAILABLE"`；`validation/token_analysis_summary.json` 状态为 `INSUFFICIENT_DATA_ALL_UNAVAILABLE`。
- 引擎级参考墙钟时间（不是 Token、不是 Agent 时间）：`validation/reference_timing_stats.json`。

## 解除阻塞后的归档要求

每次运行的平台原始 usage 导出保存为 `evidence/token_usage/<RUN_ID>_usage.json`（保留平台原始字段，不改写），并在 `validation/benchmark_results.json` 中记录来源；随后运行 `node scripts/token_analysis/analyze_tokens.mjs` 重算节省率与均值/中位数/离散度。阻塞项见 `GAP.md` `SCULTA-GAP-024`。