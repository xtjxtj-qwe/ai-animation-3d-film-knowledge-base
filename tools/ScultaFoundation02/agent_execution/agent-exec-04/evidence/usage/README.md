# evidence/usage — usage 原始证据目录（环节B 填写）

本目录由环节B 的 `scripts/run_agent.ps1` 在本机终端执行时自动写入：

| 文件 | 来源 |
|---|---|
| `raw_result.json` | 从 stream-json 原始流提取的终结 `result` 事件（含平台 usage） |
| `usage_record.json` | 复用 EXEC-02 `scripts/capture_usage.mjs` 归一化的真实 usage |
| `capture_stdout.txt` / `capture_stderr.txt` | 归一化脚本原始输出 |

环节A 准备阶段：本目录为空（仅在脚本执行后产生文件）。不得手工编造 usage；平台未提供的字段标记 `UNAVAILABLE`。不得把历史 READY 探针（26,281/21/26,302）计入本次任务。
