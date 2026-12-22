# WP-07 历史保护报告

- 任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-06`
- 检查日期：2026-12-22（Asia/Shanghai）
- 基线分支：`audit/stage36-storage-governance-fix-05`
- 基线 SHA：`21e813652308f143c2679087b0946b1b55a5fbda`
- 工作分支：`audit/stage36-storage-governance-fix-06`
- 说明：以下远程 ref 检查在提交/推送 FIX-06 之前执行；推送只创建 `audit/stage36-storage-governance-fix-06`，不修改下列任何受保护 ref。最终分支 HEAD、基线 compare 链接和推送后复核结果在交付摘要中给出。

## 1. 远程受保护 refs 核验

使用命令：`git ls-remote origin refs/heads/<ref>`，与任务给定期望值逐项比对，全部一致：

| 远程 ref | 期望 SHA | 实际 SHA（核验时） | 状态 |
|---|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未变化 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 未变化 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 未变化 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 未变化 |
| `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | `d53ea8a509607fd9280450e5d02b03e126282249` | 未变化 |
| `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | 未变化 |
| `audit/stage36-storage-governance-fix-02` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | 未变化 |
| `audit/stage36-storage-governance-fix-03` | `5808bd7f702c98cbeb4c8938125a445f212261c3` | `5808bd7f702c98cbeb4c8938125a445f212261c3` | 未变化 |
| `audit/stage36-storage-governance-fix-04` | `5140d0d947ee20fd342c4cebabc8418a38cbbe9c` | `5140d0d947ee20fd342c4cebabc8418a38cbbe9c` | 未变化 |
| `audit/stage36-storage-governance-fix-05` | `21e813652308f143c2679087b0946b1b55a5fbda` | `21e813652308f143c2679087b0946b1b55a5fbda` | 未变化（同时与本地基线 HEAD 一致） |

核验时远程尚无 `refs/heads/audit/stage36-storage-governance-fix-06`；FIX-06 推送只新增该分支，不覆盖 FIX-01～FIX-05。

## 2. 归档内容树哈希（辅助证据）

| ref | 提交 SHA | Git tree SHA |
|---|---|---|
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | `fdeef91d2ceea54904f80fd1851ff4473122e0fa` |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | `e683badfc34c75cc52bc279d04fe64ace7d95f77` |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | `1695f21ce7872627547100bce6f2ccf3a3ca7f9b` |
| 基线 `audit/stage36-storage-governance-fix-05` | `21e813652308f143c2679087b0946b1b55a5fbda` | `e6a44f02722103648a909ad0874f9694cfba10bc` |

本任务工作分支基于基线 `21e81365...`，未在 Stage24/25/35 归档路径下做任何修改；未创建 Stage36 正式开发分支。

## 3. GAPS.md 不变性

- 文件路径：`00_Overview/GAPS.md`
- HEAD blob SHA：`52e0a76c14e92b07e28a952386e2eae87e7d181f`
- 工作树文件 hash：`52e0a76c14e92b07e28a952386e2eae87e7d181f`（未修改）
- GAP 数据行：5 条（`GAP-001`～`GAP-005`）
- 状态计数：`CLOSED = 5`，`OPEN = 0`
- 结论：GAP 数量、OPEN/CLOSED 状态、编号均未变化；未关闭、合并或重编号任何 GAP。

## 4. package.json / package-lock.json 不变性

以下 4 个包列表文件的 HEAD blob SHA 如下；`git diff --name-only HEAD -- '*package.json' '*package-lock.json'` 为空（0 个修改），未运行 `npm ci` / 依赖重装：

| 文件 | HEAD blob SHA |
|---|---|
| `artifacts/TC-001/package.json` | `6f8e52cf7e1f418e024d63d343da7bda7f95251b` |
| `artifacts/TC-001/package-lock.json` | `4d5ec61dd8f7c7c2bfcd33df827dba15ccef4767` |
| `experiments/Stage36PipelineValidation/src/remotion/package.json` | `7ec33474a9ffa1a54e032fa7fe535f980a8f2fbd` |
| `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` | `0ed848f4e3b987bf6b2143acfaee6531f4060291` |

## 5. 变更范围核对

工作树变更限定在：

- `tools/storage-governance/lib/StorageGuard.UserApproval.ps1`（新增）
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
- `tools/storage-governance/tests/run-fix06-user-auth-tests.ps1`（新增）
- `tools/storage-governance/tests/run-fix06-policy-anchor-tests.ps1`（新增）
- `tools/storage-governance/tests/run-fix06-ledger-anchor-tests.ps1`（新增）
- `experiments/Stage36StorageGovernanceFix06/`（新增交付文档与测试证据）

未修改：`main`、Stage24/25/35 归档、FIX-01～FIX-05 历史提交、`package.json`/`package-lock.json`、`GAPS.md`、`tools/storage-governance/storage-policy.json`。未运行 `git clean -fdx`、`git reset --hard`、`git filter-repo`、`git gc --prune=now`；未删除未经确认的课程文件、正式成果、历史证据或用户文件。

## 6. 结论

历史保护检查全部通过；未创建 Stage36 正式开发分支，未启动 Wave1，未覆盖或重写 FIX-01～FIX-05 历史提交。