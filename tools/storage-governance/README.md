# tools/storage-governance

Stage36 存储治理统一运行入口（FIX-02 版本）。**所有会写入、缓存、下载、构建或渲染的命令都必须通过本目录入口启动**，且必须显式提供容量预算（`-BudgetProfile` 或项目内 `-BudgetFile`）。启动前、运行期间和结束后的检查彼此独立，运行期监控属于轮询检测终止机制，**不是操作系统级文件系统配额或沙箱**。

## 文件

| 文件 | 用途 |
| --- | --- |
| `storage-policy.json` | 策略 v2：阈值、8 类操作预算模板、Remotion/Chrome 固定配置、动态非 G 盘监听配置、启动路径安全检查 |
| `lib/StorageGuard.Common.ps1` | 公共库：路径/大小/预算入口、环境重定向、外部快照比较、全盘扫描、Remotion 缓存检查 |
| `lib/StorageGuard.Budget.ps1` | 强制预算解析、渲染预算公式、预算判定字段、受控审批文件校验（FIX-02） |
| `lib/StorageGuard.Monitoring.ps1` | 实际非 G 盘枚举、启动参数路径检查、CIM 进程树后代追踪、终止辅助（FIX-02） |
| `storage-preflight.ps1` | 只读启动前检查与预算判定，输出 JSON，可阻断 |
| `run-guard.ps1` | 统一受监控运行入口：路径检查 → 强制预算 preflight → 环境重定向 → 运行期监控/终止 → postcheck → 证据 |
| `run-remotion.ps1` | Remotion 受约束入口：固定系统 Chrome、`--bundle-cache=false`、拒绝覆盖参数、预算输入必填 |
| `storage-postcheck.ps1` | 结束后复核：最终大小、新增文件、外部扫描；过程合规与最终状态分离 |
| `tests/run-governance-tests.ps1` | T01–T39 共 40 条测试（真实/受控夹具/只读/逻辑模拟分类） |
| `tests/check-historical-protection.ps1` | 独立只读历史保护核验（本地+远程 refs、GAP blob、package 文件、worktree、变更范围、存储） |
| `tests/fixtures/*.js` | 受控测试 stub，仅用于负向/监控测试，不用于正式制作 |

## 常用调用

```powershell
# 1) 启动前检查（只读，不创建 run 目录；无显式预算会被拒绝）
pwsh ./tools/storage-governance/storage-preflight.ps1 `
  -WorkingDirectory <项目内路径> -Operation code_test -BudgetProfile CODE_TEST

# 只读操作也必须有预算（READ_ONLY 默认 1 MiB + 8 MiB 安全余量）
pwsh ./tools/storage-governance/storage-preflight.ps1 `
  -WorkingDirectory <项目内路径> -Operation read_only -BudgetProfile READ_ONLY

# 2) 统一受控运行（命令和参数分开传递，必须带预算）
pwsh ./tools/storage-governance/run-guard.ps1 `
  -Command pwsh -Arguments @('-NoProfile','-File','script.ps1') `
  -WorkingDirectory <项目内路径> -Operation code_test -BudgetProfile CODE_TEST `
  -RunId <唯一 runId> -TimeoutSeconds 300

# 3) Remotion：compositions 默认 READ_ONLY；render/still 必须提供分辨率/帧数/格式
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action compositions -RemotionArgs @('src/index.ts') `
  -ProjectDir <项目内 Remotion 目录> -RunId <唯一 runId>

pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action render -RemotionArgs @('src/index.ts','CompId','out.mp4') `
  -ProjectDir <项目内 Remotion 目录> -Width 1920 -Height 1080 -EstimatedFrames 300 -Fps 30 -Format mp4 `
  -RunId <唯一 runId> -TimeoutSeconds 3600

# 4) 结束后复核
pwsh ./tools/storage-governance/storage-postcheck.ps1 `
  -WorkingDirectory <项目内路径> -RunDirectory <run 目录> -Operation code_test

# 5) 回归测试（仅写 worktree 内 .tasktmp 与 .storage-governance-runtime，测试后清理）
pwsh ./tools/storage-governance/tests/run-governance-tests.ps1

