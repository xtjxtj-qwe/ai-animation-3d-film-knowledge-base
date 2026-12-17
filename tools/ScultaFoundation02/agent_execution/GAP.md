# Agent 执行试验 GAP（TASK-SCULTA-02-AGENT-EXEC-01）

本任务新增问题从 `SCULTA-GAP-036` 起编号；**不关闭、不修改此前的 SCULTA-GAP-001～035**。此前已验收的 `tools/ScultaFoundation02/GAP.md`、原始实验数据与报告保持不变。

## SCULTA-GAP-036：当前 Agent 运行时未向 Agent 暴露平台真实 Token usage、模型标识与会话 ID

- **问题描述**：当前执行环境（Doubao 桌面端 Agent 模式，文件版本 147.0.7727.149，`sandbox=Local`）不提供平台 usage/Token 统计接口；本地 trajectory 消息键仅含 `role/content/tool_calls/tool_call_id`，无 `usage`、`model`、`session_id` 字段；工具集中也没有 Token/会话导出工具。输入 Token、输出 Token、总 Token、模型、会话标识均为不可得（D 类）。
- **影响范围**：阻塞全部 12 次初步 Agent 试运行的正式 Token 采集；无法计算 Sculta/Blender、Cold Start/Skill Prepared 的平均 Token、差异、Skill 影响、失败修复附加消耗、质量-Token 关系与 Token 节省率；使原 36 次 Agent 对照继续不可执行。不影响 Sculta CLI/Blender 本地建模通道本身。
- **证据**：`ENVIRONMENT_AUDIT.md` 第 5–6 节；`evidence/environment_probe/agent_runtime/runtime_observations.json`（消息计数 169，`messages_with_top_level_usage_field=0`、`model=0`、`session_id=0`，`token_usage_api_available_to_agent=false`）；`evidence/environment_probe/agent_runtime/obs_command.json` 与 `obs_command.stdout.txt`；`evidence/pilot_token_analysis.json`（`INSUFFICIENT_DATA_ALL_UNAVAILABLE`）。
- **当前状态**：OPEN（阻塞）。
- **解决条件**：获得平台/模型提供方出具的每 run 可追溯 usage 记录（至少 `input_tokens`、`output_tokens`、`total_tokens`、模型名称/版本、会话 ID、平台记录定位符/导出文件），且可被 Agent 或实验脚本读取并绑定到 `run_id`；A 类数据为整数才可写入正式 Token 字段。
- **后续建议**：向平台申请 usage 导出 API/管理控制台导出；或使用经批准、支持 `--output-format json` 返回真实 usage 与 `session_id` 的 Agent 运行器；先用 1 次干跑核对 usage 记录与独立计费/日志一致后，再恢复 12 次试运行与 36 次规划。

## SCULTA-GAP-037：本机 WorkBuddy 打包 CLI 无头模式需要交互认证，不能作为隔离 Agent 运行器

- **问题描述**：本机安装 WorkBuddy 5.13.2，其打包 CLI（`@genie/agent-cli 2.185.0`，`codebuddy-lite-wb.mjs`）版本/帮助可运行且理论支持 `-p --output-format json --session-id --model`，但在当前执行环境中执行无头探测时 stderr 返回 `Authentication required. Please use /login command to sign in to your account`，stdout 为空，无任何会话/usage 输出；另一个入口 `bin/codebuddy` 因缺少 `dist/codebuddy` 直接失败。当前 Agent 运行时也非 WorkBuddy 应用会话，不能借用其交互登录态。
- **影响范围**：无法用 WorkBuddy 无头 CLI 程序化启动 12 个独立 Agent 会话，也无法获得其每会话 token 统计；备选执行通道不可用。未影响当前 Sculta/Blender 本地执行能力。
- **证据**：`evidence/environment_probe/workbuddy_cli/version_command.json`（stdout `2.185.0`）、`help_command.json`（含 `-p`/`--output-format`/`--session-id` 选项）、`headless_probe_command.json`（exit_code 0 但 stdout_bytes 0）、`headless_probe_command.stderr.txt`（`Authentication required. Please use /login command to sign in to your account`）；`logs/environment_probe.log` 中 `workbuddy_cli_headless_probe` 段。
- **当前状态**：OPEN（阻塞）。
- **解决条件**：由用户/管理员在隔离实验环境完成 WorkBuddy CLI 的授权登录，或提供已授权的官方非交互 API/运行器；验证一次无头调用能返回有效 JSON（含 `session_id`、模型、usage）且不会修改生产 Agent 配置。
- **后续建议**：不要在实验脚本中提取或复用桌面客户端凭据；优先使用官方支持的可审计非交互接口。授权可由用户人工完成后再运行探测脚本。

