# 回归测试报告（WP-03 / WP-04）

## 1. 全量结果

- 命令：`pwsh ./tools/storage-governance/tests/run-governance-tests.ps1 -ExistingRealRemotionRunDirectory ./experiments/Stage36StorageGovernanceFix02/evidence/remotion_real_compositions_run`
- 结果：**total=40, passed=40, failed=0, skipped=0**，harness exit 0，耗时约 2 分 55 秒（`harness_started_utc=2026-12-21T13:50:08.398Z` → `generated_at_utc=2026-12-21T13:53:03.988Z`）。
- `environment_restored_to_harness_start=true`；测试根 `.tasktmp/governance-tests` 清理完成（before `2,073,821 B` / 314 files，`removed=true`），未触及正式成果或历史证据。
- 证据：`evidence/tests/governance_tests_results.json`、`evidence/tests/governance_tests_run.txt`、每个 `tXX.json` 及 `runs/` 下 run.json/events.jsonl/stdout.log/stderr.log。
- 分类统计：真实 G 盘/真实工具/只读/真实小写入/混合真实 **14 项**；受控夹具/Stub/逻辑模拟/合成元数据 **26 项**。最终运行所有条目 PASS，**未运行的真实非 G 盘写入测试明确标为 NOT_RUN**（任务禁止写 C/D/E/F），未被计入 PASS 真实测试。

## 2. 完整测试结果（T01–T39，共 40 条目）

