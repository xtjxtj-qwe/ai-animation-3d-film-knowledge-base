# Agent 执行环境调查报告（TASK-SCULTA-02-AGENT-EXEC-01）

- 调查日期：2026-12-18（本地 UTC+8）
- 调查执行者：当前会话的 MainAgent（通过本机 PowerShell 工具实际探测）
- 基线分支/提交：`tools/sculta-foundation-02-agent-exec-01` / `11331f4fc3b4d24da90a79ec71294d97a04def6c`
- 原始探测证据：`evidence/environment_probe/`；完整探测命令日志：`logs/environment_probe.log`
- **总体结论：未通过正式试运行准入（PARTIAL / NOT READY）。**

## 1. 结论摘要

| 调查项 | 结论 | 级别 |
|---|---|---|
| Sculta CLI 可被 Agent 实际调用并完成建模/检查/导出 | 可用；已实测 `sculta 0.4.7` 版本、帮助、eval 建模并导出 GLB（退出码 0） | 已真实验证 |
| Sculta MCP 可被当前 Agent 平台发现和调用 | **不可用/未暴露**：本机 `sculta-mcp 0.4.7` stdio 服务可启动并列出 4 个工具，但当前 Agent 工具注册表没有 Sculta MCP 工具；未修改任何 MCP/生产配置 | Agent 发现/调用未通过；服务端能力仅 raw stdio 验证 |
| Blender 4.5.10 可被 Agent 实际调用并运行 Python、导出模型 | 可用；已实测版本、脚本创建/执行、stdout/stderr/退出码捕获、GLB 导出（退出码 0） | 已真实验证 |
| 能否保存完整调用日志 | 对 Agent 主动包裹的命令可保存命令、时间、stdout/stderr、退出码、产物 SHA256（见 `logs/environment_probe.log` 与各 `*command.json`）；平台级模型调用遥测不提供 | 部分可用 |
| 可追溯的独立 Agent 会话 | **UNAVAILABLE（不满足）**：当前为单 MainAgent 会话运行时；工具有进程内整任务委派 `create_agent`（仅 OrganizerAgent），但不返回模型/会话 ID/Token usage，且继承原始用户请求与附件，不能保证 Cold Start 无先验，不能作为独立实验运行器；本机 WorkBuddy 5.13.2 自带无头 CLI 存在但未登录，无法启动新会话 | 未通过 |
| 平台真实 Token 数据（A 类） | **UNAVAILABLE**：当前 Agent 无 usage 工具；本地 trajectory 仅含 `role/content/tool_calls/tool_call_id`，无 usage/model/session_id 字段；WorkBuddy 无头探测返回认证要求，未产生会话/usage | 未通过 |
| 是否具备执行 12 次正式试验条件 | **不具备**。执行通道可用，但会话隔离/追溯与真实 Token 采集两项硬前提缺失；按任务要求停止 Token 对照试验，12 次全部记为 BLOCKED，未伪造结果 | 阻塞 |

## 2. 当前 Agent 平台与运行环境

实际探测（`evidence/environment_probe/agent_runtime/runtime_observations.json`）：

