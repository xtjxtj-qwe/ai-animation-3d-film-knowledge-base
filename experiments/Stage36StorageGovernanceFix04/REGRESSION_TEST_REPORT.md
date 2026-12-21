# Stage36 Storage Governance — FIX-04 回归测试报告

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`
测试时间：2026-12-21（UTC）

## 1. 汇总

| 测试套件 | 结果 | 原始结果文件 | 原始日志 |
| --- | --- | --- | --- |
| FIX-04 审批正反测试 | **26 / 26 PASS，failed=0** | `evidence/approval_tests/approval_tests_results.json` | `evidence/approval_tests/approval_tests_run.txt` |
| 全量治理回归（T01–T39，共 40 条） | **40 / 40 PASS，failed=0** | `evidence/regression_tests/governance_tests_results.json` | `evidence/regression_tests/governance_tests_run.txt` |
| FIX-03 重跑预算负向/放行矩阵（23 组，64 case） | **64 / 64 PASS，failed=0** | `evidence/budget_negative/budget_negative_tests_results.json` | `evidence/budget_negative/budget_negative_tests_run.txt` |
| 历史保护核验 | **20 / 20 PASS** | `evidence/historical/historical_protection_check.json` | 由 `check-historical-protection.ps1` 输出 |

治理回归与预算矩阵均在 FIX-04 分支最终脚本上重跑；FIX-03 原始证据未被覆盖或改写（FIX-03 文件仍位于其 worktree 与交付目录）。

## 2. 全量治理回归（40/40）

- Harness：`tools/storage-governance/tests/run-governance-tests.ps1 -EvidenceDir experiments/Stage36StorageGovernanceFix04/evidence/regression_tests -ExistingRealRemotionRunDirectory <FIX-03 evidence/tests/runs/remotion-compositions-fix03-real-01>`
- 关键 FIX-04 相关回归更新：
  - **T35**：改为 FIX-04 签名审批流程验证。无审批/旧无签名审批/签名但操作不符/签名但超过硬上限均拒绝；正确签名（RSA，受控内存密钥 fixture）审批通过，三独立检查 `identity_verified/operation_verified/capacity_verified` 为 true，`signature_verified=true`。
  - **T34**：继续验证 `render/still` 强制 `REMOTION_RENDER`、渲染公式和参数校验；未被 FIX-04 放宽。
  - **T32**：预算策略版本期望更新为 `3.0.0`，9 个模板定义保持完整。
  - **T39**：基线更新为 FIX-03 SHA `5808bd7f702c98cbeb4c8938125a445f212261c3`；受保护 refs 增加 `audit/stage36-storage-governance-fix-03`；跟踪 diff 范围限定为 `tools/storage-governance/` 与 `experiments/Stage36StorageGovernanceFix04/`。
  - **T10**：仍使用 FIX-03 既有真实 compositions 运行证据做只读回归校验，未重跑真实 Remotion。
  - **T33**：因真实项目根已增长到 ~3.42GB（超过 3.2GB 预警线且接近 3.5GB 硬上限），warning-only 用例改用 `HighOccupancy` 显式标记 + 有界预期增量（仍保证投影低于硬上限），断言仍要求 `BLOCKED_WARNING_HIGH_OCCUPANCY`。
  - **T38**：PowerShell/Blender 真实可执行文件经统一 guard 回归通过；本轮最终运行时两者均 `exit 0 / status=COMPLETED_WITH_WARNING / budget_profile=READ_ONLY / marker stdout 匹配`，未触发外部写入违规。
- 共享主机 npm 缓存干扰归因（透明披露）：
  - 本机沙箱 C 盘 npm 缓存 `_logs` 同时被其他并发项目任务（日志中可见独立 cwd `E:\MyAI\知识讲解工程\...` 的 Remotion still npm 进程）写入和轮转，并非本任务或受控 child 写入。
  - T07（真实 `npm config get cache` 经 guard 重定向）在最终运行中：guard `exit=0 status=OK`；C 盘 `_logs` 全局快照 changed=2（1 个外来并发 npm 日志、1 个外来 max-logs 轮转），`our_query_changed=0`、`unattributed_changed=0`；证据为 `evidence/regression_tests/t07_c_drive_npm_logs_attribution.json`。
  - T06/T19/T38 加入同类归因辅助函数，仅当 guard 报告的违规**全部**为 `npm_cache_root` 且变动的日志文件明确识别为 **本 FIX-04 worktree 之外**的 npm 进程（或旧日志轮转）时才允许判为共享主机干扰；任何来自本 worktree 的 npm 进程或无法识别身份的日志都会失败。最终运行 T06/T19/T38 均未发生归因豁免，guard 状态均为 OK/COMPLETED_WITH_WARNING，postcheck `ok=true/process_compliant=true`。
  - guard 自身没有放宽外部监控：发生 C 盘 npm 日志变化时仍会报告 `VIOLATION_EXTERNAL_WRITE` 并按轮询策略终止子进程；归因只存在于测试 harness 的证据判定层，且完整记录原始违规、变动文件、title/argv/cwd 分类与轮转记录。
- 分类说明（保留 FIX-03 口径）：受控 fixture/模拟监控与终止测试不等同于真实 3.2GB/3.5GB 磁盘压力或真实非 G 盘写入；T38 真实工具入口只执行只读命令；T10 使用历史真实 compositions 证据，不在 FIX-04 重跑真实 Remotion。

## 3. FIX-03 预算矩阵重跑（64/64）

- Harness：`tools/storage-governance/tests/run-fix03-budget-tests.ps1`；默认输出目录已改为 `experiments/Stage36StorageGovernanceFix04/evidence/budget_negative/`，避免无参数运行时覆盖 FIX-03 历史证据。
- 4 处历史硬编码 `budget_policy_version` 期望由 `2.1.0` 更新为 `3.0.0`，与 FIX-04 策略保持一致；其他断言保持 FIX-03 口径。
- **N21l**（真实项目根 `remotion:compositions` 无审批预检）改为按当前真实 root + `REMOTION_COMPOSITIONS` 预算投影动态选择预期阻断类型：
  - 当前真实投影 `root ≈ 3,420,6xx,xxx + 67,108,864 + 16,777,216 > 3,500,000,000`，因此预期为 `exit_code=2 / status=BLOCKED_HARD_LIMIT`，blocker 含 `hard_limit_reached_or_projected`；若未来 root 回落到 warning-only 区间则会预期 `exit_code=3 / BLOCKED_WARNING_HIGH_OCCUPANCY`。
  - 断言仍要求启动前阻断、`child_started=false`、profile/required_profile 均为 `REMOTION_COMPOSITIONS`、`high_occupancy=true`；未放宽安全要求。
- 64 个 case 原始 stdout/stderr/invocation/parsed JSON/events 状态与结果 JSON 均保存在 `evidence/budget_negative/`；放行 stub 用例的原始事件日志已复制保存。

## 4. 审批测试与预算矩阵的边界

- 审批矩阵 26/26 PASS 使用受控内存密钥 fixture，不等同真实用户证书签名；真实用户证书/真实签名审批为 `NOT_RUN`（见 `IDENTITY_AUTHENTICATION_ASSESSMENT.md`）。
- 预算矩阵中 N07/N10/N12 等通过用例启动的是测试 stub `tests/fixtures/stub-remotion-cli.js`，不是真实 Chrome/Remotion；C01 启动的是 FIX-04 审批探测 stub `stub-remotion-cli-approval-probe.js`，也不是真实 Remotion。
- 未执行正式 render/still，未制作新视频，未重装依赖，未运行 `npm ci`，未修改 `package.json` / `package-lock.json`。