# WP-03 共享审批账本防静默重置设计

## 1. 问题背景

FIX-05 已实现项目级共享账本和跨进程互斥，但 Agent 可以删除账本目录后调用 `initialize-approval-ledger.ps1` 生成新的 `ledger_id` 与空消费日志。这样会丢失历史消费记录，使已经使用过的审批可能被再次消费。

## 2. 账本固定路径与外部锚点

### 2.1 跨 Worktree 共享账本路径

真实上下文中，共享账本相对项目根目录固定为：

`<项目根目录>\.storage-governance-shared\approval-ledger\`

该路径不依赖当前 Worktree、运行时工作目录、CLI 参数或环境变量；同一项目下的多个 Worktree 共享同一账本。`Get-ApprovalLedgerDirectory` 使用 `Context.ProjectRoot`/检测到的项目根固定计算，CLI/环境变量中的路径覆盖不会生效（见攻击序列 E）。

### 2.2 外部账本身份锚点

真实上下文的外部锚点固定为：

- `C:\ProgramData\Stage36StorageGovernance\approval-ledger-anchor.json`
- `C:\ProgramData\Stage36StorageGovernance\approval-ledger-anchor.json.witness.jsonl`

受控测试 fixture 的锚点路径由 fixture `Context.TrustRootFile + '.ledger-anchor.json'` 派生，确保测试不会触碰 ProgramData 真实路径。

外部锚点文件 schema：`stage36.storage_governance.approval_ledger_anchor.v1`，字段包括：

- `schema`, `anchor_version`（=1）
- `ledger_relative_path`：必须固定为 `.storage-governance-shared/approval-ledger`
- `ledger_id`：32 位十六进制
- `journal_genesis_hash`：64 位十六进制
- `created_at_utc`, `initialized_by`, `init_confirmation_id`
- `public_key_fingerprint`, `signature_algorithm`, `signature`

签名 payload 为 `stage36.storage_governance.ledger_anchor.v1\n` + 规范化 ordered JSON，由外部公钥信任根中受信任的公钥验证。账本内 `ledger-meta.json` 的 `ledger_id` / `journal_genesis_hash` 必须与外部锚点一致；任何身份不一致、锚点缺失、锚点损坏、验签失败、ACL 失败、路径为 reparse point 均 fail-closed。

### 2.3 外部 witness

每次成功消费审批时，在持有账本互斥锁的情况下：

1. 重新读取并校验外部锚点、账本元数据、journal、witness；
2. 校验 witness 最后一个 sequence 与 journal 条目数一致、最后 hash 与 journal 链一致；
3. 原子地追加消费 journal 条目与标记文件；
4. 追加 witness 条目（schema `stage36.storage_governance.approval_ledger_witness_entry.v1`，包含 `ledger_id`、连续 `sequence`、`entry_hash` 等）；
5. 若 witness 追加失败，尝试回滚本次 journal 追加与 marking，并 fail-closed。

因此，即使 Agent 删除整个账本、删除 journal 最后一条记录或从另一个 Worktree 复制旧账本快照，外部 witness 仍记录更高的 sequence / 最后 hash，能够检测回滚或账本替换。

## 3. 初始化与重置规则

`Initialize-ApprovalReplayLedger` 的约束：

- **真实上下文**：一律拒绝普通调用，抛出 `approval_ledger_initialization_requires_trusted_user_authorization_real_provider_unavailable`；`initialize-approval-ledger.ps1` 也被重写为无参数、仅真实上下文，当前因真实用户认证 provider 不可用而输出 `INITIALIZATION_REJECTED`，`child_started=false`，不创建任何账本或外部锚点。
- **受控 fixture 上下文**：必须显式提供 `-UserAuthorization` 字典且 provider_kind 必须为 `controlled_test_fixture_not_real_user_auth`、`authorized=true`，并包含签名脚本块、公钥指纹和算法；这只是测试夹具，不代表真实用户授权。
- 初始化在账本互斥锁内执行：
  - 若外部锚点已存在且账本/witness 完整匹配，返回 `preserved_existing = true`，**不会重置为空账本**；
  - 若锚点存在但账本缺失、损坏、身份不匹配或 witness 缺失/不一致，抛错拒绝（包括 `already_initialized_anchor_exists_refused`、`existing_incomplete_refused` 等），不自动重建；
  - 若锚点缺失但账本目录已存在，拒绝（`existing_incomplete_refused`）；
  - 仅当不存在任何账本/锚点时，在互斥锁内创建新账本并最后以原子 `CreateNew` 写外部签名锚点；失败时清理新建目录。
- 初始化与重置是独立权限操作，不在普通运行入口（`run-guard.ps1` / `run-remotion.ps1` / 审批验证函数）中自动执行。

保留 FIX-05 的原子消费、跨进程互斥与并发防重放机制；新增锚点/witness 校验在每次授权读取和消费时执行。

## 4. WP-03 攻击序列测试（A–H）

证据：`evidence/ledger_anchor_tests/ledger_anchor_tests_results.json`（9/9 PASS）。所有负向场景均记录授权拒绝、`child_started=false`、旧审批不能重新消费、不生成新的空账本（或生产初始化脚本不创建任何账本/锚点）。

| 用例 | 攻击序列 | 结果 | 观察 |
|---|---|---|---|
| A | 删除账本目录 → 调用初始化脚本 → 使用旧审批 | PASS（阻止） | 普通运行返回 `approval_replay_ledger_missing_fail_closed`，`child_started=false`；fixture 初始化因锚点已存在拒绝（`already_initialized_anchor_exists_refused`），账本目录未重建，锚点哈希未变 |
| B | 删除消费记录（清空 journal 与 marking）→ 使用已消费 `approval_id` | PASS（阻止） | `approval_replay_ledger_rollback_detected_fail_closed`；`child_started=false` |
| C | 删除账本 → 创建新 `ledger_id` → 使用旧 nonce | PASS（阻止） | `approval_replay_ledger_identity_mismatch_anchor_fail_closed`；旧 nonce 不可用；重新初始化被拒绝 |
| D | 从另一个 Worktree 复制旧账本快照 → 恢复历史审批 | PASS（阻止） | 外部 witness 检测到回滚：`approval_replay_ledger_rollback_detected_fail_closed`，`child_started=false` |
| E | 修改环境变量 / CLI 参数指向另一个账本路径 | PASS（阻止） | 环境变量路径不改变固定账本，旧审批返回 `approval_replay_detected_approval_id_already_used`；CLI 未知参数被拒绝，未启动子进程；evil 目录未写入文件 |
| F | 并发调用初始化脚本（受控 fixture 4 线程） | PASS（仅一次合法初始化） | `initCount=1, preserved=3`，同一 `ledger_id`；锚点匹配 |
| F2 | 并发调用生产 `initialize-approval-ledger.ps1` | PASS（全部 fail-closed） | 3 次均 `INITIALIZATION_REJECTED`，`child_started=false`，`ledger_created=false`，`anchor_created=false`；真实外部锚点不存在 |
| G | 初始化锚点丢失 → 不自动生成新锚点 | PASS（阻止） | 旧审批返回 `approval_ledger_anchor_missing_fail_closed`；fixture 初始化因已有账本拒绝（`existing_incomplete_refused`）；锚点仍不存在 |
| H | 账本损坏 / 状态不一致 → 所有授权操作拒绝 | PASS（阻止） | journal 追加损坏内容后返回 `approval_replay_ledger_corrupt_fail_closed`，`child_started=false` |

## 5. 当前状态与未解决边界

- **已实现并通过受控测试**：固定共享路径、外部锚点身份绑定、外部 witness 回滚检测、初始化互斥、拒绝删除后自动重建/重置、真实入口要求可信授权、攻击序列 A–H。
- **受控环境验证**：所有 A–H 用例的锚点/witness 均由 G 盘受控夹具文件和临时测试密钥生成；并发测试为受控 in-process thread jobs，生产脚本并发子进程当前全部 fail-closed。
- **真实账本锚点 provision / 重置授权**：**NOT_RUN（未 provision，真实初始化与运行入口 fail-closed）**。
- **真实环境尚未验证**：管理员/SYSTEM owner 的 ProgramData 锚点 ACL 正向路径、真实用户授权下的首次初始化（在真实 provider 集成后）、真实跨 Worktree 生产消费链路。
- **仍存在的安全边界**：
  1. 普通同账号 Agent 仍可删除项目内账本文件造成拒绝服务（DoS）；系统不会自动重建，也不会让旧审批重放，但会阻止后续授权操作直到用户/管理员恢复或重新 provision。这是 fail-closed 的可用性代价，不是防删除本身。
  2. 若攻击者能删除或篡改 ProgramData 外部锚点/witness，需管理员/SYSTEM 权限；该威胁超出普通 Agent 边界。
  3. 外部 witness 目前是追加 JSONL 文件，尚无独立远端不可变日志或系统级 append-only 保证；当前通过 ACL + 哈希链 + 外部签名锚点实现可检测回滚，若管理员级攻击者同时篡改 witness 文件和锚点则无法在本机边界内阻止。
  4. 真实用户授权初始化在当前环境不可执行；在真实 provider 集成前，任何“首次初始化”都必须由独立可信操作流程完成，不能由 Agent 调用受控 fixture 代替。