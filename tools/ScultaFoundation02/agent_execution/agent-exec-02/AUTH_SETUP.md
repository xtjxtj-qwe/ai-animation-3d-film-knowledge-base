# AUTH_SETUP：独立实验 profile 官方授权接入

## 当前状态

**等待用户操作。** 系统尚未安装官方 npm CLI，也没有在任何隔离 profile 中完成登录。现有证据只来自未认证探测：
- 打包 CLI `@genie/agent-cli 2.185.0`：无头调用返回 `Authentication required. Please use /login command to sign in to your account`（进程 exit 0，但 stdout 为空，无 session_id、无 usage）。
- 官方 npm 包 `@tencent-ai/codebuddy-code` 最新观测版本：`2.191.3`；本机 PATH 中没有全局 `codebuddy` / `cbc`。

未读取、复制、解析任何桌面客户端 token、Cookie 或认证文件。

## 需要用户执行的授权步骤（仅一次）

在 PowerShell 中进入任务目录，把官方 CLI 安装到仓库忽略的 `.local/` 并启动隔离 profile 的官方交互登录：

```powershell
Set-Location 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation02\agent_execution\agent-exec-02'
$env:CODEBUDDY_CONFIG_DIR = (Join-Path $PWD '.local\profile')
New-Item -ItemType Directory -Force .local\runner, .local\profile | Out-Null
npm install --prefix .local\runner --no-save @tencent-ai/codebuddy-code@2.191.3
$cli = '.\.local\runner\node_modules\@tencent-ai\codebuddy-code\bin\codebuddy'
node $cli
```

启动交互界面后，按界面提示完成登录（例如输入 `/login` 或选择官方登录入口），在浏览器完成官方授权后返回终端并退出。

安全要求：
1. 不要把任何 token、Cookie、`auth.json` 内容粘贴到对话、命令历史记录或仓库文件。
2. 不要将凭据写入 `evidence/`、`logs/` 或任何受 Git 跟踪的文件；`.local/` 已被 `.gitignore` 忽略。
3. 不要从桌面客户端复制凭据；只使用官方 CLI 的交互登录流程。
4. 如果 npm 安装或登录界面与上述说明不同，请把**不含敏感信息**的错误提示或界面文字发回，不要发送凭据。

## 授权完成后的验证（由 Agent 执行，用户无需手动运行）

在相同 `CODEBUDDY_CONFIG_DIR` 下执行一次最小非交互调用：

```powershell
$env:CODEBUDDY_CONFIG_DIR = (Join-Path $PWD '.local\profile')
$cli = '.\.local\runner\node_modules\@tencent-ai\codebuddy-code\bin\codebuddy'
node $cli -p "只输出 READY，不调用工具。" --output-format json --max-turns 1
```

验证通过条件：
- 进程成功返回 JSON；
- JSON 中存在真实 `session_id`；
- JSON 中存在平台 usage 且能确认输入/输出/总 Token 字段；
- 原始 stdout、stderr、退出码、命令、时间戳、SHA256 归档到 `evidence/auth/` 与 `evidence/usage/`；
- 归一化记录通过 `scripts/capture_usage.mjs` 生成，`total_tokens = input_tokens + output_tokens`（或平台明确给出的 total 与分项一致）。

## 当前探测证据

- `logs/auth_probe.log`
- `evidence/auth/auth_status.json`
- `evidence/auth/bundled_cli_version.cmd.json`
- `evidence/auth/bundled_cli_headless_minimal.cmd.json`
- `evidence/auth/official_cli_npm_metadata.cmd.json`

## 隔离边界

- 使用独立 `CODEBUDDY_CONFIG_DIR`，不修改全局生产 Agent 配置或生产 Skill。
- 后续每次真实实验将使用独立工作目录，并保存原始会话轨迹；授权 profile 只保存登录态，不承载实验产物。
- 在授权完成前，不执行任何 Agent 建模运行，也不启动 12 次/36 次实验。