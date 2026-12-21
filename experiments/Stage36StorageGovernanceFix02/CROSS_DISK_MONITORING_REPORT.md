# 跨盘写入监控报告（WP-01 / F-01）

## 1. 结论

- **CROSS_DISK_PREVENTION: PASS**（启动前路径/环境约束对受控负向测试全部按预期阻断，环境重定向与恢复有效；真实 `npm config` 查询验证缓存/日志落到 G 盘 run 目录，原 C 盘 npm `_logs` 无变化）。
- **CROSS_DISK_RUNTIME_MONITORING: PARTIAL**（运行期动态盘符覆盖、共享根/严格根监控、进程树后代追踪、残留子进程终止、监控错误处理与结束后审计均有真实执行证据；但采用轮询而非 OS 实时拦截，真实非 G 盘写入测试因任务禁止写 C/D/E/F 而 `NOT_RUN`，由 G 盘受控模拟验证；存在权限 coverage gaps）。
- **结束后全盘审计能力**：T18、T30、真实 Remotion 运行与 T39 已验证只读扫描与窗口审计路径；与运行期监控分开报告。

三能力定义与实现见 `CROSS_DISK_GUARD_DESIGN.md`；边界见 `RUNTIME_MONITORING_LIMITATIONS.md`。

## 2. 真实只读盘符覆盖（T21 / T18）

