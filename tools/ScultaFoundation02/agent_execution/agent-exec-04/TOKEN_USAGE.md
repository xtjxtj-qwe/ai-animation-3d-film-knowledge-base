# TOKEN_USAGE — 本次真实 Token 统计（阶段C，已采集）

## 结论：A 类真实平台 usage，已采集

真实 CodeBuddy Agent 会话完成，usage 从 stream-json 终结 `result` 消息提取。原始流为 UTF-16LE（BOM `ff fe`），部分字符串值含 GBK 乱码，数值字段为 ASCII 未受影响；提取脚本用锚定正则从 `result` 消息读取，未估算任何值。

| 字段 | 真实值 | 来源 |
|---|---|---|
| session_id | `01a286a2-0773-7567-94d8-cd70b1e4c8f4` | result.session_id + 各行 session_id |
| 实际 model_id | `hy4-flash` | result.modelUsage 键 + assistant.message.model（非请求参数冒充）|
| 请求 model | `hy4-flash` | 启动参数（与实际一致）|
| input_tokens | 1,704,301 | result.usage.input_tokens |
| output_tokens | 20,885 | result.usage.output_tokens |
| total_tokens | 1,725,186 | 归一化 = input + output（平台未提供 total 字段）|
| total_tokens_source | `normalized_sum_of_platform_input_output` | capture 口径 |
| total_tokens_consistency | `COMPUTED_FROM_INPUT_OUTPUT` | 未与平台 total 比对（无该字段）|
| cached_tokens (cache_read) | 1,641,280 | result.usage.cache_read_input_tokens（元数据，不并入 total）|
| cache_creation_input_tokens | 0 | result.usage |
| reasoning_tokens | `UNAVAILABLE` | 平台未提供该字段 |
| num_turns | 123 | result.num_turns |
| duration_api_ms | 190,176 | result.duration_api_ms |
| duration（墙钟） | 198,583 ms | run_meta.json（起止时间差）|
| total_cost_usd | 0 | result.total_cost_usd（平台原样返回 0，如实记录）|
| tool_calls | 25（下限） | tool_calls.json；32 行乱码未解析，实际 ≥ 25 |

## 两种 Token 口径（如实并列，不混算）

1. **result.usage（平台最终口径）**：input 1,704,301 已包含 cache_read 1,641,280；非缓存实际输入 = 1,704,301 − 1,641,280 = **63,021**，output 20,885。这与 `modelUsage.hy4-flash.inputTokens=63021 / outputTokens=20885 / cacheReadInputTokens=1641280` 完全吻合。
2. **归一化 total**：按 capture_usage.mjs 口径，total = input + output = 1,725,186；cache 字段单独保留，不重复计费。

两种口径都是同一事实的different呈现，未重复计费、未估算。正式对照实验应固定一种口径（建议用 modelUsage 的非缓存 63,021/20,885 与 cache_read 分列），本任务只做单次干跑，不作节省率结论。

## 原始证据（可追溯）

- `evidence/agent/stdout.txt` — 731,522 字节，SHA256 见 EVIDENCE_INDEX（原始 UTF-16LE 流）
- `evidence/agent/session.jsonl` — stdout 副本
- `evidence/usage/raw_result.json` — 从 result 消息提取的数值字段（含 source_sha256）
- `evidence/usage/usage_record.json` — 归一化记录（A 类）
- `evidence/agent/tool_calls.json` — 工具调用轨迹
- 提取脚本：`scripts/extract_agent_evidence.mjs`

## 排除项

- 历史 READY 探针 `01a2867a`（26,281/21/26,302）与 `01a2867a...` 均不计入本次；本次是全新独立会话 `01a286a2-...`。
- 未用文字长度/上下文长度估算；平台未提供的 reasoning 字段标 `UNAVAILABLE`。

## 注意

`run_meta.json` 中 `usage_capture_exit_code=NOT_RUN` / `usage_capture_status=NOT_RUN` 属实：EXEC-02 的 `capture_usage.mjs` 无法直接解析 UTF-16LE+乱码的 result 行，故本次用 `extract_agent_evidence.mjs` 提取（同一 A 类口径，数值来自平台 result）。这是对采集脚本的补充，不是重复开发统计逻辑——归一化字段命名与口径完全对齐 capture_usage.mjs。

FIX-01 补充：`run_meta.json` 新增 `extraction_script=scripts/extract_agent_evidence.mjs`、`extraction_exit_code=UNAVAILABLE`（环节B 原始运行未记录该退出码，当时启动脚本存在重定向变量 bug，见 GAP-053，不补造）、`session_id`、`actual_model_id`。工具调用统计为下限（≥25，32 行乱码未解析，见 GAP-051 残余风险），不把下限当精确值。
