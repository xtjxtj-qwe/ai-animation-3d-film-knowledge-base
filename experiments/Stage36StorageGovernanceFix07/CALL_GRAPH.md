# FIX-07 调用图（正式入口 vs 测试入口）

本图由 `tools/storage-governance/tests/run-fix07-static-callchain-audit.ps1` 基于 PowerShell AST 提取并结合 WP-03 运行期参数绑定验证。结构化证据见 `evidence/static_callchain_audit/static_callchain_audit.json`（`function_edges`、`production_entries`、`fixture_host`）。

## 1. 正式入口完整调用链

```text
[公开正式入口]
  run-guard.ps1
      ├─ [ParamBinding] 仅生产参数；无 ControlledFixture/PolicyPath/TrustRootFile/ProjectRoot/RuntimeRoot/RemotionCliPath
      ├─ . lib/StorageGuard.Common.ps1
      ├─ Get-ProductionGovernanceContext
      │    ├─ Get-Stage36ForbiddenProductionPolicyEnvNames  -> policy_env_override_rejected_fail_closed
      │    ├─ Get-Stage36ForbiddenProductionFixtureEnvNames -> production_fixture_env_override_rejected_fail_closed
      │    ├─ direct override param rejection (policy/trust/project/runtime/fixture)
      │    ├─ Get-DefaultProjectContext
      │    └─ Read-RealTrustedStoragePolicy
      │         ├─ Get-ApprovalRealExternalAnchorPaths
      │         ├─ Test-ApprovalPolicyAnchorFile (完整策略内容 + 签名)
      │         └─ Read-ApprovalTrustRoot
      │              ├─ Get-ApprovalRealTrustRootPath (固定机器保护外部路径)
      │              ├─ Test-ApprovalTrustRootAcl
      │              └─ Import-ApprovalPublicKey / fingerprint
      └─ & lib/StorageGuard.GuardRuntime.ps1 (production ctx)
           ├─ Invoke-StoragePreflight
           │    ├─ Measure-Tree / Get-FreeSpaceBytes
           │    ├─ Resolve-OperationBudget / Test-BudgetApprovalFile
           │    └─ 签批验证 + 账本校验/消费 (Add-ApprovalReplayConsumption)
           ├─ 运行监控 (Measure-TreeStrict / Get-ExternalSnapshot / Get-CacheWatchPaths)
           ├─ 超限/读失败/异常 -> MONITORING_ERROR/终止进程树/fail-closed
           └─ 子进程启动（仅在所有检查通过后）

  run-remotion.ps1
      ├─ [ParamBinding] 仅生产参数；无 fixture/path override
      ├─ . lib/StorageGuard.Common.ps1
      ├─ Get-ProductionGovernanceContext -> 外部签名策略 -> 外部信任根
      └─ & lib/StorageGuard.RemotionRuntime.ps1
           ├─ production context: GuardScriptPath 必须 leaf run-guard.ps1 且无 fixture-host
           ├─ production context: GuardContextArgs 必须为空；RemotionCliPath 覆盖必须被拒绝
           └─ 调用 run-guard.ps1 -> GuardRuntime -> 子进程

  storage-preflight.ps1
      ├─ [ParamBinding] 仅生产参数；无 fixture/path override
      ├─ . lib/StorageGuard.Common.ps1
      ├─ Get-ProductionGovernanceContext -> 外部签名策略 -> 外部信任根
      └─ Invoke-StoragePreflight -> 预算/审批/账本校验

  storage-postcheck.ps1
      ├─ [ParamBinding] 仅生产参数；无 fixture/path override
      ├─ . lib/StorageGuard.Common.ps1
      ├─ Get-ProductionGovernanceContext -> 外部签名策略 -> 外部信任根
      └─ Invoke-StoragePostcheck

  sign-controlled-approval.ps1
      ├─ Test-Stage36InteractiveSessionBoundary
      ├─ Get-Stage36UserAuthenticationProviderAssessment (真实 provider 不可用 -> fail-closed)
      ├─ Get-ProductionGovernanceContext -> 外部签名策略 -> 外部信任根
      ├─ Read-Stage36InteractiveUserConfirmation
      ├─ Test-Stage36UserConfirmationBinding (task/operation/hash/budget/expiry/nonce 绑定)
      └─ 仅验证通过后签名 (当前环境 REAL_USER_AUTHENTICATION=NOT_RUN)

  initialize-approval-ledger.ps1
      ├─ Get-ProductionGovernanceContext -> 外部签名策略 -> 外部信任根
      └─ Get-Stage36UserAuthenticationProviderAssessment (真实 provider 不可用 -> fail-closed; 不创建账本/anchor)
```

