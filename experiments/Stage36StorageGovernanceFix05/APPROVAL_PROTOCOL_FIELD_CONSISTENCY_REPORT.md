# WP-04 审批协议字段一致性报告

- 协议版本：`fix05-1`
- 任务 ID：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05`
- Policy 版本：`4.0.0`
- 统一指纹字段：**`public_key_fingerprint`**（协议载荷、外部信任根、policy、签名脚本、验证代码、测试唯一使用字段）。

## 1. 字段审计

运行时代码与测试（`tools/storage-governance/`）实际检索：

- `public_key_fingerprint`：32 处匹配，分布在 `StorageGuard.Approval.ps1`、`StorageGuard.Budget.ps1`、`sign-controlled-approval.ps1`、`storage-policy.json`、`fix05-test-helpers.ps1`、`run-fix04-approval-tests.ps1`、`run-fix05-trust-root-tests.ps1`、`run-governance-tests.ps1`。
- `fingerprint_sha256`：7 处匹配，全部只用于以下三类位置：
  1. `StorageGuard.Approval.ps1` 第 399–402 行：在信任根 key entry 中检测到该 legacy 字段即返回 `legacy_field_fingerprint_sha256_rejected`，不读取其值、不做兼容回退。
  2. `storage-policy.json` 说明性 note/trust_root_note：明确声明 legacy 字段会被拒绝。
  3. `run-fix05-trust-root-tests.ps1` T03：构造带 legacy `fingerprint_sha256` 的夹具并断言被拒绝（10/10 PASS）。
- 运行时**没有**同时接受 `fingerprint_sha256` 与 `public_key_fingerprint` 的分支；没有迁移工具在当前任务中作为运行时入口启用；旧版无签名审批 / FIX-03 approval JSON 在 `StorageGuard.Budget.ps1` 通过 `ApprovalProtocolLegacyFields` 检测并直接拒绝（回归测试 B02 与 T35 覆盖）。

## 2. 签名协议完整字段

`StorageGuard.Approval.ps1` 中 `$script:ApprovalProtocolSignedFields`（共 17 个签名字段）加 `signature`：

1. `approval_id`
2. `approval_version`
3. `task_id`
4. `policy_version`
5. `approver_identity`
6. `approval_timestamp`
7. `expiration_timestamp`
8. `approved_operation`
9. `required_budget_template`
10. `maximum_project_size_bytes`
11. `maximum_run_directory_bytes`
12. `controlled_validation_scope`
13. `approved_command_hash`
14. `approved_arguments_hash`
15. `nonce`
16. `public_key_fingerprint`
17. `signature_algorithm`
18. `signature`

审批 JSON 只允许上述字段；任何额外字段会被拒绝（`approval_unexpected_field_<name>`）。legacy 字段集合包括：
`approver`、`approved_utc`、`operation`、`budget_profile`、`max_projected_root_bytes`、`reason`、`validation_scope`；出现任一 legacy 字段直接 `legacy_unsigned_approval_format_rejected`。

## 3. 其他字段一致性检查

| 检查项 | 结果 |
|---|---|
| 指纹字段命名 | 协议/信任根/测试统一 `public_key_fingerprint`；legacy 仅拒绝路径 |
| 预算模板字段 | `required_budget_template` 与 `StorageGuard.Budget.ps1` 操作绑定一致；`approved_operation` 越权/错配被拒（A16） |
| 命令与参数哈希 | `approved_command_hash` / `approved_arguments_hash` 对实际启动 args 校验；篡改参数被拒（A08） |
| 容量字段 | `maximum_project_size_bytes`、`maximum_run_directory_bytes` 进入签名与预检/运行期检查；篡改任一字段无效（A09、A18、R06、R07） |
| 时间字段 | `approval_timestamp` / `expiration_timestamp` 有有效期和时钟偏差检查；过期拒绝（A11） |
| 身份字段 | `approver_identity` 必须匹配外部信任根条目；伪造/未 trusted key 被拒（A04/A05/A15） |
| 协议/任务/版本字段 | `approval_version=fix05-1`、`task_id=TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05`、`policy_version=4.0.0`；C05 验证真实 policy 字段完整且无内联公钥 |
| 签名算法 | 仅 `RSA-SHA256-PKCS1` / `ECDSA-P256-SHA256`；A01/A02 正例，A13 篡改签名拒绝 |

原始证据：

- `evidence/approval_tests/approval_tests_results.json`（26/26 PASS）
- `evidence/trust_root_tests/trust_root_tests_results.json`（10/10 PASS，T03 拒绝 legacy 字段）
- `evidence/approval_tests/cases/A15_public_key_fingerprint_mismatch_blocked/`、`C05_real_policy_fail_closed_static/` 等原始输出

## 4. 结论

`public_key_fingerprint` 是唯一运行时接受的公钥指纹字段；旧字段只能被识别并拒绝，不会获得执行权限。字段一致性项 **PASS**。真实用户身份签名仍为 `NOT_RUN`（没有用户证书/外部信任根）；受控密码学夹具测试通过不等于真实用户审批已可用。