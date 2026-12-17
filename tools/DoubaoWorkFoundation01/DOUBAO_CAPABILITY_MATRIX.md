# 豆包工作客户端能力矩阵（TASK-DOUBAO-WORK-01）

状态图例：**VERIFIED** = 本机实际运行验证；**DOCUMENTED** = 仅有官方文档依据；**UNAVAILABLE** = 当前环境不支持或无法访问；**NOT_TESTED** = 尚未验证（或按任务保护要求未执行）。

> 说明：安装目录中存在 `mcp_helper.dll`、`terminal_conpty` 等文件只视为结构迹象，**不据此判定能力可用**。

| 能力项 | 状态 | 依据（实测/文档） | 边界与说明 |
|---|---|---|---|
| 产品名称与版本 | **VERIFIED** | 运行中 `Doubao.exe` 18 个进程；`FileVersionInfo`：`ProductName=Doubao`、`FileVersion=147.0.7727.149`、公司 `Beijing Chuntian Zhiyun Technology Co., Ltd.`，路径 `D:\Program Files\Doubao\app\Doubao.exe` | 只确认文件版本与进程；未将 147.x 与帮助中心“豆包工作 V2.39.7+”直接等同 |
| 当前工作模式 | **VERIFIED** | 当前会话在本地电脑执行，权限策略为“按需确认”；实际 PowerShell 命令已在本机执行并产出证据 | 当前会话模式已验证；UI 中其他可切换模式列表未逐一验证 |
| 可用 Agent 模式 | **NOT_TESTED** | 当前会话自身以 MainAgent 工作流运行；工具定义显示可派生 `OrganizerAgent`，但本任务禁止启动独立 Agent，未调用 `create_agent` | 不把“工具存在”当成“独立隔离 Agent 运行器已可用” |
| 本地文件读取 | **VERIFIED** | `Read` 工具读取 `evidence/minimal_tests/input/specimen_read.txt`；脚本再次读取并验证标记 `READ_PROBE_OK_7f3a`，退出码 0，文件 126 B，SHA256 `78ae7713...0bf00c996` | 读取仅限授权项目目录内非敏感测试文件；未读取凭据 |
| 本地文件写入 | **VERIFIED** | 脚本/工具在 `evidence/minimal_tests/output/created_by_doubao_work.txt` 创建无敏感文件，100 B，SHA256 `08fd7793...933375bb`，回读一致 | 仅写入 `tools/DoubaoWorkFoundation01/` 内；未改动既有受保护目录 |
| 终端 / 命令行执行 | **VERIFIED** | PowerShell 7.6.4 执行 `node`、`git`、`sculta` 等命令；最小命令测试 `node -e "console.log('LOCAL_CMD_PROBE_OK_7f3a')"` 退出码 0；`git branch/HEAD` 退出码 0 | 未执行删除、发布、安装等风险命令 |
| 本地 CLI 工具调用 | **VERIFIED** | 以固定路径调用 Sculta CLI 0.4.7：`node ...\sculta.mjs eval --scene --json --out probe_model.glb probe_model.sculta`，退出码 0，产出 `probe_model.glb` 5580 B，magic `glTF`，SHA256 `94c4af97...2231264` | 仅简单几何能力探针，不是建模实验；不等于已完成 MCP 接入或 Agent 建模 |
| 本地 CLI 扩展（官方插件/CLI 连接器机制） | **DOCUMENTED** | 官方开放平台文档：插件包可用 `com.doubao/cli.json` 声明 CLI 扩展，仅豆包电脑版支持且需配套 Skill；豆包工作帮助中心列出 CLI 连接器（执行 Shell 命令调用本地程序/脚本） | 本机未安装/配置任何插件或 CLI 连接器；当前会话无插件安装入口，未修改生产配置 |
| 官方独立 `@bytedance/doubao-cli` | **UNAVAILABLE** | 当前 PATH 无 `doubao`；`cmd /c doubao --version` 退出码 1，stderr `'doubao' is not recognized...`；npm 全局无该包、npm 前缀下无 `doubao.cmd` | 官方 npm 包存在（`npm view` 显示 `2.41.1`，`bin.doubao=scripts/run.cjs`），但本任务未获安装授权，**未安装、未登录** |
| Skill 支持（当前会话） | **VERIFIED** | 本地 `<USER_PROFILE>\...\agent_mode\workspace\.skills` 存在 48 个技能目录；`<USER_PROFILE>\.agents\skills` 存在 12 个技能目录；当前会话系统技能清单可发现这些技能 | 仅验证“技能目录/会话发现”可用；未在本次额外执行某个具体技能 |
| 自定义 Skill 上传/安装 | **DOCUMENTED** | 官方帮助中心：豆包工作 V2.39.7+ AI 同事可添加技能；`.zip`/`.skill` 根目录须含带 YAML `name`/`description` 的 `SKILL.md` | 未安装本任务 `skill_draft/SKILL.md`；未在桌面端 UI 实操上传，属于未实测文档能力 |
| MCP 连接器（平台能力） | **DOCUMENTED** | 官方帮助中心列出 MCP 连接器（标准协议调用外部工具服务）；开放平台插件规范通过 `mcp.json` 声明 MCP Server | 仅有官方文档依据；当前客户端 UI 中是否已启用该连接器未实测 |
| 当前会话调用 Sculta MCP 工具 | **UNAVAILABLE** | 运行 `tool_search` 查询 Sculta MCP 工具，未返回任何 Sculta 工具；当前无运行中的 sculta/mcp 进程；Agent 工具列表无 Sculta MCP 工具 | 本地 Sculta MCP Server 入口存在且原始 stdio 探针能响应（`eval/inspect/tx/export`），但**未被注册到当前客户端工具注册表** |
| 配置独立 MCP 测试连接 | **NOT_TESTED** | 当前会话未提供隔离 MCP 注册/切换入口；任务要求不得修改现有 Sculta MCP 服务配置或生产 Agent 配置 | **未尝试连接，不输出模拟结果**；需在获批的客户端测试环境或官方 CLI 隔离配置下验证 |
| 配置本地 MCP Server | **NOT_TESTED** | 官方插件 MCP 文档面向远程 HTTPS MCP 服务；未找到官方桌面端直接配置任意本地 stdio MCP Server 的明确步骤 | 未验证本地 stdio MCP 是否能通过豆包工作连接；未改配置 |
| 读取本地工作目录 | **VERIFIED** | 实际读/写/执行均针对项目目录 `<REPO_ROOT>`；脚本 cwd 与证据路径均为该目录 | 仅项目授权目录；未读取私有配置目录内容 |
| 本地任务执行记录可追溯 | **VERIFIED** | 当前 Agent 工作区 `system/trajectory.jsonl` 存在且可读；schema 审计快照 498 行、JSON 解析错误 0，含 `role`/`tool_calls`/`content` 等字段（证据 `evidence/client/session_trace_audit.json`） | 轨迹是内部工作区快照，不是平台正式导出接口；记录随会话追加变化，SHA256 仅代表采样快照 |
| 导出任务执行记录（桌面端 UI） | **NOT_TESTED** | 未在桌面端 UI 找到/点击正式导出入口 | 未验证 UI 导出文件格式 |
| 导出任务执行记录（官方 CLI） | **DOCUMENTED** | 官方 CLI 更新日志：`doubao --export <会话ID>` 将指定会话导为 JSON；`--list` 可查会话 ID | CLI 未安装/未登录，导出结果字段（是否含 model/session/usage）**未实测** |
| 获取 model_id / 模型名称 | **UNAVAILABLE** | 当前轨迹 schema 审计未发现 `model` 字段；官方帮助中心未给出可导出字段；CLI `/status` 或 banner 可能显示但未实测 | 不将界面显示文字或推测值当作可追溯 model_id |
| 获取 session_id | **UNAVAILABLE** | 当前轨迹 schema 审计未发现 `session_id`/`sessionId`/`conversation_id` 字段；工作区路径目录名不等同平台会话字段 | CLI `--list`/`--resume <session-id>`/`--export <会话ID>` 为文档能力，未安装验证 |
| 获取 input/output/total_tokens | **UNAVAILABLE** | 当前轨迹 schema 审计未发现 `usage`/`token` 字段；官方“AI 同事用量与额度”仅说明额度消耗与用量趋势/日志，无 Token 级字段；CLI 文档未声明返回 usage | 当前真实 A 类 Token 数据为 0 条；未用估算值（C 类）替代 |

## 关键证据索引

- 客户端与 CLI 探测：`evidence/client/client_probe.json`、`client_probe.log`
- 轨迹 schema 审计：`evidence/client/session_trace_audit.json`、`.log`
- 环境探测：`evidence/environment/environment_probe.json`、`.log`
- 原始 stdio MCP 探针：`evidence/environment/sculta_mcp_stdio_probe.json`
- 最小工具测试：`evidence/minimal_tests/minimal_tests.json`、`.log`
- 官方文档记录：`evidence/official_docs/sources.json`、`sources.md`

> 隐私脱敏说明：本文中的 `<USER_PROFILE>`、`<REPO_ROOT>` 及仓库相对路径为 **REDACTED_FOR_PRIVACY** 脱敏结果，不是原始绝对执行路径；技术结论、版本号、命令参数、退出码、结果、SHA256、几何尺寸与时间戳保持不变。
