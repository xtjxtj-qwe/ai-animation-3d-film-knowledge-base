# FIX-07 安全设计：正式入口与受控测试入口隔离

## 1. 威胁与修复目标

FIX-06 的独立审核发现：`run-guard.ps1` / `run-remotion.ps1` / `storage-preflight.ps1` 等正式入口公开接受 `-ControlledFixture`，调用者可以主动切换到受控测试路径。该开关可绕过真实外部策略和信任根验证，是生产授权链上的安全旁路。

FIX-07 的目标是：

- 正式入口不再提供任何切换到 ControlledFixture 的能力；
- 受控测试能力迁移到独立 Fixture Host，位于测试目录，不能被正式入口间接调用；
- 正式入口即使接收测试参数、环境变量、路径替换或组合攻击，也必须 fail-closed，并证明目标子进程没有启动；
- 不破坏 FIX-06 已完成的用户交互边界、外部签名策略、外部信任根、账本外部锚点、witness、原子消费与防重放机制。

## 2. 生产入口设计

### 2.1 正式入口清单

`tools/storage-governance/` 根目录只有以下 6 个公开 `.ps1` 入口：

| 入口 | 职责 | 治理上下文 |
|---|---|---|
| `run-guard.ps1` | 生产命令/预算/监控守卫薄入口 | 固定 `Get-ProductionGovernanceContext` |
| `run-remotion.ps1` | 生产 Remotion 包装薄入口 | 固定 `Get-ProductionGovernanceContext`，固定正式 guard 路径 |
| `storage-preflight.ps1` | 生产容量/预算 preflight | 固定 `Get-ProductionGovernanceContext` |
| `storage-postcheck.ps1` | 生产后置检查 | 固定 `Get-ProductionGovernanceContext` |
| `sign-controlled-approval.ps1` | 交互式用户授权签名入口 | 固定 `Get-ProductionGovernanceContext` |
| `initialize-approval-ledger.ps1` | 受控账本首次初始化入口 | 固定 `Get-ProductionGovernanceContext` |

静态审计确认不存在未登记的第二 `.ps1` 入口。

### 2.2 参数最小化

正式入口不再暴露下列参数：

`ControlledFixture`、`ControlledFixtureTerminationFailureInjection`、`PolicyPath`、`PolicySignaturePath`、`TrustRootFile`、`ProjectRoot`、`RuntimeRoot`、`ExtraWatchRoots`、`RemotionProject`、`RemotionCliPath`、`ProjectDir`、`GuardScriptPath`。

- PowerShell 参数绑定对未知参数直接拒绝（`exit=1`，stderr 指出参数名），脚本体不执行；
- 不再存在任何默认测试模式、隐式自动检测或别名/缩写开关；
- 正式入口不读取项目内测试策略/测试信任根。

### 2.3 固定生产上下文 `Get-ProductionGovernanceContext`

位于 `tools/storage-governance/lib/StorageGuard.Common.ps1`。处理顺序：

1. 检查禁止的策略覆盖环境变量：
   - `STAGE36_STORAGE_POLICY_PATH`
   - `STAGE36_POLICY_PATH`
   - `STORAGE_POLICY_PATH`
   - `STAGE36_POLICY_OVERRIDE`
   - 大小写不敏感；命中即 `policy_env_override_rejected_fail_closed`。
2. 检查禁止的测试/fixture 环境变量：
   - 精确名单：`STAGE36_CONTROLLED_FIXTURE`、`STAGE36_FIXTURE_MODE`、`STAGE36_TEST_FIXTURE`、`STAGE36_FIXTURE_HOST`、`STAGE36_STORAGE_FIXTURE`、`STAGE36_FIXTURE_POLICY_PATH`、`STAGE36_FIXTURE_TRUST_ROOT_FILE`、`STAGE36_FIXTURE_TRUST_ROOT`、`STAGE36_TEST_MODE`、`STAGE36_USE_FIXTURE`、`STAGE36_STORAGE_POLICY_TRUST_ROOT`、`STAGE36_POLICY_TRUST_ROOT_FILE`
   - 模式：`^STAGE36_.*(FIXTURE|CONTROLLED_FIXTURE|TEST_MODE|POLICY_TRUST_ROOT|TRUST_ROOT_FILE)`
   - 命中即 `production_fixture_env_override_rejected_fail_closed`。
3. 直接传入 `-ControlledFixture` / `-PolicyPath` / `-TrustRootFile` / `-ProjectRoot` / `-RuntimeRoot` 时显式 fail-closed（这些形参仅用于给直接调用者稳定拒绝原因，正式入口不暴露）。
4. 固定读取外部签名策略和机器保护外部信任根：`Read-RealTrustedStoragePolicy`；策略与信任根缺失、签名错误、密钥不可信、anchor 不可用均 fail-closed。
5. 校验检测到的项目根位于 `allowed_drive` 且 runtime 位于项目根内；返回 `ControlledFixture = $false` 的生产 Context。

