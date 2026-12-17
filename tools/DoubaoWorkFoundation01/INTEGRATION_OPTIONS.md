# 接入方式调查与比较（TASK-DOUBAO-WORK-01）

调查日期：2026-12-18。依据：公开官方文档核对 + 本机只读/最小实测。详见 `evidence/official_docs/sources.md`、`evidence/official_docs/sources.json`。

## 1. 候选方案总览

| 方案 | 性质 | 当前状态 | 本地文件/命令 | Skill | MCP | 会话/用量可追溯性 | 适用性判断 |
|---|---|---|---|---|---|---|---|
| A. 当前豆包桌面端本地 Agent 模式（本会话） | 已安装客户端 | **VERIFIED**（文件读写、本地命令、Sculta CLI、技能目录） | 有（实测） | 本地技能目录已发现；UI 上传未测 | 当前未暴露 Sculta MCP 工具 | 本地 trajectory 有工具调用，但**无 model/session/token 字段** | 适合交互式调查和人工可控任务；**不足以作为自动化对照实验运行器** |
| B. 官方 `@bytedance/doubao-cli` | 官方 npm CLI，独立运行 | **DOCUMENTED / 未安装** | 文档声明支持 Read/Write/Bash/Grep/Glob | 文档支持读取 AGENTS.md 和本地 Skill 目录 | 文档未说明 MCP 配置细节 | 文档有 `--list`/`--resume`/`--export <会话ID>` JSON；**usage 字段未声明、未实测** | **最值得优先验证的官方路线**；需用户批准安装与扫码登录 |
| C. 官方插件中的 CLI 扩展 / 豆包工作 CLI 连接器 | 官方插件机制 | **DOCUMENTED / 未测试** | 文档称可执行 Shell 命令调用本地程序/脚本 | 插件包配套 Skill | 同插件体系可声明 MCP | 依赖平台插件日志/账号用量页面；未证实 Token 级数据 | 需要 V2.39.7+ 客户端/账号 UI 支持；适合后续做“生产级工具接入”，但本轮不安装/不改配置 |
| D. 官方 MCP 连接器 / 远程 MCP Server | 官方插件/连接器 | **DOCUMENTED / 未配置** | MCP 工具调用 | 配合 Skill 使用 | 官方插件 MCP 文档面向远程 HTTPS 服务 | 平台侧调用轨迹可能可查，未证实 usage | Sculta 当前是本地 **stdio** MCP；官方文档未给出桌面端直连本地 stdio 的明确步骤；改为远程 HTTPS 有部署/安全成本 |
| E. 第三方 `doubao-cli`（npm/GitHub） | 非官方第三方项目 | **仅候选，不接入** | 未评估 | 未评估 | 未评估 | 未评估 | 非官方包名，不得与 `@bytedance/doubao-cli` 混用；未经评估不接入 |

## 2. 各方案要点

### A. 当前桌面端本地 Agent 模式

- 实测可用：`Read` 读取测试文件；脚本创建无敏感测试文件；PowerShell 执行 node/git；调用 Sculta CLI 生成并导出 GLB；当前会话可发现本地 48 个内置技能 + 12 个用户技能目录。
- 关键限制：当前会话不是可编程的独立 Runner；没有暴露 `model_id`、`session_id`、`input/output/total_tokens`；无法在不改生产配置的前提下接入 Sculta MCP 工具。
- 结论：可用于人工监督下的调查与一次性验证，**不能直接承担 12/36 次对照实验的独立运行与 Token 采集**。

### B. 官方 `@bytedance/doubao-cli`（推荐优先验证）

官方文档能力（尚未实机验证）：

- 安装：`npm install -g '@bytedance/doubao-cli' --registry=https://registry.npmjs.org/`（官方安装指南）；要求 Node.js 18+、Windows x64；**本次未执行**。
- 登录：`doubao login --qr=png`（需用户扫码），`doubao auth status --verify` 验证；**本次未执行**。
- 非交互：`doubao -p "<prompt>"`、`-C <directory>`、`--model <model>`、`--effort Low|Medium|High`、`--permission-mode ask_always|ask_risky|always_allow`、`--list`、`--resume <session-id>`。
- 本地工具：文档列出文件读写、Bash、Grep、Glob；会读取工作目录 `AGENTS.md` 与本地 Skill 目录（包括 `~/Doubao/skills`、`~/.agents/skills` 等）。
- 记录导出：更新日志列出 `doubao --export <会话ID>` 导出 JSON；但**官方页面没有说明 JSON 是否包含 model/session/token usage，也没有 `--output-format json` 字段契约**。

