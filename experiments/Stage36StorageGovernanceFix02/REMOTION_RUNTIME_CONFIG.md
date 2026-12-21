# Remotion 运行配置（WP-03 兼容项）

本文件记录本任务沿用并验证的 Remotion 固定运行配置。该配置延续 FIX-01（`tools/storage-governance/storage-policy.json` 的 `remotion` 与 `environment.extra_redirects`）并在 FIX-02 强制预算入口下继续有效；未修改 Remotion、React、Three.js 版本，未重新安装依赖。

## 1. 固定配置

| 项目 | 固定值 / 行为 |
| --- | --- |
| 浏览器 | 现有系统 Google Chrome：`C:/Program Files/Google/Chrome/Application/chrome.exe` |
| 浏览器版本 | `159.0.8154.108`（策略 `browser_version_verified`；T08/T10/T34 实际读取 `browser_file_version` 与之一致） |
| Remotion CLI | 项目旧 worktree 已安装的 `@remotion/cli`（真实 T10 使用 `G:\...\.worktrees\stage36-dependency-installation-01\experiments\Stage36PipelineValidation\src\remotion\node_modules\@remotion\cli\remotion-cli.js`，Remotion `4.0.550`）；未升级、未重装 |
| Bundle cache | 所有命令强制 `--bundle-cache=false` |
| 浏览器自动下载 | 禁止；子进程环境设置 `PUPPETEER_SKIP_DOWNLOAD=1`、`PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=1`、`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`，并通过 `--browser-executable` 指定系统 Chrome |
| 渲染 GL / 并发 | `render`/`still` 强制 `--gl=angle`、`--concurrency=1`（`compositions` 不加渲染参数，仅浏览器与 bundle-cache 参数） |
| 运行入口 | `tools/storage-governance/run-remotion.ps1`，内部调用 `run-guard.ps1`（路径安全检查 → 强制预算 preflight → 环境重定向 → 运行期监控/终止） |
| 默认预算 | `compositions` → `READ_ONLY`（expected 默认 1 MiB，safety 8 MiB）；`render`/`still` → `REMOTION_RENDER`（必须提供分辨率/帧数/格式，按公式计算） |
| 缓存/临时重定向 | `TEMP/TMP/TMPDIR`、`REMOTION_TEMP_DIR`、`npm_config_cache`、`npm_config_logs_dir`、`XDG_CACHE_HOME`、`PUPPETEER_CACHE_DIR`、`PUPPETEER_HOME`、`PLAYWRIGHT_BROWSERS_PATH` 等全部指向 G 盘项目内 run 目录；启动前校验并在 `finally` 恢复 |
| 禁止缓存 | 运行期监视项目内 `node_modules/.remotion`、`node_modules/.cache` 等；发现增长按 exit 21 `VIOLATION_REMOTION_CACHE` 终止 |

## 2. 参数强制与退出码

`run-remotion.ps1`：

- 拒绝用户覆盖 `--browser-executable`、`--bundle-cache`、`--chrome-mode`、`--binaries-directory`、`--gl`、`--concurrency`、`--config` 等强制参数（exit 30，`forbidden_override_argument_rejected_by_storage_governance`，不启动子进程）。T09 验证 3 个覆盖用例均 exit 30、runtime 目录前后 0 新增。
- 系统 Chrome 不存在时 exit 30 `system_chrome_missing`。
- `render`/`still` 缺少 `-Width/-Height`、`-EstimatedFrames` 或 `-DurationSeconds+-Fps`、`-Format` 时 exit 30 `remotion_render_budget_inputs_required`（T34：missing Width,Height,EstimatedFrames_or_DurationSeconds+Fps,Format）；预检侧对应 exit 7 `BLOCKED_BUDGET_INVALID`，blocker `render_budget_inputs_required`。
- 真实 CLI 路径覆盖（`-RemotionCliPath`）需要 `-ControlledFixture`，避免正式入口被重定向到任意 stub/工具。
- 其它退出码沿用 `run-guard.ps1`（2 硬上限、3 预警高占用、4 G盘余量、5 路径/环境、6 并发、7 预算、8 依赖操作未授权、20 外部写入、21 Remotion 缓存、22 监控错误、124 超时）。