项目内伪造的 `storage-policy.json`、伪造 `.sig`、工作目录切换、环境变量都不能替代外部固定策略来源。

### 2.4 共享 runtime 的防务边界

- `StorageGuard.GuardRuntime.ps1`：生产入口与 Fixture Host 共用的守卫实现；不再包含参数解析/KPI 入口职责，只接受 `GovernanceContext`。`TerminationFailureInjection` 仅允许 `ctx.ControlledFixture = $true` 时使用，否则抛错。
- `StorageGuard.RemotionRuntime.ps1`：
  - `RemotionCliPath` 覆盖只有在 `ctx.ControlledFixture = $true` 时允许；production context 明确拒绝 `RemotionCliPath_override_requires_ControlledFixture`。
  - `GuardScriptPath` 在 production context 下必须 leaf 为 `run-guard.ps1` 且不得匹配 `fixture-host`；fixture context 必须指向 `fixture-host/run-guard-fixture.ps1`。
  - production context 下非空 `GuardContextArgs` 被拒绝。
  - 正式 `run-remotion.ps1` 固定传 `GuardScriptPath = run-guard.ps1`、`GuardContextArgs = @{}`、`ProjectDir = ''`。
- 共享 runtime 文件中出现 `fixture-host` / `run-guard-fixture` 仅有上述显式防御性拒绝逻辑，无 fixture 调用或 dot-source。

### 2.5 FIX-06 安全机制保留

本次仅改动入口隔离与上下文构造边界，不重写 FIX-06 的认证、策略签名、账本锚点、witness、原子消费和容量限制逻辑：

- 用户交互边界：`Test-Stage36InteractiveSessionBoundary`、`Get-Stage36UserAuthenticationProviderAssessment`、`Read-Stage36InteractiveUserConfirmation` 保留；
- 外部策略签名和信任根：`Read-RealTrustedStoragePolicy`、`Read-ApprovalTrustRoot`、ACL 检查保留；
- 账本外部锚点：`Read-ApprovalLedgerAnchor`、`Read-ApprovalLedgerWitness`、witness 连续性保留；
- 账本消费：`Add-ApprovalReplayConsumption` 原子消费、跨进程互斥、跨 Worktree 固定共享路径保留；
- 运行目录上限：`StorageGuard.GuardRuntime.ps1` 中监控、失败关闭、终止和证据逻辑保留；
- 恢复原有 `$ErrorActionPreference = 'Continue'` 行为，修复 R05 monitoring read failure 清理路径因访问拒绝异常中断导致未写出 MONITORING_ERROR 的问题（与 FIX-06 原始行为一致，未降低 R05 断言）。

## 3. 受控测试入口设计

Fixture Host 位于 `tools/storage-governance/tests/fixture-host/`：

- 顶部统一标记 `TEST FIXTURE ONLY — NOT A PRODUCTION ENTRY`，banner `TEST_FIXTURE_ONLY_NOT_PRODUCTION`；
- 四个入口强制 `[Parameter(Mandatory)][switch]$ControlledFixture`；
- 仅使用 `Get-FixtureGovernanceContext` 构造 `ControlledFixture = $true` 的 Context；
- 路径约束：fixture policy、trust root、project root、runtime root 必须位于检测到的项目根内、G 盘、且 fixture trust root 不能与 policy 同文件；
- 永远不读取/写入 `CommonApplicationData\Stage36StorageGovernance` 下的真实外部策略/信任根/账本锚点；
- 不调用正式入口；正式入口也不引用 Fixture Host 或其 helper；
- 测试策略、测试信任根、测试证书和模拟用户授权均明确标记为 TEST FIXTURE / controlled fixture。

## 4. 真实认证与环境限制

- `sign-controlled-approval.ps1` 仍要求真实交互式会话与真实 Windows Hello/TPM 或硬件密钥用户验证 provider；当前环境不存在该 provider，签名入口保持 fail-closed。
- 未创建真实用户证书、真实信任根、真实账本或修改系统安全设置。
- `REAL_USER_AUTHENTICATION = NOT_RUN`；真实外部策略/信任根/账本 anchor 均未 provision；真实生产授权端到端为 NOT_RUN。

## 5. 验收结论边界

- 受控测试 PASS 只证明入口隔离、参数绑定、环境变量拒绝、静态调用链和 Fixture Host 逻辑在受控环境下成立；
- 不能等同于真实用户认证 PASS，也不能等同于真实生产环境安全验证 PASS；
- 独立审核仍需在真实 provision 环境中补充真实认证与真实外部锚点端到端验证。