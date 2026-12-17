# RUNNER_OPTIONS：官方运行器与授权路径调查

调查日期：2026-12-18（Asia/Shanghai）。本文件只记录实际查证结果；标记为“未验证”的能力不得当作已通过。

## 候选方案对照

| 候选 | 官方性 / 来源 | 认证要求 | 非交互与会话隔离 | usage 来源 | 工具调用支持 | 当前结论 |
| --- | --- | --- | --- | --- | --- | --- |
| **A1. 官方 npm CLI `@tencent-ai/codebuddy-code`** | 腾讯官方 npm 包；官方文档 `https://www.workbuddy.ai/docs/cli/headless`、`https://www.workbuddy.ai/docs/cli/cli-reference`；`npm view` 观测版本 `2.191.3` | 交互式官方登录（浏览器 OAuth）或官方支持的 `CODEBUDDY_API_KEY` / `CODEBUDDY_AUTH_TOKEN`；禁止脚本读取桌面凭据 | 支持 `-p`、`--output-format text/json/stream-json`、`--session-id`、`--model`、`--settings`、`--allowedTools`、`--mcp-config`；`CODEBUDDY_CONFIG_DIR` 可隔离配置/数据目录 | 官方文档明确：JSON 输出含 metadata（session ID、usage 等）；`stream-json` 的 `result.usage` 为会话累计 token，并有 `usage_update` 事件；具体字段需授权后实测 | 完整 CLI 工具链（文件、Shell、MCP、权限控制） | **推荐主方案**；尚未安装/授权，待用户按 `AUTH_SETUP.md` 操作 |
| **A2. 官方 Python SDK（CodeBuddy SDK）** | 官方文档 `https://www.codebuddy.ai/docs/cli/sdk-python` | 文档提供 `authenticate()` 两阶段登录 URL 流程 | 面向程序化会话，可传 session/model/tools | 预期可取得结构化结果，具体 usage 字段未实测 | 支持 Agent 工具与 MCP（需进一步核对版本） | **备选方案**；若 CLI JSON 字段不足，再评估 SDK |
| **A3. 本机 WorkBuddy 打包 CLI `@genie/agent-cli 2.185.0`（`codebuddy-lite-wb.mjs`）** | 随 WorkBuddy 桌面端 5.13.2 打包，属于官方组件，但为 lite-wb 子集；当前无全局 `codebuddy` 命令 | 无头调用要求交互 `/login`；本次未读取桌面凭据 | `--help` 显示支持 `-p`、JSON/stream-json、`--session-id` 等；实际无头调用因未认证失败 | 未取得任何 usage | 未取得工具调用；理论上 lite 子集能力不等同完整 CLI | **仅作阻塞证据与参考**；不推荐直接操作桌面安装内部入口作为正式运行器 |
| **A4. 第三方 npm `workbuddy-cli 1.5.0`** | 社区开源项目 `github.com/backtomyfuture/workbuddy-cli`（MIT，作者 backtomyfuture），**不是腾讯官方文档确认的官方运行器** | `workbuddy login` 浏览器登录并保存 `~/.workbuddy-cli/auth.json`；或 API key | 支持 `--session-id`、`--json`、`--model`；ACP 提供 `read_file/list_dir/write_file/bash` | 文档未给出明确的官方 usage 字段契约，不能保证 A 类 Token | 工具集有限，且为第三方实现 | **不作为正式方案**；除非后续有官方书面认可与 usage 字段验证 |
| **A5. 模型提供方原始 API** | 官方 API 可用，但只提供模型补全 | API Key | 无完整 Agent 工具循环与会话工具链 | 有模型 token usage，但不是完整 Agent 运行成本 | 无内置 Agent 工具链 | **仅可用于模型级诊断**；不得把模型 API usage 误当作完整 Agent 工作流成本 |
| **A6. 当前 Doubao 桌面端 Agent 模式运行时** | 当前对话所在运行时 | 已由当前客户端登录，但不暴露可迁移的独立运行器授权 | 无独立 session_id / 会话隔离接口；`create_agent` 继承原始请求和附件 | 本地 trajectory 无 usage/model/session 字段 | 有工具但不可作为受控实验运行器 | **不满足要求**（继承 AGENT-EXEC-01 结论） |

## 推荐方案

推荐 **A1：官方 `@tencent-ai/codebuddy-code` CLI + 独立 `CODEBUDDY_CONFIG_DIR` profile**。

理由：
1. 官方文档明确支持非交互 `-p`、JSON/stream-json、`--session-id`、模型和工具权限参数。
2. 官方文档直接说明 JSON metadata 和 `result.usage`，最可能满足 A 类 Token 采集要求；字段仍需登录后实测确认。
3. `CODEBUDDY_CONFIG_DIR` 可把授权数据和运行数据放到仓库忽略目录 `.local/`，不触碰生产 Agent 默认配置。
4. 相比第三方包，官方来源明确，授权路径可审计。

## 已知限制与待验证项

- 尚未安装 `@tencent-ai/codebuddy-code@2.191.3`，尚未进行官方登录，因此以下均为“理论支持、待实测”：
  - JSON 输出中 `session_id`、`model`、`usage.input_tokens` / `usage.output_tokens` / `usage.total_tokens` 的准确字段名与层级；
  - `stream-json` 的 `usage_update` 与 `result.usage` 是否会重复计数（已遵循文档：以 `result.usage` 为会话累计，不重复累加事件）；
  - 独立 `CODEBUDDY_CONFIG_DIR` 是否完全隔离历史会话与工具配置（需在临时工作目录中实测）；
  - 工具调用次数、重试次数、缓存/推理 token 字段是否直接提供；
  - 本机打包 CLI 2.185.0 与 npm 2.191.3 的行为差异。
- 官方 CLI 的 `-p` 单次模式需要 `-y` 或权限参数才能执行文件/命令工具；实验必须在隔离工作目录与受限 `--allowedTools` 下运行。
- 授权凭据不得进入 Git；`.local/` 已加入任务目录 `.gitignore`。

## 官方来源（查证日期 2026-12-18）

- Headless Mode：https://www.workbuddy.ai/docs/cli/headless
- CLI Reference：https://www.workbuddy.ai/docs/cli/cli-reference
- Environment Variables：https://www.codebuddy.ai/docs/cli/env-vars
- Settings：https://www.workbuddy.ai/docs/cli/settings
- Python SDK：https://www.codebuddy.ai/docs/cli/sdk-python
- CLI Login 安装文档：https://www.codebuddy.ai/docs/enterprise/219301053192712192
- 第三方包（仅调查，不推荐）：https://www.npmjs.com/package/workbuddy-cli

## 本地实测证据

- `evidence/auth/auth_status.json`
- `evidence/auth/official_cli_npm_metadata.cmd.json`：npm 观测版本 `2.191.3`
- `evidence/auth/bundled_cli_version.cmd.json`：打包 CLI 版本 `2.185.0`
- `evidence/auth/bundled_cli_headless_minimal.cmd.json`：exit 0，stdout 空，stderr `Authentication required. Please use /login command to sign in to your account`
- `logs/auth_probe.log`