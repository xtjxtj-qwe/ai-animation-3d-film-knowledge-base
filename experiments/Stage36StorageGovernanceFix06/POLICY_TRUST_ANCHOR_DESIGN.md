# WP-02 策略外部可信完整性设计

## 1. 问题背景

FIX-05 的真实上下文会读取项目目录内的 `tools/storage-governance/storage-policy.json`，并允许通过 `-PolicyPath` 替换策略来源。Agent 对项目目录具有写权限，因此项目内策略文件不能作为自身的信任根；仅校验 `policy_version` 字段也不足以防止预算模板、允许操作列表或硬容量上限被篡改。

## 2. 外部信任锚点与固定来源

真实上下文（`ControlledFixture = $false`）的固定外部目录由系统 `CommonApplicationData` 计算，当前 Windows 环境为：

`C:\ProgramData\Stage36StorageGovernance\`

固定文件集合（`Get-ApprovalRealExternalAnchorPaths`）：

| 文件 | 用途 |
|---|---|
| `trusted-public-keys.json` | 外部公钥信任根（FIX-05 已建立，FIX-06 保持并复用） |
| `storage-policy.json` | 真实上下文唯一允许读取的策略文件 |
| `storage-policy.json.sig` | 对策略原始字节的外部签名 |
| `approval-ledger-anchor.json` | WP-03 外部账本初始化锚点（见 `REPLAY_LEDGER_ANCHOR_DESIGN.md`） |
| `approval-ledger-anchor.json.witness.jsonl` | WP-03 外部账本消费 witness |

真实上下文加载策略前，`Read-RealTrustedStoragePolicy` 会：

1. 校验外部目录/文件不是 reparse point；
2. 在真实模式下调用 `Test-ApprovalTrustRootAcl`，要求目录/文件 owner 为 Administrators/SYSTEM 且普通用户/当前用户不可写（非管理员用户拥有的文件会拒绝）；
3. 通过 `Read-ApprovalTrustRoot` 加载外部公钥信任根；
4. 校验策略签名文件与签名对象 schema；
5. 对策略**原始字节**计算 SHA-256，并验证签名：
   - 签名对象 schema：`stage36.storage_governance.policy_signature.v1`
   - 字段：`schema`, `policy_path`, `policy_sha256`, `public_key_fingerprint`, `signature_algorithm`, `signature`
   - 签名 payload：`stage36.storage_governance.policy_anchor.v1\n` + 策略原始 UTF-8 字节
   - 使用外部信任根中 `status=trusted` 且算法/SPKI/fingerprint 匹配的 RSA-SHA256-PKCS1 或 ECDSA-P256-SHA256 公钥进行验签；
6. 校验策略结构必须包含受保护必填字段，并禁止在策略内嵌 `trusted_public_keys`。

任一步失败即返回 fail-closed，真实运行入口不会使用项目内策略替代。

## 3. 禁止项目内替换与绕过

`Get-GovernanceContext`（`StorageGuard.Common.ps1`）在非 `ControlledFixture` 真实上下文中：

- 传入 `PolicyPath` → 抛出 `policy_path_override_rejected_fail_closed`；
- 进程环境中存在以下任一变量 → 抛出 `policy_env_override_rejected_fail_closed`：
  - `STAGE36_STORAGE_POLICY_PATH`
  - `STAGE36_POLICY_PATH`
  - `STORAGE_POLICY_PATH`
  - `STAGE36_POLICY_OVERRIDE`
- 传入 `TrustRootFile` 覆盖 → fail-closed，拒绝替换外部信任根；
- 不通过 `WorkingDirectory` 或脚本当前目录推导策略路径，始终使用固定外部路径；
- 外部策略/信任根/anchor 缺失、损坏、不可读或验证失败时，统一包装为 `trusted_external_storage_policy_unavailable_fail_closed: ...`，运行入口在子进程启动前退出。

`sign-controlled-approval.ps1` 已删除 `PolicyPath` 参数；`run-guard.ps1` 等入口虽保留受控夹具参数用于测试，但真实上下文传入 `PolicyPath` 会在 `Get-GovernanceContext` 阶段直接拒绝。

## 4. 必须保护的策略字段

`Test-ApprovalPolicyAnchorStructure` 至少校验：

- `allowed_drive`：必须为 `[A-Za-z]:`；
- `budgets.project_root_warning_bytes`、`budgets.project_root_hard_limit_bytes`：正数；
- `runtime.runtime_root_rel`、`runtime.runs_subdir`、`runtime.active_runs_subdir`：非空；
- `budget_policy` 与 `budget_policy.approval_policy`：必须存在；
- `budget_policy.approval_policy` 中禁止内嵌 `trusted_public_keys`；
- `budget_policy` 中的预算模板（`templates` / 各 `maximum_*` 字段）与允许操作（`real_context_allowed_operations`、`allowed_operations`）；
- `maximum_run_directory_bytes_limit`、安全余量与预算模板字段。

除结构检查外，签名哈希覆盖**策略文件所有原始字节**，任何注释、空白、字段顺序、字段值变化都会导致 SHA-256 变化，从而被签名校验拒绝；并非只检查 `policy_version`。

## 5. WP-02 测试结果

证据：`evidence/policy_anchor_tests/policy_anchor_tests_results.json`（17/17 PASS）。负向测试均记录 `child_started=false`。

| 用例 | 攻击/场景 | 结果 | 记录原因（摘要） |
|---|---|---|---|
| P00 | 受控夹具 + 外部签名策略正向校验 | PASS（仅夹具逻辑） | 正向通过，标记受控夹具 |
| P01 | 修改 `allowed_drive` | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P02 | 修改硬容量上限 | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P03 | 修改预算模板 | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P04 | 修改允许操作列表 | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P05 | 修改 runtime 路径 | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P06 | 任意单字节变化 | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P07 | 替换策略文件 | PASS（拒绝） | `trusted_policy_hash_mismatch_fail_closed` |
| P08 | 真实上下文传入 `PolicyPath` | PASS（拒绝） | `policy_path_override_rejected_fail_closed` |
| P09 | 环境变量覆盖策略 | PASS（拒绝） | `policy_env_override_rejected_fail_closed: STAGE36_STORAGE_POLICY_PATH` |
| P10 | 真实 `run-guard` 传 `PolicyPath`（无 child） | PASS（拒绝，未启动子进程） | `policy_path_override_rejected_fail_closed` |
| P11 | 策略签名缺失 | PASS（拒绝） | `trusted_policy_signature_missing_fail_closed` |
| P12 | 策略签名损坏 | PASS（拒绝） | `trusted_policy_signature_invalid_fail_closed` |
| P13 | 使用不可信公钥签名 | PASS（拒绝） | `trusted_policy_key_not_trusted_fail_closed` |
| P14 | 外部信任锚不可用 | PASS（拒绝） | `trusted_policy_trust_root_unavailable_fail_closed` |
| P15 | 策略文件缺失 | PASS（拒绝） | `trusted_policy_missing_fail_closed` |
| P16 | 当前机器真实外部锚点缺失时 fail-closed 且不在 C 盘创建 | PASS（拒绝） | `approval_external_trust_root_missing_fail_closed`；未创建 `C:\ProgramData\Stage36StorageGovernance\` |

## 6. 当前状态与未解决边界

- **已实现并通过受控测试**：固定外部策略来源、拒绝 `PolicyPath`/环境变量/信任根覆盖、策略字节哈希与外部签名验证、受保护字段结构检查、全部负向 fail-closed。
- **受控环境验证**：P00/P01–P15 使用 G 盘受控夹具目录、临时测试密钥和 fixture 上下文验证签名与拒绝逻辑，不代表真实机器 ACL 或真实用户 provision。
- **真实外部策略已 provision 并验证**：**否，`REAL_EXTERNAL_POLICY_TRUST_ANCHOR = NOT_RUN`（未 provision，当前真实入口 fail-closed）**。
- **真实环境尚未验证**：在管理员/SYSTEM 拥有且普通用户不可写的 ProgramData 目录中 provision 真实外部信任根、真实签名策略并验证完整运行；真实 ACL owner 校验的正向路径尚未在本环境执行（当前普通用户 owner 会按设计被拒绝）。
- **仍存在的安全边界**：
  1. 外部锚点本身依赖 Windows 文件 ACL/管理员权限提供保护；若攻击者拥有管理员或 SYSTEM 权限即可替换锚点，这超出本任务防普通 Agent 的边界。
  2. 受控 fixture 模式仍允许读取项目内策略文件，但该模式只会被测试显式开启，结果标记为受控夹具；真实入口不允许该模式参数绕过（`ControlledFixture` 需要显式传参并由上层测试 harness 使用，不能由策略文件自身开启）。
  3. `storage-policy.json` 内容在本任务中保持未修改以维持 FIX-05 回归兼容；真实生产策略需要由管理员在外部路径 provision 并签名，不能直接复制后宣称可信。
  4. 真实外部签名策略/信任根的具体签名密钥生成、保管、轮换和撤回流程仍需用户/管理员在独立操作中完成，FIX-06 未自动创建任何私钥、测试证书或真实锚点。