# TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05 交付说明

## 1. 基线与分支

- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 基线分支：`audit/stage36-storage-governance-fix-04`
- 基线 SHA：`5140d0d947ee20fd342c4cebabc8418a38cbbe9c`
- 任务分支：`audit/stage36-storage-governance-fix-05`（从基线新建，仅修改 `tools/storage-governance/` 和 `experiments/Stage36StorageGovernanceFix05/`）
- 项目根：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 本任务不是 Stage36 Wave1 正式课程开发；未归档、未创建 Wave1 分支、未运行正式 Remotion render/still、未重装依赖。

最终 HEAD 在提交并推送后由 Git 查询；`EVIDENCE_MANIFEST.json` 在提交前生成，列出相对基线的所有最终交付文件（排除 Manifest 自身，并明确记录 `manifest_self_excluded=true`），内容与最终提交一致。

## 2. 最终验收状态（不把 NOT_RUN 写成 PASS）

| 验收项 | 状态 | 依据 |
|---|---|---|
| REMOTION_RENDER_BUDGET_ENFORCEMENT | **PASS** | 64/64 预算测试 N04/N05/N06/N07/N08*/N09/N10/N14/N18*/N19*/N20*/N21*/N22*/N23；render 强制 `REMOTION_RENDER`、公式参数校验、错误预算文件/模板拒绝、启动前阻断 |
| REMOTION_STILL_BUDGET_ENFORCEMENT | **PASS** | 64/64 预算测试 N02/N05 等；still 缺预算/READ_ONLY 拒绝，必须 `REMOTION_RENDER` |
| REMOTION_COMPOSITIONS_BUDGET_ENFORCEMENT | **PASS** | 64/64 预算测试 N03/N11/N12/N13/N16/N21*；移除 READ_ONLY 自动默认，显式模板/预算文件校验 |
| GENERIC_GUARD_BUDGET_ENFORCEMENT | **PASS** | 64/64 预算测试与治理回归；普通操作仍需调用者显式选择 READ_ONLY/CODE_TEST 等，未知/缺失不得自动补全 |
| BUDGET_PREFLIGHT | **PASS** | `run-fix03-budget-tests.ps1` 64/64；`run-governance-tests.ps1` 40/40；所有负向子进程启动前拒绝并记录 `child_started=false` |
| REAL_REMOTION_COMPOSITIONS | **NOT_RUN** | 缺少真实用户外部信任根/签名审批；项目根约 3.43GB，加 `REMOTION_COMPOSITIONS` 投影 83,886,080 B 会超 3.5GB 硬上限；未运行正式 compositions |
| REGRESSION_TEST | **PASS** | 6 套最终回归合计 163/163 PASS（26 审批 + 10 信任根 + 15 共享账本 + 8 运行目录上限 + 64 预算 + 40 治理） |
| HISTORICAL_PROTECTION | **PASS** | `evidence/historical/historical_protection_check.json` 22/22 checks，`all_checks_passed=true`；见 `HISTORICAL_PROTECTION_REPORT.md` |
| STORAGE_GOVERNANCE | **PASS** | 项目根约 3.4308GB < 3.5GB 硬上限；G 盘剩余约 23.4GB > 10GB；全部任务文件在 G 盘项目根；未重装依赖；见 `STORAGE_CAPACITY_SNAPSHOT.md` |

WP 安全状态：

| 项目 | 状态 |
|---|---|
| WP-01 外部可信公钥信任根（代码/真实上下文 fail-closed） | **PASS**（真实上下文缺信任根 fail-closed；受控夹具 10/10 PASS） |
| REAL_USER_TRUST_ROOT_PROVISIONING | **BLOCKED / NOT_RUN**（用户需在独立提权交互会话初始化；说明见信任根报告） |
| REAL_USER_IDENTITY_AUTHENTICATION | **NOT_RUN**（受控密码学夹具 ≠ 真实用户身份） |
| WP-02 跨 Worktree 共享防重放账本 | **PASS**（15/15，含并发只一个成功、跨 worktree 重复 BLOCK、损坏/不可写/缺失/路径覆盖 fail-closed） |
| WP-03 审批运行目录上限运行期强制 | **PASS**（8/8：真实受控 node 写入触发超限、整树终止、终止后复查、存活 fail-closed exit 24、读取失败 exit 22、预检缺字段/低于模板拒绝、CLI 覆盖拒绝） |
| WP-04 `public_key_fingerprint` 字段统一 | **PASS**（运行时只接受统一字段；legacy `fingerprint_sha256` 仅被检测并拒绝） |
| WP-05 完整安全回归 | **PASS**（163/163） |

保留的历史限制与未执行项：

- `CROSS_DISK_RUNTIME_MONITORING`：**PARTIAL**
- `OS_LEVEL_HARD_LIMIT`：**NOT_IMPLEMENTED**
- 真实非 G 盘写入测试：**NOT_RUN**
- `DEPENDENCY_REINSTALLATION`：**NOT_RUN**（未执行 `npm ci`）
- `STAGE36_WAVE1`：**NOT_AUTHORIZED**

