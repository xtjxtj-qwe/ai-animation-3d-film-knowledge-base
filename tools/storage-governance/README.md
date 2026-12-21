# tools/storage-governance

Stage36 存储治理统一运行入口。所有会写入、缓存、下载、构建或渲染的命令都应通过本目录脚本启动；子进程继承重定向后的进程级环境变量。

## 文件

| 文件 | 用途 |
| --- | --- |
| `storage-policy.json` | 预算、Chrome/Remotion 约束、外部监听根与项目词表 |
| `storage-preflight.ps1` | 启动前只读预算/路径/并发检查，输出 JSON，可阻断 |
| `run-guard.ps1` | 统一受监控运行入口：preflight → 环境重定向 → 监控 → 清理 → 运行证据 |
| `run-remotion.ps1` | Remotion 受约束入口，通过 `run-guard.ps1` 执行 |
| `storage-postcheck.ps1` | 结束后复核：最终大小、新增文件、外部扫描；过程合规与最终状态分离 |
| `lib/StorageGuard.Common.ps1` | 公共库：路径/大小/缓存/外部快照/Remotion 缓存/扫描 |
| `tests/run-governance-tests.ps1` | 21 项真实/受控/只读测试 harness |
| `tests/fixtures/*.js` | 受控测试 stub，不用于正式制作 |

## 常用调用

```powershell
# 1) 启动前检查（只读；不创建 run 目录）
pwsh ./tools/storage-governance/storage-preflight.ps1 `
  -WorkingDirectory <项目内路径> -Operation <任务名> `
  -ExpectedAdditionalBytes <预计新增字节> [-HighOccupancy] `
  -EstimatedFrames <帧数> -EstimatedCacheBytes <缓存估算> -EstimatedTempBytes <临时估算>

# 2) 统一受控运行（命令和参数分开传递）
pwsh ./tools/storage-governance/run-guard.ps1 `
  -Command node -Arguments @('script.js','arg1') `
  -WorkingDirectory <项目内路径> -Operation <任务名> -RunId <唯一 runId> `
  -TimeoutSeconds 300

# 3) Remotion（compositions / render / still）
pwsh ./tools/storage-governance/run-remotion.ps1 `
  -Action compositions -RemotionArgs @('src/index.ts') `
  -ProjectDir <项目内 Remotion 目录> -RunId <唯一 runId>

# 4) 结束后复核
pwsh ./tools/storage-governance/storage-postcheck.ps1 `
  -WorkingDirectory <项目内路径> -RunDirectory <run 目录> -Operation <任务名>

# 5) 回归测试（会在 G 盘 worktree 下创建并自动清理 .tasktmp/governance-tests）
pwsh ./tools/storage-governance/tests/run-governance-tests.ps1
```

## 运行约束

- 项目根自动识别；`WorkingDirectory`、run 目录、缓存/日志/临时目录必须位于项目根内且在 `G:`。
- `run-guard.ps1` 在启动子进程**之前**设置 `TEMP`、`TMP`、`TMPDIR`、`npm_config_cache`、`npm_config_logs_dir`、`npm_config_logs_max`、`NO_UPDATE_NOTIFIER`、`XDG_CACHE_HOME`、`PIP_CACHE_DIR`、`PYTHONDONTWRITEBYTECODE` 等进程级变量；结束时在 `finally` 中恢复调用方环境。
- 运行目录固定为 `<worktree>\.storage-governance-runtime\runs\<runId>`，包含 `logs/events.jsonl`、`logs/stdout.log`、`logs/stderr.log`、`run.json`、`temp/`、`npm-cache/`、`npm-logs/`、`cache/`、`tools-cache/`。
- 结束清理只删除本次 run 目录中的 `temp/`、`tools-cache/`、`cache/` 内容及 `npm-cache/_cacache`；保留日志、marker 与 `run.json`。
- 不自动删除任何外部/归属不明的文件。

## Guard 退出码

| 退出码 | 含义 |
| --- | --- |
| 0 | `OK` 或 `COMPLETED_WITH_WARNING` |
| 2 | `BLOCKED_HARD_LIMIT`（preflight 或运行中触及硬上限） |
| 3 | `BLOCKED_WARNING_HIGH_OCCUPANCY`（预警线 + 高占用） |
| 4 | `BLOCKED_FREE_SPACE` |
| 5 | `INVALID_PATH` / 配置错误 |
| 6 | `BLOCKED_CONCURRENT_RUN` |
| 7 等 | 子进程非零退出码原样透传（状态 `CHILD_NONZERO`） |
| 20 | `VIOLATION_EXTERNAL_WRITE` |
| 21 | `VIOLATION_REMOTION_CACHE` |
| 30 | `run-remotion.ps1` 拒绝被禁止的覆盖参数 |
| 124 | `TIMEOUT` |

## 共享主机说明

`C:`/`E:` 的共享临时目录可能被同一台机器上其他无关任务同时使用。外部监听将“项目专用词命中”和“内容可归属到本项目的 npm 日志”计为违规；共享临时目录里的通用 `remotion`/`puppeteer` 名称只作为未归属观测记录，不作为本任务的违规并触发终止。完整策略见 `experiments/Stage36StorageGovernanceFix/CROSS_DISK_WRITE_GUARD.md`。

## 详细交付文档

- `experiments/Stage36StorageGovernanceFix/README.md`
- `experiments/Stage36StorageGovernanceFix/STORAGE_POLICY.md`
- `experiments/Stage36StorageGovernanceFix/RUNNER_DESIGN.md`
- `experiments/Stage36StorageGovernanceFix/CROSS_DISK_WRITE_GUARD.md`
- `experiments/Stage36StorageGovernanceFix/REMOTION_RUNTIME_CONFIG.md`
- `experiments/Stage36StorageGovernanceFix/STORAGE_MONITORING_REPORT.md`
- `experiments/Stage36StorageGovernanceFix/NEGATIVE_TEST_REPORT.md`
- `experiments/Stage36StorageGovernanceFix/HISTORICAL_PROTECTION_REPORT.md`
- `experiments/Stage36StorageGovernanceFix/EVIDENCE_MANIFEST.json`