# 官方接入文档核对记录（TASK-DOUBAO-WORK-01）

核对日期：2026-12-18（Asia/Shanghai）。仅通过公开文档 `web_fetch` 读取，无登录、无凭据读取。

## 1. 官方支持的两类接入路径

- **插件与技能（装入豆包/豆包工作）**：开发者按 `plugin.json` + `skills/` + 可选 `mcp.json` / `com.doubao/cli.json` 组织插件包，经审核发布。来源：<https://open.doubao.com/document>、<https://open.doubao.com/document/plugin-docs-center/getting-started/what-is-plugin>、<https://open.doubao.com/document/plugin-docs-center/getting-started/core-concepts/plugin-package-structure-plugin-json>。
- **OpenAPI（把豆包接入自有产品）**：与本地客户端工具调用无关，不能作为当前客户端本地执行能力的证明。来源：<https://open.doubao.com/document/doubao-developer-guide/openapi-call-flow>。

## 2. CLI

- 官方 npm 包名为 `@bytedance/doubao-cli`，默认 latest；支持 Windows x64，要求 Node.js 18+；可独立运行，无需启动桌面端。登录需要用户扫码 `doubao login --qr=png`，随后用 `doubao auth status --verify` 验证。来源：<https://www.doubao.com/work/docs/zh-cn/articles/247733152152-install-cli-agent>。
- 本地工具：文件读写、Bash、Grep、Glob；支持读取 `AGENTS.md` 与本地 Skill 目录（`~/Doubao/skills`、`~/.agents/skills` 等，以及工作区级 `/.doubao/skills` 等）。来源：<https://www.doubao.com/work/docs/zh-cn/articles/870164132353-cli-terminal>。
- 非交互参数：`-p`、`-C <dir>`、`--model`、`--effort`、`--permission-mode`、`--list`、`--resume <session-id>`、`--service-start`。文档未声明标准输出提供 JSON 或 Token usage 字段。来源：<https://www.doubao.com/work/docs/zh-cn/articles/376493082444>。
- 会话导出：2026.11 更新日志记录 `doubao --export <会话ID>` 导出 JSON，会话 ID 用 `doubao --list` 查询；未说明是否包含 Token usage。来源：<https://www.doubao.com/work/docs/zh-cn/articles/571688244493>。
- npm 元数据实测（仅查询、未安装）：`@bytedance/doubao-cli` 当前版本 `2.41.1`，`bin.doubao = scripts/run.cjs`。见 `evidence/client/client_probe.json`。
- 第三方 npm 包 `doubao-cli`（GitHub `Fullstop000/doubao-cli`）非官方包名，本次仅列为候选，未安装/评估/接入。来源：<https://www.npmjs.com/package/doubao-cli>。

## 3. Skill

- 技能由 `SKILL.md` 描述，使用 YAML `name` / `description`；豆包工作 AI 同事上传的 `.zip` 或 `.skill` 包根目录必须含带 YAML 元数据的 `SKILL.md`。来源：<https://www.doubao.com/work/docs/zh-cn/articles/516785454723-ai-coworker-plugins-skills>、<https://open.doubao.com/document/plugin-docs-center/build/mcp-server-development/plugin-development-spec/skill-development>。
- 豆包工作 V2.39.7 及以上版本说明适用于 AI 同事的插件/技能管理；本次安装的桌面端文件版本为 `147.0.7727.149`，两者版本体系不同，不能直接等同或据此宣布“UI 已支持”，仍需界面/账号实测。

## 4. MCP

- 豆包工作帮助中心列出 MCP 连接器（标准协议调用外部工具服务）与 CLI 连接器（Shell 命令调用本地程序/脚本）。来源：<https://www.doubao.com/work/docs/zh-cn/articles/516785454723-ai-coworker-plugins-skills>。
- 开放平台插件 MCP Server 规范面向独立部署的远程 HTTPS 服务；本轮未找到官方桌面端“直接配置任意本地 stdio MCP Server”的独立步骤说明。来源：<https://open.doubao.com/document/plugin-docs-center/build/mcp-server-development/plugin-development-spec/mcp-server-development>。
- 本次没有修改任何生产 MCP/Agent 配置；当前会话工具注册表中未发现 Sculta MCP 工具（`tool_search` 查询无匹配）。本地 Sculta MCP 服务端仅通过原始 stdio 探针验证存在与响应，见 `evidence/environment/sculta_mcp_stdio_probe.json`。

## 5. 用量与 Token

- 官方“AI 同事用量与额度说明”只说明 AI 额度消耗、总览趋势、企业管理员用量详情/日志查询；未提供 `input_tokens` / `output_tokens` / `total_tokens` / `session_id` 字段或导出接口。来源：<https://www.doubao.com/work/docs/zh-cn/articles/205315927051-ai-coworker-credits>。
- 当前桌面端本地 Agent trace 仅含对话/工具调用结构；schema 审计未发现 `usage`、`token`、`model`、`session_id` 字段，见 `evidence/client/session_trace_audit.json`。
- CLI 文档也未声明 `-p` 返回 usage；`--export` 是否包含 usage 尚未实测（CLI 未安装、未授权）。因此当前无法提供真实 A 类 Token 数据。