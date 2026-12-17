# GAP 与限制（TASK-DOUBAO-WORK-01）

> 本文件只记录本任务新增的未解决问题；不修改、不合并、不关闭 `tools/ScultaFoundation02/` 下的历史 `GAP-001～043`。

## DWF01-GAP-01：没有真实 A 类 Token usage 数据

- **问题描述**：当前桌面端本地 Agent 轨迹不含任何 `usage` / `token` 字段；官方帮助中心“AI 同事用量与额度”只说明额度消耗与用量趋势/日志查询，未给出 Token 级字段或导出 API；官方 CLI 文档也未声明 `-p` 返回 usage。
- **影响范围**：无法填充 `input_tokens`、`output_tokens`、`total_tokens` 的 A 类原始记录；任何依赖 Token 指标的后续对照实验不能通过准入。
- **证据**：`evidence/client/session_trace_audit.json`（`platform_token_usage_fields_found=false`，匹配键路径为空）；`evidence/official_docs/sources.md`；`TOKEN_SESSION_AUDIT.md`。
- **当前状态**：`UNAVAILABLE`（0 条 A 类 / 0 条 B 类 / 0 条 C 类估算）。
- **解决条件**：取得平台官方、可核验的 Token usage 原始导出（CLI JSON 字段、官方 API 或管理员用量日志），并保存原始文件与 SHA256；经独立审核确认属于 A 类。
- **后续建议**：优先在用户批准后检查官方 `@bytedance/doubao-cli` 的 `--export` / `--list` 输出；若仍无 usage，向平台确认是否有官方 usage 导出 API。不得读取私有认证文件，不得用估算替代。

## DWF01-GAP-02：model_id 与正式 session_id 不可追溯

- **问题描述**：本地轨迹 schema 中未发现 `model`、`session_id` / `sessionId` / `conversation_id` 字段。工作区内部目录名不是平台正式会话字段，不能作为实验 `session_id` 使用。
- **影响范围**：无法把一次运行绑定到可核验的模型标识与会话 ID；独立会话隔离无法审计。
- **证据**：`evidence/client/session_trace_audit.json`（`model_or_session_fields_found=false`，provenance 键路径为空）；`TOKEN_SESSION_AUDIT.md`。
- **当前状态**：`UNAVAILABLE`（当前输出）；官方 CLI `--list`/`--resume <session-id>`/`--export <会话ID>` 属 `DOCUMENTED`，未实测。
- **解决条件**：在获授权的官方 CLI 或平台导出中取得稳定、可核验的模型标识与会话 ID；确认同一会话中的模型不会在未记录情况下切换。
- **后续建议**：授权后先做 1 次最小 `-p` 试跑，核对 `doubao --list` 和 `--export <会话ID>` 输出字段及会话续接行为；未确认前不启动正式对照实验。

## DWF01-GAP-03：官方 `@bytedance/doubao-cli` 未安装、未登录

- **问题描述**：官方 npm 包 `@bytedance/doubao-cli` 当前环境未安装；`doubao --version` 退出码 1。安装和扫码登录需要用户确认/配合，本任务明确禁止自行授权、启动浏览器和安装 CLI。
- **影响范围**：无法实机验证非交互模式 `-p`、独立工作目录 `-C`、权限策略、`--list`/`--export` 是否提供真实会话/Token 数据。
- **证据**：`evidence/client/client_probe.json`、`client_probe.log`；`evidence/environment/environment_probe.json`；`INTEGRATION_OPTIONS.md`。
- **当前状态**：`UNAVAILABLE`（当前环境）；官方文档 `DOCUMENTED`。
- **解决条件**：用户明确批准安装官方包，并由用户本人完成扫码登录；验证 `doubao --version`、`doubao --help`、`doubao auth status --verify` 均成功；在隔离工作目录跑 1 次最小非交互探针并保留原始输出。
- **后续建议**：不要安装第三方 `doubao-cli` 代替；不要复制桌面端或 CodeBuddy 凭据；安装前确认 npm registry 为官方源。

