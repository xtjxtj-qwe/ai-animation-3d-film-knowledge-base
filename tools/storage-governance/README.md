# tools/storage-governance

Stage36 存储治理统一运行入口（FIX-03 版本）。**所有会写入、缓存、下载、构建或渲染的命令都必须通过本目录入口启动**，且必须显式提供容量预算（`-BudgetProfile` 或项目内 `-BudgetFile`，二者不能同时提供）。启动前、运行期间和结束后的检查彼此独立，运行期监控属于轮询检测终止机制，**不是操作系统级文件系统配额或沙箱**。

## 文件

| 文件 | 用途 |
| --- | --- |
| `storage-policy.json` | 策略 v2.1.0：十进制字节阈值、9 类操作预算模板（新增 `REMOTION_COMPOSITIONS`）、Remotion 操作→模板强制映射、受控验证审批策略、Remotion/Chrome 固定配置、动态非 G 盘监听配置、启动路径安全检查 |
| `lib/StorageGuard.Common.ps1` | 公共库：路径/大小/预算入口、环境重定向、外部快照比较、全盘扫描、Remotion 缓存检查、Remotion CLI action 与 Operation 匹配拦截 |
| `lib/StorageGuard.Budget.ps1` | 强制预算解析：禁止默认补模板、严格预算文件解析、操作类型与模板匹配、渲染公式输入校验、固定/公式预算判定字段、受控审批文件校验（FIX-03） |
| `lib/StorageGuard.Monitoring.ps1` | 实际非 G 盘枚举、启动参数路径检查、CIM 进程树后代追踪、终止辅助（FIX-02） |
| `storage-preflight.ps1` | 只读启动前检查与预算判定，输出 JSON，可阻断；支持 `-Command/-Arguments` 与 Remotion action/Operation 一致性校验 |
| `run-guard.ps1` | 统一受监控运行入口：路径检查 → 强制预算 preflight → 环境重定向 → 运行期监控/终止 → postcheck → 证据 |
| `run-remotion.ps1` | Remotion 受约束入口：固定系统 Chrome、`--bundle-cache=false`、拒绝覆盖参数；`compositions` 必须用 `REMOTION_COMPOSITIONS`，`render/still` 必须用 `REMOTION_RENDER` 并提交完整渲染参数 |
| `storage-postcheck.ps1` | 结束后复核：最终大小、新增文件、外部扫描；过程合规与最终状态分离 |
| `tests/run-governance-tests.ps1` | T01–T39 共 40 条治理回归测试（真实/受控夹具/只读/逻辑模拟分类） |
| `tests/run-fix03-budget-tests.ps1` | FIX-03 预算入口负向/放行矩阵（N01–N23，64 个 case，调用实际 wrapper/guard/preflight 子进程） |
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

# 3) Remotion compositions：必须显式指定 REMOTION_COMPOSITIONS（不再默认 READ_ONLY）
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action compositions -RemotionArgs @('src/index.ts') `
  -ProjectDir <项目内 Remotion 目录> -BudgetProfile REMOTION_COMPOSITIONS `
  -RunId <唯一 runId> -TimeoutSeconds 240

# 4) Remotion render/still：必须显式指定 REMOTION_RENDER，并提供分辨率/帧数/格式/cache/temp 估计
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action render -RemotionArgs @('src/index.ts','CompId','out.mp4') `
  -ProjectDir <项目内 Remotion 目录> -Width 1920 -Height 1080 -EstimatedFrames 300 -Fps 30 -Format mp4 `
  -EstimatedCacheBytes 33554432 -EstimatedTempBytes 33554432 `
  -BudgetProfile REMOTION_RENDER -RunId <唯一 runId> -TimeoutSeconds 3600

# 5) 结束后复核
pwsh ./tools/storage-governance/storage-postcheck.ps1 `
  -WorkingDirectory <项目内路径> -RunDirectory <run 目录> -Operation code_test

