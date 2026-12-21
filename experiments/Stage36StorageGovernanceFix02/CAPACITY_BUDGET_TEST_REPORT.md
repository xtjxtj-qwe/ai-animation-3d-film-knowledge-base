# 容量预算测试报告（WP-02 / F-02）

## 1. 结论

- **CAPACITY_PREFLIGHT: PASS**：缺失/未知/负数/格式错误/零预算高占用/依赖操作/缺少渲染输入/预警高占用/硬上限/G盘余量/Worktree 上限/安全余量不足均在子进程启动前被拒绝，实际 exit 码与 `budget_decision` 符合设计；所有 8 类模板存在且预算字段完整。
- **CAPACITY_RUNTIME_MONITORING: PASS（运行期检测终止阈值）**：受控快速写入测试中硬上限触发后进程树被终止、存活 PID 为空、终止耗时/超限窗口/额外写入被记录；postcheck 在最终仍超限时如实 `postcheck_ok=false`。
- **OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED**：未配置文件系统配额；轮询窗口内可超过 3.5GB，T37 与真实 Remotion 监控数据已披露。
- 最终全量 harness 40/40 PASS，证据：`evidence/tests/governance_tests_results.json` 与 `evidence/tests/governance_tests_run.txt`。

## 2. 真实测试 / 模拟测试分类

| 类型 | 测试 | 说明 |
| --- | --- | --- |
| 真实 G 盘环境/真实工具 | T01、T02、T06、T07、T10、T18、T19、T21、T32、T36、T38、T39 | 真实 preflight/guard/npm 查询/Remotion compositions/PowerShell/Blender/Git；T36 为 256 KiB 真实小写入，**不是**磁盘压力测试 |
| 真实与受控阈值混合 | T17、T33 | T33 在真实政策和真实 G 盘 preflight 上用缩放阈值夹具模拟越过预警/硬上限/余量不足（不是真实 3.2GB/3.5GB 状态） |
| 受控夹具 / Stub / 逻辑模拟 / 合成元数据 | T03、T04、T05、T08、T09、T11–T16、T20、T22–T31、T34、T35、T37 | 阈值缩放、stub 子进程、G 盘模拟外部根、合成 run.json 等；明确不冒充真实外部盘写入或真实磁盘短缺 |

## 3. 强制预算负向测试（T31）

T31 在 G 盘受控夹具中调用真实 `storage-preflight.ps1` / `run-guard.ps1`，验证所有非法输入在子进程启动前拒绝，且 `budget_decision` 必填字段均存在（`missing_bd_fields=0`）：

| 用例 | 实际结果 |
| --- | --- |
| 缺少预算（preflight） | exit 7 `BLOCKED_BUDGET_MISSING` |
| 未知操作类型 profile | exit 7 `BLOCKED_BUDGET_INVALID` |
| 负数预算 `negative_expected` | exit 7 `BLOCKED_BUDGET_INVALID` |
| 零预算高占用操作 | exit 7 `BLOCKED_BUDGET_INVALID` |
| 依赖操作 `DEPENDENCY_OPERATION`（preflight） | exit 8 `BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED` |
| 预算 JSON 格式错误 | exit 7 `BLOCKED_BUDGET_INVALID` |
| 预算字段错误类型 | exit 7 `BLOCKED_BUDGET_INVALID` |
| 空预算文件 | exit 7 `BLOCKED_BUDGET_MISSING` |
| `run-guard.ps1` 缺预算 | exit 7 `BLOCKED_BUDGET_MISSING`，`child_started=false` |
| `run-guard.ps1` 依赖操作 | exit 8 `BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED`，`child_started=false` |

证据：`evidence/tests/t31_*.json`（10 个原始 preflight/guard JSON 输出）与 `t31.json`。**没有任何“未知操作按 0 字节默认放行”的路径。**

## 4. 模板与字段验证（T32）

- 8 类模板全部定义：`READ_ONLY`、`CODE_TEST`、`SMALL_RENDER`、`MEDIUM_RENDER`、`LARGE_RENDER`、`BLENDER_RENDER`、`REMOTION_RENDER`、`DEPENDENCY_OPERATION`（`executable=false`）。各模板 method 与 safety 最小值符合 `CAPACITY_BUDGET_DESIGN.md`。
- 受控夹具真实 preflight（`-BudgetProfile READ_ONLY`，operation `t32-template-check`）：exit 0 `decision=OK`，`project_root_current=28`、`expected=1,048,576`、`safety=8,388,608`、`worktree_current=28`、`project_root_projected=worktree_projected=9,437,212`、`g_free=25,615,888,384`、`g_free_after_projection=25,606,451,200`、`budget_policy_version=2.0.0`；必填字段全部出现。
- 单位依据：策略 `units_note` 记录全部为十进制字节（3.2 GB=3,200,000,000；3.5 GB=3,500,000,000；10 GB=10,000,000,000；1 GiB=1,073,741,824）。

