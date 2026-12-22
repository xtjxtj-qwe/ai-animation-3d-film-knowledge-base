# FIX-07 测试入口隔离（Fixture Host）

## 1. 目录与文件

测试专用入口全部位于 `tools/storage-governance/tests/fixture-host/`：

| 文件 | 角色 | 显式开关 | 备注 |
|---|---|---:|---|
| `StorageGuard.FixtureContext.ps1` | 测试 Context helper | N/A | `TEST_FIXTURE_ONLY_NOT_PRODUCTION`，只构造 G 盘测试路径 Context |
| `run-guard-fixture.ps1` | Fixture guard | `-ControlledFixture` Mandatory | 仅调用 `Get-FixtureGovernanceContext` + `StorageGuard.GuardRuntime.ps1` |
| `run-remotion-fixture.ps1` | Fixture Remotion wrapper | `-ControlledFixture` Mandatory | 仅调用 fixture guard（`run-guard-fixture.ps1`） |
| `storage-preflight-fixture.ps1` | Fixture preflight | `-ControlledFixture` Mandatory | 仅调用 `Get-FixtureGovernanceContext` + `Invoke-StoragePreflight` |
| `storage-postcheck-fixture.ps1` | Fixture postcheck | `-ControlledFixture` Mandatory | 仅调用 `Get-FixtureGovernanceContext` + `Invoke-StoragePostcheck` |

所有测试脚本顶部明确标记 `STAGE36 TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY`，输出/上下文包含 `ControlledFixture = $true` 和 `TEST_FIXTURE_ONLY_NOT_PRODUCTION` banner。

## 2. 隔离约束

`Get-FixtureGovernanceContext` 强制：

- `ProjectRoot`（如提供）必须已存在且位于检测到的项目根内；
- `PolicyPath` 必须存在、位于检测到的项目根内、位于 `allowed_drive = G:`；
- `RuntimeRoot` 必须位于检测到的项目根内、G 盘；
- `TrustRootFile`（如提供）必须位于 G 盘项目根内，且不能与 policy 文件相同；
- fixture 路径不会读取或写入 `C:\ProgramData\Stage36StorageGovernance` 下的真实外部签名策略、真实信任根、真实账本 anchor/witness；
- fixture context 的 `PolicySourceKind = controlled_fixture_local_policy_not_real_trust`。

Fixture Host 入口**不调用**正式入口、**不调用** `Get-ProductionGovernanceContext`、**不修改**真实外部策略/真实信任根/真实账本。正式入口也不 dot-source 或调用 Fixture Host 或 fixture helper。

## 3. 依赖关系图

### 3.1 正式入口（生产链）

```text
run-guard.ps1 ────────────────┐
run-remotion.ps1 ─────────────┤
storage-preflight.ps1 ────────┤
storage-postcheck.ps1 ────────┼──> lib/StorageGuard.Common.ps1
sign-controlled-approval.ps1 ─┤       └─ Get-ProductionGovernanceContext
initialize-approval-ledger.ps1┘            ├─ 拒绝 policy/fixture env 覆盖
                                           ├─ Read-RealTrustedStoragePolicy
                                           │    └─ 外部签名策略 + 外部信任根
                                           ├─ 预算校验 (Invoke-StoragePreflight / Resolve-OperationBudget)
                                           ├─ 账本校验/消费 (Read-ApprovalReplayLedgerState / Add-ApprovalReplayConsumption)
                                           └─ 返回 ControlledFixture=$false 的 Context
run-guard.ps1 ──> lib/StorageGuard.GuardRuntime.ps1 ──> 运行监控 / 终止 / 子进程
run-remotion.ps1 ──> lib/StorageGuard.RemotionRuntime.ps1 ──> run-guard.ps1 ──> 子进程
```

正式链中**没有任何边**指向 `tests/fixture-host/`、`Get-FixtureGovernanceContext` 或 `ControlledFixture=$true`。

### 3.2 Fixture Host（仅自动测试）

```text
tests/fixture-host/run-guard-fixture.ps1 (-ControlledFixture Mandatory)
    ├─ Get-FixtureGovernanceContext (G: test fixture paths only)
    └─ lib/StorageGuard.GuardRuntime.ps1 (ctx.ControlledFixture=$true)
           └─ fixture guard child-process path (only when approved fixture tests run)

tests/fixture-host/run-remotion-fixture.ps1 (-ControlledFixture Mandatory)
    ├─ Get-FixtureGovernanceContext
    └─ lib/StorageGuard.RemotionRuntime.ps1
           └─ tests/fixture-host/run-guard-fixture.ps1

tests/fixture-host/storage-preflight-fixture.ps1 (-ControlledFixture Mandatory)
    └─ Get-FixtureGovernanceContext + Invoke-StoragePreflight

tests/fixture-host/storage-postcheck-fixture.ps1 (-ControlledFixture Mandatory)
    └─ Get-FixtureGovernanceContext + Invoke-StoragePostcheck

Fixture Host ──X──> formal entries (no call)
Formal entries ──X──> Fixture Host (no call)
```

## 4. 自动验证证据

- 静态审计（55/55 PASS）：
  - `F_run-guard-fixture.ps1_requires_switch`、`F_run-remotion-fixture.ps1_requires_switch`、`F_storage-preflight-fixture.ps1_requires_switch`、`F_storage-postcheck-fixture.ps1_requires_switch` 全部通过；
  - 所有 fixture 入口 `no_production_context`、`uses_fixture_context` 通过；
  - `G_controlled_fixture_true_only_in_tests_fixture_host`：production entries/lib 中 `ControlledFixture=$true` 构造点 0 个；仅在 tests/fixture-host helper 及测试 harness 中出现。
- WP-03 攻击矩阵相关项：
  - `D09_production_entry_guard_script_override_to_fixture_helper`：PASS，exit=1，`child_started=false`；
  - `D10_production_guard_child_command_fixture_helper`：PASS，正式入口执行 fixture helper 作为子命令仍因真实生产上下文缺失 fail-closed，`child_started=false`；
  - `D11_fixture_entry_attempts_real_external_root`：Fixture Host 拒绝指向 C 盘系统目录的真实外部路径，exit=5，`child_started=false`。
- 所有 200 项回归测试仍通过 Fixture Host 执行受控逻辑，测试意图和原断言未被削弱。