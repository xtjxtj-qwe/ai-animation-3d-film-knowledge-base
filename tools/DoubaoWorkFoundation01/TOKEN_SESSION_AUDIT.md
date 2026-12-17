# Token 与会话数据可用性审计（TASK-DOUBAO-WORK-01）

审计日期：2026-12-18（Asia/Shanghai）。本审计只确认“能否获取可核验的真实数据”，**不做估算填充，不生成 Token 实验样本**。

## 1. 数据分级定义与本次计数

| 分级 | 定义 | 本次获得数量 | 说明 |
|---|---|---|---|
| **A 类** | 平台原始真实 usage（有原始字段/原始 JSON 及其 SHA256） | **0 条** | 未发现任何真实 `input_tokens` / `output_tokens` / `total_tokens` 原始记录 |
| **B 类** | 平台明确提供且可核验的统计 | **0 条** | 官方帮助中心仅描述额度消耗/用量趋势/管理员用量详情，未形成可核验的 Token 级导出 |
| **C 类** | 估算、推测或无平台依据的换算 | **0 条（且禁止用）** | 未用字符数、上下文长度、模型推测值代替真实 Token |
| **D 类** | `UNAVAILABLE` | Token 三字段、model_id、session_id 当前均属此类 | 见下表 |

## 2. 关键字段结论

| 字段 | 结论 | 依据 |
|---|---|---|
| `model_id` / 模型名称 | **UNAVAILABLE**（当前可审计输出） | 本地轨迹 schema 审计未发现 `model` 字段；官方 CLI 文档有 `--model` 参数与交互界面显示模型名，但 CLI 未安装、未运行，无法确认是否为稳定可导出的 model_id |
| `session_id` / 等价会话标识 | **UNAVAILABLE**（当前可审计输出） | 本地轨迹 schema 审计未发现 `session_id` / `sessionId` / `conversation_id` 字段；工作区内部目录名只是本机存储路径组成部分，不作为平台会话 ID 使用；官方 CLI 文档有 `--list`、`--resume <session-id>`、`--export <会话ID>`，但未实测 |
| `input_tokens` | **UNAVAILABLE** | 本地轨迹无 `usage`/`token` 字段；官方“AI 同事用量与额度”未给 Token 字段；官方 CLI 文档未声明 `-p` 输出 usage |
| `output_tokens` | **UNAVAILABLE** | 同上 |
| `total_tokens` | **UNAVAILABLE** | 同上 |
| 工具调用轨迹 | **VERIFIED（本地内部轨迹）** | `system/trajectory.jsonl` schema 审计包含 `tool_calls`、工具结果角色与工具名计数；可追溯本会话调用过的 PowerShell/Read/Write/Grep 等工具 |
| 原始执行记录导出（客户端 UI） | **NOT_TESTED** | 未在桌面端 UI 验证正式导出按钮/导出文件格式 |
| 原始执行记录导出（官方 CLI） | **DOCUMENTED** | 更新日志：`doubao --export <会话ID>` 导出 JSON，会话 ID 用 `--list` 查询；是否包含 Token usage 未说明、未实测 |

## 3. 当前本地轨迹审计（实测）

证据：`evidence/client/session_trace_audit.json`、`evidence/client/session_trace_audit.log`。
审计脚本：`scripts/audit_session_trace.mjs`。该脚本只输出 schema 键名、值类型和计数，**不复制对话正文或工具参数内容**。

采样快照（UTC `2026-12-17T19:03:03.988Z`）：

- 轨迹文件：`system/trajectory.jsonl`，快照 498 行，解析错误 0。
- 顶层字段计数：`role` 498、`tool_calls` 179、`content` 319、`tool_call_id` 314、`image_link_list` 9。
- 角色计数：`assistant` 179、`tool` 314、`user` 5。
- 工具调用名计数（截至快照）：PowerShell、Read、Write、Edit、Grep、Glob、web_fetch、general_search、tool_search、TaskCreate、TaskUpdate 等。
- 递归检索匹配 `usage|token|model|session_id|conversation_id|request_id|run_id|trace_id` 的键路径：**空对象 `{}`**；`platform_token_usage_fields_found=false`；`model_or_session_fields_found=false`。

结论：当前桌面端本地轨迹可用于**工具调用追溯**，但**不是**平台 Token 用量记录，也不能提供模型标识/会话标识字段。

## 4. 官方渠道核对

- 官方帮助中心“AI 同事用量与额度说明”（<https://www.doubao.com/work/docs/zh-cn/articles/205315927051-ai-coworker-credits>）：只说明 AI 额度消耗、总览用量趋势、企业管理员用量详情/用量日志查询；**没有** `input_tokens` / `output_tokens` / `total_tokens` / `session_id` 字段或导出 API 说明。
- 官方“豆包 CLI 命令参考”（<https://www.doubao.com/work/docs/zh-cn/articles/376493082444>）：列出 `-p`、`-C`、`--model`、`--effort`、`--permission-mode`、`--list`、`--resume`、`--service-start` 等；未声明 `--output-format json` 或 Token usage 字段。
- 官方“豆包 CLI 功能更新日志”（<https://www.doubao.com/work/docs/zh-cn/articles/571688244493>）：2026.11 提到 `doubao --export <会话ID>` 导出会话 JSON；未说明包含 usage。
- 官方帮助中心未提供“当前桌面端 Agent 会话 token usage API”的公开入口。

## 5. 为什么不使用估算（C 类）

- 任务要求明确：严禁将估算值当作真实 Token 数据；本阶段不启动正式实验，也不需要为任何模型/任务计算估算 Token。
- 当前没有真实 usage 样本，若用字符/轮次数换算将无法核验、会污染后续实验口径。
- 因此本次输出只记录 `UNAVAILABLE`，并将“如何获得 A 类 usage”列为 GAP，而非用假数据填充。

## 6. 后续可合规验证的路径（尚未执行）

1. 获用户批准后，检查官方 `@bytedance/doubao-cli` 的 `--list` 与 `--export <会话ID>` 原始 JSON，确认是否含 `model`、`session_id`、usage；保留原始 JSON 与 SHA256。
2. 向平台/管理员确认是否存在官方 usage 导出 API 或企业用量日志的 Token 级字段。
3. 若官方 CLI/API 仍不提供 Token 级数据，应记录为平台限制，不进入以 Token 为指标的正式实验，或另行申请官方支持的采集渠道。
4. 任何真实采集前必须完成用户授权与独立审核；不得读取/导出客户端私有认证文件获取凭据。