## 5. 启动前阻断与边界测试（T33、T35，混合/逻辑）

T33 使用缩放阈值夹具调用真实 preflight 算法（不是真实磁盘短缺或真实 3.5GB 状态）：

| 用例 | 实际结果 |
| --- | --- |
| 预计超过 3.2GB 预警线且高占用（当前 3,216,569,027 B + 预计 + 余量 → 3,433,346,243 B） | exit 3 `BLOCKED_WARNING_HIGH_OCCUPANCY` |
| 预计达到/超过 3.5GB 硬上限（当前 3,216,573,549 B → 投影 3,724,962,157 B） | exit 2 `BLOCKED_HARD_LIMIT` |
| G 盘投影后低于最低剩余（当前 3,216,577,979 B，投影 23,224,966,587 B 触发缩放后的 G free 下限） | exit 4 `BLOCKED_FREE_SPACE` |
| Worktree 超过上限（缩放硬阈值 1,528 B，root/worktree 当前 932 B → 投影 3,032 B） | exit 2 `BLOCKED_HARD_LIMIT`，blocker `hard_limit_reached_or_projected` |
| 安全余量不足（provided=1，minimum=8,388,608） | exit 7 `BLOCKED_SAFETY_MARGIN_INSUFFICIENT`，blocker `safety_margin_below_policy_minimum` |

T35 审批逻辑（逻辑夹具）：

- 无审批 + 高占用预计过预警线：exit 3 `BLOCKED_WARNING_HIGH_OCCUPANCY`。
- 有项目内审批文件且 `operation`/`budget_profile` 精确匹配、`max_projected_root_bytes` 允许：exit 0 `WARNING_ALLOWED`，`budget_decision=WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED`，`approval_valid=true`。
- 错误 operation 审批：exit 3，`approval_valid=false`，原因 `approval_operation_or_profile_mismatch`。
- 硬上限 + 审批文件：仍 exit 2 `BLOCKED_HARD_LIMIT`（硬上限不可覆盖）。

## 6. 真实小规模写入（T36）

- 真实 G 盘 worktree 夹具项目，`-BudgetProfile CODE_TEST`（expected 33,554,432 B，safety 16,777,216 B）。
- stub 写入 256 KiB (262,144 B)，guard exit 0 `OK`；`new_files_during_run.count=1`、`bytes=262,144`，预算/最终大小记录完整。
- 该测试为真实写入，但**不是**磁盘压力/超限测试；不声称验证真实 3.5GB 磁盘。

## 7. 受控快速写入与终止证据（T37，逻辑+受控真实写入）

- 夹具阈值缩放：初始项目 ~28 B，warning=size+70,000=70,028 B，hard=size+80,000=80,028 B；采样间隔 200 ms；子进程 `stub-hard-child-burst.js` 由父进程派生并写入 150,000 B。
- 结果：guard exit 2 `BLOCKED_HARD_LIMIT`，termination reason `HARD_LIMIT`；父 PID 13560、后代 PID 24936 均在终止后 `alive=false`；`process_ids_alive_after_termination=[]`、`descendants_alive_after_kill=[]`、`child_root_alive_after_kill=false`。
- 时序与超限窗口（原始 `run.json` 字段）：
  - `monitor_ticks=1`，`sampling_interval_ms=200.0`
  - tick 扫描耗时：min/max/avg = `252.39 ms`
  - `termination_duration_ms=908.59`
  - `max_detection_latency_estimate_seconds = 1.361`（采样间隔 + tick 扫描 + 终止耗时）
  - 检测时项目根 `root_bytes_at_detection=168,043 B`；终止后 `root_bytes_after_termination=168,600 B`
  - `hard_limit_bytes=80,028 B`；`overshoot_bytes_at_detection=88,015 B`
  - `additional_bytes_written_during_termination_window=557 B`
  - `g_free_bytes_after_termination=25,614,774,272 B`
  - disposition `terminated_process_tree_and_recorded_evidence`，`external_files_auto_deleted=false`