推荐理由：官方维护、与现有桌面端解耦、可在隔离工作目录用 `-p` 做单次探针，最有可能回答“独立会话 + 模型标识 + 真实 usage 是否可得”。需验证项：先只做 1 次不调用建模工具的最小 `-p` 测试，再检查 `--list` 与 `--export` 输出字段；若仍无 A 类 usage，须继续寻找平台侧官方统计/管理导出渠道，不得估算冒充。

### C. 官方插件 CLI 扩展 / 豆包工作 CLI 连接器

- 文档依据：官方帮助中心“管理 AI 同事的插件和技能”（V2.39.7+）列出 MCP 连接器与 CLI 连接器；开放平台插件包可用 `com.doubao/cli.json` 声明 CLI 扩展（目前仅豆包电脑版支持，需 Skill 配套）。
- 适配方式：可将 `skill_draft/SKILL.md` 与 Sculta CLI 包装为插件/Skill；用户通过客户端授权后调用本地 `sculta.mjs`。
- 未验证点：当前桌面端文件版本 `147.0.7727.149` 与帮助中心 V2.39.7+ 的版本号体系不同；未在 UI 中验证插件安装、CLI 扩展授权、沙箱边界和权限提示；需要用户批准并可能涉及生产插件配置，**本轮不执行**。

### D. 官方 MCP 连接器 / 远程 MCP Server

- 文档依据：帮助中心 MCP 连接器为标准协议调用外部工具；开放平台插件规范用 `mcp.json` 声明 MCP Server，面向独立部署的远程 HTTPS 服务。
- 当前事实：本地 Sculta MCP Server 是 **stdio** 进程，原始 JSON-RPC 探针可列出 `eval/inspect/tx/export`，但当前豆包客户端工具注册表没有它（`tool_search` 无匹配）。
- 风险/成本：如果坚持走 MCP，需要确认官方是否支持本地 stdio（文档未见），或将 Sculta MCP 以受控远程 HTTPS 方式部署；后者涉及网络、认证与数据边界。**不建议在未澄清本地 stdio 支持前改造生产服务**。

### E. 第三方 `doubao-cli`

- 搜索结果存在第三方 npm 包 `doubao-cli`（GitHub `Fullstop000/doubao-cli`），与官方文档包名 `@bytedance/doubao-cli` 不同。
- 本轮未安装、未评估代码/安全、未接入；不纳入当前推荐路线。

## 3. 推荐路线（按阶段）

1. **阶段 1（已完成）**：当前桌面端能力事实核查 + 本地环境/CLI/几何导出最小验证 + 官方文档核对。
2. **阶段 2（待用户批准）**：
   - 请用户确认是否允许安装官方 `@bytedance/doubao-cli`；优先使用隔离/临时工作目录测试，不复制现有桌面端登录凭据。
   - 由用户按官方指南完成扫码登录；执行 `doubao --version`、`doubao auth status --verify`。
   - 在独立测试目录做 1 次最小 `-p` 非交互任务，不调用建模工具、不写项目证据目录；保存命令、退出码、stdout/stderr；检查 `doubao --list` 与 `doubao --export <会话ID>` 的 JSON 是否包含 model_id/session_id/token usage。
   - 若确认 A 类 usage 可得且满足独立会话要求，再提交后续实验准入申请；任何估算/推测只能标 C 类，不能计入 A 类。
3. **MCP 路线（并行评估，不阻塞 CLI 验证）**：向平台确认当前账号/客户端是否支持本地 stdio MCP 配置；只在独立测试配置下试连，禁止改动生产 MCP/Agent 配置。
4. **正式 12/36 次对照实验**：**当前仍禁止启动**；必须等待独立审核、用户授权与 A 类 Token/session 采集方案验证通过。