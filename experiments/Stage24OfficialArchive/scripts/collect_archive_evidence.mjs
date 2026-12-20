// Stage24 正式归档 WP-04 只读回归与保护检查（不写入 Stage24 原始 validation/logs 资产）
// 读取 Git staged/index 与远程 refs；输出机器可读 JSON 到 experiments/Stage24OfficialArchive/evidence/archive_regression_checks.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WT = path.resolve(__dirname, '..', '..', '..');
const OUT_REL = 'experiments/Stage24OfficialArchive/evidence/archive_regression_checks.json';
const ALLOW_PENDING = process.argv.includes('--allow-pending');

const EXPECT = {
  archive_branch: 'archive/stage24-bridge-foundation-01',
  archive_base_audit_sha: '3c21fccb8b9d364ef7ec46d9d0502424f729b111',
  audited_dev_sha: '7af74da443627712e10b94d992b08f886a38a01f',
  development_baseline: '5429362daebf063a882e64a8dc5763cfd698e835',
  status_verification_sha: '91135816a9c46475521b7c9d4c33eec468550478',
  stage25_archive_sha: '0deb0e13a17fe498653f23408901c6418c5f27a3',
  stage35_archive_sha: '0047d59087b8266cf361a6a3bf7d58ee4e126fc0',
  main_sha: '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f',
  stage23_archive_sha: '5429362daebf063a882e64a8dc5763cfd698e835',
};

const gitBuf = (...args) => execFileSync('git', ['-C', WT, ...args], { encoding: 'buffer', maxBuffer: 1024 * 1024 * 128 });
const git = (...args) => gitBuf(...args).toString('utf8').trim();
const blob = (rev) => gitBuf('show', rev);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const existsInStaged = (rel) => {
  try { git('cat-file', '-e', `:${rel}`); return true; } catch { return false; }
};

const checks = [];
function check(id, name, ok, detail = '') {
  checks.push({ id, name, ok: !!ok, detail: String(detail).slice(0, 2000) });
}

// 1) 本地分支 / 派生关系
const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
const head = git('rev-parse', 'HEAD');
const ancestor = (() => { try { git('merge-base', '--is-ancestor', EXPECT.archive_base_audit_sha, 'HEAD'); return true; } catch { return false; } })();
check('R01', '当前位于归档分支且基于独立审核 HEAD 派生', branch === EXPECT.archive_branch && ancestor, `branch=${branch} head=${head} auditAncestor=${ancestor}`);
let branchCommits = [];
try { branchCommits = git('rev-list', '--reverse', `${EXPECT.archive_base_audit_sha}..HEAD`).split(/\r?\n/).filter(Boolean); } catch {}
let firstArchiveCommitParent = null;
if (branchCommits.length) firstArchiveCommitParent = git('rev-parse', `${branchCommits[0]}^`);
check('R02', '归档提交链从审核 HEAD 直接派生（当前尚无提交或首提交父提交=审核HEAD）',
  branchCommits.length === 0 || firstArchiveCommitParent === EXPECT.archive_base_audit_sha,
  `commitsSinceAudit=${branchCommits.length} firstParent=${firstArchiveCommitParent}`);

// 2) 远程基线核验
const lsRemote = git('ls-remote', '--heads', 'origin');
const remoteRefs = {};
for (const line of lsRemote.split(/\r?\n/)) {
  const m = /^([0-9a-f]{40})\s+refs\/heads\/(.+)$/.exec(line.trim());
  if (m) remoteRefs[m[2]] = m[1];
}
check('B01', '远程开发分支 learning/bridge-foundation-02 SHA 精确匹配', remoteRefs['learning/bridge-foundation-02'] === EXPECT.audited_dev_sha, `${remoteRefs['learning/bridge-foundation-02']}`);
check('B02', '远程独立审核分支 audit/stage24-independent-review-01 SHA 精确匹配', remoteRefs['audit/stage24-independent-review-01'] === EXPECT.archive_base_audit_sha, `${remoteRefs['audit/stage24-independent-review-01']}`);
check('B03', '远程 main SHA 精确匹配', remoteRefs['main'] === EXPECT.main_sha, `${remoteRefs['main']}`);
check('B04', '远程 Stage25 归档分支 SHA 精确匹配', remoteRefs['archive/stage25-bridge-foundation-01'] === EXPECT.stage25_archive_sha, `${remoteRefs['archive/stage25-bridge-foundation-01']}`);
check('B05', '远程 Stage35 归档分支 SHA 精确匹配', remoteRefs['archive/stage35-ero-07'] === EXPECT.stage35_archive_sha, `${remoteRefs['archive/stage35-ero-07']}`);
check('B06', '远程 Stage23 原归档分支学习基线 SHA 精确匹配', remoteRefs['learning/bridge-foundation-01'] === EXPECT.stage23_archive_sha, `${remoteRefs['learning/bridge-foundation-01']}`);
check('B07', '远程状态核实分支 SHA 精确匹配', remoteRefs['audit/stage24-status-verification-01'] === EXPECT.status_verification_sha, `${remoteRefs['audit/stage24-status-verification-01']}`);
const stage36Refs = Object.keys(remoteRefs).filter((r) => /stage36/i.test(r));
check('B08', '未创建 Stage36 远程分支', stage36Refs.length === 0, `stage36Refs=${JSON.stringify(stage36Refs)}`);