- 峰值 `peaks.project_root_bytes=169,317 B`；最终 `final_sizes.project_root_bytes=169,317 B`。
- 终止后独立 postcheck：exit 1 `postcheck_ok=false`，preflight 最终复核 `final_root=204,889 B`（仍高于 hard 阈值，`hard_limit_respected=false`、`process_compliant=false`）；夹具文件保留未自动删除。
- 证据：`evidence/tests/runs/t37-hard-child-tree/run.json`、`events.jsonl`、`stdout.log`、`stderr.log`；`evidence/tests/t37_hard_child_tree_termination.json`、`t37_postcheck_final.json`、`t37.json`。
- 结论：T37 证明运行期**轮询检测到硬上限后能终止进程树**，同时明确证明它不是 OS 严格配额——超限窗口内实际多写入 557 B、检测时超限 88,015 B。该结果已如实写入 `RUNTIME_MONITORING_LIMITATIONS.md`。

## 8. 其他预算/运行期测试

- T01 真实 G 盘 preflight：主根位于 3.2GB 预警线上方、低于 3.5GB，READ_ONLY 低占用 → `WARNING_ALLOWED`，warning 记录在案。
- T03 G 盘余量不足：使用真实 `Get-FreeSpaceBytes` 与 `min = actual free + 1` 的受控阈值夹具 → exit 4 `BLOCKED_FREE_SPACE`；明确标记逻辑测试、非真实盘短缺。
- T04 预警线：缩放阈值夹具验证高占用 exit 3、低占用 exit 0 `WARNING_ALLOWED`；非真实 3.2GB 状态。
- T05 硬上限：缩放阈值夹具验证当前/投影超限 exit 2 `BLOCKED_HARD_LIMIT`；非真实 3.5GB 状态。
- T15A 峰值越过预警线但最终回落：postcheck 将过程 warning 与最终状态分开报告（`process_compliant` 与 final 检查字段分离）；T15B 使用合成 run.json 记录峰值 3,600,000,000 B、最终 < 预警线，postcheck 仍 exit 1 `ok=false`，证明最终大小不能掩盖过程超限（合成夹具，非真实执行）。
- T16 并发 live run marker：高占用 exit 6 `BLOCKED_CONCURRENT_RUN`；低占用 exit 0 并产生并发 warning。
- T20 运行期硬上限：缩放硬阈值 80,028 B，exit 2 `BLOCKED_HARD_LIMIT`，peak 168,855 B，PID 13844 终止后存活 false，夹具文件保留。
- T34 渲染预算强制：缺少 `-Width/-Height/EstimatedFrames/Format` 时 wrapper exit 30 `remotion_render_budget_inputs_required`，preflight exit 7 `BLOCKED_BUDGET_INVALID`；受控参数 render 预算 `67,111,324 B`、still `67,111,937 B`，与公式一致（详见 `CAPACITY_BUDGET_DESIGN.md`）。
- T10 真实 Remotion `compositions` 使用 `READ_ONLY` 模板（默认 expected 1 MiB、safety 8 MiB）；运行期真实监控计时与峰值见 `CROSS_DISK_MONITORING_REPORT.md` 与 `RUNTIME_MONITORING_LIMITATIONS.md`。

## 9. 测试失败原始记录（本轮修复过程中）

最终结果 40/40，但历史失败尝试原样保留，未改为 PASS：

- `evidence/test_attempt_failures/previous_attempt_T07_warning_status_failure_*`：旧测试断言要求 `status=OK`，实际主根已超过 3.2GB 预警线返回 `COMPLETED_WITH_WARNING`；修改为接受 warning 且必须存在 warning 记录（不是弱化阈值/测试口径）。
- `attempt_05_six_failures_T22_T24_T31_T36_T37_T38_*`：34/40。真实 bug：T22 launch path 脚本块作用域丢失 issues（已修复代码）；测试夹具/断言错误：T24 期望原因串写错、T31 StrictMode hashtable 缺字段、T36 读取字段名错误、T37 字段名假设错误、T38 空 stderr `Get-Content -Raw` 返回 null 导致 `.Length` 异常。
- `attempt_06_one_failure_T38_runid_exists_*`：39/40。T38 固定 RunId 与上一尝试冲突，runDir 已存在 `GUARD_ERROR`；改为时间戳动态 RunId。
- `attempt_07_one_failure_T38_empty_stderr_Length_*`：39/40。空 stderr 在 pipeline 无输出时 `[string]` 仍为 null；改为先判空再取长度。
- `attempt_08`（40/40 但 `-SkipRealRemotionCheck`，T10 跳过，已被最终真实全量运行取代）：目录已移除，清理记录见 `evidence/cleanup_manifest.json`。
- 所有失败尝试的 `governance_tests_run.txt`、`governance_tests_results.json` 与原始证据 zip 保存在 `evidence/test_attempt_failures/`；harness 原始终端日志 `harness_run_05..09_final.log` 也在同目录。