# 6) 回归测试（仅写 worktree 内 .tasktmp 与 .storage-governance-runtime，测试后清理）
pwsh ./tools/storage-governance/tests/run-governance-tests.ps1

# 7) FIX-03 预算入口负向矩阵
pwsh ./tools/storage-governance/tests/run-fix03-budget-tests.ps1

# 8) 历史保护独立核验（只读）
pwsh ./tools/storage-governance/tests/check-historical-protection.ps1 -OutputJson <G 项目内路径>
```

## 强制预算与操作→模板映射（FIX-03）

- 所有通过统一入口执行的任务必须显式提供 `-BudgetProfile` 或 `-BudgetFile`。**预算缺失不会自动补默认模板**（包括 `compositions` 不再默认 `READ_ONLY`）；缺失/未知模板/格式错误/负数/负预算文件/同时提供 profile 与 file/操作与模板不匹配都会在目标子进程启动前拒绝（exit 7 或 wrapper exit 30），`child_started=false`。
- 内置 9 个模板：`READ_ONLY`、`CODE_TEST`、`SMALL_RENDER`、`MEDIUM_RENDER`、`LARGE_RENDER`、`BLENDER_RENDER`、`REMOTION_RENDER`、`REMOTION_COMPOSITIONS`、`DEPENDENCY_OPERATION`。
- 强制映射（`budget_policy.operation_required_templates`）：
  - `remotion:render` → `REMOTION_RENDER`
  - `remotion:still` → `REMOTION_RENDER`
  - `remotion:compositions` → `REMOTION_COMPOSITIONS`
- `run-remotion.ps1` 对 `render/still` 强制 `REMOTION_RENDER`，对 `compositions` 强制 `REMOTION_COMPOSITIONS`；预算文件会解析并验证其中的预算模板，模板不匹配/文件错误即拒绝。直接调用 `run-guard.ps1` 传入 `Operation=remotion:render/still/compositions` 但使用 `READ_ONLY` 等模板同样拒绝；若 Operation 使用其他名称但命令行实际调用 Remotion CLI（`render/still/compositions/studio`），preflight 以 `remotion_command_operation_mismatch` 拒绝。
- `REMOTION_RENDER` 渲染公式输入在 wrapper 与 guard 两层校验：`Width`、`Height` 必须为正整数；`EstimatedFrames` 必须为正整数，或 `DurationSeconds`+`Fps` 均为正数（向上取整）；`Format` 必须在支持表中（mp4/webm/png/jpeg/jpg）；`EstimatedCacheBytes`、`EstimatedTempBytes` 必须显式提供且不低于模板最小值（32 MiB）；公式为 `ceil(w*h*frames*bpp)+ceil(output*intermediate_factor)+cache+temp`，safety margin 16 MiB。`render/still` 不允许在预算中直接覆盖 expected（由公式计算）。
- `REMOTION_COMPOSITIONS` 为固定校准模板：`expected=67,108,864 B`（64 MiB）、`min_expected=60,000,000 B`、`safety=16,777,216 B`（16 MiB）、total=83,886,080 B、`high_occupancy=true`，依据 FIX-02 真实运行峰值（run_dir 46,996,659 B、项目根增长 53,724,109 B）校准，详见 `experiments/Stage36StorageGovernanceFix03/REMOTION_COMPOSITIONS_BUDGET_CALIBRATION.md`。
- 普通通用命令仍可显式选择 `READ_ONLY`、`CODE_TEST` 等合适模板，但不能借其执行 Remotion `render/still/compositions`。
- `budget_decision` 必含字段：`operation`、`expected_additional_bytes`、`safety_margin_bytes`、`project_root_current_bytes`、`project_root_projected_bytes`、`worktree_current_bytes`、`worktree_projected_bytes`、`g_free_bytes`、`budget_decision`、`budget_policy_version`。
- 阈值沿用十进制字节：项目根预警 3,200,000,000 B（3.2 GB），硬上限 3,500,000,000 B（3.5 GB），Worktree 硬上限 3,500,000,000 B，G 盘最低剩余 10,000,000,000 B（10 GB）。预计达到/超过硬上限或 G 盘低于 10 GB 一律拒绝启动。预计越过预警线的高占用操作默认拒绝；仅白名单受控验证（真实上下文仅 `remotion:compositions`）且带项目内审批文件（含 `validation_scope="controlled_validation"`、operation/profile 完全匹配、`max_projected_root_bytes` 覆盖预计值）才可例外，且**不可覆盖硬上限**。
- 审批适用 warning 线高占用：`run-guard.ps1` 在 preflight 已得到 `WARNING_ALLOWED` 且审批有效时，运行期达到 3.2GB 预警线不再因 warning 终止，但达到 3.5GB 硬上限仍立即终止进程树。`run.json` 的 `budget_decision` 保留审批核验结果。

## 运行约束与环境

- 项目根自动识别；`WorkingDirectory`、run 目录、缓存/日志/临时目录必须在项目根内且在 `G:`。启动参数中的输出/日志/缓存/配置路径（`--output`、`-o`、`--out-dir`、`--download-dir`、`--cache-dir`、`--config`、`--user-data-dir` 等）若指向非 G 盘或项目外，`run-guard.ps1` 在创建 run 目录和启动子进程前拒绝（exit 5 `BLOCKED_BY_PATH_SAFETY`）。
- `run-guard.ps1` 在子进程启动**之前**设置并校验进程级环境：`TEMP`、`TMP`、`TMPDIR`、`npm_config_cache`、`npm_config_logs_dir`、`npm_config_logs_max`、`npm_config_prefer_offline`、`npm_config_devdir`、`NO_UPDATE_NOTIFIER`、`XDG_CACHE_HOME`、`PIP_CACHE_DIR`、`PYTHONDONTWRITEBYTECODE`、`PUPPETEER_CACHE_DIR`、`PUPPETEER_HOME`、`PLAYWRIGHT_BROWSERS_PATH`、`REMOTION_TEMP_DIR`、`PUPPETEER_SKIP_DOWNLOAD`、`PUPPETEER_SKIP_CHROMIUM_DOWNLOAD`、`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD`；结束时 `finally` 恢复调用方环境。
- 运行目录：`<worktree>\.storage-governance-runtime\runs\<runId>`，含 `logs/events.jsonl`、`stdout.log`、`stderr.log`、`run.json`、`temp/`、`npm-cache/`、`npm-logs/`、`cache/`、`tools-cache/`。结束时只清理本次 run 自建的临时子目录，保留日志、marker 和 `run.json`。
- **Remotion 固定配置**：系统 Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`，`--bundle-cache=false`，render 追加 `--gl=angle --concurrency=1`，still 追加 `--gl=angle`；禁止覆盖 `--browser-executable`、`--bundle-cache`、`--chrome-mode`、`--binaries-directory`、`--gl`、`--concurrency`、`--config`。如需在受控夹具中替换 CLI，仅允许 `ControlledFixture`。
- 运行期监控：动态枚举实际 ready 的非 G 盘（C:/D:/E:/F:），全盘根浅层深度 1 每 10 tick、共享缓存根每 3 tick、本次显式 strict 外部路径每 tick；同时用 CIM 进程表按父 PID 追踪目标进程后代，检测到命中后终止整个进程树并记录终止耗时、超限窗口额外写入、残留 PID。受控夹具/模拟外部根严格模式仅用于 G 盘内验证，不代表真实外部盘写入测试。
- 运行期监控不是 OS 级硬限制：存在采样间隔/检测延迟/终止窗口，无法读取的目录记录为 coverage gaps，不自动删除无法归属的文件。详见 `experiments/Stage36StorageGovernanceFix03/RUNTIME_LIMITATIONS.md`。