## SCULTA-GAP-038：Sculta MCP 服务端可用但当前 Agent 平台未注册/不可发现

- **问题描述**：本机 `sculta-mcp 0.4.7` stdio 服务可通过 raw JSON-RPC 初始化并列出 `eval/inspect/tx/export` 四个工具，且 eval/inspect 实际可用；但当前 Agent 工具注册表没有 Sculta MCP 工具，工具搜索也无可发现的 Sculta MCP 入口。因此“Sculta MCP 能被 Agent 正常发现和调用”为否。
- **影响范围**：无法在当前平台验证基于 MCP 的 Agent 工具发现、调用日志与 Token 统计路径；不影响 Sculta CLI 通道完成建模。若未来依赖 MCP 作为 Skill Prepared 工具链，需先解决。
- **证据**：`evidence/environment_probe/sculta_mcp_stdio/mcp_probe_result.json`（`serverInfo={name:"sculta-mcp",version:"0.4.7"}`，工具 `eval,inspect,tx,export`，eval/inspect ok，导出 `mcp_root/mcp_probe.glb` 5348 B SHA256 `f221ba99b03c867a4148e16d1c3656f306f258e83c8ad0d833d93bb6911e563e`）；`mcp_transcript.jsonl`；`evidence/environment_probe/agent_runtime/tool_registry_observations.json`（当前平台未出现 Sculta MCP 工具）；未修改任何生产 MCP 配置。
- **当前状态**：OPEN（非 CLI 阻塞项；对 MCP 路径阻塞）。
- **解决条件**：在隔离实验 profile/单次运行配置中显式注册 Sculta MCP（仅实验目录，不安装到生产 Agent），并实际验证 Agent 工具列表发现、工具调用、输入输出日志与权限沙箱。
- **后续建议**：下一轮试验前以临时 `--mcp-config` 或隔离配置注入 `sculta mcp --root <run_dir>`，先做 1 次发现/调用验证；记录 MCP 工具调用次数与输出，不修改默认生产配置。

## SCULTA-GAP-039：当前单 MainAgent 运行时无法提供独立、隔离、可追溯的 Cold Start / Skill Prepared Agent 会话

- **问题描述**：当前审计运行时是单一 MainAgent 会话；工具集中虽有进程内整任务委派 `create_agent`（仅 OrganizerAgent），但不向调用方返回平台 `session_id`、模型 ID 或 Token usage，且自动继承原始用户请求与附件，无法保证 Cold Start 无本任务先验/参考知识隔离，也没有独立原始会话 usage 导出，不能作为面向 12 次对照的实验运行器。同一会话已包含本任务背景与参考模型知识，更不能冒充 Cold Start 或独立重复样本。WorkBuddy 无头 CLI 又受认证阻塞（SCULTA-GAP-037），因此无法为 12 条计划运行建立独立 `session_id`、隔离工作区、完整原始会话日志与每 run 工具/重试统计。
- **影响范围**：无法验证“Agent 从任务理解到最终导出的全过程可追溯”，无法满足公平对照所需 Cold Start 无先验/无参考解法隔离、独立重复与失败样本保留；因此 12 次试运行整体 `BLOCKED`，不能执行或生成任何模型/Token 结果。
- **证据**：`ENVIRONMENT_AUDIT.md` 第 2、5、6 节；`evidence/environment_probe/agent_runtime/runtime_observations.json`（当前单会话 trajectory 结构、无 session_id/模型/usage 字段、`in_process_delegation_observation.suitable_as_isolated_12_run_benchmark_executor=false`）；`evidence/environment_probe/agent_runtime/tool_registry_observations.json`（create_agent 仅整任务委派、继承原请求、不返回 usage/model/session）；`evidence/environment_probe/workbuddy_cli/headless_probe_command.stderr.txt`（新会话认证阻塞）；`evidence/pilot_runs_manifest.json`（12/12 BLOCKED，0 执行）；`evidence/pilot_runs/README.md`（无任何输出）。
- **当前状态**：OPEN（阻塞）。
- **解决条件**：提供可授权、可脚本化的独立 Agent 会话运行器：每 run 新进程/新会话、独立工作目录、可注入无先验任务书或冻结 Skill、保存原始会话轨迹与工具调用/重试记录、输出平台 usage 与 `session_id`/模型；并验证 1 次干跑满足 Cold Start 隔离与可追溯。
- **后续建议**：接入经批准的 Agent Runner 后，先做 `SCULTA-COLD-FLANGE-01` 单次干跑，核对会话轨迹/usage/隔离性/输出哈希；通过后再运行全部 12 次。当前阶段按任务要求停止 Token 对照实验，不将能力探针冒充 Agent 试运行，不启动完整 36 次或 TASK-SCULTA-03/Stage33。