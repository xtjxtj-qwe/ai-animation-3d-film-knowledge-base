# WP-03 审批运行目录容量上限运行期强制执行报告

- 目标：FIX-04 已将 `maximum_run_directory_bytes` 纳入签名载荷，但运行期监控未使用；FIX-05 将其作为唯一签名上限贯穿预检、预检输出、运行监控、超限终止和终止后复查。
- 修改入口：
  - `tools/storage-governance/storage-preflight.ps1`（校验审批上限，输出 `approved_run_directory_limit_bytes`）
  - `tools/storage-governance/run-guard.ps1`（运行期读取并执行该上限）
  - `tools/storage-governance/lib/StorageGuard.Common.ps1`（`Measure-TreeStrict`、`Get-ObjectPropertyValue` 支持 `IDictionary`）
  - `tools/storage-governance/lib/StorageGuard.Budget.ps1`（审批容量预算绑定与不一致检测）
  - 测试：`tools/storage-governance/tests/run-fix05-run-directory-limit-tests.ps1` 与 `tests/fixtures/stub-*.js`
- 最终结果：`evidence/run_directory_limit_tests/run_directory_limit_tests_results.json`，**8/8 PASS**（2026-12-21T19:08:45Z，退出码 0，测试临时目录已清理）。

## 1. 实现路径

1. **签名审批字段**：批准的审批对象包含 `maximum_run_directory_bytes`（强类型非负整数）；签名验证覆盖该字段（FIX-04 A09 回归已覆盖篡改阻断）。
2. **预检强制**：
   - 审批缺少 `maximum_run_directory_bytes` 字段：拒绝（R06，exit 3，`child_started=false`，不创建 run dir）。
   - 审批上限低于当前预算模板 `expected_additional_bytes + safety_margin_bytes`：拒绝（R07，exit 3；REMOTION_COMPOSITIONS 模板 67,108,864 + 16,777,216 = 83,886,080 B，审批给 50,000,000 B 被拒）。
   - 预检 JSON 输出 `approved_run_directory_limit_bytes`；运行期只使用该值，不重新信任未经绑定的参数。
3. **运行期强制**：
   - `run-guard.ps1` 从 preflight 结果读取 `approved_run_directory_limit_bytes`；没有 CLI 覆盖参数（R08 传 `-MaximumRunDirectoryBytes 999999999` 在参数绑定阶段被拒，exit 1，不创建 run dir/child marker）。
   - 每个监控 tick 用 `Measure-TreeStrict` 严格测量 Run Directory（任何读取/ACL/异常都算监控错误，不能忽略为 0）。
   - 当实测目录字节数 `>=` 签名上限时触发 `APPROVED_RUN_DIRECTORY_LIMIT`（等号也拒绝，确保超出预算投影前已被拦截），写入事件日志和 `run.json`。
   - 终止整个目标进程树（记录 root/descendant PID）；终止后立即复查所有目标 PID 是否仍存活，并做最终严格大小测量；`termination_record` 记录超限检测前/后字节、检测时间、终止时间、PID 列表/存活状态、`process_tree_recheck_performed`、`all_target_processes_terminated`、`final_status` 等。
   - 状态/退出码：
     - 检测并成功终止且无存活目标：exit 23，`BLOCKED_APPROVED_RUN_DIRECTORY_LIMIT`。
     - 终止后仍发现存活目标：exit 24，`TERMINATION_INCOMPLETE_CHILD_ALIVE`（绝不标 PASS）。
     - 监控读取/严格测量失败：exit 22，`MONITORING_ERROR`，终止目标并保留证据。
4. **测试专用故障注入**：`-ControlledFixtureTerminationFailureInjection` 只在 `ControlledFixture` 下有效，用于证明终止不完整时系统会真实复查并 fail-closed；不是生产入口。

## 2. 运行期负向测试（8/8 PASS）

原始证据：`evidence/run_directory_limit_tests/run_directory_limit_tests_results.json` 及 `evidence/run_directory_limit_tests/cases/<case>/`（`run.json`、`events.jsonl`、`evaluation.json`、guard 原始 stdout/stderr、invocation）。

| 用例 | 注入/场景 | 实测结果（最终重跑） |
|---|---|---|
| R01 | node 子进程按实测目录大小写到签名上限（`>=` 判定） | exit 23；检测后终止整树；`run_dir_at_detection_ge_limit=true`；`run_dir_before_limit_lt_limit=true`；`process_tree_recheck_performed=true`；`all_target_processes_terminated=true`；子进程死亡；耗时 7657.4ms |
| R02 | 每 60ms 追加 1MiB 持续快速写入 | exit 23；9 个 tick 内检测；检测字节 83,926,540 B，前一个 tick 74,487,514 B；终止且复查确认死亡；耗时 10506.9ms |
| R03 | 父 node 再 spawn 子 node writer | exit 23；root PID 28168，descendant PID 6764；descendant 被列为目标并终止；root/descendant 终止后均死亡；耗时 11252.8ms |
| R04 | 受控故障注入跳过 OS kill，验证终止后复查 | exit 24；`status=TERMINATION_INCOMPLETE_CHILD_ALIVE`；`all_target_processes_terminated=false`；记录 survivor PID 9116；harness 独立确认 guard 返回后该进程仍存活，随后清理该测试进程；耗时 14054.6ms（非 PASS 路径被真实触发） |
| R05 | 子进程对 runDir\cache 设置拒绝读 ACL，制造监控读取失败 | exit 22；`status=MONITORING_ERROR`；`Measure-TreeStrict` 报错并记录；终止目标且复查死亡；harness 已恢复 ACL；耗时 7364.7ms |
| R06 | 签名审批缺 `maximum_run_directory_bytes` | exit 3；预检拒绝；`child_started=false`；未创建 run dir；耗时 2064.7ms |
| R07 | 审批上限 50,000,000 B 低于模板 expected+safety 83,886,080 B | exit 3；预检拒绝；`child_started=false`；未创建 run dir；耗时 2448.1ms |
| R08 | CLI 尝试 `-MaximumRunDirectoryBytes 999999999` 覆盖 | exit 1；PowerShell 未知参数拒绝；无 run dir、无 child marker；耗时 1246.2ms |

所有超限/拒绝测试均记录 `child_started` 或直接验证未创建 run dir/child marker；R04 是唯一预期非 PASS 退出码 24 的“终止不完整”负向测试，结果符合“不能标 PASS”的要求。

## 3. 实现期间发现的真实缺陷与修复

首次运行 R01–R03 时发现：`StorageGuard.Common.ps1` 的 `Get-ObjectPropertyValue` 只读 `PSObject.Properties`，而 preflight 输出对象是 `[ordered]@{}`（`IDictionary`），导致 run-guard 读取 `approved_run_directory_limit_bytes` 和 `high_occupancy` 得到 null，运行期未拿到审批上限。已修复为先检测 `IDictionary.Contains($Name)` 返回对应值，并重跑最终 8/8 PASS。此修复同时由 64/64 预算回归和 40/40 治理回归覆盖。

## 4. 边界

- 这是运行期**轮询检测 + 进程树终止 + 终止后复查**，不是操作系统级文件配额；`OS_LEVEL_HARD_LIMIT` 仍为 `NOT_IMPLEMENTED`。
- 测试使用真实 node 测试子进程和真实文件写入，未运行正式 Remotion render/still/compositions；`REAL_REMOTION_COMPOSITIONS = NOT_RUN`。
- R05 的 ACL 拒绝读和 R04 的故障注入均为受控测试夹具操作，已在 harness 中恢复/清理，不代表普通用户可绕过权限。