- 当前承载进程：Doubao 桌面端（`Doubao.exe` 文件版本 `147.0.7727.149`），运行于公开版 Agent 模式；环境变量显示 `edition=public`、`sandbox=Local`、`language=zh`。
- 操作系统/Shell：Windows 本机，PowerShell 7.6.4；随运行环境 Node.js `v22.23.2`。
- 本机另安装有 WorkBuddy 5.13.2（`D:\Programs\WorkBuddy\versions\5.13.2`），其打包 CLI 包 `@genie/agent-cli 2.185.0`；它是独立安装，不是当前会话的 Agent 运行时，也没有对当前 Agent 暴露会话或 usage 接口。
- 模型名称/版本：**UNAVAILABLE**——平台未向 Agent 暴露模型标识字段（trajectory 也无 `model` 字段），不猜测、不填估算值。
- 进程内委派能力：工具集中存在 `create_agent`（仅允许创建 OrganizerAgent，用于整任务委派）；它不向调用方返回平台 `session_id`、模型 ID 或 Token usage，且自动继承原始用户请求与附件（无法保证 Cold Start 无本任务先验/参考知识隔离），也没有独立 usage 记录，因此**不满足**本任务“12 次独立可追溯 Agent 试运行”的运行器要求；未用它执行任何试运行。
- 权限与隔离：`sandbox=Local` 表示本地真实系统执行，不是隔离容器；Agent 可读/执行本机 Sculta、Blender、WorkBuddy 已有文件，未遇到路径写入权限拒绝；本任务只在本目录写入新证据，未修改第一阶段目录、生产 Agent 配置或生产 Skill。
- 会话标识：当前平台工具与 trajectory 均未向 Agent 暴露可供外部审计的 `session_id`；`session_id` 字段统一记为 `UNAVAILABLE`。

## 3. Sculta 执行通道

### 3.1 CLI（可用，已实测）

| 探测 | 实际命令（详见 `evidence/environment_probe/sculta_cli/`） | 退出码 | 结果 |
|---|---|---|---|
| 版本 | `node <ScultaFoundation01>/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs --version` | 0 | stdout：`sculta 0.4.7` |
| 入口 shim | `.sculta-env/node_modules/.bin/sculta.cmd --version` | 0 | 同上；记录于 `logs/environment_probe.log` |
| 帮助 | `... sculta.mjs --help` | 0 | 列出 `eval/lint/render/spec/mcp/export` 等用法与退出码定义 |
| 建模+检查+导出探针 | `... sculta.mjs eval --scene --json --out probe_model.glb probe_model.sculta` | 0 | 257 ms；产出 `probe_model.glb`（5580 B，SHA256 `4adccd4c7b6b645533d86d763ee79ab59777751aa1f1c36c47b0a2adc9c58f55`）；JSON 观测：`watertight=true, non_manifold_edges=0, boundary_edges=0, degenerate_faces=0, size=[20,20,5] mm, volume=1750.284 mm³` |

- 结论：Sculta CLI 可被 Agent 实际调用，能执行建模、读取结构化几何/拓扑观测、导出 GLB；stdout/stderr/退出码可完整捕获；固定版本 `0.4.7`，未升级。
- 限制：CLI 位于第一阶段只读目录 `.sculta-env`，需由实验环境显式提供可执行入口（PATH 或绝对路径）；这属于环境配置，未来试验须单独记录环境配置成本。
- 说明：探针 `probe_model.sculta` 是 20×20×5 mm 带孔小板，仅用于能力探测，**不是** 12 次试运行模型，不计入任何试验统计。

### 3.2 MCP（服务端 raw stdio 可用，但 Agent 平台不可发现/调用）

- 服务端入口存在：`tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta-mcp.mjs`。
- raw stdio 探测（`scripts/probe_sculta_mcp.mjs`，证据 `evidence/environment_probe/sculta_mcp_stdio/`）：`initialize` 成功，`serverInfo={name:"sculta-mcp",version:"0.4.7"}`；`tools/list` 返回 `eval / inspect / tx / export`；`eval` 与 `inspect` 调用成功，并导出 `mcp_probe.glb`（5348 B，SHA256 `f221ba99b03c867a4148e16d1c3656f306f258e83c8ad0d833d93bb6911e563e`）。
- **当前 Agent 平台**：在本会话工具列表中没有任何 Sculta MCP 工具；以 `sculta 3d modeling CLI MCP` 执行工具发现也没有返回 Sculta MCP。故“Agent 能否通过 MCP 发现并调用”结论为 **否**（未获授权/未注册）。
- 未修改 Agent 的 MCP 或默认配置，也未将 Sculta MCP 安装到生产环境；若未来在隔离实验 profile 中注册，需重新调查工具发现、调用日志与 Token 统计。

## 4. Blender 执行通道（可用，已实测）