| ID | 测试内容摘要 | 分类（原始 classification） | 结果 |
| --- | --- | --- | --- |
| T01 | 真实 G 盘 preflight（READ_ONLY 强制预算，主根超 3.2GB 预警线低占用允许） | REAL_G_DRIVE_PREFLIGHT | PASS |
| T02 | 非法工作目录/未授权项目根覆盖路径校验 | REAL_PATH_GUARD | PASS |
| T03 | G盘余量不足阻断（真实 free 读数 + `min=free+1` 阈值夹具） | CONTROLLED_FIXTURE_LOGIC_NOT_REAL_DISK_SHORTAGE | PASS |
| T04 | 3.2GB 预警线逻辑：高占用阻断、低占用告警（缩放阈值夹具） | CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.2GB_STATE | PASS |
| T05 | 3.5GB 硬上限当前/投影阻断（缩放阈值夹具） | CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.5GB_STATE | PASS |
| T06 | TEMP/TMP/npm cache/npm logs/tool cache 子进程前重定向 | REAL_G_DRIVE_GUARD_STUB_CHILD | PASS |
| T07 | 真实 npm 查询重定向、C盘原 npm `_logs` 未变化 | REAL_G_DRIVE_REAL_NPM_QUERY | PASS |
| T08 | Remotion wrapper 固定 Chrome/`bundle-cache=false`/render gl/concurrency（stub CLI） | CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER | PASS |
| T09 | Remotion 禁止覆盖参数 exit 30、不启动子进程 | CONTROLLED_LOGIC_WRAPPER_REJECTION | PASS |
| T10 | 真实 Remotion compositions：系统 Chrome、bundle-cache=false、无禁止缓存、外部违规 0 | REAL_G_DRIVE_REAL_REMOTION_COMPOSITIONS | PASS |
| T11 | 禁止 Remotion 缓存增长触发运行期终止（受控夹具） | CONTROLLED_FIXTURE_STUB_REAL_GUARD_BLOCK | PASS |
| T12 | 模拟外部根写入终止、证据完整、不自动删除 | CONTROLLED_FIXTURE_SIMULATED_EXTERNAL_ROOT_ON_G_NOT_REAL_NON_G_WRITE | PASS |
| T13 | 超时终止、日志完整、active marker 清理 | CONTROLLED_FIXTURE_STUB_REAL_GUARD_TIMEOUT | PASS |
| T14 | 子进程非零退出透传、环境变量恢复（finally） | CONTROLLED_FIXTURE_STUB_REAL_GUARD_SAME_PROCESS_ENV_CHECK | PASS |
| T15A | 峰值越过预警线但最终回落，postcheck 过程/最终分开 | CONTROLLED_FIXTURE_LOGIC_WARNING_SCALED_NOT_REAL_3.2GB | PASS |
| T15B | 最终合格不能掩盖 3.6GB 合成峰值（postcheck 逻辑） | SYNTHETIC_RUN_METADATA_FIXTURE_CONTROLLED_LOGIC_NOT_REAL_EXECUTION | PASS |
| T16 | 并发 live run marker：高占用阻断、低占用告警 | CONTROLLED_FIXTURE_LIVE_PID_MARKER | PASS |
| T17 | Worktree 位于项目根外检测（夹具+真实项目只读） | CONTROLLED_FIXTURE_LOGIC_PLUS_REAL_PROJECT_READ_ONLY | PASS |
| T18 | 真实只读全盘扫描：非G盘/共享目录/npm缓存无项目相关新增 | REAL_G_DRIVE_READ_ONLY_EXTERNAL_SCAN | PASS |
| T19 | 真实 postcheck 复核 T06 run，过程合规与最终状态分离 | REAL_G_DRIVE_POSTCHECK | PASS |
| T20 | 运行期硬上限触发终止（缩放阈值夹具） | CONTROLLED_FIXTURE_LOGIC_HARD_SCALED_NOT_REAL_3.5GB | PASS |
| T21 | 动态覆盖全部实际 ready 非G盘根（只读，C/D/E/F 4/4） | REAL_READ_ONLY_DYNAMIC_DRIVE_COVERAGE_SPEC | PASS |
| T22 | 启动参数不安全输出/配置路径 exit 5、子进程未启动；安全路径通过 | CONTROLLED_FIXTURE_LOGIC_LAUNCH_PATH_GUARD | PASS |
| T23 | 共享根项目关键词文件名变化检测终止（G 模拟） | CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION | PASS |
| T24 | 严格根无关键词文件由受控目标写入仍被检测（G 模拟） | CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT | PASS |
| T25 | 共享根无关键词文件为未归属观察、不终止、不删除 | CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION | PASS |
| T26 | 无关独立进程写共享根普通文件不误判违规（超时结束） | CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION | PASS |
| T27 | 子进程写外部目录：进程树记录与全树终止（G 模拟） | CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT | PASS |
| T28 | 目标退出后 detached 后代存活检测、终止与记录 | CONTROLLED_FIXTURE_STUB_REAL_GUARD_DESCENDANT | PASS |
| T29 | 监听根丢失/替换/权限异常 → exit 22 `MONITORING_ERROR` | CONTROLLED_FIXTURE_STUB_REAL_GUARD_MONITORING_ERROR | PASS |
| T30 | 结束后外部目录审计检出 guard 退出后新增项目文件（G 模拟） | CONTROLLED_FIXTURE_G_DRIVE_POST_RUN_AUDIT | PASS |
| T31 | 强制预算负向：缺/未知/负数/格式/零预算高占用/依赖操作，子进程未启动 | CONTROLLED_FIXTURE_LOGIC_BUDGET_ENFORCEMENT | PASS |
| T32 | 8 类模板、预算必填字段完整、十进制字节单位一致 | REAL_READ_ONLY_PREFLIGHT_FIXTURE | PASS |
| T33 | 预计过预警高占用/硬上限/G盘余量/Worktree上限/安全余量不足阻断 | REAL_STORAGE_PREFLIGHT_WITH_CONTROLLED_THRESHOLD_FIXTURES | PASS |
| T34 | 渲染预算缺输入拒绝、公式含帧/中间/缓存/临时、wrapper 强制 REMOTION_RENDER | CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER_FORMULA | PASS |
| T35 | 受控审批精确匹配生效、错误审批拒绝、硬上限不可覆盖 | CONTROLLED_FIXTURE_LOGIC_APPROVAL | PASS |
| T36 | 真实 256KiB 小规模写入（CODE_TEST 预算）成功并记录 | REAL_G_DRIVE_FIXTURE_SMALL_WRITE_NOT_DISK_PRESSURE | PASS |
| T37 | 受控快速写入越硬上限：进程树终止、超限/延迟/残留/最终复核证据 | CONTROLLED_FIXTURE_RAPID_WRITE_POLLING_TERMINATION_NOT_OS_QUOTA | PASS |
| T38 | 真实 PowerShell 与 Blender 4.5.10 LTS 通过统一 guard 执行（真实监控上下文） | REAL_TOOL_EXECUTABLES_VIA_GUARD_REAL_MONITORING_CONTEXT | PASS |
| T39 | 历史保护：受保护 refs/GAP blob/package/worktree/变更范围/存储 | REAL_READ_ONLY_GIT_AND_STORAGE_VERIFICATION | PASS |

