# USAGE_CAPTURE：真实平台 usage 采集验证

## 当前状态

**USAGE_UNAVAILABLE（D 类）— 尚未取得任何真实平台 usage。**

原因：官方 CLI 尚未在隔离 profile 中完成用户授权，未产生真实会话或 JSON 结果。`evidence/usage/usage_capture_status.json` 中所有 Token 字段均为 `UNAVAILABLE`，没有用估算值填充。

## A / B / C / D 分类规则

| 类别 | 含义 | 是否可进入正式对照 |
| --- | --- | --- |
| A 类 | 官方运行器平台记录或 API 返回的真实 Token（含来源定位与原始 SHA256） | **可以** |
| B 类 | Agent 自行估算/自报的 Token | 否，仅辅助诊断 |
| C 类 | 本地 tokenizer 对文本的估算 | 否，仅辅助诊断 |
| D 类 | 平台不提供或未取得，记为 `UNAVAILABLE` | 否 |

本任务只允许 A 类作为正式统计依据；在授权前不得输出 B/C 类数字冒充真实消耗。

## 采集字段规范

| 字段 | 要求 |
| --- | --- |
| `run_id` | 唯一运行编号 |
| `session_id` | 平台真实会话 ID；无则 `UNAVAILABLE` |
| `model` | 实际模型名称/版本；无则 `UNAVAILABLE` |
| `input_tokens` | 平台真实输入 Token；A 类数字或 `UNAVAILABLE` |
| `output_tokens` | 平台真实输出 Token；A 类数字或 `UNAVAILABLE` |
| `total_tokens` | 平台真实总 Token；核对 `total = input + output` |
| `usage_source` | 官方来源定位（如 `official_runner_json_usage` + 原始文件路径与 SHA256） |
| `tool_calls` | 平台字段或工具调用记录计数；无法确定则 `UNAVAILABLE` |
| `retries` | 实际重试/修复次数；无法确定则 `UNAVAILABLE` |
| `timestamps` | 开始与结束时间（含时区） |
| `extra_usage_fields` | 缓存 Token、推理 Token、credits 等独立字段，原样保留，不合并、不重复计费 |

## 官方运行器预期输出（待授权后实测确认）

依据官方文档：
- `--output-format json` 返回含 metadata（session ID、usage 等）的 JSON；结构化输出位于 `structured_output`。
- `--output-format stream-json` 以 `init` 系统消息开始，以 `result` 系统消息结束；`result.usage` 是会话累计 Token；`usage_update` 事件是每轮进度，**不要**与终结 `result.usage` 重复相加。
- 文档提示 `total_cost_usd` 不包含 credits；若平台提供 credits、cache、reasoning 等字段，应单独归档。

在授权完成后，先保存原始 JSON 并检查实际字段名，再决定是否需要调整归一化映射；不得凭文档假设伪造数字。

## 采集脚本

`scripts/capture_usage.mjs`：

```powershell
node scripts/capture_usage.mjs <raw_result.json> <run_id> <out_record.json>
```

行为：
1. 读取原始 JSON，计算 SHA256；
2. 从顶层或 `result` 中提取平台 `usage`（支持 `input_tokens`/`output_tokens`/`total_tokens` 以及 `prompt_tokens`/`completion_tokens` 映射）；
3. 若缺少平台输入/输出 Token 字段，写入 `evidence_status: USAGE_UNAVAILABLE` 并以退出码 3 结束，不填补估算值；
4. 保留其余 usage 字段到 `extra_usage_fields`；
5. 若平台未给 `total_tokens` 但给出了 input/output，则按公式计算并记录规则；若平台给出 total 则校验其与分项一致；
6. 统计 JSON 中的 `tool_use` / `function_call` 块作为辅助工具调用计数（若平台提供明确字段则优先平台字段）。

脚本目前仅完成语法检查（`node --check`），尚未对真实授权结果运行，因此不能宣称采集验证通过。

## 当前阻塞证据

- `evidence/auth/auth_status.json`
- `logs/auth_probe.log`
- `evidence/usage/usage_capture_status.json`

## 后续验证（授权后）

1. 采集一次最小非交互调用的原始 JSON；
2. 运行 `capture_usage.mjs` 生成归一化记录；
3. 校验 `total_tokens = input_tokens + output_tokens`，并记录任何额外字段；
4. 将原始结果、归一化记录、SHA256 与来源定位写入 `evidence/usage/`；
5. 未通过前，不进行正式的 Sculta/Blender Token 比较。