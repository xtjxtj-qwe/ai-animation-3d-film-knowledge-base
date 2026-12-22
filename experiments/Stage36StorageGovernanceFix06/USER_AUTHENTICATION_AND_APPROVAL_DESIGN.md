# WP-01 用户身份认证与操作授权设计

## 1. 问题背景

FIX-05 的 `sign-controlled-approval.ps1` 可以从 `Cert:\CurrentUser\My` 读取私钥并静默调用签名接口。当 Agent 与用户使用同一个 Windows 账户时，数字签名只能证明“当前进程拥有该私钥”，不能证明“具体自然人已确认本次操作”。因此 FIX-05 的签名边界不满足用户授权要求。

## 2. 安全目标：认证与操作授权分离

本设计明确区分两件事：

1. **用户身份认证（Authentication）**：证明当前操作者确实是该 Windows 用户本人。仅能通过真实交互式 Windows Hello / TPM 保护密钥 / 硬件安全密钥的 PIN 或手势 provider 完成；DPAPI、`Cert:\CurrentUser\My` 或文件 ACL 均不足以证明这一点。
2. **用户操作授权（Operation Authorization）**：用户在明确看到本次将被执行的操作、命令哈希、参数哈希、预算和有效期后，对**这一个具体请求**作出确认。确认必须与请求内容逐字段绑定，不能只是“是否继续”的模糊确认。

`REAL_USER_AUTHENTICATION` 只有在真实 provider 被集成并在交互式用户面前完成验证后，才允许从 `NOT_RUN` 变为通过；受控测试夹具永远不改变该状态。

## 3. 已实现接口与流程

### 3.1 交互会话边界

`Test-Stage36InteractiveSessionBoundary`（`tools/storage-governance/lib/StorageGuard.UserApproval.ps1`）在签名前检查：

- `[Environment]::UserInteractive = true`；
- 标准输入/输出均未被重定向（`Console.IsInputRedirected` / `IsOutputRedirected = false`）；
- `SESSIONNAME` 非空且不是 `SERVICES`；
- 进程环境中不存在任何自动确认绕过变量，已拒绝的变量名模式包括：
  - `STAGE36_APPROVAL_AUTO_CONFIRM`
  - `STAGE36_USER_CONFIRM`
  - `STAGE36_CONFIRM_APPROVAL`
  - `STAGE36_APPROVAL_CONFIRM`
  - `STAGE36_APPROVAL_NONINTERACTIVE`
  - `STAGE36_APPROVAL_SKIP_USER_AUTH`
  - `STAGE36_USER_APPROVAL_TOKEN`
  - `STAGE36_APPROVAL_PRECONFIRMED_FILE`
  - `STAGE36_APPROVAL_SIMULATED_CONFIRMATION`

任何一项失败都会在读取证书或写入输出文件前拒绝。

### 3.2 真实用户认证 provider 评估

`Get-Stage36UserAuthenticationProviderAssessment` 探测：

- 当前 Windows 用户身份（仅用于记录，不作为授权证明）；
- 交互式会话边界是否成立；
- `Win32_Tpm` 是否可见且 enabled/activated；
- `Cert:\CurrentUser\My` 中是否存在 CNG provider 匹配 `Platform Crypto|Microsoft Smart Card|TPM` 的硬件保护密钥证书。

关键点是 `windows_hello_provider_integrated = $false`：当前代码库没有集成本地受保护 UI 的 Windows Hello / TPM 手势/PIN 验证 provider，因此评估结果始终 `available = false`，并给出 `real_user_authentication_provider_unavailable_*` 原因。`sign-controlled-approval.ps1` 在该评估不可用后立即 fail-closed 退出，不会访问私钥、不会调用签名逻辑、不会生成输出审批文件。

> 当前环境没有接入真实 provider，因此 `REAL_USER_AUTHENTICATION = NOT_RUN`。代码中保留了后续真实 provider 接入后的请求构建/展示/签名骨架，但在当前分支中不可达，不能作为生产授权能力宣称。

### 3.3 签名绑定字段

`Get-Stage36UserApprovalChallengeHash` 定义挑战哈希，绑定以下字段（canonical ordered JSON，前缀 `stage36.user_approval.challenge.v1\n`，UTF-8，SHA-256）：

- `task_id`
- `policy_version`
- `approval_id`
- `approver_identity`
- `public_key_fingerprint`
- `signature_algorithm`
- `approved_operation`
- `budget_profile`
- `approved_command_hash`
- `approved_arguments_hash`
- `maximum_project_size_bytes`
- `maximum_run_directory_bytes`
- `expiration_timestamp`
- `nonce`

同时审批对象还保留审批时间、有效期和签名算法等协议字段，保持与 FIX-05 已实现的审批协议兼容。

### 3.4 用户确认界面与字段校验

`Read-Stage36InteractiveUserConfirmation` 设计为只在交互边界与真实 provider 都通过后调用；其展示内容包括：

