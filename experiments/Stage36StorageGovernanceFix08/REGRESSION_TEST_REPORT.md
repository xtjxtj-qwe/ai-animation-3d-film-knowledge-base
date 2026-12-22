# FIX-08 回归测试报告（WP-04 A / WP-05 / WP-06）

## 1. 执行环境与方法

- 所有回归于 2026-12-22 UTC 在 FIX-08 Worktree 执行，工作目录位于 G 盘项目根内；
- 所有日志通过 `tools/storage-governance/tests/invoke-project-logged-command.ps1` 输出到 `experiments/Stage36StorageGovernanceFix08/evidence/run_logs/`；
- 未执行 `npm ci`、未安装新依赖、未执行正式 Remotion render/still；
- FIX-03 真实 Remotion 测试采用已存在的历史证据目录（只读输入），没有重新渲染。

## 2. 原有 200 项回归结果

| 测试组 | 原有数量 | 本次结果 | 证据文件 |
|---|---:|---:|---|
| FIX-04 Approval | 26 | 26 PASS / 0 FAIL | `evidence/approval_tests/approval_tests_results.json` |
| FIX-05 Trust Root | 10 | 10 PASS / 0 FAIL | `evidence/trust_root_tests/trust_root_tests_results.json` |
| FIX-05 Shared Ledger | 15 | 15 PASS / 0 FAIL | `evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json` |
| FIX-05 Run Directory Limit | 8 | 8 PASS / 0 FAIL | `evidence/run_directory_limit_tests/run_directory_limit_tests_results.json` |
| FIX-03 Budget Negative | 64 | 64 PASS / 0 FAIL | `evidence/budget_negative_tests/budget_negative_tests_results.json` |
| Governance | 40 | 40 PASS / 0 FAIL | `evidence/governance_tests/governance_tests_results.json` |
| FIX-06 User Auth | 11 | 11 PASS / 0 FAIL | `evidence/user_auth_tests/user_auth_tests_results.json` |
| FIX-06 Policy Anchor | 17 | 17 PASS / 0 FAIL | `evidence/policy_anchor_tests/policy_anchor_tests_results.json` |
| FIX-06 Ledger Anchor | 9 | 9 PASS / 0 FAIL | `evidence/ledger_anchor_tests/ledger_anchor_tests_results.json` |
| **合计** | **200** | **200 PASS / 0 FAIL** | 9 套全部完成 |

对应日志均位于 `evidence/run_logs/`：
`fix04_approval_run.log`、`fix05_trust_root_run.log`、`fix05_shared_ledger_run.log`、`fix05_run_directory_limit_run.log`、`fix03_budget_run.log`、`governance_final_run.log`（另保留较早 `governance_run.log`）、`fix06_user_auth_run.log`、`fix06_policy_anchor_run.log`、`fix06_ledger_anchor_run.log`。

### 2.1 为路径边界/当前基线所做的适配说明

未删除任何原有负向测试，未放宽原有拒绝断言。为在 FIX-08 环境保持测试意图并满足 G 盘路径边界，做了以下必要调整：

1. **统一的边界接入**：所有 harness 的 `-EvidenceDir` 必须位于当前 Worktree；Governance `-ExistingRealRemotionRunDirectory` 必须位于项目根内；这是新增的启动前拒绝，不改变原测试断言。
2. **Governance T33 投影余量**：原表达式用 `3500000000 - root - codeTestSafety33 - 20000000` 计算 warning-only 投影，在项目根当前约 3.47GB 时余量变负，无法构造“低于硬上限但触发 warning”的投影；改为保留 1 字节余量仍保证 `projected < 3.5GB`，warning 判定标准未降低，T33 PASS。
3. **Governance T39 基线**：从 FIX-06 的 `af236...` 适配到 FIX-07 基线 `542c11e9ce4fabbc9fa331fbe838568a7829dd09`；期望 refs 增加 `audit/stage36-storage-governance-fix-07 = 542c...`；允许的 tracked diff 目录增加 `experiments/Stage36StorageGovernanceFix08/`，同时保留 `tools/storage-governance/` 与 `experiments/Stage36StorageGovernanceFix07/`。保护断言未放宽，T39 PASS。
4. **UTF-8 输出编码**：runner 重定向下 PowerShell/native git 输出中文路径编码不一致，boundary 初始化统一 UTF-8 no BOM；避免 T39 误报 outside，未改变路径安全判断。

### 2.2 调整后的测试意图与边界

- 所有原有负向测试仍存在并执行；仅调整路径边界校验、当前项目占用投影参数与基线 refs；
- 未将受控 fixture 结果写成真实用户认证通过；
- 未将真实外部信任根/账本未配置写成 PASS（见 NOT_RUN）。

## 3. FIX-07 保留测试与新增测试