## 3. 统一调用方式

```powershell
# 真实 Remotion compositions（只读，READ_ONLY 默认预算）
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action compositions -RemotionArgs @('src/index.ts') `
  -ProjectDir <项目内 Remotion 工程目录> -RunId <唯一 runId> -TimeoutSeconds 180

# 真实 render（示例；必须显式分辨率/帧数/格式，预算按公式计算）
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action render -RemotionArgs @('src/index.ts','CompId','out.mp4') `
  -ProjectDir <项目内 Remotion 工程目录> `
  -Width 1920 -Height 1080 -EstimatedFrames 300 -Fps 30 -Format mp4 `
  -RunId <唯一 runId> -TimeoutSeconds 3600

# still（公式同 render，输出 bpp=1.2）
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action still -RemotionArgs @('src/index.ts','CompId','out.png') `
  -ProjectDir <项目内 Remotion 工程目录> `
  -Width 64 -Height 64 -EstimatedFrames 1 -Format png `
  -RunId <唯一 runId> -TimeoutSeconds 300
```

**禁止绕过统一入口直接启动 Remotion 渲染/高资源命令**；不存在无预算检查的备用入口。只读的 `storage-preflight.ps1` / `storage-postcheck.ps1` / `check-historical-protection.ps1` 可直接执行。详细运行约束见 `tools/storage-governance/README.md`。

## 4. 本轮验证证据

| 验证 | 结果 |
| --- | --- |
| T08 wrapper 参数（stub CLI，非真实 Chrome） | compositions argv: `compositions src/index.ts --browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --bundle-cache=false`；render argv 追加 `--gl=angle --concurrency=1`；`browser_file_version=159.0.8154.108` |
| T09 覆盖参数拒绝 | 3 个用例均 exit 30，runtime entries before/after 均为 0 |
| T10 真实 compositions | `remotion-compositions-fix02-real-02`：exit 0 `COMPLETED_WITH_WARNING`，Chrome 路径/版本一致，`--bundle-cache=false`，stdout 列出 `PipelineValidation 30 1920x1080 360 (12.00 sec)`；外部/缓存违规 0、监控错误 0、coverage gaps 9；peak `3,266,511,998 B`、final `3,212,811,041 B`；证据 `evidence/remotion_real_compositions.json` 与 `evidence/remotion_real_compositions_run/` |
| T11 禁止缓存增长 | stub 写入 `node_modules/.remotion` 与 `node_modules/.cache`，guard exit 21 `VIOLATION_REMOTION_CACHE`，未自动删除夹具文件 |
| T34 渲染预算公式 | 64×64、2 帧、mp4：expected `67,111,324 B`（984 帧输出 + 1,476 中间 + 32MiB cache + 32MiB temp）；still expected `67,111,937 B`；缺输入 exit 30/exit 7 |

## 5. 浏览器/缓存约束的实际边界

- 固定使用系统 Chrome 有效避免 Puppeteer/Remotion 自动下载 Headless Shell（`PUPPETEER_SKIP_DOWNLOAD` 等 + 强制 `--browser-executable`）；本轮未观察到 C 盘浏览器缓存新增。
- `--bundle-cache=false` 在策略与 wrapper 中固定；若 Remotion 未来版本忽略该参数或写入未被监视的缓存位置，运行期缓存检查（T11）覆盖 `node_modules/.remotion`、`node_modules/.cache` 等已知位置，其它位置依赖外部监控/事后扫描发现，无法对任意未知路径做实时拦截。
- 实际缓存/临时写入根、版本与证据路径见 `evidence/tests/t08.json`、`t09.json`、`t10.json`、`t11.json`、`t34.json` 与 `evidence/remotion_real_compositions.json`。局限汇总见 `RUNTIME_MONITORING_LIMITATIONS.md`。