# Stage36 Storage Governance FIX-08

- Task: `TASK-STAGE36-STORAGE-GOVERNANCE-FIX-08`
- Repository: `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- Baseline branch: `audit/stage36-storage-governance-fix-07`
- Baseline SHA: `542c11e9ce4fabbc9fa331fbe838568a7829dd09`
- Task branch: `audit/stage36-storage-governance-fix-08`
- Baseline relationship: `Ahead 0 / Behind 0` at worktree creation; remote FIX-07 HEAD resolved to the specified SHA.
- Status: **PENDING_CHATGPT_INDEPENDENT_REVIEW**
- No archive, no Stage36 Wave1 start, no dependency reinstall, no formal Remotion render/still.

## 目标与完成内容

FIX-08 是 FIX-07 越盘写入事件整改任务，不重新设计全部存储治理系统，也不改变 FIX-07 的正式入口/Fixture Host 隔离逻辑。主要交付：

1. 追踪 FIX-07 `E:\Temp\gov_run.log` 事件来源：确认来自 Agent 手动 PowerShell 重定向到 `$env:TEMP`（本机 User TEMP/TMP 为 `E:\Temp`），不是脚本硬编码；同时保留该历史事件，不重写 FIX-07 证据。
2. 全项目可控写入路径审计：治理范围扫描 57 个脚本、456 个写入/重定向调用点；治理范围 42 个 temp 命中分类核对后 `governance_unexpected_temp_hits=0`。主项目扫描发现 3 个基线外既有 Node `os.tmpdir()` 风险文件（位于另一分支主工作树，未在 FIX-08 分支修改或执行）。
3. 测试/子进程/日志路径边界修复：
   - 新增 TEST-ONLY `StorageGuard.TestOutputBoundary.ps1`；
   - 修改 `fix05-test-helpers.ps1`，启动子进程前校验工作目录与 TEMP/TMP/TMPDIR 覆盖并注入 G 盘项目本地 temp；
   - 新增 TEST-ONLY `invoke-project-logged-command.ps1`，日志与工作目录必须在 G 盘 Worktree 内，子进程环境固定到项目 temp；
   - 11 个治理测试 harness 增加 EvidenceDir/只读输入边界校验；
   - 新增 28 项路径边界测试与写路径审计脚本。
4. 真实运行复验：
   - 原有 200 项回归全部通过（200/200 PASS）；
   - FIX-07 正式入口攻击矩阵 41/41 PASS；
   - FIX-07 静态调用链审计 55/55 PASS；
   - FIX-08 路径边界测试 27 PASS / 0 FAIL / 1 NOT_RUN（P19 符号链接创建需管理员权限）；
   - 所有测试日志均经安全 logged runner 写入 G 盘 Worktree `evidence/run_logs/`。
5. 运行后核查发现最终 Governance 运行窗口内 `E:\Temp` 出现 1 个短暂 GUID `.tmp` 文件，运行后已消失；未确认归属。已保留原始快照并新增归属调查证据 `evidence/external_temp_attribution_investigation.json`，没有删除或改写历史事件，也没有将该项目外活动标成 PASS 或“无项目外写入”。
6. 交付 11 份文档、BASELINE_SHA、证据与 Manifest；Manifest 排除自身并记录相对路径、字节数、SHA256、条目数、总字节数和生成时 Git HEAD。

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
| FIX-07 保留测试 | Production Entry Attack Matrix | **41 / 41 PASS** |
| FIX-07 保留审计 | Static Call-Chain Audit | **55 / 55 PASS** |
| FIX-08 新增 | Path Boundary Tests | **27 PASS / 0 FAIL / 1 NOT_RUN** |
| FIX-08 新增 | Write Path Audit | 治理范围 unexpected temp hits = 0；基线外 3 个遗留风险已披露 |

全部受控测试均为 `CONTROLLED_*` 分类，不代表真实用户认证、真实外部信任根或真实账本已配置。

## NOT_RUN 与未决事项

- `REAL_USER_AUTHENTICATION = NOT_RUN`
- `REAL_EXTERNAL_TRUST_ROOT_PROVISIONING = NOT_RUN`
- `REAL_EXTERNAL_SIGNED_POLICY_ANCHOR = NOT_RUN`
- `REAL_LEDGER_ANCHOR_PROVISIONING = NOT_RUN`
- `REAL_USER_AUTH_LEDGER_INIT = NOT_RUN`
- `REAL_PRODUCTION_SIGN_APPROVAL_E2E = NOT_RUN`
- `REAL_REMOTION_RENDER_STILL_RT = NOT_RUN`（按要求不执行正式 Remotion render/still）
- `P19_SYMLINK_ESCAPE = NOT_RUN`（当前会话无管理员权限创建符号链接；junction 逃逸 P18 已 PASS）
- `OS_LEVEL_FILESYSTEM_WRITE_SANDBOX_OR_QUOTA = NOT_RUN`（当前为路径校验 + 监控/轮询，不是 OS 级沙盒或硬配额）
- `E_TEMP_TRANSIENT_FILE_PROCESS_ATTRIBUTION = NOT_RUN`（保留 `storage_run_snapshot.json` 与调查记录，未证明归属，不删除其他磁盘文件）

## 交付文档

- `BASELINE_SHA.txt`
- `CROSS_DRIVE_WRITE_INCIDENT_REPORT.md`
- `WRITE_PATH_AUDIT.md`
- `REMEDIATION_DESIGN.md`
- `PATH_ATTACK_TEST_MATRIX.md`
- `REGRESSION_TEST_REPORT.md`
- `STORAGE_CAPACITY_REPORT.md`
- `HISTORICAL_PROTECTION_REPORT.md`
- `EVIDENCE_MANIFEST.json`

证据目录：`experiments/Stage36StorageGovernanceFix08/evidence/`。

本任务完成后停止并推送分支，等待 ChatGPT 独立审核；不归档 FIX-07/FIX-08，不启动 Stage36 Wave1，不自行开始 FIX-09。