# 6) 历史保护独立核验（只读）
pwsh ./tools/storage-governance/tests/check-historical-protection.ps1 -OutputJson <G 项目内路径>
```

## 强制预算（FIX-02）

- 所有通过统一入口执行的任务必须提供 `-BudgetProfile` 或 `-BudgetFile`。缺失、未知操作、负数、格式错误、零预算高占用、安全余量不足都会被拒绝启动（exit 7）。未知操作不会默认按 0 字节放行。
- 内置模板：`READ_ONLY`、`CODE_TEST`、`SMALL_RENDER`、`MEDIUM_RENDER`、`LARGE_RENDER`、`BLENDER_RENDER`、`REMOTION_RENDER`、`DEPENDENCY_OPERATION`。`DEPENDENCY_OPERATION` 在本轮仅保留策略定义，`executable=false`，调用 exit 8。
- 渲染预算公式：`ceil(width*height*frames*bytes_per_pixel[+输出]) + ceil(output*intermediate_factor) + cache + temp`（由 `storage-policy.json` 的 `budget_policy.templates.REMOTION_RENDER.render_formula` 驱动；mp4 bpp=0.12、png bpp=1.2、intermediate_factor=1.5、cache/temp 各 32 MiB、safety margin 16 MiB）。
- `budget_decision` 必含字段：`operation`、`expected_additional_bytes`、`safety_margin_bytes`、`project_root_current_bytes`、`project_root_projected_bytes`、`worktree_current_bytes`、`worktree_projected_bytes`、`g_free_bytes`、`budget_decision`、`budget_policy_version`。
- 阈值沿用十进制字节：项目根预警 3,200,000,000 B（3.2 GB），硬上限 3,500,000,000 B（3.5 GB），Worktree 硬上限 3,500,000,000 B，G 盘最低剩余 10,000,000,000 B（10 GB）。预计达到/超过硬上限或 G 盘低于 10 GB 一律拒绝启动。预计越过预警线的高占用操作默认拒绝；仅受控验证且带项目内审批文件（`approval_id/approver/approved_utc/operation/budget_profile/max_projected_root_bytes/reason`）才可例外，且**不可覆盖硬上限**。

## 运行约束与环境

- 项目根自动识别；`WorkingDirectory`、run 目录、缓存/日志/临时目录必须在项目根内且在 `G:`。启动参数中的输出/日志/缓存/配置路径（`--output`、`-o`、`--out-dir`、`--download-dir`、`--cache-dir`、`--config`、`--user-data-dir` 等）若指向非 G 盘或项目外，`run-guard.ps1` 在创建 run 目录和启动子进程前拒绝（exit 5 `BLOCKED_BY_PATH_SAFETY`）。
- `run-guard.ps1` 在子进程启动**之前**设置并校验进程级环境：`TEMP`、`TMP`、`TMPDIR`、`npm_config_cache`、`npm_config_logs_dir`、`npm_config_logs_max`、`npm_config_prefer_offline`、`npm_config_devdir`、`NO_UPDATE_NOTIFIER`、`XDG_CACHE_HOME`、`PIP_CACHE_DIR`、`PYTHONDONTWRITEBYTECODE`、`PUPPETEER_CACHE_DIR`、`PUPPETEER_HOME`、`PLAYWRIGHT_BROWSERS_PATH`、`REMOTION_TEMP_DIR`、`PUPPETEER_SKIP_DOWNLOAD`、`PUPPETEER_SKIP_CHROMIUM_DOWNLOAD`、`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD`；结束时 `finally` 恢复调用方环境。
- 运行目录：`<worktree>\.storage-governance-runtime\runs\<runId>`，含 `logs/events.jsonl`、`stdout.log`、`stderr.log`、`run.json`、`temp/`、`npm-cache/`、`npm-logs/`、`cache/`、`tools-cache/`。结束时只清理本次 run 自建的临时子目录，保留日志、marker 和 `run.json`。
- **Remotion 固定配置**：系统 Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`，`--bundle-cache=false`，render/still 追加 `--gl=angle --concurrency=1`；禁止覆盖 `--browser-executable`、`--bundle-cache`、`--chrome-mode`、`--binaries-directory`、`--gl`、`--concurrency`、`--config`。如需在受控夹具中替换 CLI，仅允许 `ControlledFixture`。
- 运行期监控：动态枚举实际 ready 的非 G 盘（C:/D:/E:/F:），全盘根浅层深度 1 每 10 tick、共享缓存根每 3 tick、本次显式 strict 外部路径每 tick；同时用 CIM 进程表按父 PID 追踪目标进程后代，检测到命中后终止整个进程树并记录终止耗时、超限窗口额外写入、残留 PID。受控夹具/模拟外部根严格模式仅用于 G 盘内验证，不代表真实外部盘写入测试。
- 运行期监控不是 OS 级硬限制：存在采样间隔/检测延迟/终止窗口，无法读取的目录记录为 coverage gaps，不自动删除无法归属的文件。详见 `experiments/Stage36StorageGovernanceFix02/RUNTIME_MONITORING_LIMITATIONS.md`。