- Approval ID、Task ID、Policy version；
- Operation、Budget profile；
- Command hash、Arguments hash；
- Max project bytes、Max run-dir bytes；
- Expires (UTC)、Nonce；
- Challenge SHA-256。

用户必须输入挑战哈希前 12 位作为显式确认，而不是简单输入 `y/yes`。返回的 confirmation 对象包含完整字段镜像和 `confirmed_challenge_hash`。

`Test-Stage36UserConfirmationBinding` 校验：

- schema 必须为 `stage36.storage_governance.user_approval_confirmation.v1`；
- `decision` 必须为 `confirmed`；`cancelled` 直接拒绝；
- `user_verified = true` 且 `pin_or_hardware_verified = true`；
- `provider_kind` 不能为空或 `unavailable`；
- 重新计算的 challenge hash 必须等于 confirmation 的 `confirmed_challenge_hash`；
- 逐字段大小写敏感比较：task/policy/approval/identity/fingerprint/algorithm/operation/budget profile/command hash/arguments hash/max project bytes/max run-dir bytes/expiration/nonce。任一字段不一致即返回 `user_confirmed_operation_mismatch_<field>`。

### 3.5 不可绕过的入口约束

- `sign-controlled-approval.ps1` 没有 `PolicyPath` 参数，也没有 `AutoConfirm` / `SkipUserAuth` / `NonInteractive` 等绕过开关；未知参数会被 PowerShell 参数绑定直接拒绝。
- 不读取任何预生成确认文件、环境变量或管道输入作为确认。
- 不自动创建、导出或写出私钥；私钥只在进程内用于签名。
- 测试脚本仅在受控 fixture 中验证绑定逻辑，使用临时测试密钥和显式标记 `CONTROLLED_TEST_FIXTURE_NOT_REAL_USER_AUTH`；不会写真实外部锚点，也不会把测试夹具状态标为真实认证通过。

## 4. WP-01 测试结果

证据：`evidence/user_auth_tests/user_auth_tests_results.json`（11/11 PASS）。所有负向测试记录 `child_started=false`，且不产生有效签名。

| 用例 | 场景 | 结果 | 记录原因（摘要） |
|---|---|---|---|
| U01 | Agent 非交互/重定向 stdio 调用 signer | PASS（拒绝） | `user_interaction_redirected_stdio_rejected`；无输出文件 |
| U02 | CLI 传入 `AutoConfirm` 等自动确认参数 | PASS（拒绝） | `unknown parameter AutoConfirm` |
| U03 | 环境变量自动确认 | PASS（拒绝） | `user_interaction_env_bypass_rejected` |
| U04 | 用户取消确认 | PASS（不签名） | `user_cancelled_confirmation` |
| U05 | 确认的操作与实际操作不一致 | PASS（拒绝） | `user_confirmed_operation_mismatch_approved_operation` |
| U06 | 确认的命令哈希被替换 | PASS（拒绝） | `user_confirmed_operation_mismatch_approved_command_hash` |
| U07 | 确认的参数哈希被替换 | PASS（拒绝） | `user_confirmed_operation_mismatch_approved_arguments_hash` |
| U08 | 确认的容量预算被替换 | PASS（拒绝） | `user_confirmed_operation_mismatch_maximum_run_directory_bytes` |
| U09 | PIN/硬件验证失败 | PASS（拒绝） | `user_pin_or_hardware_verification_failed` |
| U10 | 真实认证 provider 不可用 | PASS（拒绝） | `real_user_authentication_provider_unavailable_noninteractive_session / user_authentication_provider_unavailable` |
| U11 | 受控 fixture 字段完全匹配正向校验 | PASS（仅证明夹具绑定逻辑） | `user_confirmation_matches_request` |

## 5. 当前状态与未解决边界

- **已实现并通过受控负向测试**：交互边界、无参数/环境变量/预确认文件绕过、确认字段逐项绑定、取消/验证失败/操作替换拒绝、真实 provider 不可用时 fail-closed。
- **受控环境验证**：U11 只证明确认绑定函数在测试夹具下可正确匹配，不证明真实用户身份。
- **真实用户认证已验证**：**否，`REAL_USER_AUTHENTICATION = NOT_RUN`**。
- **真实环境尚未验证**：真实 Windows Hello / TPM UI 手势 / PIN 回调、真实硬件密钥 provider、真实桌面会话中的人工交互体验、真实签名后的端到端审批消费。
- **仍存在的安全边界**：
  1. 真实 provider 尚未集成，当前生产签名入口不可用（fail-closed），需要后续在独立任务中设计并实现受保护 UI 的 Windows Hello/TPM 或硬件密钥验证，且独立审核其抗同账号 Agent 静默调用能力。
  2. 若未来接入的 provider 本身允许同账号进程模拟或缓存 PIN，则边界失效；因此 provider 必须提供独立可信 UI 与硬件/用户手势保护，不能仅用普通 `Cert:\CurrentUser\My` 签名替代。
  3. 真实外部信任根未 provision 时，即使未来 provider 可用，签名流程仍会因信任根缺失 fail-closed。