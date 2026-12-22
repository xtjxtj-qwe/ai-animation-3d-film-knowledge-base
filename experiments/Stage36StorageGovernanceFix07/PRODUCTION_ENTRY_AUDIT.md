# FIX-07 正式入口审计（WP-04）

## 1. 审计方法

自动化脚本：`tools/storage-governance/tests/run-fix07-static-callchain-audit.ps1`

- 使用 PowerShell AST Parser 解析正式入口的 `ParamBlock`、`CommandAst`、dot-source、间接调用和环境变量读取；
- 结合文本搜索检查 `ControlledFixture`、fixture-host、fixture helper、路径覆盖标识；
- 清点 `tools/storage-governance/*.ps1` 所有公开根入口，检查未登记第二入口；
- 与 WP-03 的 41 项运行期参数绑定/攻击测试互相交叉验证（不是仅凭文本搜索下结论）；
- 证据：`evidence/static_callchain_audit/static_callchain_audit.json`。

审计结果：**55 / 55 checks PASS**。

## 2. 公开入口清单与参数审计

| 入口 | AST 解析 | 参数数量 | 禁止参数 | 直接读取 env | fixture 引用 | 结果 |
|---|---:|---:|---:|---:|---:|---|
| `run-guard.ps1` | OK | 24 | 0 | 0 | 0 | PASS |
| `run-remotion.ps1` | OK | 22 | 0 | 0 | 0 | PASS |
| `storage-preflight.ps1` | OK | 22 | 0 | 0 | 0 | PASS |
| `storage-postcheck.ps1` | OK | 6 | 0 | 0 | 0 | PASS |
| `sign-controlled-approval.ps1` | OK | 13 | 0 | 0 | 0 | PASS |
| `initialize-approval-ledger.ps1` | OK | 0 | 0 | 0 | 0 | PASS |

审计确认：

- 所有正式入口均无 `ControlledFixture`、`PolicyPath`、`TrustRootFile`、`ProjectRoot`、`RuntimeRoot`、`RemotionCliPath`、`ProjectDir`、`GuardScriptPath`、`ExtraWatchRoots`、`RemotionProject` 等参数；
- 所有正式入口均无直接 `$env:` / `GetEnvironmentVariable` 读取；环境变量拒绝逻辑集中在 `Get-ProductionGovernanceContext`；
- 所有正式入口均仅调用 `Get-ProductionGovernanceContext`，无 `Get-FixtureGovernanceContext`；
- 所有正式入口原始文本中 `ControlledFixture`、`fixture-host`、`FixtureContext`、`tests/` 等 token 命中数均为 0；
- `storage-preflight.ps1`、`storage-postcheck.ps1`、`sign-controlled-approval.ps1` 中只出现 `$ctx.DetectedProjectRoot` 属性；精确标识符检查 `\bProjectRoot\b` 为 0，不存在可覆盖的 ProjectRoot 参数。

## 3. 根入口清点（第二入口检查）

`tools/storage-governance/` 根目录 `.ps1` 文件：

- `initialize-approval-ledger.ps1`
- `run-guard.ps1`
- `run-remotion.ps1`
- `sign-controlled-approval.ps1`
- `storage-postcheck.ps1`
- `storage-preflight.ps1`

未登记公开根入口：**0**。`lib/` 下文件均为库/共享 runtime，不是公开根入口；`tests/fixture-host/` 下文件均为测试专用入口。

## 4. 路径覆盖与环境变量引用审计

- 正式入口中的 `PolicyPath` / `TrustRootFile` / `ProjectRoot` / `RuntimeRoot` / `RemotionCliPath` 引用数：**0**。
- 非测试代码中的相关引用共 89 处，全部归类于允许的库文件：
  - `lib/StorageGuard.Common.ps1`：`Get-ProductionGovernanceContext` 的显式拒绝逻辑与环境变量拒绝函数；
  - `lib/StorageGuard.Approval.ps1`：固定外部 anchor 路径解析与策略签名验证，不接受调用者覆盖外部根路径；
  - `lib/StorageGuard.GuardRuntime.ps1`：使用 `$ctx.PolicyPath` 等已构造 Context 字段；
  - `lib/StorageGuard.RemotionRuntime.ps1`：仅供 Fixture Host 的受保护字段，production context 强制拒绝 `RemotionCliPath` 覆盖、fixture guard 路径和非空 `GuardContextArgs`。
- `Get-ProductionGovernanceContext` 调用的关键安全函数已被静态图验证：
  - `Get-Stage36ForbiddenProductionPolicyEnvNames`
  - `Get-Stage36ForbiddenProductionFixtureEnvNames`
  - `Read-RealTrustedStoragePolicy`
  - 外部策略验证路径引用 `Read-ApprovalTrustRoot`
  - `Resolve-OperationBudget`、`Add-ApprovalReplayConsumption`、`Read-ApprovalReplayLedgerState`、`Initialize-ApprovalReplayLedger`
  - 监控函数 `Measure-TreeStrict`、`Get-ExternalSnapshot` 存在。

## 5. 运行期参数绑定验证

WP-03 通过独立子进程实际调用正式入口：

- 直接传入 `-ControlledFixture`、大小写变体、缩写、`-ControlledFixture:$true`、普通 Arguments 数组内嵌测试开关、RemotionArgs 内嵌 `--ControlledFixture`：全部在参数绑定或生产上下文阶段拒绝（exit 1/5/30），`child_started=false`；
- 环境变量攻击：`STAGE36_STORAGE_POLICY_PATH`、`STAGE36_POLICY_PATH`、`STORAGE_POLICY_PATH`、`STAGE36_POLICY_OVERRIDE`、`STAGE36_CONTROLLED_FIXTURE`、`STAGE36_TEST_MODE`、`STAGE36_FIXTURE_MODE`、新 `STAGE36_CUSTOM_FIXTURE_POLICY`、大小写变体及继承场景全部拒绝；
- 路径替换：`PolicyPath`、`TrustRootFile`、`ProjectRoot`、`RuntimeRoot`、`RemotionCliPath`、`ProjectDir`、fixture 目录作为 WorkingDirectory、项目内伪造 policy/sig、伪造外部 policy/sig：全部拒绝；
- 组合攻击：`ControlledFixture + PolicyPath/TrustRootFile/ProjectRoot/RuntimeRoot/RemotionCliPath`、env + 测试路径、参数替换 + env、多路径联合替换、正式入口引 fixture helper、fixture entry 指向真实外部路径：全部拒绝。

所有 41 项详见 `ATTACK_TEST_MATRIX.md` 与 `evidence/production_entry_attack_tests/production_entry_attack_results.json`。

## 6. 残余边界

- 当前环境未 provision 真实外部签名策略/机器保护信任根，因此部分攻击在 `Get-ProductionGovernanceContext` 的固定策略读取阶段 fail-closed；该现象符合“未配置即拒绝”的安全要求，但不能替代真实 provision 环境下的生产正向路径验证。
- 共享 runtime 库不是公开入口；如果攻击者能在同一 Windows 账户下直接构造一个伪造的 `GovernanceContext` 对象调用内部库，仍属于“同账户 Agent 可执行任意代码”的既有宿主边界，需要依靠 OS 用户隔离/真实外部锚点 ACL 与独立审核环境约束，不能宣称已由 PowerShell 参数绑定单独解决。