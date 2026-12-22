# Stage36 Storage Governance FIX-06 — 用户授权链、策略信任根与共享账本防重置

- 任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-06`
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 基线分支：`audit/stage36-storage-governance-fix-05`
- 基线 SHA：`21e813652308f143c2679087b0946b1b55a5fbda`（开工前已用远程 `refs/heads/audit/stage36-storage-governance-fix-05` 核验一致）
- 任务分支：`audit/stage36-storage-governance-fix-06`
- 工作树：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-06`（仅位于 G 盘项目根目录内）
- 当前阶段：**待 ChatGPT 独立审核**。未归档 FIX-06，未创建或启动 Stage36 正式开发分支 / Wave1。

## 1. 结论摘要

本次修复针对 FIX-05 独立审核指出的三个信任边界问题：

1. **WP-01 用户授权签名**：新增交互会话边界与“用户身份认证 / 用户操作授权”分离设计；`sign-controlled-approval.ps1` 删除 `PolicyPath` 与任何自动确认入口，先检查真实交互会话和控制台状态，再检查真实用户认证提供程序。当前环境没有已集成、已配置的 Windows Hello / TPM / 硬件密钥保护 UI provider，因此**真实签名 fail-closed，`REAL_USER_AUTHENTICATION = NOT_RUN`**。没有把受控测试证书或模拟确认当成真实用户身份。
2. **WP-02 策略外部可信完整性**：真实上下文只允许使用项目外固定路径的外部签名策略和外部公钥信任根；任何 `PolicyPath`、环境变量或项目内策略替换都 fail-closed。策略原始字节 SHA-256 与签名同时验证，覆盖全部策略字段；任一字节约变化均拒绝。外部锚点当前未由用户/管理员 provision，因此真实上下文在锚点缺失时 fail-closed。
3. **WP-03 共享审批账本防静默重置**：账本 `ledger_id` / `journal_genesis_hash` 绑定到外部签名的初始化锚点，消费日志同步追加到外部 witness。删除账本、删除消费记录、替换 `ledger_id`、回滚旧账本、改环境/CLI 指向其他路径、损坏账本等均拒绝或 fail-closed；真实初始化和重置要求可信用户授权，普通运行入口不执行初始化。

**重要边界**：当前环境未配置真实用户认证 provider 和真实 ProgramData 外部锚点。因此 200 项自动化测试 PASS 仅代表受控夹具和回归逻辑通过，不代表真实用户认证或真实机器级外部信任根已经完成生产闭环。

## 2. 测试汇总

| 测试套件 | 预期数量 | 实际结果 | 证据目录（相对本目录） |
|---|---:|---|---|
| FIX-04 审批协议回归 | 26 | **26 PASS / 0 FAIL** | `evidence/approval_tests/` |
| FIX-05 外部公钥信任根回归 | 10 | **10 PASS / 0 FAIL** | `evidence/trust_root_tests/` |
| FIX-05 跨 Worktree 共享账本回归 | 15 | **15 PASS / 0 FAIL** | `evidence/shared_replay_ledger_tests/` |
| FIX-05 运行目录容量回归 | 8 | **8 PASS / 0 FAIL** | `evidence/run_directory_limit_tests/` |
| FIX-03 预算负向矩阵 | 64 | **64 PASS / 0 FAIL** | `evidence/budget_tests/` |
| 治理回归 | 40 | **40 PASS / 0 FAIL** | `evidence/governance_tests/` |
| WP-01 用户交互授权负向/受控夹具 | 11 | **11 PASS / 0 FAIL** | `evidence/user_auth_tests/` |
| WP-02 策略完整性负向/受控夹具 | 17 | **17 PASS / 0 FAIL** | `evidence/policy_anchor_tests/` |
| WP-03 账本攻击序列 A–H | 9 | **9 PASS / 0 FAIL** | `evidence/ledger_anchor_tests/` |
| **合计** | **200** | **200 PASS / 0 FAIL / 0 NOT_RUN(test)** | `evidence/` |

状态口径：

- **PASS**：受控夹具或历史回归逻辑在当前 G 盘环境中真实执行并通过。
- **FAIL**：0。
- **NOT_RUN**：`REAL_USER_AUTHENTICATION`（Windows Hello / TPM / 硬件密钥真实用户确认）、真实 ProgramData 外部信任根 provision、真实外部签名策略 provision、真实外部账本锚点 provision、真实账号 ACL 全链路验证、真实用户授权首次初始化账本、真实生产签名→审批消费闭环。
- **NOT_APPLICABLE**：正式 Remotion render/still、Stage36 Wave1、依赖重装 / `npm ci`、在 C/D/E/F 写入项目测试文件（任务明确禁止；仅允许只读扫描）。

详细矩阵与测试适配说明见 [`SECURITY_REGRESSION_REPORT.md`](SECURITY_REGRESSION_REPORT.md)。

## 3. 交付文件

### 设计与威胁模型

- [`USER_AUTHENTICATION_AND_APPROVAL_DESIGN.md`](USER_AUTHENTICATION_AND_APPROVAL_DESIGN.md)
- [`POLICY_TRUST_ANCHOR_DESIGN.md`](POLICY_TRUST_ANCHOR_DESIGN.md)
- [`REPLAY_LEDGER_ANCHOR_DESIGN.md`](REPLAY_LEDGER_ANCHOR_DESIGN.md)
- [`THREAT_MODEL_AND_ATTACK_SURFACE.md`](THREAT_MODEL_AND_ATTACK_SURFACE.md)

