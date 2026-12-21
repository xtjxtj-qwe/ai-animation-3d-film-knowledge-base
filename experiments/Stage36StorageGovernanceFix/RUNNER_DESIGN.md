# 统一运行入口设计

## 组件关系

```text
storage-policy.json
        |
        v
lib/StorageGuard.Common.ps1  <---- storage-preflight.ps1
        ^                          storage-postcheck.ps1
        |
   run-guard.ps1  <---- run-remotion.ps1
        |
        v
  子进程（node/npm/Remotion/其他命令）
```

所有入口均为 PowerShell 7 脚本，无额外第三方依赖。

## 路径自动识别与保护

- `Get-GovernanceContext` 从脚本目录向上定位项目根（或在受控测试中通过 `-ProjectRoot` + `-ControlledFixture` 指定，非受控时拒绝未授权 override）。
- 校验工作目录位于项目根内、允许盘符为 `G:`；路径规范化使用 `[IO.Path]::GetFullPath`，拒绝跨盘/逃逸路径。
- 运行目录、输出 JSON、run 证据路径必须通过 `Test-PathInside` 与 `Test-AllowedDrive`。
- 运行目录已存在时拒绝复用（防止覆盖历史证据）。

## `run-guard.ps1` 流程

1. **preflight**：路径、大小、G 盘空闲、预计新增、并发运行检查；可阻断并可选写入 `blocked/<runId>.json`。
2. **创建运行目录**：`runs/<runId>/` 及 `temp/`、`npm-cache/`、`npm-logs/`、`cache/`、`tools-cache/`、`logs/`；写入 `.redirected-marker`。
3. **设置进程级环境（子进程启动前）**：
   - `TEMP`/`TMP`/`TMPDIR` → `<run>/temp`
   - `npm_config_cache` → `<run>/npm-cache`
   - `npm_config_logs_dir` → `<run>/npm-logs`
   - `npm_config_logs_max=10`、`npm_config_fund=false`、`npm_config_audit=false`、`npm_config_update_notifier=false`、`npm_config_prefer_offline=true`
   - `NO_UPDATE_NOTIFIER=1`
   - `XDG_CACHE_HOME` → `<run>/cache`
   - `PIP_CACHE_DIR` → `<run>/tools-cache`
   - `PYTHONDONTWRITEBYTECODE=1`
4. **活跃运行标记**：`active-runs/<runId>.json`，记录 PID、操作、开始时间、工作目录；进程退出后 `finally` 清理。
5. **基线快照**：外部监听规格/文件快照、Remotion 缓存目录状态、项目大小、G 盘空间。
6. **启动子进程**：`Start-Process -PassThru` 启动解析后的可执行文件，工作目录为调用方指定目录；stdout/stderr 重定向到 `logs/`。
7. **运行中监控**（默认 1 秒，可设置 `-MonitorIntervalSeconds`）：
   - 项目根/工作树/运行目录大小、G 盘免费空间；
   - 外部新增/修改比较；
   - Remotion 禁止缓存增长；
   - 超时、硬上限、预警线、外部违规、缓存违规判定；
   - 违规/超限时终止子进程树并记录终止原因。
8. **收尾**：清理本次拥有的临时缓存内容（保留 marker/npm 日志），重新测量最终大小与 G 盘空间，执行最终外部比较，写 `run.json`、`events.jsonl`。
9. **`finally`**：恢复调用方原始环境变量（原本不存在的变量使用 `Remove-Item Env:` 彻底移除），删除活跃标记。

## 运行证据

`run.json` 关键字段：`status`、`exit_code`、`termination_reason`、`child_pid`、`peaks`、`final_sizes`、`environment_applied`、`original_env`、`external_write_violations`、`cache_violations`、`cleanup`、`new_files_during_run`、`external_scan_spec`、`policy_budgets`、`warnings`。

`logs/events.jsonl` 逐行事件：`guard_initialized` → `env_applied` → `child_launching` → `child_started` → `tick`... → `termination_requested` → `child_terminated` → `run_finished`。中断/超时后仍保留已写入事件。

## 退出码

| 退出码 | 状态 | 说明 |
| ---: | --- | --- |
| 0 | `OK` / `COMPLETED_WITH_WARNING` | 正常结束（后者仅记录预警） |
| 2 | `BLOCKED_HARD_LIMIT` | preflight 或运行中硬上限 |
| 3 | `BLOCKED_WARNING_HIGH_OCCUPANCY` | 预警线 + 高占用阻断 |
| 4 | `BLOCKED_FREE_SPACE` | G 盘空间不足 |
| 5 | `INVALID_PATH` / `GUARD_ERROR` | 路径/配置/内部错误 |
| 6 | `BLOCKED_CONCURRENT_RUN` | 已有活跃高占用运行 |
| 7 等非零 | `CHILD_NONZERO` | 子进程退出码原样透传 |
| 20 | `VIOLATION_EXTERNAL_WRITE` | 外部违规写入，已终止子进程 |
| 21 | `VIOLATION_REMOTION_CACHE` | Remotion 禁止缓存增长，已终止子进程 |
| 30 | `WRAPPER_REJECTED` | 仅 `run-remotion.ps1` 返回 |
| 124 | `TIMEOUT` | 超时终止 |

## 环境变量恢复与中断

- 环境快照覆盖所有受管变量（含大小写规范键）；`Restore-ProcessEnv` 对原存在变量写回原值，对原本不存在的变量用 `Remove-Item Env:` 移除，避免留下空字符串变量。
- 子进程非零退出码原样透传（T14：exit 7），调用方环境 diff 为 0。
- 超时（T13）与硬上限（T20）均终止子进程树、清理活跃标记，并保留完整事件序列。

## 测试 harness 说明

`tests/run-governance-tests.ps1` 全部在 G 盘 worktree 的 `.tasktmp/governance-tests` 创建受控项目/策略；每个测试的证据复制到 `experiments/Stage36StorageGovernanceFix/evidence/tests/`。测试结束清理自有 TestRoot。T10 使用本任务早前真实 Remotion `compositions` 运行证据（默认运行目录被清理后回退读取 `evidence/tests/runs/remotion-compositions-real-01`，不重新执行）。

## 使用约束

- Agent/人工不得绕过 `run-guard.ps1` 直接启动高资源占用命令（尤其 Remotion/浏览器/依赖安装/大批量渲染）。
- 受控测试专用的 `-ControlledFixture`、`-RemotionCliPath`、`-ExtraWatchRoots` 不得用于正式运行；正式 Remotion 只能使用 `run-remotion.ps1` 的 `compositions`、`render`、`still` 动作（当前未暴露 `studio`）。