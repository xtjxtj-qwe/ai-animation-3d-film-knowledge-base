# Stage 24（BRDG-05～08）正式归档证据目录

- 任务：`TASK-STAGE24-OFFICIAL-ARCHIVE-01`
- 归档分支：`archive/stage24-bridge-foundation-01`（起点：独立审核 HEAD `3c21fccb8b9d364ef7ec46d9d0502424f729b111`）
- 被审核 SHA：`7af74da443627712e10b94d992b08f886a38a01f`
- 最终归档状态：`ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`
- 说明：本目录仅存放正式归档阶段新增的报告、证据与可复现脚本；**不是** Stage 24 原始课程资产。原始课程/模型/验证资产位于 `experiments/BridgeFoundation01/`，独立审核资产位于 `experiments/Stage24IndependentReview01/`，状态修订文件见 `STAGE24_ARCHIVE_MANIFEST.json` 的分类。

## 文件导航

| 文件 | 用途 |
|------|------|
| `STAGE24_OFFICIAL_ARCHIVE_REPORT.md` | 主归档报告：基线、WP-01～WP-07 结果、限制、最终状态与归档资格 |
| `STAGE24_ARCHIVE_VALIDATION_REPORT.md` | WP-04 归档回归验证报告（只读检查、27/27 结果、未重跑项披露） |
| `STAGE24_GIT_AND_PROTECTION_AUDIT.md` | Git 派生链、远程基线、保护检查表、历史文件引入来源 |
| `STAGE24_GAP_PRESERVATION_REPORT.md` | GAP 保护报告（173 条状态映射不变，GAP-166～173 全部 OPEN） |
| `STAGE24_STATUS_HISTORY.md` | 状态历史时间线与 WP-07 原“独立审核通过”冲突处理记录 |
| `STAGE24_EVIDENCE_LEDGER.md` | 证据账本（文件—验证内容映射） |
| `STAGE24_ARCHIVE_MANIFEST.json` | 机器可读 Manifest（按 Git blob 计算字节数/SHA-256，区分四类资产） |
| `evidence/archive_regression_checks.json` | 归档回归脚本机器可读结果（27 检查 + 远程 refs/diff/哈希/GAP 数据） |
| `evidence/archive_commands_and_exit_codes.json` | 实际运行命令、时间、退出码记录 |
| `evidence/archive_remote_refs_pre_push.txt` | 推送前远程分支原始 `git ls-remote` 快照 |
| `scripts/collect_archive_evidence.mjs` | 可复现只读归档回归检查脚本 |
| `scripts/generate_archive_manifest.mjs` | 可复现 Manifest 生成脚本 |

## 快速复核

在归档分支工作树根目录执行：

```powershell
node experiments/Stage24OfficialArchive/scripts/collect_archive_evidence.mjs
node experiments/Stage24OfficialArchive/scripts/generate_archive_manifest.mjs
```

注意：运行 Manifest 生成脚本会重写 `STAGE24_ARCHIVE_MANIFEST.json`（含新的 `generated_at_utc`）；复核原始 Manifest 请使用 `git show HEAD:experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json` 并从远程 blob 重算 SHA-256。

## 状态与限制

- 独立审核结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；本次归档状态 `ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`。
- 归档分支 `archive/stage24-bridge-foundation-01` 远程实际 HEAD 已核验为 `64695f2ce0a5394559ef5afaeb89d3544ab83136`（第一阶段归档内容提交 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`），核验详见 `../Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`；证据修正、Manifest 一致性与磁盘清查见 `../Stage24ArchiveFix01/README.md`。
- F-01～F-05 等待后续独立修复任务，本次未修复；截图/视频人工目视抽检范围有限；不得宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`；NOT_RUN / NOT_TESTED / NOT_APPLICABLE 未被记作 PASS；GAP-166～173 保持 OPEN。
- 本任务完成后停止，等待 ChatGPT 独立审核归档交付，不启动 Stage 36。