## 直接调用规则

- **允许直接执行**：`storage-preflight.ps1`、`storage-postcheck.ps1`、`check-historical-protection.ps1` 以及只读 Git/文件检查；它们不启动写入型目标进程。
- **必须通过 `run-guard.ps1` / `run-remotion.ps1`**：任何写入、缓存、下载、构建、测试 harness、Blender 命令、Remotion `compositions/render/still`、PowerShell/Node 写操作。禁止 Agent 绕过统一入口直接运行 `npx remotion`、`npm`、Blender 渲染或其他高资源消耗任务；不存在绕过预算检查的备用入口。
- **禁止**：`npm ci`/依赖安装（本轮 `DEPENDENCY_OPERATION` 不可执行）、`git clean -fdx`、`git reset --hard`、`git gc --prune=now`、未经核准的批量删除、自动清理来源不明缓存。

## Guard 退出码

| 退出码 | 含义 |
| --- | --- |
| 0 | `OK` 或 `COMPLETED_WITH_WARNING` |
| 2 | `BLOCKED_HARD_LIMIT`（preflight 或运行期触及硬上限） |
| 3 | `BLOCKED_WARNING_HIGH_OCCUPANCY`（预警线 + 高占用） |
| 4 | `BLOCKED_FREE_SPACE`（G 盘剩余不足） |
| 5 | 路径/参数/配置错误、`BLOCKED_BY_PATH_SAFETY`、`BLOCKED_ENV_VALIDATION` |
| 6 | `BLOCKED_CONCURRENT_RUN` |
| 7 | `BLOCKED_BUDGET_MISSING` / `BLOCKED_BUDGET_INVALID` / `BLOCKED_SAFETY_MARGIN_INSUFFICIENT` |
| 8 | `BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED` |
| 20 | `VIOLATION_EXTERNAL_WRITE` |
| 21 | `VIOLATION_REMOTION_CACHE` |
| 22 | `MONITORING_ERROR` |
| 30 | `run-remotion.ps1` 拒绝覆盖参数 / 缺少渲染预算输入 / 系统 Chrome 缺失 |
| 124 | `TIMEOUT` |
| 其他 | 子进程非零退出码原样透传（状态 `CHILD_NONZERO`） |

## 共享主机说明

`C:`/`E:` 等共享目录可能被同一台机器上其他无关任务同时使用。外部监听将“项目专用词命中（按相对路径匹配，避免测试夹具父路径误伤）”以及“内容可归属到本项目的 npm 日志”计为违规；共享目录里的通用名称仅记录为未归属观察项，不直接终止。详细设计与边界见 `experiments/Stage36StorageGovernanceFix02/CROSS_DISK_GUARD_DESIGN.md` 与 `RUNTIME_MONITORING_LIMITATIONS.md`。

## 详细交付文档

- `experiments/Stage36StorageGovernanceFix02/README.md`
- `experiments/Stage36StorageGovernanceFix02/CROSS_DISK_GUARD_DESIGN.md`
- `experiments/Stage36StorageGovernanceFix02/CROSS_DISK_MONITORING_REPORT.md`
- `experiments/Stage36StorageGovernanceFix02/CAPACITY_BUDGET_DESIGN.md`
- `experiments/Stage36StorageGovernanceFix02/CAPACITY_BUDGET_TEST_REPORT.md`
- `experiments/Stage36StorageGovernanceFix02/RUNTIME_MONITORING_LIMITATIONS.md`
- `experiments/Stage36StorageGovernanceFix02/REGRESSION_TEST_REPORT.md`
- `experiments/Stage36StorageGovernanceFix02/HISTORICAL_PROTECTION_REPORT.md`

上一轮（FIX-01）交付与原始报告保留在 `experiments/Stage36StorageGovernanceFix/`（只读，未修改）。