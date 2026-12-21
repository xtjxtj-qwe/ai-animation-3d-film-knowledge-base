# WP-02 跨 Worktree 共享审批消费账本报告

- 实现：`tools/storage-governance/lib/StorageGuard.Approval.ps1`
  - `Get-ApprovalLedgerPaths`
  - `Read-ApprovalReplayLedgerState`
  - `Add-ApprovalReplayConsumption`
  - `Initialize-ApprovalReplayLedger`
  - `Enter-ApprovalLedgerMutex` / `Exit-ApprovalLedgerMutex`
- 初始化入口：`tools/storage-governance/initialize-approval-ledger.ps1`
- 测试：`tools/storage-governance/tests/run-fix05-shared-ledger-tests.ps1`
- 最终结果：`evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json`，**15/15 PASS**（2026-12-21T19:01:47Z 汇总，退出码 0，测试夹具已清理），所有 15 项均验证了 `child_started=false` 或对应首次放行边界。

## 1. 为什么 FIX-04 的账本满足不了跨 Worktree 防重放

FIX-04 的 replay ledger 路径由 `RuntimeRoot` 决定，不同 Worktree 可以指向不同 `RuntimeRoot`，因此同一个签名审批可以在 Worktree A 消费后再到 Worktree B 再次消费。FIX-05 将账本从 RuntimeRoot 彻底解耦：

- 固定共享相对路径：`ProjectRoot/.storage-governance-shared/approval-ledger`，定义在 `StorageGuard.Approval.ps1` 的 `$script:ApprovalSharedLedgerRelativePath`。
- `ProjectRoot` 来自检测到的真实项目根（G 盘），不是当前 Worktree 的 RuntimeRoot；policy 中只能保留默认 `replay_ledger_project_subdir` 值，任何覆盖尝试（例如 legacy `replay_ledger_subdir` 或自定义 `replay_ledger_project_subdir`）都 fail-closed（L06a/L06b）。
- 账本路径只能在 G 盘项目根内部；`Context` 解析时拒绝越界路径；命令行没有覆盖账本路径的参数，未知参数会在 PowerShell 参数绑定阶段被拒绝（L06b）。
- 账本目录**不会自动创建**：缺失时直接 fail-closed（L08a），避免 Agent 通过删除账本后让下一次首次使用重新放行旧审批（L08b/L08b 删除后再提交，第二次 BLOCK）。

## 2. 原子消费与并发竞争处理

账本由三部分组成：

1. `ledger-meta.json`：schema/版本/`ledger_id`/genesis hash/创建时间等元数据。
2. `consumption-journal.jsonl`：逐条 hash chain 的消费日志，每条包含 `sequence`、`prev_hash`、`approval_id_hash`、`nonce_hash`、`operation`、`approval_path`、`record_token`、`consumed_at_utc`、`entry_hash`。
3. `aid-<sha256(approval_id)>.used.json` 与 `nonce-<sha256(nonce)>.used.json`：每审批 ID 与 nonce 各一个标记文件，使用操作系统 `FileMode.CreateNew` 原子创建。

消费顺序和 fail-closed 规则：

- 读取时在同一跨进程命名互斥锁 `Local\Stage36SG-Ledger-<ledger_dir_hash>` 下完成 meta、journal 校验、标记校验；任何缺失、损坏、长度/哈希/序列不一致、缺少 marker、孤立 marker 都返回 fail-closed BLOCK。
- 消费时在相同互斥锁下先原子 `CreateNew` 创建 approval_id marker，再创建 nonce marker，随后在 journal 文件独占锁下追加下一条 hash chain（`Flush(true)`）。任一 marker 已存在即返回重复消费；append 失败会回滚本次自己的 marker 并返回 fail-closed。
- 并发修复记录：首次并发测试暴露“一个进程已创建 marker 但尚未写 journal，另一个进程读取到 orphan marker”的竞争窗口，当时失败进程仍 fail-closed，但错误原因为 ledger corrupt。最终实现为读取与消费整个临界区增加按账本路径派生的进程间 Mutex，使两个并发消费严格串行化：第一个完成 marker+journal，第二个看到 marker/journal 后返回 replay BLOCK；L03 最终为 `exit_codes=0,3`、`child_started=True,False`。
- 互斥锁等待超时（10 秒）返回 `approval_replay_ledger_lock_timeout_fail_closed`，不绕过。

## 3. `Initialize-ApprovalReplayLedger` 规则

- 只在项目根内部创建/初始化共享账本目录，写 meta 与空 journal；已存在且完整有效则保留已有内容，不覆盖、不清空。
- 缺失 meta/journal 且目录非空、文件损坏、journal/meta 校验失败、路径越界，均拒绝初始化。
- 初始化不会清除已消费 ID。测试夹具初始化使用受控临时项目根，测试后由 harness 清理；真实主项目根中没有自动创建共享账本（T07a 真实上下文仍因外部信任根缺失 fail-closed；T07b 在硬上限处先阻断）。

## 4. 测试覆盖（15/15 PASS）

原始汇总：`evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json`
原始 stdout/stderr/invocation/events：`evidence/shared_replay_ledger_tests/cases/...`

| 用例 | 场景 | 预期/结果 |
|---|---|---|
| L10 | 真实 worktree 解析账本路径 | 指向共享项目根 `.storage-governance-shared/approval-ledger`，不指向 RuntimeRoot；PASS |
| L01a | 同 Worktree 首次使用 | 通过并启动受控 stub；PASS |
| L01b | 同 Worktree 重复使用 | 第二次 BLOCK，`child_started=false`；PASS |
| L02a | Worktree A 首次使用 | 通过；PASS |
| L02b | Worktree B 重用同一审批 ID/nonce | 共享账本 BLOCK，`child_started=false`；PASS |
| L03 | 两个 Worktree 并发消费 | 只有一个 PASS/child_started=true，另一个 BLOCK/child_started=false；PASS |
| L04 | 账本 journal 损坏 | fail-closed BLOCK，child_started=false；PASS |
| L05 | 账本目录 ACL 拒绝写入 | 可写性探测失败，BLOCK，child_started=false；PASS |
| L06a | policy 覆盖 `replay_ledger_project_subdir` | 拒绝，child_started=false；PASS |
| L06b | 命令行尝试覆盖账本路径 | 未知参数拒绝，child_started=false；PASS |
| L07a | 首次使用后删除审批文件 | 首次成功；PASS |
| L07b | 删除审批文件后重新提交旧审批 | 共享账本仍记录已消费，BLOCK，child_started=false；PASS |
| L08a | 共享账本缺失 | fail-closed BLOCK，不自动创建，child_started=false；PASS |
| L08b | 首次使用后删除账本并重新提交旧审批 | 删除后账本缺失，BLOCK，child_started=false；PASS |

## 5. 验收状态

- `CROSS_WORKTREE_REPLAY_LEDGER`：**PASS（受控测试夹具范围）**。
- 真实上下文共享账本路径解析已验证；由于真实外部信任根未配置，真实签名审批不会进入消费阶段，真实审批消费测试为 `NOT_RUN`。
- 共享账本是项目级文件账本，若用户/管理员主动删除整个目录，系统按缺失 fail-closed；不提供绕过恢复 API。