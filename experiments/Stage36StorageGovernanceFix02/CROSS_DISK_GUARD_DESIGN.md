# 跨盘写入防护设计（WP-01 / F-01 定点修复）

## 1. 目标与能力边界

F-01 的问题是上一轮监控范围不足、运行期间可能漏检。本修复将跨盘防护拆成三种**独立报告**的能力，互不混淆：

| 能力 | 机制 | 性质 | 结论 |
| --- | --- | --- | --- |
| A. 启动前路径与环境约束 | 项目根/盘符校验、工作目录校验、识别启动参数中的输出/缓存/配置/下载路径、在启动前应用并校验全部重定向环境变量；不安全则拒绝启动 | 预防 | CROSS_DISK_PREVENTION = PASS |
| B. 运行期间写入监控与异常终止 | 轮询动态枚举的实际非 G 盘根、共享缓存/临时根与显式外部路径；对新增/修改文件做归属判定；命中后终止目标进程及其后代并记录证据 | 检测 + 终止（非 OS 实时拦截） | CROSS_DISK_RUNTIME_MONITORING = PARTIAL |
| C. 任务结束后全盘范围检查 | `storage-postcheck.ps1` / `Get-ExternalFullScan` 对非 G 盘根（depth 2）、共享目录与 npm 缓存做窗口内扫描，并输出违规、未归属观察项与扫描错误 | 事后审计 | 与 B 分开记录 |

**未实现操作系统级文件系统沙箱或任意进程写入拦截。** 本设计不把轮询称为实时硬限制，不把事后扫描称为运行期拦截。Windows 当前权限下未使用 minifilter/ETW/受限令牌等内核级方案，限制详见 `RUNTIME_MONITORING_LIMITATIONS.md`。

## 2. 盘符与目录范围

