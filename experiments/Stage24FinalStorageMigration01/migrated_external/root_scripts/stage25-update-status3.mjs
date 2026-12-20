import fs from 'node:fs';
const ROOT = 'E:/stage25-archive01-wt/experiments/Stage25OfficialArchive';
function rep(file, pairs) {
  const p = `${ROOT}/${file}`;
  let t = fs.readFileSync(p, 'utf8');
  for (const [a, b] of pairs) {
    if (!t.includes(a)) throw new Error(`MISSING in ${file}: ${a.slice(0, 60)}`);
    t = t.split(a).join(b);
  }
  fs.writeFileSync(p, t, 'utf8');
  console.log('updated', file);
}
rep('STAGE25_ARCHIVE_EVIDENCE_LEDGER.md', [
  ['最终归档 HEAD：元数据同步提交（commit2；精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）',
   '最终归档 HEAD：后续元数据/Manifest 同步提交（最终 HEAD 以远程分支 `refs/heads/archive/stage25-bridge-foundation-01` 为准；精确 SHA 由 WP-08 自检/最终交付记录）'],
  ['- WP-08 归档后远程自检：将在 commit1 推送、commit2 元数据同步推送后执行 `git ls-remote origin`、从远程归档分支重新读取 Manifest/文件并比对哈希、核对分支/保护状态；结果记录于最终交付回复（不为此追加第三提交，遵守两阶段归档流程）。',
   '- WP-08 归档后远程自检：在正式归档提交及后续元数据/Manifest 哈希基准同步提交推送后执行 `git ls-remote origin`、从远程归档分支重新读取 Manifest/文件并比对 Git blob 哈希、核对分支/保护状态；结果记录于最终交付回复与自检记录（不追加自引用提交）。'],
]);
rep('STAGE25_OFFICIAL_ARCHIVE_REPORT.md', [
  ['归档状态：**已正式归档（两阶段：commit1 正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2` + commit2 元数据同步提交）**',
   '归档状态：**已正式归档（正式归档提交 commit1 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2` + 后续元数据/Manifest 同步提交；最终 HEAD 以远程分支为准）**'],
  ['| 最终归档 HEAD（commit2 元数据同步提交） | 元数据同步提交（commit2）；精确 SHA 以远程 `refs/heads/archive/stage25-bridge-foundation-01` HEAD 与 WP-08 远程自检/最终交付报告为准（Git 提交内容不能自引用自身 SHA） |',
   '| 最终归档 HEAD（后续元数据同步提交） | 后续元数据/Manifest 同步提交；精确 SHA 以远程 `refs/heads/archive/stage25-bridge-foundation-01` HEAD 与 WP-08 远程自检/最终交付报告为准（Git 提交内容不能自引用自身 SHA） |'],
  ['归档分支策略：归档分支以第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43` 为基础；采用两阶段提交——commit1 冻结文档修正、归档报告、Manifest、验证证据；推送并记录 commit1 实际 SHA 后，commit2 仅同步归档状态与 commit1 实际 SHA 元数据并重生成 Manifest，不改变课程原始资产；不修改 `main`、Stage 24、Stage 35、GAP、两轮独立审核报告、FIX-01 报告与原始模型/视频/截图；不启动 Stage 36。',
   '归档分支策略：归档分支以第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43` 为基础；采用分阶段提交——commit1 冻结文档修正、归档报告、Manifest、验证证据；推送并记录 commit1 实际 SHA 后，后续元数据同步提交补齐归档状态与 commit1 实际 SHA，并将 Manifest 哈希基准规范为 Git blob 字节后重新生成 Manifest；所有后续提交均不改变课程原始资产；不修改 `main`、Stage 24、Stage 35、GAP、两轮独立审核报告、FIX-01 报告与原始模型/视频/截图；不启动 Stage 36。'],
  ['commit2 元数据同步后写“已正式归档”并回填 commit1 实际 SHA。',
   '后续元数据同步后写“已正式归档”并回填 commit1 实际 SHA。'],
]);
rep('STAGE25_ARCHIVE_README.md', [
  ['- 最终归档 HEAD（元数据同步提交）：元数据同步提交（commit2）；精确 SHA 以远程分支 `archive/stage25-bridge-foundation-01` HEAD 与 WP-08 自检/最终交付记录为准',
   '- 最终归档 HEAD（后续元数据/Manifest 同步提交）：精确 SHA 以远程分支 `archive/stage25-bridge-foundation-01` HEAD 与 WP-08 自检/最终交付记录为准'],
]);
rep('STAGE25_ARCHIVE_VALIDATION_REPORT.md', [
  ['最终归档 HEAD：元数据同步提交（commit2；精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）',
   '最终归档 HEAD：后续元数据/Manifest 同步提交（精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）'],
]);
rep('STAGE25_ARCHIVE_PROTECTION_AUDIT.md', [
  ['最终归档 HEAD：元数据同步提交（commit2；精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）',
   '最终归档 HEAD：后续元数据/Manifest 同步提交（精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）'],
]);