证据目录：`evidence/environment_probe/blender_python/`。

- 版本探测：`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe --version` → 退出码 0，`Blender 4.5.10 LTS`，build hash `6dc0b208d1b5`。
- Python 脚本探测：Agent 在实验目录创建 `probe_blender.py`，经 `blender.exe -b --factory-startup --python probe_blender.py -- probe_cube.glb` 执行 → 退出码 0，耗时 3717 ms；stdout 含 `ENV_PROBE_OBJECTS 1 / ENV_PROBE_NAME EnvProbeCube / ENV_PROBE_VERTICES 8 / ENV_PROBE_EXPORTED ...`；stderr 为空；产出 `probe_cube.glb`（1744 B，SHA256 `2cb245eaef92...`，完整值见 `probe_command.json`）。
- 结论：Agent 能够创建/修改并运行 Blender Python 脚本，可获取完整 stdout、stderr、退出码，能导出模型；Blender 也可作为后续重导入几何检查工具（复用 `tools/ScultaFoundation02/scripts/geometry_validation/validate_geometry.py`）。
- 诚实边界：以上探针是环境能力验证，**不是**试运行建模成果；未把任何预写参考脚本当作 Agent 输出。

## 5. WorkBuddy CLI 调查（额外备选通道，阻塞）

证据目录：`evidence/environment_probe/workbuddy_cli/`。

- 打包 CLI：`D:\Programs\WorkBuddy\versions\5.13.2\resources\app.asar.unpacked\cli\dist\codebuddy-lite-wb.mjs`；`--version` → `2.185.0`（退出码 0）；`--help` 确认其理论支持 `-p/--print`、`--output-format json`、`--session-id`、`--model` 等非交互能力。
- 实际无头探测：`node codebuddy-lite-wb.mjs -p "只输出 READY，不要调用任何工具，不要解释。" --output-format json --max-turns 1` → 进程退出码 0，但 **stdout 为空、stderr 为 `Authentication required. Please use /login command to sign in to your account`**。即该 CLI 在当前执行环境中未登录，不能启动真实 Agent 会话，也没有返回会话 ID、模型或 Token usage。
- 另一个入口 `...\cli\bin\codebuddy` 直接调用报 `Cannot find module '../dist/codebuddy'`（打包只带 lite-wb 入口），非默认可用入口。
- 因此 WorkBuddy CLI 不能作为本次 12 次试验的执行器；需要用户在 WorkBuddy 中完成交互登录/授权，或提供已授权的非交互 Agent 运行器。本任务未尝试提取或复用 WorkBuddy 客户端登录凭据。

## 6. Agent 会话与 Token 采集可用性

对本地当前会话 trajectory 的非敏感 schema 分析（`evidence/environment_probe/agent_runtime/runtime_observations.json`）：

| 指标 | 平台是否提供给 Agent | 观测依据 | 分类 |
|---|---|---|---|
| 会话 ID | 否 | trajectory 消息无 `session_id/sessionId` 字段；当前工具列表无会话导出/usage 工具；内部工作区路径不作为可审计平台会话标识 | D（UNAVAILABLE） |
| 模型名称/版本 | 否 | 消息无 `model` 字段，工具返回亦不暴露模型 ID | D |
| 输入 Token | 否 | 消息无 `usage/prompt_tokens/input_tokens` 字段；无 usage API | D |
| 输出 Token | 否 | 同上 | D |
| 工具调用 Token（单独） | 否 | 平台未提供 | D |
| 总 Token | 否 | 平台未提供 | D |
| 缓存 Token | 否 | 平台未提供 | D |
| 起止时间 | 部分可自行记录 | 外部包裹脚本可记录每条 shell 命令起止时间，但不是平台会话级起止时间；Agent 思考时间不可得 | 仅外部命令级可记录 |
| 工具调用次数 | 仅本地轨迹可数，非平台 usage 报告 | trajectory 有 `assistant.tool_calls`；不能替代平台会话统计 | 辅助诊断 |
| 重试/修复次数 | 需从会话过程人工/脚本判定 | 平台不提供结构化字段 | 仅可从完整轨迹审计 |