## 3. 关键真实回归证据

### 3.1 Remotion 真实 compositions（T10）

- 运行 ID `remotion-compositions-fix02-real-02`，状态 `COMPLETED_WITH_WARNING`（主根超过 3.2GB 预警线，READ_ONLY 低占用允许），exit 0。
- 固定参数：`--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe`（`FileVersion=159.0.8154.108`），`--bundle-cache=false`；未使用 Headless Shell 自动下载。
- 输出：stdout 列出 `PipelineValidation 30 1920x1080 360 (12.00 sec)`（实际文件见证据 stdout），证明加载真实旧 worktree 的 Remotion 工程成功。
- 监控结果：`monitor_schedule` 14 个描述符（C/D/E/F 根 + 共享目录 + npm cache strict）；17 ticks；外部写入违规 0、缓存违规 0、监控错误 0、未归属观察 10、coverage gaps 9；峰值 `3,266,511,998 B`、final `3,212,811,041 B`、G free min `25,620,840,448 B`、run 目录峰值 `46,996,659 B`。
- 此前一次调用因误传 `-WorkingDirectory` 指向 worktree 根导致 Remotion CLI 找不到 `src/index.ts`（`remotion-compositions-fix02-real-01`，`CHILD_NONZERO`），已保留为真实失败尝试；正确运行 `real-02` 不传该参数使用默认 ProjectDir。最终 harness 的 T10 验证本任务已复制的 `evidence/remotion_real_compositions_run`，未再次重跑以避免不必要峰值（结果中标注 `execution_mode=real_run_executed_earlier_in_this_task_then_verified_by_harness`）。
- 证据：`evidence/remotion_real_compositions.json`、`evidence/remotion_real_compositions_run/`、`evidence/tests/runs/remotion-compositions-real-01/`（内容为 real-02 的本地证据副本）、`evidence/tests/t10.json`。

### 3.2 PowerShell / Blender 统一入口回归（T38）