## 直接调用规则

- **允许直接执行**：`storage-preflight.ps1`、`storage-postcheck.ps1`、`check-historical-protection.ps1` 以及只读 Git/文件检查；它们不启动写入型目标进程。
- **必须通过 `run-guard.ps1` / `run-remotion.ps1`**：任何写入、缓存、下载、构建、测试 harness、Blender 命令、Remotion `compositions/render/still`、PowerShell/Node 写操作。禁止 Agent 绕过统一入口直接运行 `npx remotion`、`npm`、Blender 渲染或其他高资源消耗任务；不存在绕过预算检查的备用入口。
- **直接调用 `run-guard.ps1` 执行 Remotion**：只允许使用与操作类型严格匹配的模板（`Operation=remotion:render/still` → `REMOTION_RENDER`；`Operation=remotion:compositions` → `REMOTION_COMPOSITIONS`）；禁止用通用 Operation 名包装 Remotion CLI，preflight 会检测并拒绝。正式 Remotion 调用仍应优先使用 `run-remotion.ps1` 以固定 Chrome 与参数。
- **禁止**：`npm ci`/依赖安装（本轮 `DEPENDENCY_OPERATION` 不可执行）、`git clean -fdx`、`git reset --hard`、`git gc --prune=now`、未经核准的批量删除、自动清理来源不明缓存。

