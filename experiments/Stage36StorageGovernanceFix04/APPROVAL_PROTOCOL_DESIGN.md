# Stage36 Storage Governance — FIX-04 可信受控操作审批协议设计

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`
策略版本：`3.0.0`；审批协议版本：`fix04-1`

## 1. 目标与威胁模型

FIX-03 的审批仅是 JSON 字段校验，任何能写项目文件的 Agent/进程都可以伪造“已批准”JSON。FIX-04 将审批升级为：

- **身份认证（Identity Authentication）**：审批必须由钉入策略的可信公钥对应的私钥签名；Agent 自行生成的无签名/伪造审批被拒绝。
- **操作授权（Operation Authorization）**：审批中的任务、策略版本、操作、预算模板、受控验证范围、命令哈希、参数哈希、有效期与当前调用精确绑定。
- **容量预算（Capacity Budget）**：审批声明的项目/运行目录上限必须足够覆盖本次预算且不得超过策略硬限制；审批永远不能突破 3.5GB 硬上限。
- **防重放（Replay/Nonce Protection）**：`approval_id` 与 `nonce` 在单次消费后写入账本，重复使用立即拒绝。

三项检查是独立子结构，报告在 `approval.identity_authentication`、`approval.operation_authorization`、`approval.capacity_budget`、`approval.replay_protection`。

## 2. 审批 JSON 字段（18 个，精确字段集）

签名字段（17 个，固定顺序规范化后签名）：

| 字段 | 说明 |
| --- | --- |
| `approval_id` | 审批唯一标识，`[A-Za-z0-9._:-]{1,256}` |
| `approval_version` | 必须等于策略 `approval_policy.protocol_version`（`fix04-1`） |
| `task_id` | 必须等于策略 `approval_policy.task_id` |
| `policy_version` | 必须等于策略 `budget_policy.policy_version`（`3.0.0`） |
| `approver_identity` | 必须与钉入公钥条目的 `identity` 匹配 |
| `approval_timestamp` | UTC ISO8601 `...Z`，不得晚于当前时间 + 300s skew |
| `expiration_timestamp` | UTC ISO8601 `...Z`，必须晚于批准时间、晚于当前时间，有效期不超过 3600s |
| `approved_operation` | 必须等于当前 `Operation`，且属于真实上下文白名单 |
| `required_budget_template` | 必须等于当前操作强制模板 |
| `maximum_project_size_bytes` | 正整数，必须 ≤ 硬上限，且 ≥ 投影项目根大小 |
| `maximum_run_directory_bytes` | 正整数，必须 ≤ `134,217,728 B`，且 ≥ 预算 expected+safety 总量 |
| `controlled_validation_scope` | 必须为策略要求的 `controlled_validation` |
| `approved_command_hash` | `sha256:` + SHA-256(`stage36.approval.command.v1\n` + Command UTF-8) |
| `approved_arguments_hash` | `sha256:` + SHA-256(域前缀 + 每个参数的 UTF-8 长度前缀 + 参数 + 换行) |
| `nonce` | 至少 16 字符随机值；消费后写入账本 |
| `public_key_fingerprint` | 对 SPKI DER 做 SHA-256 的 64 位小写十六进制指纹 |
| `signature_algorithm` | `RSA-SHA256-PKCS1` 或 `ECDSA-P256-SHA256` |

附加签名字段：

- `signature`：`base64:` + 签名原始字节 Base64。RSA 使用 SHA256 + PKCS#1 v1.5，密钥 ≥ 2048 bit；ECDSA 使用 nistP256 + SHA256。

**精确字段集：** 缺少必需字段拒绝；出现未知字段拒绝；类型/格式错误拒绝；`approval_timestamp` / `expiration_timestamp` 作为字符串解析（JSON 读取使用 `-DateKind String` 保留原始格式，避免 PowerShell 自动转 DateTime 破坏规范化签名载荷）。

## 3. 规范化签名载荷与哈希

实现位置：`tools/storage-governance/lib/StorageGuard.Approval.ps1`。

- 签名载荷：按固定字段顺序选取 17 个字段，`ConvertTo-Json -Compress`（UTF-8 无 BOM）后签名/验签；不依赖 JSON 文件键顺序或空白。
- 公钥指纹：`SHA256(ExportSubjectPublicKeyInfo())` 小写 hex。
- 命令哈希：`sha256:` + SHA256(UTF8(`"stage36.approval.command.v1\n"` + Command))。
- 参数哈希：`sha256:` + SHA256(UTF8 域前缀 `stage36.approval.arguments.v1\n` 后依次拼接“参数 UTF-8 字节长度十进制 + `:` + 参数 + `\n`”)，消除参数边界歧义。

## 4. 可信公钥与 fail-closed 策略

`tools/storage-governance/storage-policy.json` 的 `budget_policy.approval_policy`：

- `require_digital_signature: true`
- `allow_legacy_unsigned_approvals: false`
- `fail_closed_without_trusted_public_key: true`
- `allowed_signature_algorithms: ["RSA-SHA256-PKCS1", "ECDSA-P256-SHA256"]`
- `trusted_public_keys: []`（当前刻意留空；无法验证真实用户身份，禁止放行）
- `max_clock_skew_seconds: 300`
- `max_validity_seconds: 3600`
- `maximum_run_directory_bytes_limit: 134217728`
- `replay_ledger_subdir: "approval-ledger"`
- 真实上下文仅允许 `real_context_allowed_operations: ["remotion:compositions"]`，且需要 `required_real_context_validation_scope: "controlled_validation"`。

可信公钥条目（用户初始化后填写）字段约定：`identity`、`status`（`trusted`）、`not_before_utc` / `not_after_utc`（可选）、`allowed_algorithms`（可选）、`public_key_fingerprint`、`public_key_spki_base64`。查找使用指纹精确匹配；公钥条目非 trusted/有效期外/身份不匹配均拒绝。

## 5. 验证顺序与拒绝语义

`Test-BudgetApprovalFile`（`lib/StorageGuard.Budget.ps1`）按以下顺序在目标子进程启动前验证；任一失败均 `approval.valid=false`，`budget_decision` 返回阻断，`child_started=false`：

1. 未提供审批文件：`no_approval_file_provided`。
2. 文件不存在/不可解析/非对象：`approval_file_missing` / `approval_file_invalid_json` 等。
3. 旧 FIX-03 无签名字段（存在旧字段但缺少 `signature`/`approval_version` 等）：`legacy_unsigned_approval_format_rejected`。
4. 精确字段集检查：缺字段 `approval_missing_field_<name>`；未知字段 `approval_unknown_field_<name>`；类型/格式错误 `approval_field_type_invalid_<name>` / `approval_field_format_invalid_<name>`。
5. 签名算法白名单；公钥指纹必须命中策略可信条目；无可信公钥时 `approval_no_trusted_public_keys_configured_fail_closed`；指纹不匹配 `approval_public_key_fingerprint_not_trusted`；验签失败 `approval_signature_invalid`。
6. 可信 key 状态/有效期/身份匹配检查。
7. 时间窗口检查：未来超 skew / 已过期 / 有效期超限。
8. 重放 marker 预检查（`approval_replay_detected_approval_id_already_used` / `approval_replay_detected_nonce_already_used`）。
9. 操作授权绑定：`approval_operation_mismatch`、`approval_budget_template_mismatch`、`approval_task_id_mismatch`、`approval_policy_version_mismatch`、`approval_version_mismatch`、`approval_scope_mismatch`、`approval_command_hash_mismatch`、`approval_arguments_hash_mismatch`。
10. 容量预算绑定：`maximum_project_size_bytes` / `maximum_run_directory_bytes` 上限与下限；`projected_root_exceeds_approved_maximum`、`approval_maximum_run_directory_bytes_below_budget_expected_total` 等；硬上限不可覆盖。
11. 所有检查通过后，当 `-ConsumeOnSuccess`（真实预检路径）才原子创建 `aid-<sha256(approval_id)>.used.json` 与 `nonce-<sha256(nonce)>.used.json`（`CreateNew`，已存在即 replay）。
12. 成功返回三独立检查子结构 + `replay_protection`；`valid=true` 同时记录 `signature_verified=true`、`identity_verified=true`、`operation_verified=true`、`capacity_verified=true`。

## 6. 防重放账本

- 位置：`<runtime_root>/approval-ledger/`，位于 G 盘项目/worktree 运行目录内。
- 文件名使用 `approval_id` / `nonce` 的 SHA-256，避免路径注入；文件以 `CreateNew` 原子创建，内容记录近似账本元数据。
- 账本作用域为当前项目/worktree runtime root；测试中每个 fixture 有独立 runtime，避免跨测试污染。
- 单次消费发生在所有签名/绑定/容量检查通过之后，避免无效审批提前消耗合法 nonce；但同一有效审批第二次使用必被拒绝。

## 7. 签名辅助脚本

`tools/storage-governance/sign-controlled-approval.ps1`：

- 只从 `Cert:\CurrentUser\My` 读取已有证书及私钥；不创建证书、不导入/导出私钥、不修改系统安全设置。
- 校验证书私钥算法（RSA ≥ 2048 / ECDSA nistP256）、公钥指纹已钉入策略、key 状态 trusted、身份匹配、算法允许、操作/模板允许、有效期合理。
- 默认有效期 15 分钟（不超过策略 max validity），生成随机 16 字节 nonce。
- 输出审批 JSON 仅允许写到 G 盘检测到的项目根内；输出结果 JSON 明确 `private_key_exported=false`、`private_key_written_to_disk=false`。
- 当前环境无证书，该脚本真实签名路径为 `NOT_RUN`；仅有代码静态审计与验签端受控测试。

## 8. 三类独立检查在预检输出中的体现

`storage-preflight.ps1` / `lib/StorageGuard.Common.ps1` 输出的 `budget_decision.approval` 包含：

- 兼容旧顶层字段（`valid`、`reason`、`approval_id`、`approver_identity`、`approved_operation`、`required_budget_template` 等）；
- `protocol_version`、`legacy_approval`、`legacy_approval_fields_present`；
- `identity_authentication`、`operation_authorization`、`capacity_budget`、`replay_protection` 四个独立子结构；
- 成功时 `budget_decision=WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED`，warnings 记录审批人与 `signature_verified=true`。

## 9. 入口约束保持不变

FIX-03 的操作→模板强制映射保持：

- `remotion:render` / `remotion:still` → 必须 `REMOTION_RENDER`
- `remotion:compositions` → 必须 `REMOTION_COMPOSITIONS`

所有入口（`storage-preflight.ps1`、`run-guard.ps1`、`run-remotion.ps1`、`StorageGuard.Budget.ps1`、`StorageGuard.Common.ps1`）仍不允许预算缺失自动补模板、未知模板、profile+file 同时提供、操作/模板不匹配、直接 guard 绕过；FIX-04 审批只叠加在 FIX-03 容量保护之上，不能替代模板约束或突破硬上限。