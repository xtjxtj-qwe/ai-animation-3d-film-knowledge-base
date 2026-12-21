# 运行期监控局限与技术边界

本文件如实说明 FIX-02 机制的边界，禁止把轮询称为实时硬限制、把事后扫描称为运行期拦截、把 OS 级能力写成已实现。

## 1. OS 级硬限制未实现

- `OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED`。当前实现没有创建 Windows 文件系统配额、卷影上限、受限令牌/AppContainer、minifilter、ETW 写入订阅或等价内核级阻断。
- `CAPACITY_RUNTIME_MONITORING: PASS` 仅表示：**按配置的轮询间隔检查项目根/Worktree/G盘大小，在检测到硬上限或盘余量不足后终止目标进程树并记录证据**。它不是严格文件系统配额，不能保证磁盘占用在两次采样之间绝不超过 3.5GB。
- 每个 `run.json` 都写入 `runtime_limit_disclaimer`：
  `RUNTIME_MONITORING_DETECTION_TERMINATION_THRESHOLD_NOT_OS_FILESYSTEM_QUOTA: runtime polling detects and terminates on hard limit crossing; it cannot guarantee the on-disk size never exceeds 3.5GB between samples. OS_LEVEL_HARD_LIMIT is NOT_IMPLEMENTED.`

## 2. 运行期延迟与超限窗口（实测）

- 理论最大检测延迟 ≈ 采样间隔 + 单次 tick 扫描耗时 + 进程树终止耗时（`monitor_timing.max_overrun_window_note`）；此外 postcheck/清理可能增加观测差异。
- T37 受控快速写入测试（stub 写入 150,000 B，阈值硬上限 80,028 B，采样 200 ms）：
  - 单 tick 扫描 252.39 ms，终止耗时 908.59 ms，最大检测延迟估计 **1.361 s**；
  - 检测时项目根 168,043 B，超过硬阈值 **88,015 B**；终止后 168,600 B，终止窗口额外写入 **557 B**；
  - 最终 postcheck 复核 204,889 B，仍高于 hard 阈值，`hard_limit_respected=false`、`process_compliant=false`。
  - 该测试证明“发现后能终止”，同时证明“不能阻止超限”；超限窗口与额外写入未被隐藏。
- 真实 Remotion `compositions` 运行（`remotion-compositions-fix02-real-02`，500 ms 采样）：
  - 单 tick 扫描耗时 min 1,836.01 ms / max 4,989.19 ms / avg 2,587.51 ms；
  - `max_detection_latency_estimate_seconds = 5.489 s`；在 3.2GB 预警线附近，若发生高速写入，数秒内可写入数百 MB 甚至更多，不能声称实时限额；
  - 本次实际 peak `3,266,511,998 B`（低于 3.5GB），final `3,212,811,041 B`，未发生硬上限，但延迟事实仍记录。
- 若其他任务并发高速写入同一项目根/G盘，tick 扫描耗时会进一步增大延迟；慢盘/目录数增加也可能放大 `max_tick_scan_duration_ms`。运行时长增加会减少 tick 频率保障。

## 3. 跨盘监控覆盖边界（PARTIAL）

