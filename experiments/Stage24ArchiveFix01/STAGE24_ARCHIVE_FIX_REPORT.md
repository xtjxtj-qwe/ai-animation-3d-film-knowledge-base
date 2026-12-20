# Stage24 归档证据修正任务报告（WP-A + WP-B）

- 任务：`TASK-STAGE24-ARCHIVE-FIX-01`
- 修正分支：`fix/stage24-archive-fix-01`（从远程归档 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136` 创建）
- 归档分支（只读，不覆盖）：`archive/stage24-bridge-foundation-01` @ `64695f2ce0a5394559ef5afaeb89d3544ab83136`
- 归档内容提交：`ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`
- 独立审核分支：`audit/stage24-independent-review-01` @ `3c21fccb8b9d364ef7ec46d9d0502424f729b111`
- 独立审核结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`
- 归档最终状态：`ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`
- 唯一允许写入项目磁盘：`G:`

## 1. WP-A01 最终 SHA 证据修正

已完成：

1. 两次通过 `git ls-remote --heads origin` 重新读取远程归档分支实际 HEAD，得到完整 40 位 SHA `64695f2ce0a5394559ef5afaeb89d3544ab83136`；读取时间与方法见 `STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md` 和 `evidence/remote_heads_*.txt`。
2. 在 `STAGE24_OFFICIAL_ARCHIVE_REPORT.md`、`STAGE24_ARCHIVE_MANIFEST.json`、`STAGE24_GIT_AND_PROTECTION_AUDIT.md`、`STAGE24_ARCHIVE_VALIDATION_REPORT.md`、`STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md`、两份 Stage24 README（`experiments/BridgeFoundation01/README.md`、`experiments/BridgeFoundation01/knowledge/stage24/README.md`）及总索引 `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` 中修正占位文字或补齐最终 SHA 指向：
   - 明确指出第一阶段归档内容提交为 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`；
   - 明确指出最终化前置提交/归档远程实际 HEAD 为 `64695f2ce0a5394559ef5afaeb89d3544ab83136`；
   - 指向本目录独立验证报告 `STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`。
3. 不将第一阶段内容提交冒充最终归档 HEAD；不在提交内部写入该提交自身或后续修正提交的自引用 SHA。修正分支最终 SHA 由推送后外部读取并交付。
4. 历史总索引表述保持事实：此前索引曾出现“Stage24独立审核通过”但没有可验证审核记录；2026-12-20 独立审核报告为首次可追溯审核依据；未伪造历史审核日期，未修改 Stage25 等其他阶段的审核结论与归档状态。

## 2. WP-A02 Manifest 与保护审计一致性

- 重新基于 Git 暂存索引规范字节计算全部登记文件的实际字节数与 SHA-256，更新 `experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json`：
  - 登记原归档 172 项（93 原始课程资产 + 60 独立审核资产 + 7 状态修订文件 + 12 官方归档报告/证据/脚本）及本次新增修正证据/脚本/工作区规则分组；
  - 对本次修改的已登记文件记录旧字节/旧 SHA-256（`original_bytes_before_fix` / `original_sha256_before_fix`）与新值，避免把历史值丢失；
  - 重新计算汇总数量、分组字节数与总字节数；
  - 所有新增/修改文件均标明类别、所属分组/阶段、来源与版本，明确区分原始课程资产、独立审核资产、状态修订文件、官方归档证据、本次修正证据及工作区规则；
  - 明确列出 Manifest 自身及一致性 JSON/报告的互斥/不自引用限制。
- 机器可读零不匹配检查输出：`experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json`（由 `scripts/verify_manifest_consistency.mjs` 在 Manifest 生成后运行产生），逐项包含 `path`、`actual_bytes`、`manifest_recorded_bytes`、`actual_sha256`、`manifest_recorded_sha256`、`consistent` 等字段；人读报告见 `STAGE24_MANIFEST_CONSISTENCY_REPORT.md`。最终结果以脚本实际输出 `all_registered_consistent=true`、`mismatch_count=0` 为准。
- 旧 `STAGE24_GIT_AND_PROTECTION_AUDIT.md` 中总索引旧字节数/旧 SHA-256 已更新为本轮实际值，不将历史测试、历史日志或旧报告冒充本轮新运行结果。

## 3. WP-A03 归档保护复核

复核证据见 `STAGE24_PROTECTION_RECHECK.md` 与 `evidence/protection_recheck.json`：

- `main`、Stage25 归档、Stage35 归档、Stage23 基线、Stage24 开发/独立审核/状态核实分支远程 SHA 全部匹配保护基线；
- Stage24 原始课程资产 93 项与独立审核资产 60 项字节数及 SHA-256 与归档远程 HEAD `64695f2...` 完全一致，未修改；
- 未修改 Stage23/Stage25/Stage35 历史归档资产；未启动 Stage36，未创建 Stage36 分支或其他未授权学习阶段分支；
- `GAP-166`～`GAP-173` 全部保持 OPEN；全局 GAP 统计维持 166 OPEN / 7 CLOSED，`00_Overview/GAPS.md` blob 与归档 HEAD 一致；未修改其他历史 GAP；
- F-01～F-05 未修复，原始问题与审计披露限制保留；未宣称 `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED`，`NOT_RUN`/`NOT_TESTED`/`NOT_APPLICABLE` 未被改成 PASS。

## 4. WP-B 全磁盘临时文件清查与工作区规则

- B01：实测项目仓库真实根目录为 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`，唯一允许写入磁盘为 `G:`；修正 Worktree 位于项目内 `.worktrees\stage24-archive-fix01`。详见 `STAGE24_DISK_AUDIT_REPORT.md` 与 `STAGE24_DISK_AUDIT.json`。
- B02/B03：
  - E 盘 3 个本任务系列临时 Worktree（`E:\stage24-archive01-wt`、`E:\stage24-review01-wt`、`E:\stage24-review01-test-wt`）在核对分支/HEAD/Git 状态/远程证据后通过 `git worktree remove`（测试重跑树经核对后 `--force`）清理；`E:\stage24-archive01-wt` 已不存在。
  - E 盘 15 个 `stage24-*` 临时文件：2 份历史验证 JSON（`stage24-remote-verify.json`、`stage24-archive-remote-verify.json`）原样转移到项目内 `experiments/Stage24ArchiveFix01/evidence/legacy_external/` 并逐文件核对转移前后 SHA-256 一致；其余 13 个临时脚本/日志确认无未提交有效成果后清理并验证不存在。
  - 其他扫描根（C 用户 Desktop/Downloads/Documents/AppData Temp、D 盘、F 盘、E:\Temp、G 盘项目内）未发现其他本任务 stage24 残留；E 盘 `stage25-*` 其他任务 Worktree 与日志保持未动。
- B04：新增 `00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`，固化项目所在磁盘唯一允许写入、Worktree/临时文件/日志/缓存必须位于项目内、禁止系统 TEMP/TMP/桌面/下载/文档目录、任务前后检查与生命周期清理记录、工具无法满足必须停止报告等规则。验证见 `STAGE24_STORAGE_POLICY_VALIDATION.md`。
- B05：清理与转移均有命令输出/哈希/存在性/Git Worktree 列表证据，详见 `STAGE24_DISK_AUDIT_REPORT.md`、`STAGE24_DISK_AUDIT.json` 与 `evidence/`。

## 5. 限制与后续

- 本任务仅修正归档证据一致性并落实工作区存储规则；不重新开发 Stage24，不修复 F-01～F-05，不关闭 GAP，不进入 Stage36。
- 修正分支的提交与推送完成后立即停止，等待 ChatGPT 独立审核；本报告不自行宣布审核通过。