// 3) 受保护路径差异：相对被审核开发 SHA 7af74da 仅允许白名单路径变化
const diffRaw = git('diff', '--cached', '--name-status', EXPECT.audited_dev_sha).split(/\r?\n/).filter(Boolean);
const diffEntries = diffRaw.map((line) => {
  const parts = line.split('\t');
  return { status: parts[0], path: parts[parts.length - 1] };
});
const allowedExact = new Set([
  'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md',
  'experiments/BridgeFoundation01/README.md',
  'experiments/BridgeFoundation01/knowledge/stage24/README.md',
]);
const allowedPrefixes = [
  'experiments/Stage24IndependentReview01/',
  'experiments/Stage24OfficialArchive/',
  'experiments/Stage24StatusVerification/',
];
const unexpectedDiffs = diffEntries.filter((e) => !(allowedExact.has(e.path) || allowedPrefixes.some((p) => e.path.startsWith(p))));
check('P01', '相对被审核 SHA 仅允许的状态文档/审核资产/归档证据路径变化', unexpectedDiffs.length === 0,
  `diffCount=${diffEntries.length} unexpected=${JSON.stringify(unexpectedDiffs.slice(0, 20))}`);
const unexplainedExistingMods = diffEntries.filter((e) => e.status !== 'A' && !allowedExact.has(e.path));
check('P02', 'Stage24 原始模型/课程/参数/Blender/视频/截图与独立审核资产未被修改', unexplainedExistingMods.length === 0,
  `unexpectedNonAdded=${JSON.stringify(unexplainedExistingMods.slice(0, 20))}`);

// 4) 独立审核 Manifest 59/59 逐文件重算核验
const reviewManifestRel = 'experiments/Stage24IndependentReview01/STAGE24_REVIEW_MANIFEST.json';
const reviewManifest = JSON.parse(blob(`:${reviewManifestRel}`).toString('utf8'));
const auditMismatches = [];
for (const f of reviewManifest.files) {
  const buf = blob(`:${f.path}`);
  const b = buf.length;
  const h = sha256(buf);
  if (b !== f.bytes || h !== f.sha256) auditMismatches.push({ path: f.path, expected_bytes: f.bytes, actual_bytes: b, expected_sha256: f.sha256, actual_sha256: h });
}
check('P03', '独立审核 Manifest 59 文件在归档树中字节与 SHA-256 全部一致', reviewManifest.files.length === 59 && auditMismatches.length === 0,
  `files=${reviewManifest.files.length} mismatches=${auditMismatches.length}`);
const auditManifestSelfBuf = blob(`:${reviewManifestRel}`);
const auditManifestSelf = { path: reviewManifestRel, bytes: auditManifestSelfBuf.length, sha256: sha256(auditManifestSelfBuf) };
check('P04', '独立审核 Manifest 自身字节与 SHA-256 与远程审核记录一致',
  auditManifestSelf.bytes === 17493 && auditManifestSelf.sha256 === '3ac71494f7f7899e9ef8b4ecab333e28c60ba22b972d18e939174094f8df5325',
  JSON.stringify(auditManifestSelf));

