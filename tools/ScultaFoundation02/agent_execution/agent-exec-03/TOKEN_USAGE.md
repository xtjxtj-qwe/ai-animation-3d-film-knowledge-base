# TOKEN_USAGE — Token 数据与统计口径

## 本次任务（EXEC-03）真实 usage：UNAVAILABLE（D 类）

- 本次会话未建立（BLOCKED），无本次 `session_id`、无本次 usage。
- 所有字段：`UNAVAILABLE`，未估算、未补造。

| 字段 | 本次值 |
| --- | --- |
| session_id | UNAVAILABLE |
| model_id（实际服务端） | UNAVAILABLE |
| input_tokens | UNAVAILABLE |
| output_tokens | UNAVAILABLE |
| total_tokens | UNAVAILABLE |
| cached_tokens | UNAVAILABLE |
| reasoning_tokens | UNAVAILABLE |
| duration | UNAVAILABLE |
| tool_calls | UNAVAILABLE |

## 历史 READY 探针数据（仅环境证据，不计入本次实验）

来源：EXEC-02 隔离 profile 会话记录 `01a2867a-1221-7bd4-8891-baefee473aca.jsonl`（2026-12-18 08:08 UTC，交互 TUI，非 WorkBuddy 工具沙箱）。用于证明授权 profile 有效、实际模型为 `hy4-flash`。**按任务书第六节，不得与本次任务 Token 相加或混用。**

| 字段 | READY 探针实测值 |
| --- | --- |
| session_id | `01a2867a-1221-7bd4-8891-baefee473aca` |
| model_id | `hy4-flash`（requestModelId `hy4flash`；metadata.modelCalls[].model 同为 `hy4-flash`） |
| input_tokens | 26281 |
| output_tokens | 21 |
| total_tokens | 26302 |
| cached_tokens | 1024（`prompt_tokens_details.cached_tokens`） |
| reasoning_tokens | 17（`completion_tokens_details.reasoning_tokens` / `completion_thinking_tokens`） |
| duration | 3936 ms（modelCalls[0].duration_ms；进程级总耗时未单独记录 → UNAVAILABLE） |
| tool_calls | 0（探针提示词要求不调用工具） |

口径：`total_tokens = 26302 = 26281 + 21`，平台原始字段自洽。额外字段 `prompt_cache_hit_tokens=1024`、`credit=0.46`、`quota=null` 原样保留，不合并、不重复计费。

## 采集脚本复用说明

- 归一化逻辑复用 `../agent-exec-02/scripts/capture_usage.mjs`（已通过 12/12 合成测试，含 FIX-01 总量一致性、FIX-02 非法 total 拒绝）。
- 本任务**未复制**该脚本、未另建统计口径；因无本次 usage，未对其运行真实结果。
- 一旦用户补跑真实会话，直接用该脚本对原始 result JSON 归一化即可，无需改动口径。
