# Stage36 Storage Governance — FIX-04 审批安全负向测试报告（WP-03）

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`
测试脚本：`tools/storage-governance/tests/run-fix04-approval-tests.ps1`
原始结果：`evidence/approval_tests/approval_tests_results.json`
原始日志：`evidence/approval_tests/approval_tests_run.txt`
原始用例目录：`evidence/approval_tests/cases/<case_id>/`

## 1. 测试分类与边界

- 所有正反审批用例均为 **CONTROLLED_CRYPTOGRAPHIC_FIXTURE**：使用进程内临时生成的 RSA/ECDSA 测试密钥（不写私钥到磁盘），仅把**公钥**写入临时 fixture 策略的 `trusted_public_keys`；每个 fixture 独立项目/运行目录/策略。
- 这些测试验证签名、字段、绑定、有效期、防重放、容量、入口阻断逻辑；**不构成真实用户身份认证**，不能替代真实证书签名。
- 每个用例都通过子 `pwsh` 进程调用真实入口：`run-remotion.ps1`、`run-guard.ps1`、`storage-preflight.ps1`；负向用例检查 `child_started=false`、probe marker 不存在、未创建 run 目录/事件日志。
- 目标子进程仅使用 `tests/fixtures/stub-remotion-cli-approval-probe.js`，不加载 Remotion/Chrome/缓存；仅当子进程真正启动时才写 marker。

## 2. 汇总结果

- **total=26, passed=26, failed=0**
- 覆盖 A01–A18（RSA/ECDSA 正例、无签名、伪造身份、错误公钥、字段篡改、参数修改、容量篡改、范围篡改、过期、重放、随机篡改签名、缺 nonce、指纹不匹配、签名正确但操作不符、容量上限过低）、B01–B02（无审批/旧版无签名审批）、C01–C05（受控 render stub 正例、直接 guard 旧审批/READ_ONLY 阻断、空可信公钥 fail-closed、真实策略静态检查）。

## 3. 逐用例结果

| Case | 模式/入口 | 预期 | 实际（exit / approval_reason） | child_started | 结果 |
| --- | --- | --- | --- | --- | --- |
| A01 有效 RSA 签名 + compositions + controlled_validation | wrapper，fixture | 通过并启动受控 stub | exit 0 / approval.valid=true / `WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED` | true（marker=true） | PASS |
| A02 有效 ECDSA P-256 签名 + compositions | wrapper，fixture | 通过并启动受控 stub | exit 0 / approval.valid=true | true（marker=true） | PASS |
| A03 无签名审批 | wrapper | 拒绝 | exit 3 / `approval_missing_field_signature` | false | PASS |
| A04 伪造 approver identity / 未钉入公钥 | wrapper | 拒绝 | exit 3 / `approval_public_key_fingerprint_not_trusted` | false | PASS |
| A05 用错误公钥签名 | wrapper | 拒绝 | exit 3 / `approval_signature_invalid` | false | PASS |
| A06 篡改 approved_operation 字段 | wrapper | 拒绝 | exit 3 / `approval_signature_invalid` | false | PASS |
| A07 篡改 required_budget_template 字段 | wrapper | 拒绝 | exit 3 / `approval_signature_invalid` | false | PASS |
| A08 修改命令参数（args hash 不匹配） | wrapper | 拒绝 | exit 3 / `approval_arguments_hash_mismatch` | false | PASS |
| A09 篡改 maximum_project_size_bytes | wrapper | 拒绝 | exit 3 / `approval_signature_invalid` | false | PASS |
| A10 篡改 controlled_validation_scope | wrapper | 拒绝 | exit 3 / `approval_signature_invalid` | false | PASS |
| A11 过期审批 | wrapper | 拒绝 | exit 3 / `approval_expired` | false | PASS |
| A12 首次使用有效审批 | wrapper，fixture | 通过并消费账本 | exit 0 / approval.valid=true / replay_protection.consumed=true | true | PASS |
| A12 同一审批第二次使用 | wrapper，同 fixture | 重放拒绝 | exit 3 / `approval_replay_detected_approval_id_already_used` | false | PASS |
| A13 随机篡改 signature | wrapper | 拒绝 | exit 3 / `approval_signature_invalid` | false | PASS |
| A14 缺少 nonce | wrapper | 拒绝 | exit 3 / `approval_missing_field_nonce` | false | PASS |
| A15 public_key_fingerprint 不匹配 | wrapper | 拒绝 | exit 3 / `approval_public_key_fingerprint_not_trusted` | false | PASS |
| A16 签名正确但 approved_operation 与调用不符 | wrapper | 拒绝 | exit 3 / `approval_operation_mismatch` | false | PASS |
| A17 签名正确但 maximum_project_size_bytes 过低 | wrapper | 拒绝 | exit 3 / `projected_root_exceeds_approved_maximum` | false | PASS |
| A18 签名正确但 maximum_run_directory_bytes 过低 | wrapper | 拒绝 | exit 3 / `approval_maximum_run_directory_bytes_below_budget_expected_total` | false | PASS |
| B01 compositions 无审批 | wrapper | 拒绝 | exit 3 / `no_approval_file_provided` | false | PASS |
| B02 旧版 FIX-03 无签名审批 | wrapper | 拒绝 | exit 3 / `legacy_unsigned_approval_format_rejected` | false | PASS |
| C01 有效签名 render + REMOTION_RENDER + stub | wrapper，fixture | 通过并启动受控 stub | exit 0 / approval.valid=true | true（marker=true） | PASS |
| C02 直接 run-guard + compositions + 旧无签名审批 | direct guard | 拒绝 | exit 3 / `legacy_unsigned_approval_format_rejected` | false | PASS |
| C03 直接 run-guard + remotion:render + READ_ONLY + 签名审批 | direct guard | 模板不匹配先拒绝 | exit 7 / `operation_budget_template_mismatch` | false | PASS |
| C04 空 trusted_public_keys 的 fail-closed | preflight | 拒绝 | exit 3 / `approval_no_trusted_public_keys_configured_fail_closed` | false | PASS |
| C05 真实策略静态检查 | static | 无签名审批要求、空可信公钥、legacy 禁止、9 模板与映射保持 | 通过 | 不适用 | PASS |

## 4. 子进程阻断证据

- 每个负向用例的 `cases/<case_id>/invocation.json` 记录实际调用参数、工作目录、fixture 策略/运行目录和期望；`stdout.txt` / `stderr.txt` 保存原始输出；`parsed_result.json` 保存解析后的入口输出；`evaluation.json` 保存判定。
- 负向用例共同验证：`child_started=false`、probe marker 不存在（`marker_exists=false`）、`run_directory_created=false`、无 `events.jsonl`/目标 stdout 证据；不伪造缺失日志，`events_status` 如实说明启动前拒绝无运行目录。
- 正向用例 A01/A02/A12/C01 记录 `child_started=true`、probe marker 存在、run 目录与事件日志存在，证明只有通过审批解析和容量检查后才启动受控 stub。
- 测试输出与临时 fixture 均位于 G 盘 FIX-04 worktree 内（`.tasktmp/fix04-approval-tests/`），运行后 harness 验证环境变量恢复；测试结束已清理自建 `.tasktmp`，保留的原始结果均保存在交付证据目录。

## 5. 与 FIX-03 预算负向矩阵的互补

- FIX-04 审批矩阵（26 项）聚焦签名/身份/绑定/重放/容量/直接 guard 绕过；
- FIX-03 预算矩阵（64 项，在 FIX-04 分支重跑 64/64 PASS，见 `REGRESSION_TEST_REPORT.md`）继续覆盖 render/still/compositions 缺预算、错误模板、坏预算文件、渲染参数缺失、0/负帧、非法分辨率/格式/cache/temp、preflight 真实根阻断与 `child_started=false` 聚合不变量；审批机制没有放宽任何既有模板强制或参数校验。