- 系统实际 ready 非允许盘符（T21 输出）：`C:\`（Fixed）、`D:\`（Fixed）、`E:\`（Fixed）、`F:\`（Fixed），共 4 个；监听 spec 生成 4 个 `non_g_drive_root` 描述符，`depth=1`，每 10 tick 轮询，spec schema `stage36.storage_governance.external_watch_spec.v3`，`monitoring_basis=polling_and_reconciliation_not_os_sandbox`。证据：`evidence/tests/t21_runtime_drive_coverage_spec.json`、`t21.json`。本轮**没有在 C/D/E/F 创建任何项目文件**。
- T18 真实只读全盘扫描：扫描 13 个根，覆盖全部 `C:\ D:\ E:\ F:\`（depth 2）+ 共享根（`C:\Users\lms89\AppData\Local\Temp`、`Desktop`、`Downloads`、`Documents`、`AppData\Local\npm-cache`、sandbox npm-cache、`E:\Temp`、`D:\WorkBuddyData` 等）；结果 `new_violation_count=0`、`term_hits_total=0`、`worktree_violations_outside_project=0`、`ambiguous_runtime_new_activity_total=0`、`unattributed_external_activity_total=0`（既有无关活动观察 669 条，非新增）。`scan_errors_sample` 记录了权限拒绝/受保护目录。证据：`evidence/tests/t18_real_external_full_scan.json`、`t18.json`。

## 3. 启动前路径与环境约束（能力 A）测试

| 测试 | 分类/性质 | 实际结果 |
| --- | --- | --- |
| T02 非法路径 | 真实路径校验 | 外部工作目录 exit 5 `INVALID_PATH`；不存在工作目录 exit 5；未授权 `ProjectRoot` 覆盖 exit 5 |
| T22 启动参数输出/配置路径 | G 盘受控夹具、真实 guard | 不安全参数：exit 5 `BLOCKED_BY_PATH_SAFETY`，`child_started=false`，2 条 issues，不创建 run 目录；安全参数：exit 0 `OK` |
| T06 TEMP/TMP/npm/tool cache 重定向 | 真实 G 盘 guard + stub 子进程 | exit 0，子进程观察到 `TEMP/TMP/TMPDIR/REMOTION_TEMP_DIR/npm_config_cache/npm_config_logs_dir/npm_config_devdir/XDG_CACHE_HOME/PIP_CACHE_DIR/PUPPETEER_CACHE_DIR/PUPPETEER_HOME/PLAYWRIGHT_BROWSERS_PATH` 全部位于 run 目录；`npm-logs/.redirected-marker.txt` 存在 |
| T07 真实 npm 查询 | 真实 G 盘、真实 npm CLI（只读 `npm config get cache`） | exit 0 `COMPLETED_WITH_WARNING`（主根处于 3.2GB 预警线以上，低占用允许），返回 cache 为 G 盘 run npm-cache；原 C 盘 npm `_logs` 前后均 5 个文件（未变化）；重定向 npm 日志 1 个 |
| T14 环境恢复 | 真实 guard，同进程调用 | 子进程非零 exit 7 透传为 `CHILD_NONZERO`；guard 退出后重定向变量全部移除，调用方环境 diff=0；harness 自身环境恢复 true |

环境变量覆盖清单：`TEMP`、`TMP`、`TMPDIR`、`REMOTION_TEMP_DIR`、`npm_config_cache`、`npm_config_logs_dir`、`npm_config_logs_max`、`npm_config_prefer_offline`、`npm_config_devdir`、`npm_config_fund`、`npm_config_audit`、`npm_config_update_notifier`、`NO_UPDATE_NOTIFIER`、`XDG_CACHE_HOME`、`PIP_CACHE_DIR`、`PYTHONDONTWRITEBYTECODE`、`PUPPETEER_CACHE_DIR`、`PUPPETEER_HOME`、`PLAYWRIGHT_BROWSERS_PATH`、`PUPPETEER_SKIP_DOWNLOAD`、`PUPPETEER_SKIP_CHROMIUM_DOWNLOAD`、`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD`。

## 4. 运行期写入检测/终止测试（能力 B）

所有 T12、T23–T30 均为 G 盘 worktree `.tasktmp` 下的受控夹具（模拟外部根/共享根/严格根），**不是真实对 C/D/E/F 的写入**；每个 run 目录下的 `run.json`、`events.jsonl`、`stdout.log`、`stderr.log` 已复制到 `evidence/tests/runs/` 与 `evidence/tests/tXX*.json`。

| 测试 | 场景（真实写入位置） | 结果 / 证据要点 |
| --- | --- | --- |
| T12 模拟外部根写入 | G 盘模拟外部根，文件名含项目词 | exit 20 `VIOLATION_EXTERNAL_WRITE`，termination=`EXTERNAL_WRITE`，violations=1，文件保留未自动删除 |
| T23 共享根项目关键词文件名 | G 盘模拟共享根 | exit 20 `VIOLATION_EXTERNAL_WRITE`，因相对路径含项目关键词命中，violations=1，文件保留 |
| T24 无关键词但由受控目标写入严格根 | G 盘模拟严格监听根，文件名 `plain-no-keyword.txt` | exit 20 `VIOLATION_EXTERNAL_WRITE`，strict 根任意新增即违规，violations=1，文件保留 |
| T25 共享根无关键词普通文件 | G 盘模拟共享根 | exit 0 `OK`，violations=0，`unattributed_observations_total=1`，文件保留（未归属观察，不终止） |
| T26 无关独立进程写共享根普通文件 | 独立 helper PID 26060，不属 guard 进程树 | guard exit 124 `TIMEOUT`（仅因等待无关进程结束超时），violations=0，unattributed=1，文件保留；未误判为本项目违规 |
| T27 子进程写外部严格目录 | 受控父进程 PID 24840 → 子进程 PID 25200 | exit 20 `VIOLATION_EXTERNAL_WRITE`，进程树快照 `[24840,25200]`，targeted=`25200`，终止后 `child_alive_after=false` |
| T28 目标退出后仍有脱离的子进程 | stub 启动 detached 后代 PID 20892 | guard exit 0 `COMPLETED_WITH_WARNING`，检测到 lingering，终止后 `alive_after=false`、`all_terminated=true` |
| T29 监控异常/权限/监听根丢失 | 受控 root 被删除 / 被替换为文件 | 两种模式均 exit 22 `MONITORING_ERROR`，`monitoring_error_count=1`，子进程终止后 `child_alive_after=false` |
| T30 结束后外部目录审计 | guard 退出后 harness 向模拟外部根写入项目文件 | guard exit 0；随后 postcheck exit 1 `postcheck_ok=false`，`new_violations=1`（事后审计与运行期分开） |
| T11 Remotion 禁止缓存增长 | 夹具内写 `node_modules/.remotion` 与 `node_modules/.cache` | exit 21 `VIOLATION_REMOTION_CACHE`，cache violations=2，未自动删除夹具文件 |
| T20 运行期硬上限触发终止 | 受控夹具缩放硬阈值 80,028 B | exit 2 `BLOCKED_HARD_LIMIT`，term=`HARD_LIMIT`，peak 168,855 B，child PID 13844 终止后 `child_alive_after=false`，事件链完整 |

监控事件日志：`events.jsonl` 记录 `guard_initialized → env_applied → child_launching → child_started → tick → termination_requested → child_terminated → run_finished`。T13 超时测试验证日志在终止后仍完整并清空 active marker（exit 124 `TIMEOUT`，child 28740 终止，active markers=0）。

## 5. 真实运行中的跨盘监控结果

### 5.1 真实 Remotion compositions（`remotion-compositions-fix02-real-02`）

- 运行模式：真实 `run-remotion.ps1 -Action compositions`，固定系统 Chrome、`--bundle-cache=false`，`READ_ONLY` 预算（默认 1 MiB 期望 + 8 MiB 安全余量）。
- 监控 spec：14 个描述符——2 组 C 盘 npm cache/logs（strict，每 tick，实际有效间隔 0.5s）、6 个共享 temp/user 根（非 strict，depth=3，每 3 tick，有效 1.5s）、4 个实际非 G 盘根 C/D/E/F（depth=1，每 10 tick，有效 5.0s）。
- 实际监控计时：采样间隔 500 ms；单 tick 扫描耗时最小 1,836.01 ms、最大 4,989.19 ms、平均 2,587.51 ms；`max_detection_latency_estimate_seconds=5.489`；17 ticks。
- 结果：exit 0 `COMPLETED_WITH_WARNING`（主根当前 >3.2GB 预警线，低占用允许）；`external_write_violation_count=0`、`cache_violation_count=0`、`monitoring_error_count=0`、`unattributed_observations_total=10`、`coverage_gaps_sample` 9 条；peak `3,266,511,998 B`，final `3,212,811,041 B`，G free min `25,620,840,448 B`，run_dir 峰值 `46,996,659 B`（最终 22,588 B，临时子目录已清理）。
- 证据：`evidence/remotion_real_compositions.json`、`evidence/remotion_real_compositions_run/run.json`、`events.jsonl`、`stdout.log`、`stderr.log`；T10 引用同一真实运行。

### 5.2 真实 PowerShell / Blender 入口（T38）

- `t38-powershell-entry-real-20261221215230737`：exit 0 `OK`，`READ_ONLY`，`preflight_decision=WARNING_ALLOWED`，peak/final `3,217,715,365 B`，G free min `25,614,598,144 B`，外违规 0、监控错误 0、coverage gaps 9。
- `t38-blender-entry-real-*`：Blender `4.5.10 LTS`，exit 0 `COMPLETED_WITH_WARNING`，`READ_ONLY`，`WARNING_ALLOWED`，peak/final `3,217,892,781 B`，G free min `25,614,413,824 B`，外违规 0、监控错误 0、coverage gaps 9，stdout `blender-entry-ok 4.5.10 LTS`。
- 证据：`evidence/tests/t38_powershell_entry_real.json`、`t38_blender_entry_real.json` 及 `evidence/tests/runs/t38-*-real-v2/`。

## 6. 监控日志、覆盖缺口与未归属观察

- 真实运行 `run.json` 均包含 `monitor_schedule`（每个监听根的 kind/path/depth/strict/simulated/poll_every_n_ticks/effective_interval_seconds/terms）、`monitor_timing`、`termination`、`lingering_children`、`external_write_violations`、`unattributed_observations_total/sample`、`coverage_gaps_sample`、`monitoring_errors`、`runtime_limit_disclaimer`。
- coverage gaps 来自无法读取的系统/受保护目录（例如 `C:\Windows\Temp`、`SystemTemp`、`$Recycle.Bin`、WindowsApps、`F:\Users\xtj` 等，实际列表见真实运行 JSON 的 `coverage_gaps_sample` 与 T18 的 `scan_errors_sample`）。这些区域不能保证监控覆盖，属于本任务明确披露的边界，不伪造为已覆盖。
- 真实 Remotion 运行产生 10 条 `unattributed_observations`（共享目录中未含项目关键词、无归属证据的普通文件/活动），按设计仅记录、不判违规、不删除。

## 7. 未运行 / 不可声称的事项

- **真实 C/D/E/F 写入测试：NOT_RUN**（任务明确禁止在 G 盘以外创建任何项目相关文件）。T12/T23–T27/T30 是 G 盘模拟外部根/共享根/严格根测试，不是真实非 G 盘写入；T21 只读核验了动态盘符覆盖；T18 只读扫描未发现新增违规。
- **运行期实时拦截：未实现**。Windows 当前权限与实现仅提供轮询检测 + 进程树终止，不能阻止采样间隔/终止窗口内的写入，也不拦截任意无关进程；详见 `RUNTIME_MONITORING_LIMITATIONS.md`。
- 因此 `CROSS_DISK_RUNTIME_MONITORING` 如实为 **PARTIAL**，不以 G 盘模拟结果宣称全面实时拦截。