### 1.1 安全链函数静态边（来自 AST 证据）

- `Get-ProductionGovernanceContext -> Get-Stage36ForbiddenProductionPolicyEnvNames, Get-Stage36ForbiddenProductionFixtureEnvNames, Get-DefaultProjectContext, Read-RealTrustedStoragePolicy, Test-AllowedDrive, Test-PathInside`
- `Read-RealTrustedStoragePolicy -> Get-ApprovalRealExternalAnchorPaths, Test-ApprovalPolicyAnchorFile, Read-ApprovalTrustRoot, Test-PathInside`
- `Read-ApprovalTrustRoot -> Get-ApprovalRealTrustRootPath, Test-ApprovalTrustRootAcl, Import-ApprovalPublicKey, Get-ApprovalPublicKeyFingerprint`
- `Invoke-StoragePreflight -> Resolve-OperationBudget, Test-BudgetApprovalFile, Measure-Tree, Get-FreeSpaceBytes, Get-ActiveRunEntries`
- `StorageGuard.Budget.ps1 -> Add-ApprovalReplayConsumption`（账本校验/原子消费）
- `Read-ApprovalReplayLedgerState -> Read-ApprovalLedgerAnchor, Read-ApprovalLedgerWitness, Test-ApprovalLedgerAnchorMatchesMeta, Read-ApprovalLedgerJournalLocked, Enter/Exit-ApprovalLedgerMutex`
- `Add-ApprovalReplayConsumption -> Read-ApprovalLedgerAnchor, Read-ApprovalLedgerWitness, Read-ApprovalLedgerJournalLocked, Enter/Exit-ApprovalLedgerMutex`
- `Initialize-ApprovalReplayLedger -> Read-ApprovalLedgerAnchor, Test-ApprovalLedgerAnchorMatchesMeta, Read-ApprovalLedgerWitness, Get-ApprovalLedgerAnchorSigningPayloadBytes`

## 2. 测试入口独立调用图（仅测试）

```text
tests/fixture-host/run-guard-fixture.ps1 (-ControlledFixture Mandatory)
    ├─ Get-FixtureGovernanceContext
    │    ├─ G: 项目根内 fixture policy / trust root / runtime 约束
    │    └─ 返回 ControlledFixture=$true（TEST_FIXTURE_ONLY_NOT_PRODUCTION）
    └─ lib/StorageGuard.GuardRuntime.ps1
         ├─ Invoke-StoragePreflight (fixture context)
         ├─ 运行监控/终止
         └─ 子进程

tests/fixture-host/run-remotion-fixture.ps1 (-ControlledFixture Mandatory)
    ├─ Get-FixtureGovernanceContext
    └─ lib/StorageGuard.RemotionRuntime.ps1
         └─ GuardScriptPath = fixture-host/run-guard-fixture.ps1
            GuardContextArgs = @{ ControlledFixture=$true; ...fixture paths... }
            -> fixture guard -> GuardRuntime

tests/fixture-host/storage-preflight-fixture.ps1 (-ControlledFixture Mandatory)
    └─ Get-FixtureGovernanceContext + Invoke-StoragePreflight

tests/fixture-host/storage-postcheck-fixture.ps1 (-ControlledFixture Mandatory)
    └─ Get-FixtureGovernanceContext + Invoke-StoragePostcheck
```

**隔离结论：**

- 正式入口没有指向 Fixture Host 的调用边；
- Fixture Host 没有指向正式入口（`Get-ProductionGovernanceContext` / `run-guard.ps1` / `run-remotion.ps1` / `storage-preflight.ps1` / `storage-postcheck.ps1`）的调用边；
- `ControlledFixture=$true` 仅出现在 `tests/fixture-host/` 和测试 harness 中，production entries/lib 中为 0；
- 共享 runtime 中仅保留对 `ctx.ControlledFixture` 的防御性检查，以及 `RemotionRuntime` 对 fixture guard 路径的显式拒绝字符串；没有任何执行 fixture helper 的命令调用。

## 3. 验证方式

1. **静态 AST**：`run-fix07-static-callchain-audit.ps1` 55/55 PASS，包含参数绑定、dot-source、间接调用、env 读取、override 引用、函数边和未登记第二入口检查。
2. **运行期参数绑定行为**：WP-03 41/41 PASS，通过独立 pwsh 子进程实际触发参数绑定/环境变量/路径/组合攻击，逐项确认唯一 marker 不存在且 `child_started=false`。
3. 二者结合证明安全隔离不是只靠文本搜索声明。