# WP-04 安全回归报告

- 运行日期：2026-12-22（Asia/Shanghai；UTC 2026-12-22）
- 工作树：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-06`
- 环境：Windows / PowerShell 7.6.4；Bash 不可用；未重装依赖、未执行 `npm ci`、未执行正式 Remotion render/still。
- 所有测试临时目录均位于 G 盘 Worktree `.tasktmp` 下并由测试脚本清理；测试证据写入本目录 `evidence/`，未向 C/D/E/F 写入项目文件。

## 1. 汇总结果

| 套件 | 要求数量 | 实际运行 | PASS | FAIL | NOT_RUN | NOT_APPLICABLE | 证据文件（相对本目录） |
|---|---:|---:|---:|---:|---:|---:|---|
| FIX-04 审批协议 | 26 | 26 | **26** | 0 | 0 | 0 | `evidence/approval_tests/approval_tests_results.json` |
| FIX-05 外部公钥信任根 | 10 | 10 | **10** | 0 | 0 | 0 | `evidence/trust_root_tests/trust_root_tests_results.json` |
| FIX-05 共享账本 | 15 | 15 | **15** | 0 | 0 | 0 | `evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json` |
| FIX-05 运行目录容量 | 8 | 8 | **8** | 0 | 0 | 0 | `evidence/run_directory_limit_tests/run_directory_limit_tests_results.json` |
| FIX-03 预算负向 | 64 | 64 | **64** | 0 | 0 | 0 | `evidence/budget_tests/budget_negative_tests_results.json` |
| 治理回归 | 40 | 40 | **40** | 0 | 0 | 0 | `evidence/governance_tests/governance_tests_results.json` |
| WP-01 用户授权 | 11 | 11 | **11** | 0 | 0 | 0 | `evidence/user_auth_tests/user_auth_tests_results.json` |
| WP-02 策略完整性 | 17 | 17 | **17** | 0 | 0 | 0 | `evidence/policy_anchor_tests/policy_anchor_tests_results.json` |
| WP-03 账本攻击序列 A–H | 9 | 9 | **9** | 0 | 0 | 0 | `evidence/ledger_anchor_tests/ledger_anchor_tests_results.json` |
| **合计** | **200** | **200** | **200** | **0** | **0** | **0** | 见 `EVIDENCE_MANIFEST.json` |

> **口径声明**：表中的 PASS 指受控夹具/逻辑回归在当前环境真实执行通过。`REAL_USER_AUTHENTICATION`、真实外部策略/信任根/账本锚点 provisioning、真实 ACL 正向验证、真实用户授权首次初始化、真实生产签名→审批消费闭环均为 **NOT_RUN**，未计入 PASS。测试中的受控证书和模拟确认仅证明夹具逻辑与拒绝路径有效，不证明真实用户身份认证已经完成。

## 2. 各套件详情

### 2.1 FIX-04 审批协议（26/26 PASS）

- 结果文件：`evidence/approval_tests/approval_tests_results.json`
- 覆盖 RSA/ECDSA 签名审批、操作/命令/参数/预算/有效期/nonce/身份绑定、旧未签名协议拒绝、篡改与硬上限覆盖拒绝等。
- FIX-06 适配：fixture context 增加外部信任根文件路径与 `UserAuthorization` 受控夹具签名，确保测试只使用 G 盘临时测试密钥与临时账本；未放宽断言。

### 2.2 FIX-05 外部公钥信任根（10/10 PASS）

- 结果文件：`evidence/trust_root_tests/trust_root_tests_results.json`
- 覆盖外部信任根缺失、格式错误、不可信 key、状态/算法/指纹不匹配、PolicyPath/TrustRootFile 覆盖拒绝等。
- FIX-06 适配：T06 不再通过 `PolicyPath` 绕过真实上下文；T07a 直接构造最小 context 检查信任根读取函数；T07b 适配 FIX-06 真实上下文固定外部策略失败语义：缺少外部签名策略/信任锚时返回 `trusted_external_storage_policy_unavailable_fail_closed`（退出码 5，`child_started=false`）。未放宽安全目标，改用更严格 fail-closed 断言。

### 2.3 FIX-05 共享账本（15/15 PASS）

- 结果文件：`evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json`
- 覆盖跨 Worktree 共享账本路径、原子消费、重复 approval_id 拒绝、nonce 绑定、并发互斥、账本缺失/损坏处理等。
- FIX-06 适配：fixture 初始化增加受控 `UserAuthorization`；L10 使用受控 fixture 上下文读取固定共享账本路径（真实上下文仍固定 ProgramData 外部策略/锚点）；新增外部锚点/witness 后回归仍全部通过。

### 2.4 FIX-05 运行目录容量（8/8 PASS）

- 结果文件：`evidence/run_directory_limit_tests/run_directory_limit_tests_results.json`
- 覆盖运行目录字节上限、超限阻断、子进程未启动、账本 fixture 初始化兼容性等。
- FIX-06 适配：fixture 初始化增加受控 `UserAuthorization`。

### 2.5 FIX-03 预算负向（64/64 PASS）

- 结果文件：`evidence/budget_tests/budget_negative_tests_results.json`
- 覆盖预启动/运行中容量预算、硬上限、G 盘余量、warning/high-occupancy、未知操作/预算模板、预算 projection 等负向场景。
- FIX-06 适配：
  1. `New-ApprovalBudgetFixture` 的账本初始化附带受控 `UserAuthorization`。
  2. 测试脚本本地 `Get-Prop` 增加对 `IDictionary` 的支持，以正确读取受控 `UserAuthorization` 有序字典（此前本地 `Get-Prop` 仅支持 `PSObject`，导致夹具初始化误判授权字段缺失）。
  3. `N21l_real_root_compositions_without_approval_blocked` 在未 provision 外部签名策略/信任根时，真实 G 根 preflight 按 FIX-06 设计先返回 `INVALID_CONFIGURATION`（退出码 5，未启动子进程）；测试按实际安全的 fail-closed 行为断言。若未来真实外部策略已 provision，该测试仍保留原有的 warning/hard-limit 拒绝断言分支。

### 2.6 治理回归（40/40 PASS）

- 结果文件：`evidence/governance_tests/governance_tests_results.json`
- 运行参数：`-ExistingRealRemotionRunDirectory` 指向 FIX-03 已归档的真实 Remotion compositions 证据目录（只读复制其证据），**FIX-06 未执行任何新的 Remotion render/still**。
- 覆盖环境变量重定向、外部写入监控、预检、postcheck、预算模板、FIX-05 审批、运行目录峰值/硬限终止、PowerShell/Blender 入口、历史保护等。
- FIX-06 适配（因为真实上下文现在必须先通过外部签名策略/信任根，而当前环境未 provision 真实锚点）：
  1. 测试脚本本地 `Get-Prop` 支持 `IDictionary`（修复受控 `UserAuthorization` 读取与部分有序字典结果读取）。
  2. 新增 G 盘受控策略夹具文件 `governance-policy-fixture.json`（复制当前策略内容供逻辑回归）和 `governance-policy-real-monitor-fixture.json`（仅将 `external_guard.controlled_fixture_include_non_g_drives` 设为 `true`，用于真实工具入口的只读非 G 盘监控回归）。
  3. T01/T02/T06/T07/T19/T33 等原先直接以真实上下文运行的逻辑回归改为显式受控夹具上下文（`-ControlledFixture -PolicyPath ... -ProjectRoot $MainRoot -RuntimeRoot ...`）；T01 分类改为 `CONTROLLED_FIXTURE_REAL_G_ROOT_PREFLIGHT`，T38 分类改为 `CONTROLLED_FIXTURE_REAL_TOOLS_MONITORING_CONTEXT`。
  4. T18/T21 的可读策略 payload 检查使用只读 inspection context：从项目策略副本构造上下文，仅将 `ControlledFixture` 设为 `false` 以验证动态非 G 盘只读覆盖逻辑；不从该上下文启动子进程，也不写非 G 盘。
  5. T10 复用 FIX-03 已归档的真实 Remotion compositions 证据（stdout 包含真实 compositions 列表、无禁止缓存、外部写入为零）；这不是 FIX-06 新渲染。
  6. T33 使用 G 盘策略夹具 + 真实 G 根路径/大小进行只读 preflight 投影测试，避免依赖未 provision 的真实外部策略。
  7. T38 使用真实 `pwsh`/Blender 可执行文件与 G 盘策略夹具（开启非 G 盘只读监控）通过统一 guard 验证。
- 说明：上述改动仅影响测试夹具/回归执行方式，真实运行入口仍强制使用外部签名策略和外部信任根，且 P08–P16 / T07b 等测试证明了缺失或覆盖时 fail-closed。

### 2.7 WP-01 用户交互授权（11/11 PASS）

证据：`evidence/user_auth_tests/user_auth_tests_results.json`。所有负向用例 `child_started=false`，不生成有效签名。覆盖：非交互/重定向 stdio 拒绝、`AutoConfirm` 参数拒绝、环境变量自动确认拒绝、用户取消、操作不一致、命令哈希替换、参数哈希替换、容量预算替换、PIN/硬件失败、真实 provider 不可用 + `REAL_USER_AUTHENTICATION=NOT_RUN`、受控夹具绑定正向（仅证明夹具逻辑）。

### 2.8 WP-02 策略完整性（17/17 PASS）

证据：`evidence/policy_anchor_tests/policy_anchor_tests_results.json`。所有负向用例 `child_started=false`。覆盖：受控夹具正向、`allowed_drive`/硬上限/预算模板/允许操作/runtime 路径/任意字节变化/替换策略文件/P08 PolicyPath/环境变量覆盖/真实 guard 覆盖无子进程/签名缺失/签名损坏/不可信 key/外部信任锚不可用/策略缺失/真实外部锚点缺失时 fail-closed 且未在 C 盘创建。

### 2.9 WP-03 账本攻击序列（9/9 PASS）

证据：`evidence/ledger_anchor_tests/ledger_anchor_tests_results.json`。覆盖 A–H 与 F2 生产初始化并发 fail-closed；每项均记录授权拒绝、`child_started=false`、旧审批未重放、未生成新的合法空账本。详见 `REPLAY_LEDGER_ANCHOR_DESIGN.md`。

## 3. 重新执行命令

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

## 4. PASS / FAIL / NOT_RUN / NOT_APPLICABLE 清单

- **PASS（200 项）**：上表 9 个套件全部通过；受控夹具正向测试仅证明夹具逻辑。
- **FAIL（0 项）**。
- **NOT_RUN**：
  - `REAL_USER_AUTHENTICATION`（Windows Hello / TPM / 硬件密钥真实用户交互验证）
  - 真实 ProgramData 外部公钥信任根 provision 与正向验证
  - 真实外部签名策略 provision 与正向验证
  - 真实外部账本锚点/witness provision 与正向 ACL 验证
  - 真实用户授权下的首次账本初始化与真实重置审批
  - 真实生产签名→审批消费端到端流程
  - 真实 Windows 账户 ACL 正向路径（当前普通用户 owner 在真实模式下按设计被拒绝）
- **NOT_APPLICABLE（本任务范围禁止或不适用）**：
  - Stage36 Wave1 / 正式开发分支 / 正式课程资产
  - 正式 Remotion render/still（FIX-06 仅复用历史 FIX-03 真实证据）
  - 依赖重装 / `npm ci`
  - 非 G 盘真实写入测试（仅允许只读扫描；任务禁止在 C/D/E/F 创建项目文件）
  - 受控测试证书 / 模拟确认作为真实用户身份（明确违反要求，不作为验证项）

## 5. 结论与限制

- 本次 FIX-06 的受控逻辑与回归测试 200/200 PASS，证明三个修复点在当前 G 盘受控环境和历史回归中按设计工作。
- **不能宣称完成生产授权闭环**：真实用户认证仍为 `NOT_RUN`，真实外部锚点未 provision，真实入口当前会 fail-closed。需等待用户/管理员在独立可信会话完成真实 provider 与外部锚点 provision，并由 ChatGPT 独立审核确认后才能讨论 FIX-06 归档或下一步。