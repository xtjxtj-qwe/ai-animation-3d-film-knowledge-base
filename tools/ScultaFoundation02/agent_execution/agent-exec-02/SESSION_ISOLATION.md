# SESSION_ISOLATION：独立会话隔离验证

## 当前状态

**NOT_VERIFIED_BLOCKED_BY_AUTH。** 已验证会话数：0；`session_ids`：空；原始会话轨迹：无。阻塞原因为官方运行器尚未授权，无法启动任何真实 Agent 会话。

`evidence/sessions/session_status.json` 记录了该状态。没有伪造 session_id 或轨迹。

## 最低隔离要求

1. 每次运行启动新会话；不得复用之前的 session_id 或对话历史。
2. 每次运行使用新的独立工作目录，不能继承其他实验的附件、隐藏上下文、历史文件或缓存轨迹。
3. Cold Start：不向 Agent 提供专门编写的 Sculta Skill，不提前注入当前对象答案；允许正常帮助文档与工具发现，并记录探索消耗。
4. Skill Prepared：只加载冻结的 Skill 版本，记录 Skill 文件路径与 SHA256；不同实验之间不得改变 Skill 内容。
5. 将每个 `session_id` 一对一映射到 `run_id`，保存原始轨迹、工具调用、失败、重试和结果。
6. 授权 profile 与实验工作区分离：登录态 profile 仅用于认证；实验产物与会话轨迹放在独立运行目录和 `evidence/sessions/`。

## 授权后计划验证步骤

1. 创建临时实验工作目录（例如 `.local/sessions/<run_id>/workspace`），确认目录为空，且不含 Skill 文件（Cold Start）或只包含冻结 Skill 版本（Skill Prepared）。
2. 在隔离 `CODEBUDDY_CONFIG_DIR` 下使用官方 CLI 的 `--session-id`（或让 CLI 自动生成）启动新会话，使用 `--output-format stream-json` 保存原始 JSONL 轨迹。
3. 运行第二个独立会话，确认两次 `session_id` 不同且各自对应唯一 `run_id`。
4. 检查第二个会话的系统消息/上下文中不包含第一个会话的对话内容、附件或工作区文件。
5. 保存原始轨迹、命令、退出码、stdout/stderr、SHA256 到 `evidence/sessions/`。
6. 验证结果为 PASS 后，才可进入法兰干跑。

## 当前阻塞证据

- `evidence/auth/auth_status.json`
- `evidence/sessions/session_status.json`
- `logs/auth_probe.log`

本任务只验证独立会话能力，不执行 Cold Start 与 Skill Prepared 的完整对照矩阵；未授权前不执行任何会话运行。