| 测试组 | 数量 | 结果 | 证据 |
|---|---:|---:|---|
| FIX-07 Production Entry Attack Matrix | 41 | 41 PASS / 0 FAIL / 0 NOT_RUN | `evidence/production_entry_attack_tests/production_entry_attack_results.json` + `cases/`；日志 `fix07_production_entry_attack_run.log` |
| FIX-07 Static Call-Chain Audit | 55 | 55 PASS / 0 FAIL / 0 NOT_RUN / 0 NOT_APPLICABLE | `evidence/static_callchain_audit/static_callchain_audit.json`；日志 `fix07_static_callchain_run.log` |
| FIX-08 Path Boundary Tests | 28 | 27 PASS / 0 FAIL / 1 NOT_RUN / 0 NOT_APPLICABLE | `evidence/path_boundary_tests/path_boundary_tests_results.json`；日志 `fix08_path_boundary_run.log` |
| FIX-08 Write Path Audit | 1,180 文件扫描 | 治理范围 unexpected temp hits = 0；基线外 3 个遗留风险披露 | `evidence/write_path_audit/write_path_audit.json`；日志 `fix08_write_path_audit_run.log` |

## 4. FIX-06 认证与账本机制回归（WP-06）

原有 FIX-06 机制保持并通过相关回归：

- 真实用户授权签名交互边界：FIX-06 User Auth 11/11 PASS；真实认证环境未配置项继续为 NOT_RUN，U10 记录 provider 不可用；
- 外部策略签名验证：FIX-06 Policy Anchor 17/17 PASS；
- 外部信任根校验：FIX-05 Trust Root 10/10 PASS；
- 账本外部身份锚：FIX-06 Ledger Anchor 9/9 PASS；
- witness 连续性、原子消费、并发互斥、跨 Worktree 共享账本、防删除/回滚/重置/旧审批重放：FIX-05 Shared Ledger 15/15 PASS；
- 运行目录审批容量限制：FIX-05 Run Directory Limit 8/8 PASS；
- FIX-03 预算负向与 FIX-04 审批回归：64/64 + 26/26 PASS。

本任务未创建真实用户证书、真实信任根或真实生产账本；未因为测试通过初始化真实生产环境。

## 5. 运行后存储核查（WP-04 C）

- 快照：`evidence/storage_run_snapshot.json`
- 最后 Governance 运行命令退出码：`0`
- 项目根字节：before `3,473,626,362` → after `3,473,493,716`，delta `-132,646`
- 新增文件 2、删除文件 1、修改文件 241；`residual_tasktmp_files=0`
- 新增文件均位于 G 盘 FIX-08 Worktree evidence 内：
  - `evidence/governance_tests/runs/t07-real-npm-cache-redirect/npm-logs/2026-12-22T14_08_16_678Z-debug-0.log.txt`
  - `evidence/run_logs/governance_final_run.log`
- 删除文件是测试自身 npm-logs 轮转的旧 debug log（位于 G 盘 evidence 内）。
- **项目外发现**：`new_files_outside_project_e_temp` 记录 `E:\Temp\e0b0f3a7-87e0-4e65-9d10-692830ea5688.tmp`；该文件在快照后消失，未取得长度/SHA，未由 FIX-08 脚本删除。调查记录见 `evidence/external_temp_attribution_investigation.json` 与 `CROSS_DRIVE_WRITE_INCIDENT_REPORT.md`。因此不将“项目外零临时文件”标为 PASS。

## 6. NOT_RUN / 未决清单

| 项目 | 状态 | 说明 |
|---|---|---|
| REAL_USER_AUTHENTICATION | NOT_RUN | 未配置真实身份提供程序 |
| REAL_EXTERNAL_TRUST_ROOT_PROVISIONING | NOT_RUN | 未初始化真实信任根 |
| REAL_EXTERNAL_SIGNED_POLICY_ANCHOR | NOT_RUN | 未 provision 外部签名策略锚 |
| REAL_LEDGER_ANCHOR_PROVISIONING | NOT_RUN | 未初始化真实生产账本锚 |
| REAL_USER_AUTH_LEDGER_INIT | NOT_RUN | 未初始化真实认证账本 |
| REAL_PRODUCTION_SIGN_APPROVAL_E2E | NOT_RUN | 未执行真实生产签名审批 |
| REAL_REMOTION_RENDER_STILL_RT | NOT_RUN | 按要求不执行正式 Remotion render/still |
| P19_SYMLINK_ESCAPE | NOT_RUN | 创建符号链接需管理员权限；junction 逃逸已 PASS |
| OS_LEVEL_FILESYSTEM_WRITE_SANDBOX_OR_QUOTA | NOT_RUN | 当前是应用层校验/监控，非 OS 级沙盒或硬配额 |
| E_TEMP_TRANSIENT_FILE_PROCESS_ATTRIBUTION | NOT_RUN | 归属未证明，保留原始快照，不删除其他盘文件 |