# 负向与只读测试报告

## 执行摘要

- Harness：`tools/storage-governance/tests/run-governance-tests.ps1`
- 最终运行：`2026-12-21T12:47:22.679Z – 12:49:09.237Z`
- 结果：**21 / 21 PASS，0 FAIL**，`harness_exit_code = 0`
- 环境恢复：`environment_restored_to_harness_start = true`
- 测试自有目录清理：`.tasktmp/governance-tests` 已删除（清理前 `478,635 B / 100 files`）
- 原始证据：`evidence/tests/governance_tests_results.json`、`evidence/tests/governance_tests_run.txt`

测试分类严格区分：

- `REAL_*`：在真实 G 盘项目/真实命令上执行或只读扫描；
- `CONTROLLED_*`：在 G 盘受控 fixture 上以缩放阈值/受控 stub 验证真实 guard 逻辑，**不代表真实 3.2GB/3.5GB/磁盘不足/非 G 盘写入**；
- `SYNTHETIC_*`：合成 `run.json` 验证 postcheck 分支，**不是真实执行**。

## 逐项结果

| ID | 测试 | 分类 | 结果 | 关键证据 |
| --- | --- | --- | --- | --- |
| T01 | 真实 G 盘正常 preflight | `REAL_G_DRIVE_PREFLIGHT` | PASS：exit 0 / `OK`；root 3,109,419,871 B；G free 25,809,678,336 B | `t01_preflight_g_drive.json`、`t01.json` |
| T02 | 非法工作目录 / 缺失目录 / 未授权 ProjectRoot override | `REAL_PATH_GUARD` | PASS：三例均 exit 5 | `t02a/b/c`、`t02.json` |
| T03 | G 盘可用空间低于下限 | `CONTROLLED_FIXTURE_LOGIC_NOT_REAL_DISK_SHORTAGE` | PASS：阈值=实际 free+1，exit 4 / `BLOCKED_FREE_SPACE` | `t03*.json` |
| T04 | 3.2GB 预警线：高占用阻断 / 低占用警告 | `CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.2GB_STATE` | PASS：低占用 exit 0 `WARNING_ALLOWED`；高占用 exit 3 `BLOCKED_WARNING_HIGH_OCCUPANCY` | `t04*.json` |
| T05 | 3.5GB 硬上限：预计溢出 / 当前超限 | `CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.5GB_STATE` | PASS：两例均 exit 2 / `BLOCKED_HARD_LIMIT` | `t05*.json` |
| T06 | TEMP/TMP/npm cache/npm logs/tool cache 重定向 | `REAL_G_DRIVE_GUARD_STUB_CHILD` | PASS：全部实际子进程环境路径位于 G 盘 run 目录；marker 保留 | `t06*.json`、`runs/t06-env-redirect/` |
| T07 | 真实 `npm config get cache` 重定向且 C 盘 npm `_logs` 不变 | `REAL_G_DRIVE_REAL_NPM_QUERY` | PASS：报告 cache 在 run 目录；C 盘 `_logs` 4→4 未变；重定向 npm-logs 1 个日志 | `t07*.json`、`runs/t07-real-npm-cache-redirect/` |
| T08 | Remotion wrapper 固定 Chrome、关闭 bundle cache、render gl/concurrency | `CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER` | PASS：compositions/render argv 精确匹配；未启动真实 Chrome | `t08a/b`、`t08.json`、`runs/t08-*` |
| T09 | 拒绝非法覆盖参数 | `CONTROLLED_LOGIC_WRAPPER_REJECTION` | PASS：3 例 exit 30 / `WRAPPER_REJECTED`，无 runtime 目录、无子进程 | `t09a/b/c`、`t09.json` |
| T10 | 真实 Remotion `compositions`（本任务早前执行，只读核验） | `REAL_G_DRIVE_REAL_REMOTION_COMPOSITIONS` | PASS：OK/0，10 ticks，峰值 3,166,201,811 B，external/cache 违规 0，禁止缓存不存在 | `t10*.json`、`runs/remotion-compositions-real-01/` |
| T11 | 运行期 Remotion 缓存泄漏看门狗 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_BLOCK` | PASS：exit 21 / `VIOLATION_REMOTION_CACHE`，检测 `.remotion` 与 `.cache`，未自动删除 | `t11*.json`、`runs/t11-remotion-cache-leak/` |
| T12 | 模拟外部根写入触发终止 | `CONTROLLED_FIXTURE_SIMULATED_EXTERNAL_ROOT_ON_G_NOT_REAL_NON_G_WRITE` | PASS：exit 20 / `VIOLATION_EXTERNAL_WRITE`，`simulated=true`，目标文件未自动删除 | `t12*.json`、`runs/t12-simulated-external-write/` |
| T13 | 超时终止与事件日志完整性 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_TIMEOUT` | PASS：exit 124 / `TIMEOUT`；child 死亡；事件含 `termination_requested`/`child_terminated`/`run_finished`；活跃标记 0 | `t13*.json`、`runs/t13-timeout-log/` |
| T14 | 子进程非零退出码与环境恢复 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_SAME_PROCESS_ENV_CHECK` | PASS：exit 7 / `CHILD_NONZERO`；`env_restore_diff_count=0`；原本不存在变量完全移除 | `t14*.json`、`runs/t14-child-nonzero-env-restore/` |
| T15A | 运行峰值越过缩放预警线、最终回落 | `CONTROLLED_FIXTURE_LOGIC_WARNING_SCALED_NOT_REAL_3.2GB` | PASS：guard exit 0 `COMPLETED_WITH_WARNING`，peak 67,345 B，final 7,784 B；postcheck 保留 warning-only 过程合规 | `t15a*.json`、`t15b_postcheck_*`、`runs/t15-warning-peak-final-small/` |
| T15B | 小最终大小不能掩盖 3.6GB 峰值 | `SYNTHETIC_RUN_METADATA_FIXTURE_CONTROLLED_LOGIC_NOT_REAL_EXECUTION` | PASS：postcheck exit 1 / `ok=false` / `hard_limit_respected=false`，最终大小本身低于预警线 | `t15c_postcheck_synthetic_hard_peak_final_small.json`、`t15b.json` |
| T16 | 活跃运行标记并发阻断 | `CONTROLLED_FIXTURE_LIVE_PID_MARKER` | PASS：高占用 exit 6 `BLOCKED_CONCURRENT_RUN`；低占用 exit 0 带并发 warning | `t16*.json` |
| T17 | 项目外 worktree 检测 | `CONTROLLED_FIXTURE_LOGIC_PLUS_REAL_PROJECT_READ_ONLY` | PASS：fixture 检出 1 个，真实项目 0 个 | `t17*.json` |
| T18 | 全量只读外部扫描 | `REAL_G_DRIVE_READ_ONLY_EXTERNAL_SCAN` | PASS：13 根、new violations 0、term hits 0、worktree outside 0、ambiguous new 0、unattributed 0 | `t18*.json` |
| T19 | 真实 postcheck（T06 真实 run） | `REAL_G_DRIVE_POSTCHECK` | PASS：exit 0 `ok=true`，过程 `OK`/compliant=true，final_root 3,109,717,500 B | `t19*.json` |
| T20 | 运行期硬上限触发终止 | `CONTROLLED_FIXTURE_LOGIC_HARD_SCALED_NOT_REAL_3.5GB` | PASS：exit 2 / `BLOCKED_HARD_LIMIT` / `HARD_LIMIT`；peak 157,235 B ≥ hard 80,028 B；child 死亡；事件完整；fixture 文件未自动删除 | `t20*.json`、`runs/t20-hard-limit-block/` |

## 验收项对应

| 验收项 | 覆盖测试 | 结论 |
| --- | --- | --- |
| 统一运行入口 | T01/T02/T06/T07/T08/T13/T14/T19 | PASS |
| npm 缓存重定向 | T06/T07 | PASS |
| TEMP/TMP 重定向 | T06 | PASS |
| Remotion 浏览器固定 | T08/T10 | PASS（真实 compositions 使用系统 Chrome 159.0.8154.108） |
| Remotion 缓存约束 | T10/T11 | PASS |
| 启动前预算检查 | T01/T03/T04/T05/T16 | PASS |
| 执行期间监控 | T11/T12/T13/T15A/T20/T10 | PASS |
| 硬上限自动阻断 | T05（启动前）/ T20（运行期） | PASS |
| 跨盘写入检测 | T07/T12/T18 | PASS（边界见下） |
| 负向测试 | T02–T05、T09、T11–T16、T17、T18、T20 | PASS |

## 限制与未执行项

1. **未做真实 3.2GB / 3.5GB / 磁盘不足状态测试**：T03/T04/T05/T15A/T20 均使用 G 盘受控 fixture 与缩放阈值验证逻辑；真实环境当前项目根约 3.11GB、G 盘可用约 25.8GB，不应为了测试把磁盘推到硬上限。
2. **未做真实非 G 盘写入测试**：任务禁止在 G 盘以外创建任何项目相关文件。T12 是在 G 盘 fixture 内模拟“外部根”；T18 是真实只读扫描；T07 用真实 npm 证明 C 盘原日志目录不增长。
3. **T15B 为合成 `run.json`**：只验证 postcheck 不会用最终大小掩盖过程峰值，注明非真实执行。
4. **未执行真实 Remotion `render`**：T08 用受控 stub CLI 验证 render argv（含 `--gl=angle --concurrency=1`）；T10 的真实 Remotion 运行是此前执行的只读 `compositions`，harness 未重新启动浏览器。
5. **共享主机未归属活动**：T18 在 `E:\Temp`、桌面等共享路径看到 632 条通用 `puppeteer`/`remotion` 名称条目（非本窗口新增），按 v2 归属规则记为未归属观测，不计违规、不删除；系统保护目录访问拒绝记录在 `scan_errors_sample`。
6. **独立 postcheck 的过程合规**：最终固定 `evidence/storage/final_postcheck.json` 无关联 `run.json`，`process_compliant=null`；过程合规由 T10/T19 的 run 证据与 postcheck 分别验证。
7. **T16 输出格式细节**：`details.high_occupancy.active_runs.started_utc` 在 harness 复制的 JSON 中显示为本地化字符串（PowerShell 重新序列化导致），原始 `decision/exit_code/active_runs.pid` 等断言均来自真实执行；不影响阻断逻辑。