- PowerShell 真实入口：`t38-powershell-entry-real-20261221215230737`，exit 0 `OK`，`preflight_decision=WARNING_ALLOWED`，`READ_ONLY`，peak/final `3,217,715,365 B`，G free min `25,614,598,144 B`，外部违规 0、监控错误 0、coverage gaps 9；run 目录 `evidence/tests/runs/t38-powershell-entry-real-v2/`（原始输出 JSON `t38_powershell_entry_real.json`）。
- Blender 真实入口：Blender `4.5.10 LTS`（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`），exit 0 `COMPLETED_WITH_WARNING`，`preflight_decision=WARNING_ALLOWED`，`READ_ONLY`，peak/final `3,217,892,781 B`，G free min `25,614,413,824 B`，外部违规 0、监控错误 0、coverage gaps 9，stdout `blender-entry-ok 4.5.10 LTS`；run 目录 `evidence/tests/runs/t38-blender-entry-real-v2/`。
- 说明：两次真实入口均使用 `READ_ONLY` 低占用预算，主根在 3.2GB 预警线之上（约 3.217GB），所以 preflight 记为 `WARNING_ALLOWED`；仅运行最小只读/版本打印命令，未做正式渲染，未触及 3.5GB 硬上限。

### 3.3 子进程退出与清理、环境恢复

- T13 超时：exit 124 `TIMEOUT`，child PID 28740 终止后 `child_alive_after=false`，events 包含 `guard_initialized,env_applied,child_launching,child_started,tick,tick,tick,termination_requested,child_terminated,run_finished`，active markers 0。
- T28 detached 后代：exit 0 `COMPLETED_WITH_WARNING`，detached PID 20892 被检测并终止，`lingering_detected=true`、`all_terminated=true`。
- T37 进程树终止：父 13560 + 子 24936 均终止，`process_ids_alive_after_termination=[]`。
- T14 环境恢复：子进程非零 exit 7 传播；guard 结束后重定向变量全部移除，调用方环境 diff=0；harness 自身环境恢复。
- 受保护文件/历史证据清理：仅删除本轮自建临时/尝试目录，见 `HISTORICAL_PROTECTION_REPORT.md` 与 `evidence/cleanup_manifest.json`；未删除任何未确认归属文件、正式成果、node_modules、旧修复报告。

## 4. 失败测试原始记录（保留，不重写为 PASS）

最终 40/40 之前存在以下真实失败尝试，原始记录保存在 `evidence/test_attempt_failures/`（zip + run/results + harness 原日志）：

| 尝试 | 结果 | 失败原因 / 修复 |
| --- | --- | --- |
| `tests_previous_attempt` | 20/21（旧 21 条 harness 口径） | T07 要求 `status=OK` 但主根已超 3.2GB 预警线返回 `COMPLETED_WITH_WARNING`；改为接受 warning 且必须有 warning 记录（未放宽阈值） |
| `tests_attempt_05` | 34/40 | T22 真实代码 bug：`Test-LaunchPathSafety` 子作用域丢失 issues（修复为 List.Add）；T24/T31/T36/T37 测试断言/字段名错误（分别修正期望原因、StrictMode 缺字段、`new_files_during_run.files`、termination/timing 真实字段名）；T38 空 stderr `Get-Content -Raw` 返回 null 导致 `.Length` 错误 |
| `tests_attempt_06` | 39/40 | T38 固定 RunId 与上一尝试 runDir 冲突 `GUARD_ERROR`；改为时间戳动态 RunId |
| `tests_attempt_07` | 39/40 | T38 空 stderr 在 pipeline 无输出时 `[string]` 仍为 null；改为先判空 |
| `tests_attempt_08`（已清理，记录在 cleanup_manifest） | 40/40 但 `-SkipRealRemotionCheck`，T10 跳过 | 已被最终含真实 Remotion 验证的 `evidence/tests` 取代；中间运行不作为最终证据 |
| Remotion 真实运行 `remotion-compositions-fix02-real-01` | `CHILD_NONZERO` | 误传 `-WorkingDirectory` 到 worktree 根导致 Remotion 未找到入口；`real-02` 用默认 ProjectDir 成功；失败 run 保留在运行时/证据记录中（最终清理前已按归属清理 transient runtime，结果见相关报告与 cleanup manifest） |

最终有效结果仅以 `evidence/tests/governance_tests_results.json`（40/40，含真实 T10、T38）为准。

## 5. 兼容性与未运行项

- 未修改 `package.json`/`package-lock.json`，未重装依赖，未变更 Remotion/React/Three.js 版本（历史保护脚本验证 tracked package 文件 4 个相对基线无 diff；证据 `evidence/historical_protection_check.json`）。
- 运行入口回归覆盖 PowerShell、Blender、Remotion compositions；`run-remotion.ps1` 的 `render`/`still` 真实渲染未运行（仅 stub wrapper 公式测试 T34 + 真实 compositions T10），不在本任务授权范围，也不是依赖安装任务。
- 真实 C/D/E/F 盘写入测试 `NOT_RUN`（禁止事项），见 `CROSS_DISK_MONITORING_REPORT.md` 与 `RUNTIME_MONITORING_LIMITATIONS.md`。
- `test_root` 自动清理 `.tasktmp/governance-tests` 成功；`.tasktmp` 外层与 `.storage-governance-runtime` 由本任务在证据归档后手动清理，清理记录在 `evidence/cleanup_manifest.json`。