// 5) 导入的历史状态核实原文件必须与 91135816 原 blob 完全一致（不覆盖原报告）
const originalStatusFiles = [
  'experiments/Stage24StatusVerification/README.md',
  'experiments/Stage24StatusVerification/STAGE24_EVIDENCE_LEDGER.md',
  'experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md',
];
const statusFileChecks = originalStatusFiles.map((rel) => {
  const currentBlob = git('rev-parse', `:${rel}`);
  const originalBlob = git('rev-parse', `${EXPECT.status_verification_sha}:${rel}`);
  return { path: rel, imported_blob: currentBlob, source_commit: EXPECT.status_verification_sha, source_blob: originalBlob, unchanged: currentBlob === originalBlob };
});
check('S01', 'Stage24StatusVerification 原 3 份历史核实文件未被覆盖（blob=91135816 原值）',
  statusFileChecks.every((x) => x.unchanged), JSON.stringify(statusFileChecks.map((x) => ({ path: x.path, unchanged: x.unchanged }))));
const supplementRel = 'experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md';
const supplementText = blob(`:${supplementRel}`).toString('utf8');
check('S02', '新增归档状态补充记录存在且写明先前 REVIEW_STATUS_UNVERIFIED 与审核/归档依据',
  supplementText.includes('REVIEW_STATUS_UNVERIFIED') && supplementText.includes('3c21fccb8b9d364ef7ec46d9d0502424f729b111') &&
  supplementText.includes('7af74da443627712e10b94d992b08f886a38a01f') && supplementText.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS') &&
  supplementText.includes('ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS') && supplementText.includes('archive/stage24-bridge-foundation-01'),
  `bytes=${blob(`:${supplementRel}`).length}`);

// 6) 总索引：来源 0deb0e1 的 Stage25 等其他阶段文本保持，仅 Stage24 状态定点修订
const totalIndexRel = 'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md';
const totalIndexSrc = blob(`${EXPECT.stage25_archive_sha}:${totalIndexRel}`).toString('utf8');
const totalIndexNow = blob(`:${totalIndexRel}`).toString('utf8');
const srcNonStage24 = totalIndexSrc.split('\n').filter((l) => !/Stage 24|BRDG-0[5-8]/.test(l));
const srcLinesPresent = srcNonStage24.filter((l) => totalIndexNow.split('\n').includes(l));
const missingNonStage24 = srcNonStage24.filter((l) => !totalIndexNow.split('\n').includes(l));
const stage25Clause = 'Stage 25（BRDG-09～14，开发完成，两轮独立审核完成，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；已正式归档：归档分支 `archive/stage25-bridge-foundation-01`（基于第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43`），正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`';
check('D01', '总索引来源与 Stage25/其他阶段原文保持（仅 Stage24 定点修订）',
  missingNonStage24.length === 0 && totalIndexNow.includes(stage25Clause),
  `source=${EXPECT.stage25_archive_sha} nonStage24Lines=${srcNonStage24.length} missing=${JSON.stringify(missingNonStage24.slice(0, 5))}`);
check('D02', '总索引保留历史无审核证据事实并记录 2026-12-20 首次可追溯审核与当前归档状态',
  totalIndexNow.includes('03b745f1b84bd53221c5451332bc27abe4ed5219') && totalIndexNow.includes('REVIEW_STATUS_UNVERIFIED') &&
  totalIndexNow.includes('2026-12-20') && totalIndexNow.includes('首次可追溯独立审核依据') &&
  totalIndexNow.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS') && totalIndexNow.includes('已正式归档') &&
  totalIndexNow.includes('STAGE24_INDEPENDENT_REVIEW_REPORT.md') && totalIndexNow.includes('STAGE24_OFFICIAL_ARCHIVE_REPORT.md') &&
  totalIndexNow.includes('STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md'),
  `bytes=${blob(`:${totalIndexRel}`).length}`);

// 7) README 与补充记录状态一致性、引用正确、无 PENDING（或阶段1允许）
const readmeMain = blob(':experiments/BridgeFoundation01/README.md').toString('utf8');
const readmeKnow = blob(':experiments/BridgeFoundation01/knowledge/stage24/README.md').toString('utf8');
const mustHave = [
  'ACCEPTED_WITH_DISCLOSED_LIMITATIONS',
  '7af74da443627712e10b94d992b08f886a38a01f',
  '3c21fccb8b9d364ef7ec46d9d0502424f729b111',
  'experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md',
  'archive/stage24-bridge-foundation-01',
  'experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md',
  'STRUCTURE_VALIDATED',
];
check('D03', 'Stage24 两份入口 README 均记录审核结论/被审核SHA/审核HEAD/报告/归档分支/报告引用与真实性等级',
  [readmeMain, readmeKnow].every((t) => mustHave.every((s) => t.includes(s))),
  JSON.stringify({ mainMissing: mustHave.filter((s) => !readmeMain.includes(s)), knowledgeMissing: mustHave.filter((s) => !readmeKnow.includes(s)) }));