## DWF01-GAP-04：Sculta MCP 未接入豆包客户端

- **问题描述**：本地 Sculta MCP Server（stdio，v0.4.7）可以响应 `initialize`、`tools/list`、`inspect`，但当前豆包会话工具注册表没有 Sculta MCP 工具（`tool_search` 无匹配），也没有运行中的 MCP 进程；当前 Agent 未暴露可隔离注册 MCP 连接的入口，生产配置禁止修改。
- **影响范围**：无法在豆包工作内通过 MCP 工具调用 Sculta 的只读检查/建模工具；只能通过本地 CLI 调用（已验证）。
- **证据**：`evidence/environment/sculta_mcp_stdio_probe.json`（原始 stdio 探针 `ok=true`，`tools=["eval","inspect","tx","export"]`）；`DOUBAO_CAPABILITY_MATRIX.md`；“tool_search”本次查询无匹配结果。
- **当前状态**：客户端 MCP 连接 `NOT_TESTED / BLOCKED`；本地服务端存在性已验证。
- **解决条件**：确认官方客户端当前版本/账号是否支持本地 stdio MCP 配置，或提供独立测试配置入口；在不改生产配置的前提下完成独立测试连接，并实际调用一个只读 `inspect` 工具记录退出/返回原始证据。
- **后续建议**：先向平台核实本地 stdio MCP 支持范围；若仅支持远程 HTTPS MCP，另行评估受控部署与安全边界；不要用原始 stdio 脚本结果冒充客户端 MCP 调用。

## DWF01-GAP-05：桌面端 UI 的插件 / CLI 连接器 / Skill 上传未实测

- **问题描述**：官方帮助中心说明豆包工作 V2.39.7+ AI 同事可管理插件/技能并配置 MCP/CLI 连接器，但当前安装的 `Doubao.exe` 文件版本为 `147.0.7727.149`，版本体系不同；当前会话没有提供 UI 自动化或插件安装测试入口，本任务未在界面中点击验证。
- **影响范围**：无法确认当前账号/客户端是否已开放插件市场、CLI 扩展安装与授权、Skill 上传和对应沙箱权限控制。
- **证据**：`evidence/client/client_probe.json`（exe 版本与安装目录结构迹象）；`evidence/official_docs/sources.md`；`DOUBAO_CAPABILITY_MATRIX.md`。
- **当前状态**：`DOCUMENTED`（仅文档依据），当前客户端 UI 行为 `NOT_TESTED`。
- **解决条件**：在用户监督下，于非生产环境确认客户端版本/模式菜单，实际安装一个无敏感测试 Skill 或 CLI 连接器并记录权限提示、执行结果与卸载方式。
- **后续建议**：本阶段保留 `skill_draft/SKILL.md` 为未安装草案；下一阶段先做 UI 能力确认，再决定是否进入插件化路线。

## DWF01-GAP-06：桌面端任务记录正式导出格式未验证

- **问题描述**：本地 `system/trajectory.jsonl` 可读且含工具调用结构，但它是内部工作区轨迹（随会话追加），不含模型/会话/Token 字段；桌面端 UI 的正式导出入口与格式未测试。官方 CLI `--export <会话ID>` 导出 JSON 仅见文档说明，字段未实测。
- **影响范围**：无法保证后续实验记录的格式稳定性、字段完整性、可归档性与防篡改哈希链。
- **证据**：`evidence/client/session_trace_audit.json`；`evidence/official_docs/sources.md`；`MINIMAL_TEST_REPORT.md`。
- **当前状态**：本地内部轨迹 `VERIFIED`；UI 正式导出 `NOT_TESTED`；CLI `--export` `DOCUMENTED`。
- **解决条件**：安装并验证官方 CLI 后，导出一次最小会话 JSON，记录原始文件 SHA256、字段 schema、是否含 session/model/usage；若使用内部轨迹，则明确其不能替代平台原始用量记录。
- **后续建议**：将“原始运行记录 + 平台 usage 原始 JSON + 命令退出码 + 文件 SHA256”作为后续实验准入门槛一并设计。