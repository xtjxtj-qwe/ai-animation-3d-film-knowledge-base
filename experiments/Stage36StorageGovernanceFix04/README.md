# Stage36 Storage Governance — FIX-04 受控操作审批身份认证与授权链加固交付

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`
仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
基线分支：`audit/stage36-storage-governance-fix-03`
基线 SHA：`5808bd7f702c98cbeb4c8938125a445f212261c3`
新分支：`audit/stage36-storage-governance-fix-04`
项目根目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
FIX-04 worktree：`.worktrees/stage36-storage-governance-fix-04`
交付目录：`experiments/Stage36StorageGovernanceFix04/`

本任务针对 FIX-03 审批仅为无签名 JSON 字段校验、任何可写项目文件的 Agent 均可伪造审批的缺陷，建立“用户证书/受保护私钥 + 数字签名 + 策略固定公钥 + 防重放账本”的可验证审批链，同时保持 FIX-03 的 `render/still → REMOTION_RENDER`、`compositions → REMOTION_COMPOSITIONS` 强制映射、预算门槛、容量阈值、历史保护与 G 盘治理约束不变。**本任务不是 Stage36 Wave1，不进行正式课程/视频制作，不重装依赖，不修改历史归档/GAP。**

## 1. 最终验收状态（按任务要求分别报告）

| 验收项 | 状态 | 依据 |
| --- | --- | --- |
| `REMOTION_RENDER_BUDGET_ENFORCEMENT` | **PASS** | FIX-03 预算矩阵在 FIX-04 分支重跑 `64/64 PASS`（N01/N04/N06/N08/N18–N20/N22 等 render 缺预算/错误模板/坏预算文件/渲染参数缺失、0/负帧、非法分辨率/格式/cache/temp 全部启动前拒绝，`child_started=false`）；审批矩阵 C01 验证 `render + REMOTION_RENDER + 有效签名审批` 通过预算解析并仅启动受控 stub；未执行正式 render。 |
| `REMOTION_STILL_BUDGET_ENFORCEMENT` | **PASS** | 预算矩阵 N02/N05 等继续验证 `still` 缺预算/`READ_ONLY` 启动前拒绝；治理回归 T34 验证 wrapper still 强制 `REMOTION_RENDER`；未执行正式 still。 |
| `REMOTION_COMPOSITIONS_BUDGET_ENFORCEMENT` | **PASS** | 预算矩阵 N03/N11/N12/N13/N22 继续验证 compositions 缺预算/`READ_ONLY`/模板不匹配/预算文件错模板拒绝、`REMOTION_COMPOSITIONS` 通过 fixed 校准模板；审批矩阵 A01/A02/A12/C01 验证有效签名审批 + compositions 模板绑定及重放阻止；T35 验证签名正确但操作不符/硬上限不可覆盖；真实只读 preflight 无审批/无身份被阻断。**真实 Remotion compositions 执行本身为 `NOT_RUN`（见下行）**。 |
| `GENERIC_GUARD_BUDGET_ENFORCEMENT` | **PASS** | 预算矩阵 N14–N17 验证直接 `run-guard` 执行 `remotion:render/still/compositions + READ_ONLY` 及改名 Operation 包装 Remotion CLI 均启动前拒绝；审批矩阵 C02/C03 验证直接 guard 旧无签名审批/`remotion:render + READ_ONLY + 签名审批` 均拒绝且 `child_started=false`；通用命令显式 `READ_ONLY`/`CODE_TEST` 仍允许（N21f/g）。 |
| `BUDGET_PREFLIGHT` | **PASS** | 预算矩阵 N19f/N21a–m（含真实根 N21l 当前投影超 3.5GB 硬上限被 `BLOCKED_HARD_LIMIT` 阻断）与 T33 通过；审批矩阵 C04/C05 验证无可信公钥 fail-closed、真实策略静态约束；真实只读 preflight 尝试保存 `exit=2 / BLOCKED_HARD_LIMIT / child_started=false`。 |
| `REAL_REMOTION_COMPOSITIONS` | **NOT_RUN** | 当前 `Cert:\CurrentUser\My` 无个人证书/私钥，真实策略 `trusted_public_keys=[]` fail-closed，无法产生真实用户签名审批；且真实项目根约 3.42GB + `REMOTION_COMPOSITIONS` 预算投影超过 3.5GB 硬上限，只读真实预检已阻断；未绕过、未降阈值、未伪造身份。详见 `RUNTIME_LIMITATIONS.md` 与 `evidence/remotion_real_compositions/real_attempt_preflight_summary.json`。 |
| `REGRESSION_TEST` | **PASS** | 审批正反矩阵 `26/26 PASS`；全量治理回归 `40/40 PASS`；FIX-03 预算矩阵重跑 `64/64 PASS`；均保存原始 JSON、stdout/stderr、用例输出与运行记录。 |
| `HISTORICAL_PROTECTION` | **PASS** | 最终核验 `20/20 PASS`：main/Stage24/Stage25/Stage35/dependency-install/FIX-01/FIX-02/FIX-03 refs 本地+远程一致；GAPS blob `52e0a76c...` 与 CLOSED=5 未变；4 个 package 文件 blob 未变；17 个 worktree 全在 G 根；diff 仅在允许目录；项目根 3,417,216,198 B < 3.5GB，G free 25,273,245,696 B ≥ 10GB。详见 `HISTORICAL_PROTECTION_REPORT.md`。 |
| `STORAGE_GOVERNANCE` | **PARTIAL** | 预算入口、强制模板与 FIX-04 签名审批链已实现并测试；但运行期跨盘监控仍是轮询检测终止（`CROSS_DISK_RUNTIME_MONITORING: PARTIAL`），无 OS 级文件系统配额（`OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED`），真实非 G 盘写入测试 `NOT_RUN`。 |

### FIX-04 专项状态（不把 NOT_RUN 冒充 PASS）

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| 可信审批协议与验签/绑定/防重放/容量强制（受控密码学夹具） | **PASS（受控夹具）** | 26/26；临时内存密钥仅钉入临时 fixture 策略，不等同真实用户身份认证 |
| 真实用户身份认证 / 交互式证书签名 | **NOT_RUN** | `Cert:\CurrentUser\My` 为空；任务禁止创建证书/导出私钥/改系统设置；`sign-controlled-approval.ps1` 真实签名路径未执行 |
| 真实上下文签名审批执行 | **NOT_RUN** | 真实策略 `trusted_public_keys=[]` fail-closed；无真实用户签名审批 |
| FIX-03 保留限制 | 保留 | `CROSS_DISK_RUNTIME_MONITORING: PARTIAL`；`OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED`；真实非 G 盘写入测试 `NOT_RUN`；`DEPENDENCY_REINSTALLATION: NOT_RUN`；`STAGE36_WAVE1: NOT_AUTHORIZED`；未自动归档，等待 ChatGPT 独立审核 |

## 2. 核心实现摘要

1. **新增 `tools/storage-governance/lib/StorageGuard.Approval.ps1`**：18 字段精确审批协议；规范化签名载荷；命令/参数哈希；SPKI SHA-256 公钥指纹；RSA-SHA256-PKCS1（≥2048）与 ECDSA-P256-SHA256 验签；可信公钥查找；`approval-ledger` 原子单次消费账本（approval_id、nonce）。
2. **重写 `StorageGuard.Budget.ps1` 的 `Test-BudgetApprovalFile`**：旧无签名字段直接 `legacy_unsigned_approval_format_rejected`；缺字段/未知字段/类型格式错误拒绝；公钥必须已钉入策略并 trusted/有效期/身份匹配；验签失败 `approval_signature_invalid`；绑定 task/policy/protocol/scope/operation/template/command/args；容量上限受硬上限与策略运行目录上限约束且不低于本次预算；检查通过后才消费账本；输出 `identity_authentication`、`operation_authorization`、`capacity_budget`、`replay_protection` 四个独立检查结构。
3. **更新 `StorageGuard.Common.ps1`**：预检加载审批模块，传入 `-Command/-Arguments/-BudgetExpectedTotalBytes/-ConsumeOnSuccess`，输出新审批子结构与 `signature_verified`/identities；批准 warning 仍为 `WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED`。
4. **策略 `storage-policy.json` 升级 v3.0.0（schema v3，审批协议 fix04-1）**：新增 `approval_policy`（`require_digital_signature=true`、`allow_legacy_unsigned_approvals=false`、`fail_closed_without_trusted_public_key=true`、RSA/ECDSA 算法白名单、18 必需字段、17 签名字段、真实上下文仅允许 `remotion:compositions` + `controlled_validation`、max skew 300s、max validity 3600s、run dir 上限 134,217,728 B、账本子目录）；`trusted_public_keys=[]` 明确 fail-closed。FIX-03 的 9 预算模板、操作→模板映射、`REMOTION_RENDER`/`REMOTION_COMPOSITIONS` 校准数值保持不变。
5. **新增 `sign-controlled-approval.ps1`**：只读取 `Cert:\CurrentUser\My` 已有证书私钥，不创建证书/不导出私钥/不改系统安全设置；校验指纹已钉入策略后按规范化载荷签名并输出审批 JSON 到 G 盘项目根；结果明确 `private_key_exported=false`、`private_key_written_to_disk=false`。当前无证书，真实路径 `NOT_RUN`。
6. **测试与归因**：新增 `tests/run-fix04-approval-tests.ps1`（A01–A18/B01–C05，经真实 wrapper/guard/preflight 子进程，stub 仅 `tests/fixtures/stub-remotion-cli-approval-probe.js`）；更新 `run-governance-tests.ps1`（T35 签名审批、T32 版本 3.0.0、T39 基线/保护 refs/允许目录、T33/T19/T38 环境适配与共享主机外来 npm 日志归因）；`run-fix03-budget-tests.ps1` 期望 policy version 3.0.0、默认输出改指 FIX-04、N21l 动态选择真实根阻断类型（不降低安全断言）。
7. **历史证据保护**：FIX-03 worktree 与 `experiments/Stage36StorageGovernanceFix03/` 全部原始证据未修改/未覆盖；FIX-03 harness 默认输出目录已改指 FIX-04，防止无参数运行误覆盖历史证据。

## 3. 测试摘要

| 测试 | 结果 | 明细 |
| --- | --- | --- |
| FIX-04 审批正反测试 | **26/26 PASS** | `evidence/approval_tests/approval_tests_results.json`；所有负向 `child_started=false`、marker 不存在；正向 A01/A02/A12/C01 启动 stub |
| 全量治理回归 | **40/40 PASS** | `evidence/regression_tests/governance_tests_results.json`；含 T35 签名审批、T34 渲染预算、T38 PowerShell/Blender 真实只读入口、T39 历史保护 |
| FIX-03 预算矩阵重跑 | **64/64 PASS** | `evidence/budget_negative/budget_negative_tests_results.json`；64 个 case 原始输出与 events 状态齐全 |
| 历史保护 | **20/20 PASS** | `evidence/historical/historical_protection_check.json` |
| 真实 Remotion compositions | **NOT_RUN** | 真实只读预检被硬上限阻断（`exit=2`），无真实签名审批；不伪造 PASS |

## 4. 交付文件索引

| 文件 | 内容 |
| --- | --- |
| `IDENTITY_AUTHENTICATION_ASSESSMENT.md` | WP-01 用户证书/私钥、API 能力调查与真实签名 `NOT_RUN` 结论 |
| `APPROVAL_PROTOCOL_DESIGN.md` | WP-02 可信审批协议、18 字段、规范化载荷、公钥固定、验证顺序、账本与签名脚本设计 |
| `APPROVAL_NEGATIVE_TEST_REPORT.md` | WP-03 审批安全负向/正向测试 26 项明细、子进程阻断与证据说明 |
| `REGRESSION_TEST_REPORT.md` | 全量治理回归 40/40、预算矩阵 64/64、环境适配与共享主机 npm 日志归因 |
| `HISTORICAL_PROTECTION_REPORT.md` | 受保护 refs/GAP/package/worktree/变更范围/存储与禁止项核验 |
| `RUNTIME_LIMITATIONS.md` | 保留 FIX-03 限制、真实 compositions NOT_RUN 根因、共享主机干扰与边界 |
| `EVIDENCE_MANIFEST.json` | 最终提交文件清单：相对路径、原始磁盘字节数、SHA-256、用途；**明确排除自身** |
| `evidence/approval_tests/` | 审批测试汇总 JSON、运行日志、每 case 原始 stdout/stderr/parsed/approval/run/events 状态 |
| `evidence/regression_tests/` | 全量回归结果、日志、每测试输出与 guard 运行证据副本 |
| `evidence/budget_negative/` | FIX-03 预算矩阵重跑结果、日志、64 case 原始输出与运行证据 |
| `evidence/identity/identity_capability_investigation.json` | 只读身份与算法能力调查原始结果 |
| `evidence/remotion_real_compositions/` | 真实只读预检尝试的 summary/JSON/stdout/stderr（NOT_RUN 证据） |
| `evidence/historical/` | 最终与中间历史保护核验 JSON |
| `evidence/storage/` | 任务前后项目根/worktree/G 盘剩余空间快照 |
| `evidence/source_snapshot/` | 本任务修改/新增源码与策略的原始快照（与最终提交一致） |
| `evidence/git/` | `git diff --check`、最终 diff 范围与状态证据 |

**Manifest 说明：** `EVIDENCE_MANIFEST.json` 不列出/不哈希自身（自引用哈希不可能），在顶层 `manifest_self_excluded: true` 明确记录；其余所有相对基线新增/修改文件（含源码、策略、测试、文档与全部原始证据/快照）逐项记录原始磁盘字节数与 SHA-256。Manifest 在最终提交前基于最终工作树生成；生成后不得再修改任何被列出文件。交付目录 `.gitattributes` 设置 `* -text`，防止 Git EOL 转换改变证据原始字节。

## 5. 最终 Git 交付

- 基线：`audit/stage36-storage-governance-fix-03` @ `5808bd7f702c98cbeb4c8938125a445f212261c3`
- 分支：`audit/stage36-storage-governance-fix-04`
- 最终 HEAD SHA、远程分支与 GitHub compare 链接在任务完成回复中给出（避免文档自引用导致 Manifest 与最终提交哈希不一致）。
- 未自动归档；等待 ChatGPT 独立审核；不得自行宣称通过或启动下一阶段。