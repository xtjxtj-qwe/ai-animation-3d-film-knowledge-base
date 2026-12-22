# FIX-07 回归与新增测试报告

## 1. 执行环境与总览

- Worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-07`
- 分支：`audit/stage36-storage-governance-fix-07`
- 基线：`audit/stage36-storage-governance-fix-06` @ `af2365290611183d6154b302a5792605676ff672`
- 未执行 `npm ci`/依赖重装，未执行正式 Remotion render/still，未启动 Stage36 Wave1。

| 统计类别 | 数量 |
|---|---:|
| 原有回归 | 200 / 200 PASS |
| 新增 WP-03 攻击矩阵 | 41 / 41 PASS |
| 新增 WP-04 静态调用链审计 | 55 / 55 PASS |
| 合计自动化检查 | **296 / 296 PASS** |
| FAIL | 0 |
| NOT_RUN（受控自动化） | 0 |
| NOT_APPLICABLE（受控自动化） | 0 |

> 上表的 PASS 仅代表受控环境下的自动化检查 PASS。真实用户认证/真实外部锚点/真实生产闭环仍为 NOT_RUN，见第 4 节。

## 2. 原有 200 项回归结果

| 套件 | 脚本 | 证据（相对交付目录） | 结果 |
|---|---|---|---:|
| FIX-04 Approval | `run-fix04-approval-tests.ps1` | `evidence/approval_tests/approval_tests_results.json` | 26 / 26 PASS (exit 0) |
| FIX-05 Trust Root | `run-fix05-trust-root-tests.ps1` | `evidence/trust_root_tests/trust_root_tests_results.json` | 10 / 10 PASS (exit 0) |
| FIX-05 Shared Ledger | `run-fix05-shared-ledger-tests.ps1` | `evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json` | 15 / 15 PASS (exit 0) |
| FIX-05 Run Directory Limit | `run-fix05-run-directory-limit-tests.ps1` | `evidence/run_directory_limit_tests/run_directory_limit_tests_results.json` | 8 / 8 PASS (exit 0) |
| FIX-03 Budget Negative | `run-fix03-budget-tests.ps1` | `evidence/budget_negative_tests/budget_negative_tests_results.json` | 64 / 64 PASS (exit 0) |
| Governance | `run-governance-tests.ps1` | `evidence/governance_tests/governance_tests_results.json` | 40 / 40 PASS (exit 0) |
| FIX-06 User Auth | `run-fix06-user-auth-tests.ps1` | `evidence/user_auth_tests/user_auth_tests_results.json` | 11 / 11 PASS (exit 0) |
| FIX-06 Policy Anchor | `run-fix06-policy-anchor-tests.ps1` | `evidence/policy_anchor_tests/policy_anchor_tests_results.json` | 17 / 17 PASS (exit 0) |
| FIX-06 Ledger Anchor | `run-fix06-ledger-anchor-tests.ps1` | `evidence/ledger_anchor_tests/ledger_anchor_tests_results.json` | 9 / 9 PASS (exit 0) |
| **合计** | 9 套 | — | **200 / 200 PASS** |

治理测试使用既有真实 Remotion run 证据：
`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-03\experiments\Stage36StorageGovernanceFix03\evidence\tests\runs\remotion-compositions-fix03-real-01`
未重新运行正式 Remotion。

## 3. 新增测试结果

### 3.1 WP-03 正式入口攻击矩阵

- 脚本：`tools/storage-governance/tests/run-fix07-production-entry-attack-tests.ps1`
- 结果：**41 / 41 PASS**，FAIL=0，NOT_RUN=0，NOT_APPLICABLE=0。
- 类别：A 直接开关 11、B 环境变量 9、C 路径替换 10、D 组合攻击 11。
- 证据：`evidence/production_entry_attack_tests/production_entry_attack_results.json` 及 41 个 `cases/*.json`；完整矩阵见 `ATTACK_TEST_MATRIX.md`。
- 每个用例均记录唯一 marker、stub child、`marker_exists_before=false`、`marker_exists_after=false`、`child_started=false`、退出码和拒绝原因。

### 3.2 WP-04 静态调用链审计

- 脚本：`tools/storage-governance/tests/run-fix07-static-callchain-audit.ps1`
- 结果：**55 / 55 PASS**，FAIL=0。
- 内容：6 个正式入口 AST 参数/命令/dot-source/间接调用/env 读取检查（每个入口 6 项，共 36 项）、fixture helper 引用扫描、未登记第二入口、4 个 Fixture Host 入口的开关/上下文分离（12 项）、`ControlledFixture=$true` 构造点、路径覆盖引用分类、Common env 拒绝检查、安全链函数边检查。
- 证据：`evidence/static_callchain_audit/static_callchain_audit.json`。

## 4. NOT_RUN / NOT_APPLICABLE 清单

| 项目 | 状态 | 说明 |
|---|---|---|
| `REAL_USER_AUTHENTICATION` | NOT_RUN | 当前环境无真实交互式 Windows Hello/TPM 或硬件密钥 provider |
| `REAL_EXTERNAL_TRUST_ROOT_PROVISIONING` | NOT_RUN | 未创建/配置真实外部信任根 |
| `REAL_EXTERNAL_SIGNED_POLICY_ANCHOR` | NOT_RUN | 未 provision 真实机器保护外部签名策略 |
| `REAL_LEDGER_ANCHOR_PROVISIONING` | NOT_RUN | 未创建真实账本外部身份锚 |
| `REAL_USER_AUTH_LEDGER_INIT` | NOT_RUN | 真实用户授权初始化账本未执行 |
| `REAL_PRODUCTION_SIGN_APPROVAL_E2E` | NOT_RUN | 真实用户签名 + 真实生产审批端到端未执行 |
| `REAL_REMOTION_RENDER_STILL_RT` | NOT_RUN | 按要求禁止正式 Remotion render/still |
| 受控自动化 NOT_APPLICABLE | 0 | 无跳过/标记 N/A 的自动化项 |

受控测试证书/签名/授权只证明测试夹具和拒绝路径工作正常，不证明真实用户身份认证已完成。

## 5. 测试迁移与调整说明（不削弱测试意图）

1. **Fixture Host 迁移**：原 FIX-05/06 测试中通过 `Get-GovernanceContext -ControlledFixture` 或正式入口 `-ControlledFixture` 的调用，全部迁移到 `tests/fixture-host/` 对应入口与 `Get-FixtureGovernanceContext`；原断言、负向场景和数量保持不变（26/10/15/8/64/40/11/17/9 全部保持原数量）。
2. **FIX-05 Trust Root T06**：正式 `run-guard.ps1` 已无 `-TrustRootFile` 参数，测试预期由“context 层拒绝 exit5”前移到“PowerShell 参数绑定拒绝 exit1，stderr 含 TrustRootFile，marker 不存在”；负向边界更强（脚本主体/子进程均未启动）。
3. **FIX-06 Policy Anchor P10**：正式入口已无 `PolicyPath` 参数，断言调整为 exit != 0、无 marker、输出含 PolicyPath 或旧错误串；拒绝层从 context 前移到参数绑定，安全边界未削弱。
4. **Governance T39 历史保护测试**：原 FIX-05 写的 `baseSha=fix-04` 与只允许 FIX-05 目录的路径白名单不适用于 FIX-07 分支；调整为 `baseSha=af236...`（FIX-06 基线），并新增保护 `fix-05`/`fix-06` refs，允许目录改为 `tools/storage-governance/` 与 `experiments/Stage36StorageGovernanceFix07/`。保护 refs、GAPS blob、package blob、worktree 在 G 项目根内和容量检查全部保留。
5. **FIX-05 Run Directory Limit R05 修复**：抽取共享 runtime 时曾把 `$ErrorActionPreference` 设为 `Stop`，导致 R05 在清理受 ACL deny 的 `cache\.redirected-marker` 时抛异常、未输出 MONITORING_ERROR；恢复为与 FIX-06 原始 `run-guard.ps1` 一致的 `Continue` 后 R05 通过（exit 22，`status=MONITORING_ERROR`，`child_started=true` 但在监控失败后进程树被终止）。测试断言未降低。
6. **证据体积控制**：所有测试证据写入 FIX-07交付目录，未覆盖 FIX-05/FIX-06 历史证据。

## 6. 回归结论

- 原有 200 项回归全部通过；
- WP-03/WP-04 新增 96 项检查全部通过；
- FIX-06 认证逻辑、外部策略/信任根验证、账本外部锚点、witness 连续性、原子消费/跨 Worktree 共享、防重放和运行目录容量限制未见回退；
- 仍需 ChatGPT 独立审核，且真实认证/真实锚点环境保持 NOT_RUN。