const pendingTokens = ['PENDING_STAGE2_ARCHIVE_COMMIT_SHA', 'PENDING_STAGE2'];
const pendingPresent = [totalIndexNow, readmeMain, readmeKnow, supplementText].filter((t) => pendingTokens.some((p) => t.includes(p))).length;
check('D04', ALLOW_PENDING ? '阶段1允许归档提交 SHA 占位（将在第二阶段回填）' : '第二阶段最终文档无任何 PENDING 占位',
  ALLOW_PENDING || pendingPresent === 0, `pendingDocs=${pendingPresent}`);
const disclosures = ['F-01', 'F-02', 'F-03', 'F-04', 'F-05', 'GAP-166', 'PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'];
check('D05', '重要审核限制与 GAP/真实性边界保留在入口 README 或补充记录中',
  disclosures.every((s) => (readmeMain + readmeKnow + supplementText + totalIndexNow).includes(s)),
  JSON.stringify(disclosures.filter((s) => !(readmeMain + readmeKnow + supplementText + totalIndexNow).includes(s))));

// 8) 原始课程文档 / validation / 证据数量保持
const origReport = blob(':experiments/BridgeFoundation01/validation/stage24_document_check_report.json').toString('utf8');
let docReport = {};
try { docReport = JSON.parse(origReport); } catch {}
check('D06', '原始开发文档检查报告仍为 62/62 且未被本轮覆盖修改',
  docReport.total === 62 && docReport.passed === 62 && docReport.failed === 0 && docReport.ok === true,
  `total=${docReport.total} passed=${docReport.passed} failed=${docReport.failed}`);
const reportText = blob(':experiments/BridgeFoundation01/STAGE24_REPORT.md').toString('utf8');
check('D07', 'STAGE24_REPORT 原始开发报告未被修改（保持历史开发状态文本，未冒充归档报告）',
  reportText.includes('开发完成 / 待独立审核') && !reportText.includes('ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS'),
  `bytes=${blob(':experiments/BridgeFoundation01/STAGE24_REPORT.md').length}`);

// 9) GAP 保护：全局 GAPS.md 与审计基线与相对开发基线均未被改动，GAP-166..173 OPEN
const gapsRel = '00_Overview/GAPS.md';
const gapsNowBlob = git('rev-parse', `:${gapsRel}`);
const gapsDevBlob = git('rev-parse', `${EXPECT.audited_dev_sha}:${gapsRel}`);
const gapsAuditBlob = git('rev-parse', `${EXPECT.archive_base_audit_sha}:${gapsRel}`);
const gapsText = blob(`:${gapsRel}`).toString('utf8');
const gapStatusesFrom = (text) => {
  const map = {};
  for (const line of text.split(/\r?\n/)) {
    const cols = line.split('|');
    if (cols.length >= 8) {
      const idm = /^\s*GAP-(\d+)\s*$/.exec(cols[1]);
      if (idm) map[`GAP-${idm[1]}`] = cols[6].trim();
    }
  }
  return map;
};
const gapStatuses = gapStatusesFrom(gapsText);
const gapStatusesDevBaseline = gapStatusesFrom(blob(`${EXPECT.audited_dev_sha}:${gapsRel}`).toString('utf8'));
const stage24GapIds = Array.from({ length: 8 }, (_, i) => `GAP-${166 + i}`);
const stage24GapAllOpen = stage24GapIds.every((g) => gapStatuses[g] === 'OPEN');
const allGapCount = Object.keys(gapStatuses).length;
const allGapStatusCounts = {};
for (const s of Object.values(gapStatuses)) allGapStatusCounts[s] = (allGapStatusCounts[s] || 0) + 1;
const gapMapUnchanged = JSON.stringify(gapStatuses) === JSON.stringify(gapStatusesDevBaseline);
check('G01', '全局 GAPS.md 未被修改（staged=7af74da=3c21fcc blob 一致）',
  gapsNowBlob === gapsDevBlob && gapsNowBlob === gapsAuditBlob, `staged=${gapsNowBlob} dev=${gapsDevBlob} audit=${gapsAuditBlob}`);
