# 跨盘写入防护

## 目标

阻止并记录任何由本项目任务产生的 G 盘以外文件、缓存、日志、临时构建/渲染产物或项目副本；同时避免在共享主机上把其他无关进程的临时文件误判为本任务写入，且不自动删除归属不明的文件。

## 监听范围

外部监听规格 schema `stage36.storage_governance.external_watch_spec.v2`，由 `New-ExternalWatchSpec` 生成，`run-guard.ps1` 与 `storage-postcheck.ps1` 共用。

| 类型（kind） | 路径来源 | 扫描深度 | 违规规则 |
| --- | --- | --- | --- |
| `npm_cache_logs` | 当前沙箱 npm cache、`%LOCALAPPDATA%\npm-cache`、`%APPDATA%\npm-cache` 下的 `_logs` | 4 | 新增/修改日志内容包含 `attribution_terms` 才判违规；否则记为未归属观测 |
| `npm_cache_root` | 上述 npm cache 根 | 1（目录 mtime） | 目录/直接子项 mtime 变更即严格违规 |
| `remotion_cache` | `%LOCALAPPDATA%\remotion`、`%USERPROFILE%\.cache\remotion`（不存在则跳过） | 3 | 新增/修改文件严格违规 |
| `temp_root` | `C:\Users\lms89\AppData\Local\Temp`、`E:\Temp`、`D:\WorkBuddyData` 等 | 3 | 仅项目专用词命中算违规；通用运行时词只观测 |
| `user_dir` | Desktop、Downloads、Documents、其他候选目录（含 `%LOCALAPPDATA%\npm-cache` 非日志部分） | 3 | 仅项目专用词命中算违规 |
| `simulated_external_root` | `-ExtraWatchRoots`（受控测试，仅 G 盘） | 6 | 任意新增/修改文件严格违规，标记 `simulated=true` |
| `shallow_drive_scan` | `C:\`、`D:\`、`E:\`、`F:\` | 2 | 仅项目专用词命中路径计入扫描结果/违规 |
| worktree 检查 | `项目根\.git\worktrees\*\gitdir` 指向路径 | — | 指向项目根之外即违规 |

### 项目词 vs 通用运行时词

- `project_terms`：`stage36`、`storage-governance`、`storage-governance-fix`、`stage36storagegovernance`、`ai-animation-3d-film-knowledge-base`。
- `runtime_observation_terms`：`remotion`、`headless-shell`、`chrome-headless`、`puppeteer`、`playwright`。

**归属规则（v2 修正）**：

1. 共享临时/用户目录只把 `project_terms` 命中视为本任务违规；通用运行时词命中写入 `ambiguous_runtime_activity_sample` 与计数，`classification = unattributed_generic_runtime_term_in_shared_root`，**不终止子进程、不计入违规、不删除**。
2. npm `_logs` 中新增/修改的日志只有在其文本内容包含本项目归属词（项目根、worktree、run 目录、runId、operation 或命令）时才判违规；否则写入 `unattributed_external_activity_sample`（`unattributed_npm_log_other_process`），不计违规。
3. 受控模拟外部根与 Remotion `node_modules/.remotion`、`node_modules/.cache` 保持严格检测。

该修正源于开发轮次观察到的真实共享主机现象：同一台机器上存在另一个无关任务的 Remotion 进程（工作目录位于其他工程）持续向 `E:\Temp` 写入 `remotion-webpack-bundle-*` 与 `puppeteer_dev_chrome_profile-*`。旧规则按通用词命中会在测试期间错误终止本任务的受控子进程；v2 通过上述归属规则分离“本项目写入”和“同机其他任务活动”。本任务未读取、修改或删除该无关任务的文件。

## 运行期检测与处置

- `run-guard.ps1` 在启动子进程前抓取 `Get-ExternalSnapshot`（文件路径、字节、mtime，npm cache 目录 mtime），每个监控 tick 与运行结束后调用 `Compare-ExternalSnapshot`。
- 发现违规：立即 `taskkill /PID <pid> /T /F` 并 Kill 进程树，状态 `VIOLATION_EXTERNAL_WRITE`，退出码 20，记录违规路径、字节、mtime、描述符类型、是否 simulated；`auto_deleted=false`。
- 本次任务生成且位于本次 run 目录内的临时内容由 run 清理逻辑删除；外部文件一律不自动删除。
- 全量只读扫描：`storage-postcheck.ps1` 与 T18 调用 `Get-ExternalFullScan`，输出 `term_hits_total`、`new_violations`、`ambiguous_runtime_activity_*`、`unattributed_external_activity_*`、`roots_scanned`、`scan_errors_sample`。

## 验证证据

### 1. 受控非 G 写入模拟（T12，逻辑测试）

- 在 G 盘 worktree 的 `.tmp` 测试区内创建 `sim-external` 目录（模拟外部根，**不是 C/D/E/F 真实盘写入**）。
- 受控子进程写入 `sim-external\stage36-leak\note.txt`（违规记录 25 字节）。
- 结果：`exit=20`、`status=VIOLATION_EXTERNAL_WRITE`、`termination_reason=EXTERNAL_WRITE`、`external_write_violation_count=1`、`simulated=true`；目标文件仍存在（未自动删除）。
- 证据：`evidence/tests/t12_external_write_guard_output.json`、`evidence/tests/runs/t12-simulated-external-write/`。

### 2. C 盘 npm 日志真实核验（T07 / T06）

- T06 受控子进程打印环境：`TEMP`/`TMP`/`TMPDIR` → `<run>/temp`，`npm_config_cache` → `<run>/npm-cache`，`npm_config_logs_dir` → `<run>/npm-logs`，`PIP_CACHE_DIR` → `<run>/tools-cache`，`XDG_CACHE_HOME` → `<run>/cache`，全部位于 G 盘 run 目录。
- T07 经 guard 真实执行 `npm config get cache`：报告的 cache 位于 G 盘 run 目录；C 盘原 npm `_logs` 前后快照完全一致（before 4 个文件 / after 4 个文件）；重定向后的 `npm-logs/` 生成 1 个 debug 日志。
- 证据：`evidence/tests/t06.json`、`t07.json`、`t07_c_drive_npm_logs_before.json`、`t07_c_drive_npm_logs_after.json`、`runs/t06-env-redirect/`、`runs/t07-real-npm-cache-redirect/`。

### 3. 全量只读外部扫描（T18，真实只读）

截至 `2026-12-21T12:48:52Z`（since `2026-12-21T12:47:21.679Z`）：

- 扫描 13 个根（含 C/E/D/F 盘浅层、`E:\Temp`、`D:\WorkBuddyData`、两个 npm cache `_logs`、Desktop/Downloads/Documents 等）。
- `new_violation_count = 0`，`term_hits_total = 0`，`worktree_violations_outside_project = 0`。
- 观测到共享临时目录的通用运行时名称命中 `ambiguous_runtime_activity_total = 632`（全部为未归属观测；窗口内新增 `ambiguous_runtime_new_activity_total = 0`，未归属 npm 日志 `unattributed_external_activity_total = 0`），`auto_deleted_any = false`。
- 证据：`evidence/tests/t18_real_external_full_scan.json`、`t18.json`；最终 postcheck 中同样为 0 违规（`evidence/storage/final_postcheck.json`）。

### 4. 项目外写入检查结论与边界

- 本任务所有命令、测试 fixture、缓存、日志、证据与 worktree 均只写入 G 盘项目根及其 `.worktrees/stage36-storage-governance-fix-01`。
- 未发现本任务在 G 盘外创建/修改项目相关文件或 worktree；C 盘原 npm `_logs` 未发生变化。
- 边界：T18 为只读扫描，不创建真实非 G 盘违规文件（任务禁止在 G 盘以外创建任何项目相关文件）；浅层扫描深度为 2、临时/用户目录深度为 3，不等于全盘逐字节取证，且系统保护目录（如 `C:\Windows\Temp`、回收站、`System Volume Information`）访问被拒绝并记录在 `scan_errors_sample` 中；共享主机上其他无关任务的通用临时文件不在本任务归属范围内。未执行任何自动清理外部文件的动作。