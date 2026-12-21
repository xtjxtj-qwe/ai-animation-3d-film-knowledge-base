# WP-05 完整安全回归报告

- 运行环境：Windows 10.0.19045，PowerShell 7.6.4，工作树 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-05`，所有临时文件和证据均在 G 盘项目根内。
- 运行说明：当前 shell 的进程 PATH 未包含系统 Git/node 路径时，在命令进程内显式追加 `C:\Windows\System32; C:\Windows; C:\Windows\System32\WindowsPowerShell\v1.0\; D:\Program Files\Git\cmd; C:\Program Files\nodejs\`；未修改系统或用户 PATH。
- 所有最终回归均在最后一次源码修改（`StorageGuard.Approval.ps1` 加入跨进程账本互斥锁）之后重新运行。

## 1. 最终测试汇总

| 套件 | 最终命令 | 退出码 | 结果 | 汇总时间（UTC） | 证据路径 |
|---|---|---:|---|---|---|
| FIX-04 审批协议 26 项 | `pwsh -NoProfile -File tools\storage-governance\tests\run-fix04-approval-tests.ps1` | 0 | **26/26 PASS** | 2026-12-21T19:03:27.381Z | `evidence/approval_tests/approval_tests_results.json` |
| FIX-05 WP-01 信任根 10 项 | `pwsh -NoProfile -File tools\storage-governance\tests\run-fix05-trust-root-tests.ps1` | 0 | **10/10 PASS** | 2026-12-21T19:03:55.694Z | `evidence/trust_root_tests/trust_root_tests_results.json` |
| FIX-05 WP-02 共享账本 15 项 | `pwsh -NoProfile -File tools\storage-governance\tests\run-fix05-shared-ledger-tests.ps1` | 0 | **15/15 PASS** | 2026-12-21T19:01:47.569Z | `evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json` |
| FIX-05 WP-03 运行目录上限 8 项 | `pwsh -NoProfile -File tools\storage-governance\tests\run-fix05-run-directory-limit-tests.ps1` | 0 | **8/8 PASS** | 2026-12-21T19:08:45.071Z | `evidence/run_directory_limit_tests/run_directory_limit_tests_results.json` |
| FIX-03 预算负向/放行 64 项 | `pwsh -NoProfile -File tools\storage-governance\tests\run-fix03-budget-tests.ps1` | 0 | **64/64 PASS** | 2026-12-21T19:06:12.581Z | `evidence/budget_negative_tests/budget_negative_tests_results.json` |
| FIX-03 治理回归 40 项 | `pwsh -NoProfile -File tools\storage-governance\tests\run-governance-tests.ps1 -ExistingRealRemotionRunDirectory "G:\...\stage36-storage-governance-fix-03\experiments\Stage36StorageGovernanceFix03\evidence\tests\runs\remotion-compositions-fix03-real-01"` | 0 | **40/40 PASS** | 2026-12-21T19:07:27.518Z | `evidence/governance_tests/governance_tests_results.json` |

合计：`26 + 10 + 15 + 8 + 64 + 40 = 163` 项，**163 PASS / 0 FAIL**。其中所有测试均保存原始 stdout/stderr、invocation、parsed JSON/events/run 证据与测试汇总；具体见各 `evidence/<suite>/cases/` 与 `*_run.txt`。

### 预算 64 项测试的 FIX-05 适配

FIX-05 真实上下文要求高占用操作具备签名审批；预算测试中的三个受控 stub 放行用例 N07、N10、N12 增加受控临时密钥（RSA，Identity 标明 controlled fixture）、G 盘 fixture 外部信任根、fixture policy 和项目内共享账本初始化；其余 61 个负向/通用用例继续使用真实入口且无需审批放行。最终仍为 64/64 PASS，N23 聚合断言确认所有负向场景 `child_started=false` 或未执行。

### 治理 40 项回归的 FIX-05 适配

- T08/T11/T34：为受控 stub 放行路径增加 `Initialize-ApprovedWrapperFixture` / `New-WrapperApprovalFile` 生成的受控签名审批（不改变被测 wrapper/guard 逻辑，不绕过真实入口）。
- T10：历史真实 FIX-03 compositions run 证据保持只读；其记录的 `budget_policy_version` 为历史 `2.1.0`（当前 policy 为 `4.0.0`，预算模板数值未变），断言历史版本一致并保留历史证据，不修改历史 run。
- T39 历史保护检查通过（本地/远程保护 refs、GAP blob、4 个 package 文件、worktree 范围）。
- T35 覆盖 FIX-05 受控审批正反；T38 覆盖真实 PowerShell/Blender 入口；T36/T37 覆盖受控写入与超限终止。

## 2. 关键回归矩阵

- 审批安全 26 项：A01/A02 RSA/ECDSA 正例；A03 无签名、A04 伪造身份、A05 错误密钥、A06/A07/A08/A09/A10 字段篡改、A11 过期、A12 首次放行+第二次重放阻断、A13 随机篡改签名、A14 缺 nonce、A15 指纹不匹配、A16 操作不匹配、A17 项目容量不足、A18 运行目录容量不足、B01 无审批、B02 legacy 无签名、C01 受控 render stub、C02/C03 直接 guard 绕过、C04 空可信公钥 fail-closed、C05 真实 policy 静态 fail-closed 全部 PASS。
- 预算负向 64 项：render/still/compositions 缺预算、READ_ONLY/CODE_TEST/REMOTION_RENDER/REMOTION_COMPOSITIONS 错配、预算文件错误/冲突、直接 guard 三个 Remotion 操作、重命名 Operation 包装 remotion-cli、渲染宽度/高度/帧数/时长/FPS/格式/cache/temp 缺失或零负非法值、无审批真实根阻断、子进程启动不变量全部 PASS。
- 治理 40 项：T01–T40 全部 PASS，含 T31–T35 预算/审批强制、T36/T37 受控写入与超限终止、T38 环境入口、T39 历史保护。

## 3. Git 与安全检查

- `git diff --check`：初次检查发现 `storage-policy.json` 全文件为 CRLF（`git diff --check` 报 trailing whitespace）；随后仅做无损 EOL 规范化（CRLF→LF，JSON 解析结果与 policy 字段值不变，无逻辑改动）。原始捕获证据按 Windows 输出保留 CRLF/日志尾空格字节，交付目录 `.gitattributes` 设置 `* -text` 与 `* whitespace=-trailing-space`（与 FIX-04 一致，只对交付目录禁用 trailing-space 检查；`tools/storage-governance` 源码仍按正常 whitespace 规则检查）。最终相对基线 `git diff --check` / staged diff check 退出码 0，结果保存在 `evidence/git/git_diff_check.txt`。该 EOL 规范化发生在上述最终测试之后，未改变任何预算/审批语义。
- 变更范围：仅 `tools/storage-governance/` 与 `experiments/Stage36StorageGovernanceFix05/`（见 `HISTORICAL_PROTECTION_REPORT.md` 与历史检查 JSON）。
- 未修改 `package.json`/`package-lock.json`，未执行 `npm ci`、未重装依赖、未修改 `main` 或历史归档。
- 历史保护检查脚本：`tools/storage-governance/tests/check-historical-protection.ps1` 最终 JSON 见 `evidence/historical/historical_protection_check.json`。

## 4. 状态声明

- 受控测试通过仅证明协议、预算、账本、运行期监控和 fail-closed 逻辑；**不代表真实用户身份审批已经可用**。
- `REAL_USER_TRUST_ROOT_PROVISIONING = BLOCKED`、`REAL_USER_IDENTITY_AUTHENTICATION = NOT_RUN`。
- `REAL_REMOTION_COMPOSITIONS = NOT_RUN`（原因见 `RUNTIME_LIMITATIONS.md` 与 `README.md`），未执行正式 render/still。
- 真实非 G 盘写入测试 `NOT_RUN`、依赖重装 `NOT_RUN`、`STAGE36_WAVE1 = NOT_AUTHORIZED`；未将任何 `NOT_RUN` 记为 `PASS`。