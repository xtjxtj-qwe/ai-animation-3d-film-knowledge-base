# 最小非交互调用记录（TASK-DOUBAO-WORK-02）

## 1. 目标与提示词

在官方 CLI 隔离 profile 和隔离工作目录中执行一次最小非交互任务，确认输出、退出码、会话标识及 usage 字段可获得性。

- 提示词（原文）：

> 只输出 READY，不调用工具，不读取本地文件，不执行命令。

- 工作目录：`<TASK_ROOT>/.local/agent-work/minimal_test`（**REDACTED_FOR_PRIVACY** 占位符，实际目录位于 `tools/DoubaoWorkFoundation02/.local/agent-work/minimal_test`，未提交）
- 模型：`person-deepseek-v4-1-flash-261017`（官方 `model list --json` 默认模型，见 `evidence/usage/model_list.stdout.json`）
- CLI 版本：`@bytedance/doubao-cli@2.41.1`，隔离环境变量指向 `tools/DoubaoWorkFoundation02/.local/profile`

## 2. 完整命令

```powershell
node .local\runner\node_modules\@bytedance\doubao-cli\scripts\run.cjs `
  -C <TASK_ROOT>\.local\agent-work\minimal_test `
  --model person-deepseek-v4-1-flash-261017 `
  -p "只输出 READY，不调用工具，不读取本地文件，不执行命令。" `
  --output-format json
```

命令不含任何凭据或认证文件内容；`<TASK_ROOT>` 为 **REDACTED_FOR_PRIVACY** 占位符。

## 3. 执行结果

| 字段 | 值 |
|---|---|
| CLI 版本 | `2.41.1`（`doubao 2.41.1`） |
| 开始时间（UTC，命令记录） | 2026-12-17T19:32:07Z |
| 结束时间（UTC，命令记录） | 2026-12-17T19:33:34Z |
| 命令记录耗时 | 87279 ms |
| 退出码 | **0** |
| stdout 摘要 | `type=result`, `subtype=success`, `is_error=false`, `result.content="READY"` |
| `tool_calls` | `[]`（`tool_calls_truncated=false`） |
| 结果内 `log_id` 时间戳（UTC+8） | `20261218033340E26B604EEE5D1F51BA98`（对应 2026-12-18 03:33:40 +08:00） |
| `session_id` | **`38460946894407682`** |
| `log_id` | `20261218033340E26B604EEE5D1F51BA98` |
| `message_id` | `64600200889426434` |
| `model_id`（请求级） | `person-deepseek-v4-1-flash-261017`（官方 model list 返回的默认模型；结果 JSON 未回显模型字段） |
| 平台原始 usage 字段 | **无（UNAVAILABLE，D 类）** |
| 输入 / 输出 / 总 Token | **UNAVAILABLE / UNAVAILABLE / UNAVAILABLE（不估算）** |
| stderr | `[cli-chat]` 运行日志（任务开始、运行时更新、沙箱准备、MCP 工具列表、SSE 流结束、`code=ok` 等），无错误，完整内容见 `evidence/usage/minimal_noninteractive.stderr.log` |

## 4. 原始输出

`evidence/usage/minimal_noninteractive.stdout.json`（已脱敏，无本机路径/凭据）：

```json
{"type":"result","subtype":"success","is_error":false,"session_id":"38460946894407682","result":{"type":"text","content":"READY"},"log_id":"20261218033340E26B604EEE5D1F51BA98","message_id":"64600200889426434","tool_calls":[],"tool_calls_truncated":false}
```

## 5. 会话可追踪性验证

- `--list --json`：退出码 0。任务测试前有 6 条历史会话，已在隐私脱敏时仅保留本次测试会话并记录 `redacted_other_sessions_count=5`；证据：`evidence/usage/session_list.stdout.json`、`session_list.stderr.log`。
- `--export 38460946894407682`：退出码 0；原始导出只包含 `[{"query":"...","response":"READY"}]` 两个字段，**不包含** model/session/usage/token 字段。证据：`evidence/usage/session_export_38460946894407682.json`、`session_export_38460946894407682.stderr.log`。
- 隔离配置目录下 CLI 本地会话轨迹亦未发现 usage/model 字段；整个最小调用原始数据已纳入 Token 审计（`evidence/usage/token_usage_audit.json`）。

## 6. 结论

**C. 非交互调用：PASS**；`session_id` 可追踪；`model_id` 仅请求级可追溯；**Token usage 为 D 类 UNAVAILABLE**，已写入 `DWF02-GAP-04`、`DWF02-GAP-05`（OPEN）。

> 隐私说明：本文件中的 `<TASK_ROOT>` 为 **REDACTED_FOR_PRIVACY** 占位符；不包含真实用户目录、项目绝对路径、账号 ID 或登录凭据。