- 运行期轮询范围是**有限的已知根 + 实际盘符根浅层**，不是全盘递归实时监控：
  - npm cache/logs：strict，每 tick；
  - 共享 Temp/用户目录：depth=3，每 3 tick，按项目关键词/相对路径判定；
  - 非 G 盘根 `C:\ D:\ E:\ F:\`：depth=1，每 10 tick（真实 Remotion 运行有效间隔 5.0 s）；
  - 显式 `-ExtraWatchRoots`/模拟外部根：strict，每 tick（仅项目指定路径）。
- 位于非 G 盘 depth 1 更深层、且不包含项目关键词的路径不会在运行期被立即发现；运行结束后 `storage-postcheck.ps1` 的全盘扫描（depth 2）和 T18 只读扫描提供事后审计，但事后审计也受限于深度、权限与时间窗口，不能替代运行期拦截。
- 权限不可读/受保护目录无法监控：真实 Remotion 运行与 T18 出现约 9 处 `coverage_gaps_sample` / `scan_errors_sample`（例如 `C:\Windows\Temp`、`SystemTemp`、`$Recycle.Bin`、WindowsApps、`F:\Users\xtj` 等）。这些目录没有被监视，也没有被清理；不得宣称全面覆盖。
- 共享目录中其他无关进程（T26）或非项目文件不会被判违规；这是为了避免误杀，但意味着如果恶意/异常工具在共享目录写入不含项目关键词且内容无归属证据的文件，可能只能记为未归属观察（`unattributed_observations`），不触发终止。真实 Remotion 运行记录 10 条这样的未归属观察。
- 归属匹配依赖监控根相对路径关键词、npm 日志内容中的项目路径/run 等词；关键词表与机制可能被刻意规避（例如压缩打包后使用随机文件名），无法保证 100% 发现。
- 项目路径外的 Worktree 通过 `git worktree list`/gitdir 检测（T17、T39），但该检查在运行前后执行，不是运行期间实时阻止创建 Worktree。
- 真实 C/D/E/F 盘写入测试 **NOT_RUN**：任务禁止在 G 盘之外创建任何项目相关文件，因此无法进行真实外部盘写入验证；T12/T23–T27/T30 使用 G worktree 内的模拟外部根/共享根/严格根，`simulated=true`、`controlled_fixture=true`。`CROSS_DISK_RUNTIME_MONITORING` 因此保持 **PARTIAL**。

## 4. 进程树监控边界

- 进程树来自 CIM `Win32_Process` 快照，通过 `ParentProcessId` 做 BFS 追踪；快照之间的进程创建/退出/PID 复用存在固有竞态：若子进程在快照后立即脱离/退出、被其他进程收养或快速再派生，可能漏掉或误判。
- 终止采用 `taskkill /PID <pid> /T /F` 与 .NET `Process.Kill($true)` 组合；终止是尽力而为，若权限不足、进程受保护或驱动级进程，可能终止失败并记录存活 PID/残留；T28 验证一般 detached 后代被识别并终止，T37 验证后代进程树终止后存活列表为空，但不等同于对所有内核/服务进程的保证。
- 目标进程退出后仍有后代存活时，guard 会检测、终止并记录 `lingering_children`；在根进程退出与最后一次快照之间新生的后代可能未被发现。
- 进程树追踪只覆盖有用进程元数据的 Windows 环境；若某工具通过远程服务/系统计划任务/其他主机写入，本机进程树和文件系统轮询无法全面捕获。

## 5. 环境与工具约束边界

- 启动前路径检查只识别固定参数列表（`--output/-o/--out/--out-dir/--output-dir/--download-dir/--cache-dir/--config/--user-data-dir/--log/--logs/--log-dir/--target-dir/--backup-dir`），不解析任意应用配置文件内容，也不阻止工具通过环境变量之外的默认配置或网络路径写入；若工具不遵从 `TEMP/TMP/npm_config_*` 等环境变量，仍可能写到默认位置，此时依赖运行期监控/事后审计发现，而不能事前保证。路径参数解析失败/路径不在 G 项目内则拒绝启动（T22）。
- Remotion 约束：固定系统 Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`（文件版本 `159.0.8154.108`），强制 `--bundle-cache=false`，render/still 强制 `--gl=angle --concurrency=1`，设置 `PUPPETEER_SKIP_DOWNLOAD=1` 等禁止自动下载；T10 真实运行未发现禁止缓存/外部写入。`run-remotion.ps1` 拒绝覆盖参数，但若 Remotion 后续版本自身忽略某参数或写入未被监视的隐藏缓存目录，只能通过运行期缓存监视（T11 对 `node_modules/.remotion`、`node_modules/.cache`）与 postcheck 发现；本轮真实运行未触发该情形（具体配置见 `REMOTION_RUNTIME_CONFIG.md`）。
- `T10` 的最终 harness 引用本任务此前真实执行并复制到 `evidence/remotion_real_compositions_run` 的运行证据；没有为了 harness 再重跑一次以避免不必要峰值，harness 校验其 run.json/stdout/argv/缓存与违规计数，并在结果中标注 `execution_mode=real_run_executed_earlier_in_this_task_then_verified_by_harness`。
- 环境恢复：guard 在 `finally` 恢复调用方 env（T14 验证 diff=0）；但目标工具若自行写注册表/全局配置、IDE 设置或外部服务状态，环境变量恢复无法回滚这些副作用。
- 文件清理：guard/postcheck 只清理本次自建 run 目录内可证明归属的临时子目录；不自动删除外部/未归属文件。T37/T12/T24/T27 等夹具文件保留证明了这一点。

## 6. 结论口径

- 预防（启动前路径/环境/预算阻断）与事后审计（全盘扫描/postcheck）能力较强并有真实/受控证据；
- 运行期跨盘监控与容量监控是**轮询检测 + 进程树终止**，存在检测延迟、权限盲区、深度限制与无法防止窗口内超限的固有限制；
- 未实现操作系统级硬配额，故：
  - `CROSS_DISK_RUNTIME_MONITORING: PARTIAL`
  - `CAPACITY_RUNTIME_MONITORING: PASS`（仅指轮询检测终止阈值机制）
  - `OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED`
  - `STORAGE_GOVERNANCE: PARTIAL`