- 实际枚举系统 ready 的非允许盘符（当前主机为 `C:\`、`D:\`、`E:\`、`F:\`；`G:` 是唯一允许写入项目文件的磁盘）。不写死盘符列表，盘符变化时自动纳入（证据：`evidence/tests/t21_runtime_drive_coverage_spec.json`）。
- 运行期监听描述符（schema `stage36.storage_governance.external_watch_spec.v3`）分为：
  1. **非 G 盘根描述符**：`kind=non_g_drive_root`，每个实际 non-G 根一条，`depth=1`，每 10 个 tick 轮询（`runtime_drive_scan_every_n_ticks=10`），非 strict，按项目关键词判定。
  2. **共享缓存/用户/临时根**：`npm_cache_root`、`npm_cache_logs`（strict，每 tick）、`temp_root`（`C:\Users\...\Temp`、`E:\Temp`、`D:\WorkBuddyData` 等）、`user_dir`（Desktop/Downloads/Documents），`depth=3`，每 3 个 tick（`runtime_shared_root_poll_every_n_ticks=3`），非 strict，按项目关键词/相对路径匹配。
  3. **本次运行显式指定外部路径**：`-ExtraWatchRoots` 或模拟外部根，严格模式（strict），每 tick；G 盘内的模拟外部根标记 `simulated_external_root`，仅用于验证机制。
- 启动后进程树中的残留/创建路径也会被检查；worktree 脱离项目根的情况由 `Get-WorktreeViolationsOutsideProject` 检测（T17）。

## 3. 启动前约束（能力 A）

在 `run-guard.ps1` 创建 run 目录和启动子进程**之前**完成：

1. `Get-GovernanceContext` 自动识别项目根（当前目录/脚本位置向上定位 `.git`/仓库根），确认当前工作目录、`WorkingDirectory`、`RuntimeRoot` 位于项目根内且盘符在 `G:`；非法路径 exit 5。
2. `Test-LaunchPathSafety` 检查命令参数中可识别的输出/缓存/日志/配置/下载路径参数：`--output`、`-o`、`--out`、`--out-dir`、`--output-dir`、`--download-dir`、`--cache-dir`、`--config`、`--user-data-dir`、`--log`、`--logs`、`--log-dir`、`--target-dir`、`--backup-dir`。若参数值解析后不在 `G:` 项目根内（或为相对路径但会逃逸项目根），`launch_path_safety.ok=false`，exit 5 `BLOCKED_BY_PATH_SAFETY`，不创建 run 目录、不启动子进程（T22：不安全返回 2 条 issues；安全返回 0）。
3. 在子进程启动前应用并校验进程级环境（见下表）；任一重定向目录解析后不在 G 盘项目/运行目录内，则 `BLOCKED_ENV_VALIDATION`，不启动子进程；`finally` 恢复调用方环境（T14 验证 env diff 0）。
4. 若无法确认路径安全（例如显式路径参数解析失败、路径落在不可识别位置），一律拒绝启动。禁止先写 C 盘再移动到 G 盘。

### 进程级环境重定向（子进程启动前生效）

| 类别 | 变量 |
| --- | --- |
| 临时目录 | `TEMP`、`TMP`、`TMPDIR`、`REMOTION_TEMP_DIR` |
| npm | `npm_config_cache`、`npm_config_logs_dir`、`npm_config_logs_max`、`npm_config_prefer_offline`、`npm_config_devdir`、`npm_config_fund`、`npm_config_audit`、`npm_config_update_notifier`、`NO_UPDATE_NOTIFIER` |
| 通用缓存 | `XDG_CACHE_HOME`、`PIP_CACHE_DIR`、`PYTHONDONTWRITEBYTECODE` |
| 浏览器 / Puppeteer / Playwright | `PUPPETEER_CACHE_DIR`、`PUPPETEER_HOME`、`PLAYWRIGHT_BROWSERS_PATH`、`PUPPETEER_SKIP_DOWNLOAD=1`、`PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=1`、`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` |

运行目录布局：`<runtime-root>\runs\<runId>\{temp,npm-cache,npm-logs,cache,tools-cache,browser-cache,logs}`。每个 run 目录有 `.redirected-marker.txt` 文件，用于确认路径确实经过 guard 重定向而不是原始 C 盘路径；T06/T07 验证子进程看到的全部目录位于 G 盘 run 目录，真实 `npm config get cache` 指回 G 盘 run npm-cache，C 盘原 npm `_logs` 文件数前后均为 5。

## 4. 运行期间监控（能力 B）

`run-guard.ps1` 启动子进程后进入监控循环，每个 tick 记录 `events.jsonl`：

1. **存储监控**：项目根/Worktree 大小、G 盘剩余空间、run 目录大小；达到预警线产生告警，达到/超过硬上限终止；G 盘低于下限终止；超时终止。
2. **跨盘/外部写入监控**：`Get-ExternalSnapshot` 按描述符采集文件元数据（路径、大小、mtime、可选内容摘要/内容关键词），`Compare-ExternalSnapshotDetailed` 比较前后快照，输出 `violations`、`unattributed_observations`、`monitoring_errors`、`coverage_gaps`。
3. **进程树追踪**：`Get-DescendantProcessTable` 用 CIM `Win32_Process` 获取进程表，从目标子进程 PID 按 `ParentProcessId` 做 BFS 追踪全部后代；监控与终止均使用进程树快照。即使父进程已退出，后代仍会被纳入残留检测。
4. **Remotion 缓存违规**：检查项目内 `node_modules/.remotion`、`node_modules/.cache` 等禁止缓存目录是否增长（T11 触发 exit 21）。
5. **监控异常**：监听根不可读/消失/被替换、扫描抛错进入 `monitoring_errors`；出现监控错误终止并 exit 22 `MONITORING_ERROR`（T29）。

### 归属判定规则

- **strict 根**（npm cache/logs、本次显式外部根、模拟外部根）：除 fixture 自身跳过规则外，任何新增/修改文件都视为违规；文件名不需要含项目关键词（T24、T27）。
- **非 strict 共享根**：仅当新增/修改文件的**相对路径**（相对于该监听根，而非绝对路径）匹配项目关键词表（`stage36`、`storage-governance`、`storage-governance-fix`、`stage36storagegovernance`、`ai-animation-3d-film-knowledge-base`）或 npm 日志内容归属到本项目路径/run 时判为违规（T23）。相对路径匹配避免 fixture worktree 父路径本身含 `stage36` 造成无关文件误判（本轮修复的 bug）。
- **无法归属的文件**：无项目关键词/无内容归属证据的共享目录新增文件记录为 `unattributed_observations`，不判违规、不终止、不删除（T25、T26；真实 Remotion 运行记录 10 条未归属观察）。
- **权限异常/不可读目录**：记录到 `monitoring_errors`（可恢复单次扫描错误）或 `coverage_gaps`（无法读取的目录，采样保留）；不假装已覆盖。
- **不自动删除**：违规/未归属文件一律保留并记录路径、大小、时间、进程树、处置结果（T12/T24/T25/T27/T30 均验证 `file_preserved=True` 或目标仍存在）。

### 异常终止与过程证据

检测到明确违规/触及硬上限/监控错误/超时后：

1. 记录 `termination_requested` 事件，按进程树快照终止子进程及后代（`Stop-Process`，必要时使用 `taskkill /T /F` 作为补充；实际实现记录每个 PID 结果）。
2. 记录 `timing`（采样间隔、最小/最大/平均 tick 耗时、终止耗时、最大检测延迟估计）、`root_bytes_at_detection`、`root_bytes_after_termination`、`overshoot_bytes_at_detection`、`additional_bytes_written_during_termination_window`、`child_root_alive_after_kill`、`descendants_alive_after_kill`、`process_ids_alive_after_termination`。
3. 目标退出后仍存活的后代进程：记录 `lingering_children`，终止并写 `COMPLETED_WITH_WARNING`（T28：detached PID 20892 终止后 `alive_after=False`、`all_terminated=True`）。
4. 违规退出码：外部写入 20、Remotion 缓存 21、监控错误 22；超时 124；硬上限 2。
5. 模拟外部根/共享根在 G worktree 的 `.tasktmp` 夹具中运行，明确标记 `simulated=true`、`controlled_fixture=true`，不得当作真实 C/D/E/F 写入。

## 5. 结束后全盘审计（能力 C）

- `run-guard.ps1` 结束时执行 `ScanAll`，把本次运行窗口内的外部新增/修改写入、未归属观察、扫描错误与 coverage gaps 写入 `run.json`。
- `storage-postcheck.ps1` 独立复核：读取 `run.json` 的过程合规信息（峰值、终止、监控错误、外部违规）与最终磁盘状态（项目大小、新增文件、G 盘剩余）；最终大小合格不能掩盖过程峰值超限（T15B、T37：最终大小 204,889 B 仍高于硬阈值，`hard_limit_respected=false`、`process_compliant=false`）。
- postcheck 的 `-SinceUtc` 窗口扫描覆盖全部实际非 G 盘根（depth 2）与共享根，可检出子进程退出后才出现的项目相关外部文件（T30）。

## 6. 真实测试与模拟测试分类

- **真实只读/真实 G 盘**：T01、T02、T06、T07、T10（真实 Remotion compositions）、T18（全盘只读扫描）、T19、T21、T32、T36、T38（真实 PowerShell/Blender）、T39；混合真实：T17、T33。
- **受控夹具/模拟/合成**：T03/T04/T05/T20/T33/T35/T37（阈值缩放，不是真实 3.5GB/10GB 磁盘状态）；T12/T23/T24/T25/T26/T27/T30（G 盘模拟外部/共享/严格根，不是真实非 G 写入）；T08/T09/T11/T13/T14/T15A/T15B/T16/T22/T28/T29/T31/T34（stub/逻辑/合成元数据）。
- **真实非 G 盘写入测试**：`NOT_RUN`。原因：任务禁止在 C/D/E/F 创建任何任务相关文件；替代方案仅在 G 盘模拟机制，并在报告中保留这一限制，不将其冒充真实外部盘压力测试。
- **真实扫描覆盖缺口**：T18 与真实 Remotion 运行均出现 9 处左右 `coverage_gaps`（如 `C:\Windows\Temp`、`SystemTemp`、`$Recycle.Bin`、WindowsApps、`F:\Users\xtj` 等权限拒绝或受保护目录），逐项路径见对应证据 JSON 的 `coverage_gaps_sample` / `scan_errors_sample`。

## 7. 本次发现的缺陷与本轮修复

- `Test-LaunchPathSafety` 中 `$issues +=`/`$checked +=` 位于 `& $checkValue` 脚本块子作用域，导致问题列表与外层丢失、返回 `ok=true`。已改为 `List[string].Add()`/`List[object].Add()`，修复后 T22 返回 `ok=false`、2 条 issues 并 exit 5。
- 共享根关键词匹配此前使用绝对路径，fixture worktree 路径本身含 `stage36` 导致无关文件被判违规。已改为相对监听根路径匹配；T25/T26 验证普通文件为未归属观察、不终止。
- `run-guard` 运行目录先创建后校验路径的顺序改为先做启动路径安全检查，失败时不遗留 run 目录、不写子进程产物。