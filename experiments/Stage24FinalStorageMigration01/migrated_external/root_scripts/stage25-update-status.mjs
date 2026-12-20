import fs from 'node:fs';
const C1 = 'ee65e880a629ec72e1a1c0f09039d6e34302c9f2';
const ROOT = 'E:/stage25-archive01-wt';
function rep(rel, pairs) {
  const p = `${ROOT}/${rel}`;
  let t = fs.readFileSync(p, 'utf8');
  for (const [a, b, optional] of pairs) {
    if (!t.includes(a)) {
      if (optional) { console.log(`SKIP optional missing in ${rel}: ${a.slice(0, 70)}`); continue; }
      throw new Error(`MISSING in ${rel}: ${a}`);
    }
    t = t.split(a).join(b);
  }
  fs.writeFileSync(p, t, 'utf8');
  console.log('updated', rel);
}
rep('experiments/BridgeFoundation01/knowledge/stage25/README.md', [[
  '→ 正式归档进行中（归档分支 `archive/stage25-bridge-foundation-01`；最终归档提交 SHA 待正式归档提交推送成功后由元数据同步提交回填）',
  `→ 已正式归档（归档分支 \`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`）`
]]);
rep('experiments/BridgeFoundation01/STAGE25_REPORT.md', [
  ['状态：**两轮独立审核完成（`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`），正式归档进行中**（开发完成于 2026-12-16；FIX-01 2026-12-20；第二轮独立审核完成 2026-12-20；正式归档分支 `archive/stage25-bridge-foundation-01`，最终归档提交 SHA 待正式归档提交推送成功后回填）',
   `状态：**两轮独立审核完成（\`ACCEPTED_WITH_DISCLOSED_LIMITATIONS\`），已正式归档**（开发完成于 2026-12-16；FIX-01 2026-12-20；第二轮独立审核完成 2026-12-20；正式归档分支 \`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`）`],
  ['当前处于**正式归档进行中**（`archive/stage25-bridge-foundation-01`；最终归档提交 SHA 待正式归档提交推送成功后回填），具备归档资格并已获用户明确授权执行正式归档',
   `当前**已正式归档**（\`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`），具备归档资格并已获用户明确授权执行正式归档`],
  ['- **正式归档分支**：`archive/stage25-bridge-foundation-01`（从第二轮独立审核 HEAD `e062df6…` 创建）；正式归档提交 SHA 与最终归档 HEAD 记录于 `experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md`、`STAGE25_ARCHIVE_MANIFEST.json` 与远程分支（推送成功后由元数据同步提交回填，避免自引用）。',
   `- **正式归档分支**：\`archive/stage25-bridge-foundation-01\`（从第二轮独立审核 HEAD \`e062df6…\` 创建）；正式归档提交 SHA \`${C1}\`；最终归档 HEAD 为基于该提交的元数据同步提交（其精确 SHA 由远程分支 \`archive/stage25-bridge-foundation-01\` 与 WP-08 远程自检/最终交付报告记录，不在提交内容中自引用）。报告与 Manifest：\`experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md\`、\`STAGE25_ARCHIVE_MANIFEST.json\`。`],
]);
rep('README.md', [[
  '两轮独立审核完成 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，正式归档进行中 `archive/stage25-bridge-foundation-01`，最终归档提交 SHA 待推送成功后回填；',
  `两轮独立审核完成 \`ACCEPTED_WITH_DISCLOSED_LIMITATIONS\`，已正式归档 \`archive/stage25-bridge-foundation-01\`（正式归档提交 \`${C1}\`）；`
]]);
rep('experiments/BridgeFoundation01/README.md', [
  ['Stage 25 两轮独立审核完成正式归档中', 'Stage 25 两轮独立审核完成已正式归档'],
  ['当前处于**正式归档进行中**（归档分支 `archive/stage25-bridge-foundation-01`；最终归档提交 SHA 待正式归档提交推送成功后回填）',
   `当前**已正式归档**（归档分支 \`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`）`],
  ['Stage 25 两轮独立审核完成、正式归档进行中', 'Stage 25 两轮独立审核完成、已正式归档'],
  ['当前正式归档进行中（`archive/stage25-bridge-foundation-01`；最终归档提交 SHA 待推送成功后回填）',
   `已正式归档（\`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`）`],
]);
rep('experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md', [
  ['正式归档进行中：归档分支 `archive/stage25-bridge-foundation-01`（基于第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43`），最终归档提交 SHA 待归档提交推送成功后回填；',
   `已正式归档：归档分支 \`archive/stage25-bridge-foundation-01\`（基于第二轮独立审核提交 \`e062df6bbb65f604b4815eb2c83dd9c250714d43\`），正式归档提交 \`${C1}\`；`],
  ['，正式归档进行中', '，已正式归档'],
  ['正式归档进行中（`archive/stage25-bridge-foundation-01`，归档提交 SHA 待回填）',
   `已正式归档（\`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`）`],
  ['正式归档进行中（`archive/stage25-bridge-foundation-01`；最终归档提交 SHA 待归档提交推送成功后回填）',
   `已正式归档（\`archive/stage25-bridge-foundation-01\`，正式归档提交 \`${C1}\`）`],
]);
rep('experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md', [
  ['归档状态：**正式归档进行中（commit1 内容冻结阶段，等待归档提交与元数据同步提交）**',
   `归档状态：**已正式归档（两阶段：commit1 正式归档提交 \`${C1}\` + commit2 元数据同步提交）**`],
  ['| 正式归档提交 SHA（commit1） | `ARCHIVE_COMMIT_SHA_PENDING` |', `| 正式归档提交 SHA（commit1） | \`${C1}\` |`],
  ['| 最终归档 HEAD（commit2 元数据同步提交） | `FINAL_ARCHIVE_HEAD_PENDING`（元数据同步提交 SHA 由远程 `refs/heads/archive/stage25-bridge-foundation-01` 与 WP-08 远程自检记录确认，不在提交内容中自引用） |',
   '| 最终归档 HEAD（commit2 元数据同步提交） | 元数据同步提交（commit2）；精确 SHA 以远程 `refs/heads/archive/stage25-bridge-foundation-01` HEAD 与 WP-08 远程自检/最终交付报告为准（Git 提交内容不能自引用自身 SHA） |'],
]);
rep('experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_VALIDATION_REPORT.md', [[
  '> 归档分支：`archive/stage25-bridge-foundation-01` ｜ 归档提交 SHA：`ARCHIVE_COMMIT_SHA_PENDING` ｜ 最终归档 HEAD：`FINAL_ARCHIVE_HEAD_PENDING`',
  `> 归档分支：\`archive/stage25-bridge-foundation-01\` ｜ 正式归档提交 SHA：\`${C1}\` ｜ 最终归档 HEAD：元数据同步提交（commit2；精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）`
]]);
rep('experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_PROTECTION_AUDIT.md', [[
  '> 归档提交 SHA：`ARCHIVE_COMMIT_SHA_PENDING` ｜ 最终归档 HEAD：`FINAL_ARCHIVE_HEAD_PENDING`',
  `> 正式归档提交 SHA：\`${C1}\` ｜ 最终归档 HEAD：元数据同步提交（commit2；精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）`
]]);
rep('experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_EVIDENCE_LEDGER.md', [[
  '> 归档提交 SHA：`ARCHIVE_COMMIT_SHA_PENDING` ｜ 最终归档 HEAD：`FINAL_ARCHIVE_HEAD_PENDING`',
  `> 正式归档提交 SHA：\`${C1}\` ｜ 最终归档 HEAD：元数据同步提交（commit2；精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）`
]]);
rep('experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_README.md', [
  ['- 归档提交 SHA：`ARCHIVE_COMMIT_SHA_PENDING`', `- 正式归档提交 SHA：\`${C1}\``],
  ['- 最终归档 HEAD（元数据同步提交）：`FINAL_ARCHIVE_HEAD_PENDING`',
   '- 最终归档 HEAD（元数据同步提交）：元数据同步提交（commit2）；精确 SHA 以远程分支 `archive/stage25-bridge-foundation-01` HEAD 与 WP-08 自检/最终交付记录为准'],
]);