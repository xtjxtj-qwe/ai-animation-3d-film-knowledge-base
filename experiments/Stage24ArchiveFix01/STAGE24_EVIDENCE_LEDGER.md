# Stage24 Archive Fix 01 证据台账

- 任务：`TASK-STAGE24-ARCHIVE-FIX-01`
- 修正分支：`fix/stage24-archive-fix-01`（基于 `archive/stage24-bridge-foundation-01` 远程 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136`）
- 原则：区分（a）历史既有证据的原样保存、（b）本轮新产生的文档修订/审计结果、（c）本轮新运行脚本的机器可读结果；不把历史测试或历史日志冒充本轮新跑结果。

| 证据路径 | 类型/来源 | 本轮角色 | 说明与核验方法 |
| --- | --- | --- | --- |
| `experiments/Stage24ArchiveFix01/evidence/remote_heads_read.txt` | 本轮远程读取原始输出 | 新产生 | `2026-12-20T04:40:26.8077663Z` 执行 `git ls-remote --heads origin` 原始输出；确认归档远程 HEAD `64695f2...` |
| `experiments/Stage24ArchiveFix01/evidence/remote_heads_refresh.txt` | 本轮远程复核原始输出 | 新产生 | `2026-12-20T04:46:22.0735680Z` 再次执行 `git ls-remote --heads origin`；保护基线全部匹配 |
| `experiments/Stage24ArchiveFix01/evidence/archive_branch_lineage.txt` | 本轮本地 Git 谱系审计 | 新产生 | `git log`/`git merge-base --is-ancestor` 输出，确认 `3c21fcc → ebe4d40 → 64695f2` 及归档分支谱系 |
| `experiments/Stage24ArchiveFix01/evidence/transfer_hash_check.json` | 本轮转移前后哈希校验 | 新产生 | 2 份历史外部验证 JSON 从 E 盘转移至 G 盘项目内，逐文件 `match=true` |
| `experiments/Stage24ArchiveFix01/evidence/legacy_external/stage24-remote-verify.json` | 前置任务历史外部验证输出 | 原样转移，非本轮新跑 | 7,058 bytes，SHA-256 `d31e9fc9...`；原 `E:\stage24-remote-verify.json` 已删除；保留为历史证据，不作本轮新运行结果 |
| `experiments/Stage24ArchiveFix01/evidence/legacy_external/stage24-archive-remote-verify.json` | 前置任务历史外部验证输出 | 原样转移，非本轮新跑 | 16,007 bytes，SHA-256 `d65840ef...`；原 `E:\stage24-archive-remote-verify.json` 已删除；保留为历史证据 |
| `experiments/Stage24ArchiveFix01/evidence/protection_recheck.json` | 本轮保护复核脚本输出 | 新产生 | `scripts/verify_protection.mjs` 生成；核对 93 原始资产/60 审核资产零不匹配、GAPS blob、GAP-166～173 OPEN、保护远程 SHA、无 Stage36、变更范围授权 |
| `experiments/Stage24ArchiveFix01/STAGE24_DISK_AUDIT.json` | 本轮磁盘审计机器可读结果 | 新产生 | `scripts/write_disk_audit.mjs` 生成；21 项记录含必需字段；`failed_or_unresolved_items=0`；列出 E 盘清理/转移与项目内允许位置 |
| `experiments/Stage24ArchiveFix01/STAGE24_DISK_AUDIT_REPORT.md` | 本轮报告 | 新产生 | 项目根/允许盘确认、全盘清查范围、转移/清理与验证摘要 |
| `experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md` | 本轮独立验证报告 | 新产生 | 记录归档分支实际远程 HEAD 读取时间、方法、完整 SHA、分支名；区分 `ebe4d40` 与 `64695f2`；说明不自引用 |
| `experiments/Stage24ArchiveFix01/STAGE24_ARCHIVE_FIX_REPORT.md` | 本轮修正报告 | 新产生 | WP-A/WP-B 结果、保护边界、限制；修正分支自身最终 SHA 由外部记录 |
| `experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json` | 本轮 Manifest 一致性机器可读结果 | 新产生（在 Manifest 后生成，Manifest 明确排除） | `scripts/verify_manifest_consistency.mjs` 逐项比对实际索引 blob 字节/哈希与 Manifest 记录值；字段含 path/actual_bytes/manifest_recorded_bytes/actual_sha256/manifest_recorded_sha256/consistent |
| `experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md` | 本轮 Manifest 一致性报告 | 新产生（派生输出，Manifest 明确排除） | 汇总登记文件数、总字节、零不匹配、本次修正旧值→新值表、Manifest 自身外部测量与自引用限制说明 |
| `experiments/Stage24ArchiveFix01/STAGE24_STORAGE_POLICY_VALIDATION.md` | 本轮策略与验证报告 | 新产生 | 记录规则文件内容要点与本轮路径/清理/工具路径验证 |
| `experiments/Stage24ArchiveFix01/STAGE24_PROTECTION_RECHECK.md` | 本轮保护复核报告 | 新产生 | 引用 `evidence/protection_recheck.json` 与远程读取输出，列明基线与 GAP 保护结果 |
| `experiments/Stage24ArchiveFix01/README.md` | 本目录索引 | 新产生 | 交付文件列表与保护边界说明 |
| `experiments/Stage24ArchiveFix01/scripts/*.mjs` | 本轮审计/校验脚本 | 新产生 | 4 个可复现脚本：磁盘审计写入、保护复核、Manifest 重新生成、Manifest 一致性验证；均由 Git blob 哈希登记 |
| `00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md` | 本轮工作区规则文档 | 新产生 | WP-B04 要求；项目内后续所有 Agent 任务生效；分类为 `workspace_storage_policy_document` |
| `experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json` | 原归档 Manifest 的修正版本 | 本轮更新 | 重新计算全部登记文件 bytes/SHA-256、汇总与分类；明确 `archive_content_commit_sha` 与 `finalization_predecessor_commit_sha`/最终 HEAD、修正任务来源与排除项；不自引用自身哈希 |
| 8 份授权修订文档（总索引、两份 Stage24 README、`STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md`、官方归档 README/验证报告/Git 保护审计/官方归档报告） | 原归档文档的定点修订 | 本轮更新 | 记录 `original_bytes_before_fix`/`original_sha256_before_fix` 于 Manifest 行；不改变原始课程/审核资产，不伪造历史审核日期 |
| Stage24 原始课程资产 93 项、独立审核资产 60 项 | 原归档历史资产（`7af74da...` / `3c21fcc...` 来源） | 保留未改 | 以旧归档 Manifest 对比确认字节/SHA-256 零变化；不重置历史测试结果 |
| `00_Overview/GAPS.md`、Stage23/25/35 归档 | 历史保护对象 | 保留未改 | blob/远程 SHA 复核一致；GAP-166～173 保持 OPEN |

## 说明

- 本轮未重新运行 Stage24 Blender/Three.js/验证视频/测试套件，未改写 `validation/*.json` 或历史日志；所有测试数字仍为历史开发/审核记录，仅作为已归档证据存在。
- 本台账自身以及 Manifest/一致性结果同样不写入任何“自身提交的最终 SHA”；修正分支最终提交 SHA 由推送后外部读取记录，避免循环提交。