## Guard 退出码

| 退出码 | 含义 |
| --- | --- |
| 0 | `OK` 或 `COMPLETED_WITH_WARNING`（运行期在已获有效审批时越过预警线但未达硬上限） |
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
| 30 | `run-remotion.ps1` 拒绝覆盖参数 / 预算缺失或模板不匹配 / 渲染或 compositions 预算输入错误 / 同时提供 profile 与 file / 系统 Chrome 缺失（`WRAPPER_REJECTED`，`child_started=false`） |
| 124 | `TIMEOUT` |
| 其他 | 子进程非零退出码原样透传（状态 `CHILD_NONZERO`） |

## 共享主机说明

`C:`/`E:` 等共享目录可能被同一台机器上其他无关任务同时使用。外部监听将“项目专用词命中（按相对路径匹配，避免测试夹具父路径误伤）”以及“内容可归属到本项目的 npm 日志”计为违规；共享目录里的通用名称仅记录为未归属观察项，不直接终止。详细设计与边界见 `experiments/Stage36StorageGovernanceFix03/RUNTIME_LIMITATIONS.md` 及 FIX-02 的 `experiments/Stage36StorageGovernanceFix02/CROSS_DISK_GUARD_DESIGN.md`。

## 详细交付文档

- `experiments/Stage36StorageGovernanceFix03/README.md`
- `experiments/Stage36StorageGovernanceFix03/BUDGET_BYPASS_FINDINGS.md`
- `experiments/Stage36StorageGovernanceFix03/REMOTION_BUDGET_MAPPING.md`
- `experiments/Stage36StorageGovernanceFix03/REMOTION_COMPOSITIONS_BUDGET_CALIBRATION.md`
- `experiments/Stage36StorageGovernanceFix03/BUDGET_NEGATIVE_TEST_REPORT.md`
- `experiments/Stage36StorageGovernanceFix03/REGRESSION_TEST_REPORT.md`
- `experiments/Stage36StorageGovernanceFix03/HISTORICAL_PROTECTION_REPORT.md`
- `experiments/Stage36StorageGovernanceFix03/RUNTIME_LIMITATIONS.md`
- `experiments/Stage36StorageGovernanceFix03/EVIDENCE_MANIFEST.json`

上一轮（FIX-02）交付与原始报告保留在 `experiments/Stage36StorageGovernanceFix02/`（只读，未修改）；FIX-01 保留在 `experiments/Stage36StorageGovernanceFix/`（只读，未修改）。