## 3. 本任务核心实现

1. **WP-01 外部信任根**
   - `StorageGuard.Approval.ps1`：真实上下文仅从固定 `<CommonApplicationData>\Stage36StorageGovernance\trusted-public-keys.json` 读取；校验 owner（SYSTEM/Administrators）、禁止普通用户写权限、常规文件/非 reparse、schema/version、字段完整性、SPKI 指纹匹配、算法白名单、trusted/revoked 状态。
   - `storage-policy.json` v4.0.0：禁止 `approval_policy.trusted_public_keys` 内联，`protocol_version=fix05-1`，`task_id=TASK-STAGE36-STORAGE-GOVERNANCE-FIX-05`。
   - 真实上下文拒绝 `-TrustRootFile` 覆盖；`ControlledFixture` 的 fixture 文件在 G 盘项目根内且明确标记为测试用途。
2. **WP-02 共享防重放账本**
   - 账本固定为 `ProjectRoot/.storage-governance-shared/approval-ledger`（不是 RuntimeRoot）；`ledger-meta.json` + hash-chain `consumption-journal.jsonl` + `aid-*/nonce-*` 原子 `CreateNew` marker。
   - 增加按账本路径派生的跨进程 Mutex，串行化读取/消费，消除并发 orphan marker 窗口；缺失/损坏/不可写/锁超时/路径覆盖全部 fail-closed；不允许删除账本重置消费。
3. **WP-03 运行目录上限**
   - preflight 校验签名 `maximum_run_directory_bytes` 缺失或低于模板 expected+safety 时拒绝，并输出 `approved_run_directory_limit_bytes`。
   - run-guard 只接收 preflight 的签名上限（无 CLI 覆盖参数）；每个 tick 用 `Measure-TreeStrict` 严格测量；达到/超过上限即终止整个进程树，记录检测前/后字节、时间、PID、终止后存活复查；成功终止 exit 23、终止不完整 exit 24、监控失败 exit 22。
4. **WP-04 协议字段统一**
   - 运行时/信任根/测试统一 `public_key_fingerprint`；`fingerprint_sha256` 仅保留为拒绝检测（T03）；legacy 无签名审批直接拒绝。
5. **FIX-03 预算绑定保持**
   - `remotion:render`/`remotion:still` → `REMOTION_RENDER`；`remotion:compositions` → `REMOTION_COMPOSITIONS`；代码级绑定优先；render 校验 Width/Height/EstimatedFrames 或 DurationSeconds+Fps/Format/缓存/temp 估算；不支持的格式/零负非法值在启动前拒绝。
   - `REMOTION_COMPOSITIONS` 默认 expected 67,108,864 B + safety 16,777,216 B = 83,886,080 B（依据 FIX-02/03 真实运行峰值校准；FIX-03 实测 run_dir peak 56,870,138 B / 增长 51,368,594 B，FIX-02 project root 峰值增长 53,724,109 B）。

## 4. 最终测试证据索引

- 审批协议：`evidence/approval_tests/approval_tests_results.json`（26/26）
- 信任根：`evidence/trust_root_tests/trust_root_tests_results.json`（10/10）
- 共享账本：`evidence/shared_replay_ledger_tests/shared_replay_ledger_tests_results.json`（15/15）
- 运行目录上限：`evidence/run_directory_limit_tests/run_directory_limit_tests_results.json`（8/8）
- 预算负向/放行：`evidence/budget_negative_tests/budget_negative_tests_results.json`（64/64）
- 治理回归：`evidence/governance_tests/governance_tests_results.json`（40/40）
- 报告文档：`TRUST_ROOT_DESIGN_AND_ENVIRONMENT_INVESTIGATION_REPORT.md`、`CROSS_WORKTREE_REPLAY_LEDGER_REPORT.md`、`RUN_DIRECTORY_LIMIT_ENFORCEMENT_REPORT.md`、`APPROVAL_PROTOCOL_FIELD_CONSISTENCY_REPORT.md`、`SECURITY_REGRESSION_REPORT.md`、`HISTORICAL_PROTECTION_REPORT.md`、`STORAGE_CAPACITY_SNAPSHOT.md`、`RUNTIME_LIMITATIONS.md`
- 原始证据 Manifest：`EVIDENCE_MANIFEST.json`（原始磁盘字节数 + SHA-256；自身排除说明见 Manifest 顶层字段）

## 5. 禁止项确认

未修改 `main` 或任何历史归档；未修改/关闭/合并/重编号 GAP；未删除正式课程、视频、Blend、源码或历史证据；未修改 4 个 tracked package 文件；未重装依赖；未执行 `npm ci`；未创建 Stage36 Wave1 分支；未归档；未执行正式 Remotion render/still。所有任务文件、临时目录、日志与测试证据均在 G 盘项目根内。