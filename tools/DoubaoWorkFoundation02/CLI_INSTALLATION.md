# 官方 CLI 隔离安装记录（TASK-DOUBAO-WORK-02）

## 1. 安装前版本查询

- 查询时间（UTC）：2026-12-17T19:22:38Z
- 命令：`npm view '@bytedance/doubao-cli' version dist-tags dist.tarball dist.integrity --json --registry=https://registry.npmjs.org/`
- 退出码：0
- 结果：`version=2.41.1`，`dist-tags.latest=2.41.1`，tarball `https://registry.npmjs.org/@bytedance/doubao-cli/-/doubao-cli-2.41.1.tgz`
- 原始输出：`evidence/cli/npm_view_doubao_cli.stdout.json`、`npm_view_doubao_cli.stderr.txt`
- 只使用官方 npm 包名 `@bytedance/doubao-cli`；未安装任何第三方 CLI 替代品。

## 2. 隔离安装

安装目录全部位于任务目录且被 `.gitignore` 忽略：

```text
tools/DoubaoWorkFoundation02/.local/
├── runner/          # npm 本地前缀：node_modules、package.json、package-lock.json
├── profile/         # 官方 CLI 隔离配置/运行时根：
│   └── AppData/Local/doubao_cli/app/ + 认证数据
└── agent-work/      # 最小测试与法兰干跑工作目录
```

未执行 `npm install -g`，未修改 WorkBuddy/CodeBuddy 配置，也未复制桌面豆包客户端凭据。

### 2.1 npm 包安装

- 时间（UTC）：2026-12-17T19:24:15Z
- 命令：

```powershell
npm install --prefix .local\runner --save-exact "@bytedance/doubao-cli@2.41.1" `
  --registry=https://registry.npmjs.org/ --no-audit --no-fund --ignore-scripts --loglevel=info
```

- 退出码：0（`added 1 package`）
- 日志：`evidence/cli/npm_install_package.stdout.log`、`npm_install_package.stderr.log`
- 依赖：只有官方包本身；`package.json` 声明 `engines.node >= 18`，实际环境为 Node v22.23.2 / npm 10.9.8。

### 2.2 官方运行时安装脚本

官方包 postinstall 脚本会把 win32-x64 原生运行时安装到 `%LOCALAPPDATA%\doubao_cli\app`。为了让运行时也留在任务目录内，先以 `--ignore-scripts` 安装 npm 包，再在**隔离环境变量**下运行包自带的官方安装脚本：

```powershell
$env:USERPROFILE  = "tools\DoubaoWorkFoundation02\.local\profile"
$env:HOME         = "tools\DoubaoWorkFoundation02\.local\profile"
$env:LOCALAPPDATA = "tools\DoubaoWorkFoundation02\.local\profile\AppData\Local"
$env:APPDATA      = "tools\DoubaoWorkFoundation02\.local\profile\AppData\Roaming"
node .local\runner\node_modules\@bytedance\doubao-cli\scripts\install.cjs
```

- 时间（UTC）：2026-12-17T19:25:31Z
- 退出码：0
- 实际输出：`正在准备豆包 CLI 2.41.1 (win32-x64)...`、`已使用验证通过的豆包 CLI 缓存包。`、`豆包 CLI 2.41.1 已安装。`
- 日志：`evidence/cli/runtime_install_isolated.stdout.log`、`runtime_install_isolated.stderr.log`
- 安装边界：官方更新器要求 `USERPROFILE` 与 `LOCALAPPDATA` 与系统用户目录语义一致；仅修改 `LOCALAPPDATA` 会被拒绝（观察到错误“用户数据环境变量配置与系统用户目录不一致，请恢复配置后再更新。”，exit 1）。将 `USERPROFILE`、`HOME`、`LOCALAPPDATA`、`APPDATA` 统一指向 `.local/profile` 隔离根后安装成功。所有后续 CLI 调用都使用同一隔离环境，避免触碰桌面客户端配置。

## 3. 安装版本与可执行验证

- 官方 npm 包版本：`2.41.1`（`evidence/cli/cli_installation.json` 记录 package/package-lock 与运行时 manifest 版本）
- 隔离运行时 manifest：`version=2.41.1`
- `--version` 命令：

```powershell
node .local\runner\node_modules\@bytedance\doubao-cli\scripts\run.cjs --version
```

- 退出码：0；stdout：`doubao 2.41.1`
- 证据：`evidence/cli/doubao_version.stdout.txt`、`doubao_version.stderr.txt`
- 帮助探测：`--help`、`login --help`、`auth status --help` 均退出码 0，原始输出在 `evidence/cli/doubao_*help.stdout.txt` 与 `.stderr.txt`。

## 4. 日志与元信息

- 结构化记录：`evidence/cli/cli_installation.json`（包含每条命令、时间、退出码、版本、依赖与日志 SHA256）
- 所有路径使用任务目录相对路径；`<USER_PROFILE>` / `<REPO_ROOT>` / `<TASK_ROOT>` 为 **REDACTED_FOR_PRIVACY** 占位符，不是实际执行路径。

## 5. 结论

**A. CLI 安装：PASS**（官方 npm 包版本 2.41.1，安装在任务目录隔离位置；不提交 `node_modules` 与 `.local/profile/`）。