四类数据边界：

- **A 平台真实提供**：本次 **0 条**。当前审计运行时没有任何 A 类 Token 数据来源。
- **B Agent 自行估算**：不采用；未写入任何 Token 字段。
- **C 本地 tokenizer 估算**：不采用；不能作为正式依据。
- **D 无法取得**：输入/输出/总 Token、模型、会话 ID 均归入 D；统一写 `UNAVAILABLE`。

补充说明：本机 `~/.workbuddy/traces` 中历史 WorkBuddy 运行 trace 出现过 `totalTokens` 字段，但那是其它产品/其它历史会话的本地记录，当前 Agent 运行时无法借此生成/绑定本次新试验会话，也无法作为当前平台的 A 类 usage 导出接口；在获得授权且可稳定拿到新会话记录前，不将其冒充本次试验数据。

## 7. 能力矩阵（已验证 vs 理论/未验证）

| 能力 | 状态 | 说明 |
|---|---|---|
| Sculta 0.4.7 CLI 调用、建模、JSON 检查、GLB 导出 | 已真实验证 | `sculta_cli` 探测退出码 0 |
| Blender 4.5.10 Python 脚本创建/运行、stdout/stderr/exit、GLB 导出 | 已真实验证 | `blender_python` 探测退出码 0 |
| 外部命令日志/时间/退出码/产物哈希落盘 | 已真实验证 | `run_environment_probes.ps1` + `command.json` |
| Sculta MCP 服务端 stdio 握手/工具调用 | 已真实验证（服务端） | 仅 raw stdio probe |
| 当前 Agent 平台发现/调用 Sculta MCP | 不可用 | 工具注册表未暴露，需隔离环境配置与授权 |
| WorkBuddy CLI 无头新会话 | 阻塞 | 认证要求，不能启动 |
| 独立隔离 Agent 会话（每 run 独立上下文/工作区/可追溯记录） | 不可用（不满足） | 当前为单 MainAgent 运行时；`create_agent` 仅整任务委派、继承原请求且无 session_id/model/usage 返回，不能作为 Cold Start/对照运行器 |
| 平台真实 Token usage / 模型名 / 会话 ID | 不可用 | 类别 D；不估算填充 |
| 12 次正式 Agent 试运行 | 阻塞 | 计划 12、完成 0、失败 0、阻塞 12 |

## 8. 准入结论与下一步

**当前不具备执行 12 次正式试验的条件。** 原因不是 Sculta/Blender 引擎不可执行，而是缺少：(1) 每次运行独立且可追溯的 Agent 会话与原始记录；(2) 平台真实 Token 数据（至少输入/输出/总 Token、模型、会话标识与调用统计）。因此按任务要求停止 Token 对照试验，不生成任何 12 次“成果”，不将探针计为试运行。

可行替代方案/下一步：

1. 提供已授权的非交互 Agent 运行器（带每 run `session_id`、模型 ID、`input/output/total_tokens` 导出；如 WorkBuddy 登录后的 `codebuddy-lite-wb.mjs --output-format json` 或平台 usage 导出）。先在隔离目录做 1 次端到端干跑，确认 JSON 含真实 usage 与会话 ID，再执行 12 次。
2. 若继续用当前单 Agent 运行时：仅可做“执行通道/几何验证”工程试验，不能作为 Cold Start vs Skill Prepared 的正式 Token 对照，也不能声称独立 Agent 完成；进程内 `create_agent` 委派继承原请求且无 usage/会话标识，不适合作为正式运行器，不应把同一会话/委派结果当 12 次独立样本。
3. 在隔离实验 profile 中按需注册 Sculta MCP（不安装到生产 Agent），重新验证 Agent 工具发现、调用日志与 Token 统计。
4. 新问题编号见本目录 `GAP.md` 的 `SCULTA-GAP-036` 起；未关闭任何旧 GAP。