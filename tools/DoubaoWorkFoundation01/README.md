# TASK-DOUBAO-WORK-01：豆包工作 Agent 接入能力调查与最小验证

## 1. 任务状态

- **状态**：环境调查、公开文档核对、最小真实工具调用验证完成；**等待独立审核**。
- **未授权**：没有用户授权，未安装官方或第三方 CLI，未启动浏览器/扫码授权，未读取任何凭据，未修改 `.local/` 配置。
- **未启动 Agent 建模与 Token 实验**：未启动独立 Agent 运行、未执行法兰建模、未执行 12 次或 36 次对照实验、未启动 TASK-SCULTA-03 或 Stage33、未归档 TASK-SCULTA-02。
- **Token 结论**：当前没有真实 A 类 `input/output/total_tokens` 数据；没有用估算值填充；本地轨迹没有 `usage`、`model`、`session_id` 字段。
- **独立会话**：尚未验证独立会话（官方 CLI 未安装/未登录）。
- **历史基线**：`tools/ScultaFoundation02/` 等既有成果只读保留；原阻塞包验证结果仅代表历史阻塞包，不代表本任务或端到端实验已通过。

## 2. 仓库与分支

| 项目 | 值 |
|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 本地路径 | `<REPO_ROOT>` |
| 任务分支 | `tools/doubao-work-foundation-01` |
| 创建基线 | `46b66c1e58b73bec920f71b046e33089d86164b9` |
| 受保护 `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改） |
| 新增范围 | 仅 `tools/DoubaoWorkFoundation01/` |

## 3. 调查结论摘要

### 3.1 本地环境（实测）

- Windows 10 家庭版 `10.0.19045`，x64；PowerShell `7.6.4 (Core)`。
- 豆包桌面端：进程 `Doubao.exe`，文件版本 `147.0.7727.149`，ProductName `Doubao`，公司 `Beijing Chuntian Zhiyun Technology Co., Ltd.`。
- Node `v22.23.2`（win32-x64）、npm `10.9.8`、Git `2.56.0.windows.3`。
- Blender `4.5.10 LTS` 已安装于 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`。
- Sculta CLI `0.4.7` 与 Sculta MCP Server 入口文件均存在；可用 `node ...\sculta.mjs --version` 调用（退出码 0）。
- Three.js `0.160.0`（r160）可导入；GLTFLoader 可解析本地探针 GLB。
- 官方豆包 CLI `@bytedance/doubao-cli`：**当前环境未安装**（`doubao --version` 退出码 1，命令不存在）；npm 元数据可查到官方包 `2.41.1`，但本次未安装。

### 3.2 能力结论

已实际验证（VERIFIED）：

- 读取指定本地文件、创建无敏感信息本地文件、执行安全本地命令。
- 调用本地 CLI 工具：Sculta CLI 创建简单几何并导出 GLB（仅能力探针，不是建模实验）。
- 当前会话可发现本地已安装 Skill 目录（工作区内置技能 48 个、`~/.agents/skills` 12 个）。
- 本地 Agent 轨迹文件存在且可读取，包含 `tool_calls` 与工具结果角色；但不含平台 Token/模型/会话字段。

仅有官方文档依据（DOCUMENTED）：

- 豆包工作帮助中心的 MCP 连接器、CLI 连接器、Skill 包格式与 AI 同事插件管理。
- 独立官方 `@bytedance/doubao-cli` 的安装、扫码登录、`-p` 非交互模式、`--list`/`--resume`/`--export` 等命令。
- 官方 CLI 的会话导出 JSON 功能；是否含 Token usage 字段尚未验证。

当前不可用或未验证：

- 当前会话工具列表未暴露 Sculta MCP 工具（`tool_search` 查询无匹配）；未配置独立 MCP 测试连接（不允许改生产配置）。
- 未安装官方 CLI，未验证独立会话、模型标识、session_id 或 Token usage。
- 未测试桌面端 UI 的插件/CLI 扩展/MCP 连接器配置与任务记录 UI 导出。

## 4. 交付文件

- `ENVIRONMENT_AUDIT.md`：本地环境实测记录。
- `DOUBAO_CAPABILITY_MATRIX.md`：客户端能力矩阵与状态标记。
- `INTEGRATION_OPTIONS.md`：CLI、Skill、MCP 接入方案比较与建议。
- `TOKEN_SESSION_AUDIT.md`：Token 与会话数据可用性分级审计。
- `MINIMAL_TEST_REPORT.md`：真实工具调用测试结果与失败边界。
- `GAP.md`：未解决问题、限制与解除条件。
- `evidence/EVIDENCE_INDEX.md`：证据索引（含文件 SHA256）。
- `evidence/`：原始日志、版本/退出码、探针模型与 GLB 等非敏感证据。
- `skill_draft/SKILL.md`：建议的独立豆包 Skill 草案；**未安装到任何生产环境**。
- `scripts/`：可重复执行的探针、最小测试与验证脚本；其中 `scripts/verify_evidence_index.mjs` 用于逐项校验证据索引的存在性、字节数与 SHA256。
- `logs/`：汇总探针日志与最终保护验证日志。
- `FIX02_VALIDATION_REPORT.md`：FIX-02 证据索引一致性修复、根因、提交前日志与最终提交后 `--no-write` 复核记录。

## 5. 与既有 Sculta 基线的关系

- 历史基线保持原样：Sculta 0.4.7 + Blender 4.5.10 LTS 的 CLI 通道可用；既有 Agent 对照试验因无授权/无真实 Token 仍为阻塞状态。
- 本任务没有复用或修改 Sculta 的历史证据、GAP 或 `.local/` 登录配置。
- 本轮只新增独立目录 `tools/DoubaoWorkFoundation01/` 内的调查、证据、脚本和草案。

## 6. 能否进入下一阶段

**结论：具备“受控下一步验证”的前置条件，但不具备直接进入正式 12/36 次对照实验的条件。**

建议先由用户确认：是否允许安装官方 `@bytedance/doubao-cli`、是否允许在隔离配置下进行用户扫码登录；授权后先做 1 次最小非交互测试，检查 `--list`/`--export` 是否提供真实 `session_id`、模型标识及 A 类 Token usage，再决定是否进入正式实验。详见 `GAP.md` 与 `INTEGRATION_OPTIONS.md`。

> 隐私脱敏说明：本文中的 `<USER_PROFILE>`、`<REPO_ROOT>` 及仓库相对路径为 **REDACTED_FOR_PRIVACY** 脱敏结果，不是原始绝对执行路径；技术结论、版本号、命令参数、退出码、结果、SHA256、几何尺寸与时间戳保持不变。
