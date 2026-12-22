# Stage36 Storage Governance FIX-07

- Task: `TASK-STAGE36-STORAGE-GOVERNANCE-FIX-07`
- Repository: `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- Baseline branch: `audit/stage36-storage-governance-fix-06`
- Baseline SHA: `af2365290611183d6154b302a5792605676ff672`
- Task branch: `audit/stage36-storage-governance-fix-07`
- Status: **PENDING_CHATGPT_INDEPENDENT_REVIEW**
- No archive, no Stage36 Wave1 start, no dependency reinstall, no formal Remotion render/still.

## 目标与完成内容

FIX-07 修复 FIX-06 独立审核发现的关键缺陷：正式入口公开接受 `-ControlledFixture`，可主动切换到受控测试路径并绕过真实外部策略信任验证。

本任务完成了：

1. `run-guard.ps1`、`run-remotion.ps1`、`storage-preflight.ps1`、`storage-postcheck.ps1`、`sign-controlled-approval.ps1`、`initialize-approval-ledger.ps1` 全部改为生产专用入口，不再声明 `ControlledFixture` 或任何策略/信任根/项目根/运行时根/Remotion CLI 路径覆盖参数。
2. 正式入口固定调用 `Get-ProductionGovernanceContext`，强制拒绝策略/fixture 环境变量覆盖和所有直接覆盖参数。
3. 抽取共享 runtime：
   - `tools/storage-governance/lib/StorageGuard.GuardRuntime.ps1`
   - `tools/storage-governance/lib/StorageGuard.RemotionRuntime.ps1`
4. 新建独立测试专用 Fixture Host：
   - `tools/storage-governance/tests/fixture-host/StorageGuard.FixtureContext.ps1`
   - `run-guard-fixture.ps1`
   - `run-remotion-fixture.ps1`
   - `storage-preflight-fixture.ps1`
   - `storage-postcheck-fixture.ps1`
5. 新增自动化验证：
   - `tools/storage-governance/tests/run-fix07-production-entry-attack-tests.ps1`：41 项正式入口攻击矩阵测试。
   - `tools/storage-governance/tests/run-fix07-static-callchain-audit.ps1`：55 项 AST 静态调用链/参数绑定/第二入口审计。
   - `tools/storage-governance/tests/build-fix07-evidence-manifest.ps1`：Manifest 构建与逐项核验。
6. 原有 200 项回归全部重跑通过，未降低测试标准，未删除原有负向测试。

## 测试结果汇总

| 类别 | 套件 | 结果 |
|---|---|---:|
| 原有回归 | FIX-04 Approval | 26 / 26 PASS |
| 原有回归 | FIX-05 Trust Root | 10 / 10 PASS |
| 原有回归 | FIX-05 Shared Ledger | 15 / 15 PASS |
| 原有回归 | FIX-05 Run Directory Limit | 8 / 8 PASS |
| 原有回归 | FIX-03 Budget Negative | 64 / 64 PASS |
| 原有回归 | Governance | 40 / 40 PASS |
| 原有回归 | FIX-06 User Auth | 11 / 11 PASS |
| 原有回归 | FIX-06 Policy Anchor | 17 / 17 PASS |
| 原有回归 | FIX-06 Ledger Anchor | 9 / 9 PASS |
| 原有回归小计 | 9 套 | **200 / 200 PASS** |
| 新增测试 | WP-03 Production Entry Attack Matrix | **41 / 41 PASS** |
| 新增静态审计 | WP-04 Static Call-Chain Audit | **55 / 55 PASS** |

所有受控测试均标记为 `CONTROLLED_*`，不代表真实用户认证或真实生产环境信任根/账本已配置。

## NOT_RUN 清单

- `REAL_USER_AUTHENTICATION = NOT_RUN`
- `REAL_EXTERNAL_TRUST_ROOT_PROVISIONING = NOT_RUN`
- `REAL_EXTERNAL_SIGNED_POLICY_ANCHOR = NOT_RUN`
- `REAL_LEDGER_ANCHOR_PROVISIONING = NOT_RUN`
- `REAL_USER_AUTH_LEDGER_INIT = NOT_RUN`
- `REAL_PRODUCTION_SIGN_APPROVAL_E2E = NOT_RUN`
- `REAL_REMOTION_RENDER_STILL_RT = NOT_RUN`（按要求不执行正式 Remotion render/still）

## 交付文档

- `FIX07_SECURITY_DESIGN.md` — 生产入口/测试入口隔离设计与 FIX-06 机制保留说明
- `PRODUCTION_ENTRY_AUDIT.md` — 正式入口参数与静态调用链审计结果
- `FIXTURE_ENTRY_ISOLATION.md` — Fixture Host 隔离边界与依赖关系
- `ATTACK_TEST_MATRIX.md` — WP-03 41 项攻击矩阵及 `child_started=false` 证据
- `CALL_GRAPH.md` — 正式入口与测试入口调用图
- `REGRESSION_TEST_REPORT.md` — 原有 200 项回归、新增测试与调整说明
- `HISTORICAL_PROTECTION_REPORT.md` — 远程 refs、GAPS、package 文件与历史保护验证
- `STORAGE_CAPACITY_REPORT.md` — G 盘项目根容量预检/结束快照与写入合规
- `EVIDENCE_MANIFEST.json` — 相对路径、字节数、SHA256 清单（排除自身）

## 明确的安全限制

1. 真实用户认证尚未配置：`sign-controlled-approval.ps1` 在真实交互式身份提供程序不可用时 fail-closed；受控测试只证明交互边界、绑定与拒绝逻辑，不证明真实用户身份。
2. 真实外部签名策略、机器保护信任根、外部账本锚点均未 provision；正式入口在当前环境按预期 fail-closed（`trusted_external_storage_policy_unavailable_fail_closed`），真实生产授权闭环仍为 `NOT_RUN`。
3. 共享 runtime 库内部仍有仅供 Fixture Host 使用的受保护字段（如 `GuardScriptPath`、`GuardContextArgs`、`RemotionCliPath`），正式入口不暴露且 runtime 对 production context 强制拒绝 fixture guard / 非空 guard args / RemotionCliPath 覆盖；该边界已在静态审计和攻击测试中记录。
4. Agent 与用户共用 Windows 账户时，文件 ACL/DPAPI/CurrentUser 证书不能单独证明用户本人操作；必须依赖真实 Windows Hello/TPM 或硬件密钥交互提供程序，当前未验证。

本任务完成后停止，等待 ChatGPT 独立审核。