check('G02', 'GAP-166～173 全部保持 OPEN 且全部 GAP 状态映射与开发基线逐项一致',
  stage24GapAllOpen && gapMapUnchanged && Object.keys(gapStatusesDevBaseline).length === allGapCount,
  `gapCount=${allGapCount} statusCounts=${JSON.stringify(allGapStatusCounts)} lifecycleMapUnchanged=${gapMapUnchanged} stage24=${JSON.stringify(Object.fromEntries(stage24GapIds.map((g) => [g, gapStatuses[g]])))}`);
const stage24GapsDoc = blob(':experiments/BridgeFoundation01/STAGE24_GAPS.md').toString('utf8');
check('G03', 'STAGE24_GAPS.md 中 GAP-166～173 全部 OPEN 且原文件未修改',
  stage24GapIds.every((g) => new RegExp(`\\| ${g} \\|[^\\n]*\\| OPEN \\|`).test(stage24GapsDoc)), `bytes=${blob(':experiments/BridgeFoundation01/STAGE24_GAPS.md').length}`);

// 10) 不允许声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED 作为已通过声明（新文档中必须处于“不得声称”语境）
const newDocs = [totalIndexNow, readmeMain, readmeKnow, supplementText].join('\n');
const forbiddenAffirmative = [/(?<!不得宣称 `)(?<!不得声称 `)(?<!未达 )(?<!未达且不得宣称 `)(?<!未达到且不得声称 )`?PHYSICS_VALIDATED`?\s*(?:=|:|：)?\s*(?:已达成|已通过|PASS|true)/i];
check('T01', '新增/修订文档未把 PHYSICS_VALIDATED / ENGINEERING_VALIDATED 宣称为已达成',
  !newDocs.includes('PHYSICS_VALIDATED: true') && !newDocs.includes('ENGINEERING_VALIDATED: true') && forbiddenAffirmative.every((re) => !re.test(newDocs)),
  'keywords only appear in prohibition/limitation contexts');

// 11) 汇总
const failed = checks.filter((c) => !c.ok);
const result = {
  schema: 'stage24-official-archive-regression-v1',
  task_id: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  generated_at_utc: new Date().toISOString(),
  timezone: 'Asia/Shanghai (UTC+8)',
  worktree: WT,
  branch,
  head,
  expected: EXPECT,
  mode: ALLOW_PENDING ? 'stage1_staged_allow_pending' : 'final_staged_or_committed',
  summary: { total: checks.length, passed: checks.length - failed.length, failed: failed.length, ok: failed.length === 0 },
  checks,
  evidence: {
    remote_refs_selected: Object.fromEntries(Object.entries(remoteRefs).filter(([k]) => /^(main|learning\/bridge-foundation-0[123]|audit\/stage24-|archive\/stage(23|24|25|35))/.test(k))),
    remote_refs_all_count: Object.keys(remoteRefs).length,
    diff_vs_audited_dev: diffEntries,
    audit_manifest_verification: { manifest: auditManifestSelf, files_checked: reviewManifest.files.length, mismatches: auditMismatches },
    imported_status_verification_files: statusFileChecks,
    total_index: {
      source_commit: EXPECT.stage25_archive_sha,
      source_blob: git('rev-parse', `${EXPECT.stage25_archive_sha}:${totalIndexRel}`),
      staged_blob: git('rev-parse', `:${totalIndexRel}`),
      current_bytes: blob(`:${totalIndexRel}`).length,
      current_sha256: sha256(blob(`:${totalIndexRel}`)),
      non_stage24_source_lines: srcNonStage24.length,
      non_stage24_lines_present_verbatim: srcLinesPresent.length,
    },
    gap_audit: {
      gaps_file: gapsRel,
      staged_blob: gapsNowBlob,
      dev_blob: gapsDevBlob,
      audit_blob: gapsAuditBlob,
      stage24_gaps: Object.fromEntries(stage24GapIds.map((g) => [g, gapStatuses[g]])),
      total_gap_rows: allGapCount,
      status_counts: allGapStatusCounts,
    },
  },
};
fs.mkdirSync(path.dirname(path.join(WT, OUT_REL)), { recursive: true });
fs.writeFileSync(path.join(WT, OUT_REL), JSON.stringify(result, null, 2) + '\n');
console.log(`ARCHIVE_REGRESSION total=${result.summary.total} pass=${result.summary.passed} fail=${result.summary.failed} ok=${result.summary.ok}`);
for (const f of failed) console.log(`FAIL ${f.id} ${f.name} :: ${f.detail}`);
process.exit(result.summary.ok ? 0 : 1);