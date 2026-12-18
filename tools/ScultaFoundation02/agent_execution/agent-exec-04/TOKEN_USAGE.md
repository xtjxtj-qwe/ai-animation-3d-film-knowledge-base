# TOKEN_USAGE — Token 统计口径（环节A：模板，待阶段B 填真实值）

## 当前状态：UNAVAILABLE

环节A 未执行任何 CodeBuddy Agent 会话，本次无真实 usage。所有 Token 字段 `UNAVAILABLE`，未估算、未填充、未把历史 READY 探针计入本次。

## 真实采集方式（阶段B 由脚本自动完成）

`scripts/run_agent.ps1` 从 stream-json 原始流提取终结 `result` 事件 → `evidence/usage/raw_result.json`，再复用 EXEC-02 `capture_usage.mjs` 归一化 → `usage_record.json`。

## 字段与口径（场景A：真实平台 usage）

| 字段 | 来源 | 规则 |
|---|---|---|
| session_id | 会话 JSONL（`session_summary.json`）| 真实值；无则 `UNAVAILABLE` |
| model_id（实际）| JSONL 平台返回 | 记录服务端真实标识；请求 `hy4-flash` 不冒充实际模型 |
| input_tokens | 平台 usage | 真实整数；无则 `UNAVAILABLE` |
| output_tokens | 平台 usage | 真实整数；无则 `UNAVAILABLE` |
| total_tokens | 平台字段或归一化 | 平台提供且与 input+output 一致→`platform_field`；平台省略→归一化求和并标注；不一致→`MISMATCH`（D 类，不当 A 类）|
| cached_tokens | `extra_usage_fields` | 平台有则原样保留，不合并、不重复计费；无则 `UNAVAILABLE` |
| reasoning_tokens | `extra_usage_fields` | 同上 |
| duration | `run_meta.json` 起止时间/耗时 | 真实会话墙钟时间；不用参考脚本耗时替代 |
| tool_calls | 平台字段或 JSONL 计数 | 有明确字段优先，否则统计 tool_use 块 |

## 分类规则

- A 类：平台真实 usage（可进入正式统计）
- B 类：Agent 自报/估算（否）
- C 类：本地 tokenizer 估算（否）
- D 类：平台未提供/未取得 → `UNAVAILABLE`（否）

## 明确排除

- 历史 READY 探针 `01a2867a-1221-7bd4-8891-baefee473aca`：`hy4-flash`，input 26,281 / output 21 / total 26,302，cached 1,024，reasoning 17。**仅环境证据，不计入本次任务。**
- 不得按文字长度/上下文长度推算 Token。
- 若无法拆分固定上下文/任务输入/工具调用/建模修复/最终输出：保留平台原始总量，细分字段标 `UNAVAILABLE`。

## 阶段C 交付时填写

把 `usage_record.json` 的真实值抄入本文件，附原始文件路径 + SHA256，并运行 `validate_agent_exec_04.mjs` 的 item 5/6 校验。