### 验证与治理报告

- [`SECURITY_REGRESSION_REPORT.md`](SECURITY_REGRESSION_REPORT.md)
- [`HISTORICAL_PROTECTION_REPORT.md`](HISTORICAL_PROTECTION_REPORT.md)
- [`STORAGE_CAPACITY_REPORT.md`](STORAGE_CAPACITY_REPORT.md)
- [`EVIDENCE_MANIFEST.json`](EVIDENCE_MANIFEST.json)

### 关键源码变更（分支内）

新增：

- `tools/storage-governance/lib/StorageGuard.UserApproval.ps1` — 用户交互会话边界、挑战哈希绑定、确认绑定校验、真实认证 provider 评估。
- `tools/storage-governance/tests/run-fix06-user-auth-tests.ps1` — WP-01 负向测试与受控绑定夹具测试。
- `tools/storage-governance/tests/run-fix06-policy-anchor-tests.ps1` — WP-02 策略完整性测试。
- `tools/storage-governance/tests/run-fix06-ledger-anchor-tests.ps1` — WP-03 攻击序列 A–H 测试。

修改：

- `tools/storage-governance/lib/StorageGuard.Common.ps1`
- `tools/storage-governance/lib/StorageGuard.Approval.ps1`
- `tools/storage-governance/sign-controlled-approval.ps1`
- `tools/storage-governance/initialize-approval-ledger.ps1`
- `tools/storage-governance/tests/fix05-test-helpers.ps1`
- `tools/storage-governance/tests/run-fix03-budget-tests.ps1`
- `tools/storage-governance/tests/run-fix04-approval-tests.ps1`
- `tools/storage-governance/tests/run-fix05-run-directory-limit-tests.ps1`
- `tools/storage-governance/tests/run-fix05-shared-ledger-tests.ps1`
- `tools/storage-governance/tests/run-fix05-trust-root-tests.ps1`
- `tools/storage-governance/tests/run-governance-tests.ps1`

未改动：`storage-policy.json`、`GAPS.md`、`package.json`、`package-lock.json`、`run-remotion.ps1`、`storage-preflight.ps1`、`storage-postcheck.ps1`、`StorageGuard.Budget.ps1`、`StorageGuard.Monitoring.ps1`；未修改 main、Stage24/25/35 归档分支、FIX-01～FIX-05 历史提交。

## 4. 复现命令（仅 G 盘写入）

所有脚本均在 FIX-06 Worktree 内运行，证据写入本目录 `evidence/<name>`；`-ControlledFixture` 测试目录位于 Worktree `.tasktmp`，结束后由测试脚本清理。示例：

```powershell
$wt = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-06'
$ev = "$wt\experiments\Stage36StorageGovernanceFix06\evidence"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix06-user-auth-tests.ps1" -EvidenceDir "$ev\user_auth_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix06-policy-anchor-tests.ps1" -EvidenceDir "$ev\policy_anchor_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix06-ledger-anchor-tests.ps1" -EvidenceDir "$ev\ledger_anchor_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix04-approval-tests.ps1" -EvidenceDir "$ev\approval_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix05-trust-root-tests.ps1" -EvidenceDir "$ev\trust_root_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix05-shared-ledger-tests.ps1" -EvidenceDir "$ev\shared_replay_ledger_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix05-run-directory-limit-tests.ps1" -EvidenceDir "$ev\run_directory_limit_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-fix03-budget-tests.ps1" -EvidenceDir "$ev\budget_tests"
pwsh -NoProfile -File "$wt\tools\storage-governance\tests\run-governance-tests.ps1" -EvidenceDir "$ev\governance_tests" -ExistingRealRemotionRunDirectory 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-03\experiments\Stage36StorageGovernanceFix03\evidence\tests\runs\remotion-compositions-fix03-real-01'
```

说明：`run-governance-tests.ps1` 的 T10 仅核验 FIX-03/FIX-05 已归档留下的真实 Remotion compositions 证据副本（只读读取并复制证据），**没有在 FIX-06 执行任何 Remotion render/still**。测试 harness 为适配 FIX-06 的信任根约束，将部分原“真实上下文”逻辑回归改为 G 盘受控策略夹具；详见回归报告。

## 5. 仍需独立审核 / 未解决边界

1. `REAL_USER_AUTHENTICATION = NOT_RUN`：当前未集成真正的 Windows Hello / TPM 保护 UI 或硬件密钥手势 provider；不要将 U01–U11 的受控 PASS 理解为真实用户认证 PASS。
2. 真实外部信任锚（`C:\ProgramData\Stage36StorageGovernance\` 下的公钥信任根、外部签名策略、账本锚点/witness）尚未 provision；当前真实运行入口按设计 fail-closed。需要用户/管理员在独立提权会话中 provision，并由独立审核验证 ACL/owner。
3. 账本删除攻击已被检测并阻止重放，但同账号 Agent 仍可删除项目内账本造成可用性拒绝服务（DoS）；当前设计是 fail-closed 而不是防止删除本身。
4. OS 管理员 / 内核级恶意行为者可修改 ProgramData 外部锚点或进程内存；本任务边界是防普通 Agent 静默改规则、伪造授权、重置账本，不是防管理员。
5. 真实生产策略和用户密钥的具体 provision 操作手册需与外部审核确认后再执行；FIX-06 未创建任何真实外部锚点或测试证书。