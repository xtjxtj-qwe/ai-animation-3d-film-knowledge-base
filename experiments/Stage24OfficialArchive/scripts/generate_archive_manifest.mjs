// 生成 Stage24 正式归档 Manifest：按 Git staged blob 规范字节计算，明确区分四类资产
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WT = path.resolve(__dirname, '..', '..', '..');
const ARCHIVE_ROOT = 'experiments/Stage24OfficialArchive';
const MANIFEST_REL = `${ARCHIVE_ROOT}/STAGE24_ARCHIVE_MANIFEST.json`;
const AUDITED_DEV = '7af74da443627712e10b94d992b08f886a38a01f';
const AUDIT_HEAD = '3c21fccb8b9d364ef7ec46d9d0502424f729b111';
const DEV_BASE = '5429362daebf063a882e64a8dc5763cfd698e835';
const STAGE25 = '0deb0e13a17fe498653f23408901c6418c5f27a3';
const STATUS_VER = '91135816a9c46475521b7c9d4c33eec468550478';
const MAIN = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const STAGE35 = '0047d59087b8266cf361a6a3bf7d58ee4e126fc0';
const GEN_AT = new Date().toISOString();
const HASH_METHOD = 'SHA-256 over Git blob canonical bytes (LF-normalized text, binary unchanged)';

const gitBuf = (...args) => execFileSync('git', ['-C', WT, ...args], { encoding: 'buffer', maxBuffer: 1024 * 1024 * 128 });
const git = (...args) => gitBuf(...args).toString('utf8').trim();
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const stagedFiles = (prefix) => git('ls-files', '-z', '--cached', '--', prefix).toString('utf8').split('\0').filter(Boolean).sort();

function record(rel, category, opts = {}) {
  const buf = gitBuf('show', `:${rel}`);
  return {
    path: rel,
    bytes: buf.length,
    sha256: sha256(buf),
    category,
    asset_group: opts.asset_group || null,
    revision_type: opts.revision_type || null,
    stage: 'Stage24',
    archive_source: opts.archive_source || 'local staged archive tree',
    archive_version: opts.archive_version || 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
    generated_at_utc: GEN_AT,
    hash_method: HASH_METHOD,
  };
}

// 1) Stage24 原始课程资产：来自被审核 SHA 7af74da，排除本次允许修订的状态文档
const matchedOriginal = git('ls-tree', '-r', '--name-only', AUDITED_DEV, '--', 'experiments/BridgeFoundation01')
  .split(/\r?\n/).filter(Boolean)
  .filter((rel) => /stage24|BRDG-0[5-8]/.test(rel))
  .filter((rel) => rel !== 'experiments/BridgeFoundation01/knowledge/stage24/README.md');
const originalAssets = matchedOriginal.map((rel) => {
  let group = 'other';
  if (/\/lessons\//.test(rel)) group = 'lesson_document';
  else if (/\/knowledge\/stage24\//.test(rel)) group = 'knowledge_document';
  else if (/\/config\//.test(rel)) group = 'parameter_source';
  else if (/\/src\//.test(rel)) group = 'source_code';
  else if (/\/assets\//.test(rel)) group = 'model_dump_or_blender_asset';
  else if (/\/drawings\/stage24\//.test(rel)) group = 'svg_drawing';
  else if (/\/renders\/stage24\//.test(rel)) group = 'render_screenshot_or_video';
  else if (/\/validation\//.test(rel)) group = 'validation_report';
  else if (/\/logs\//.test(rel)) group = 'execution_log';
  else if (/\/tests\//.test(rel)) group = 'test_script';
  else if (/STAGE24_REPORT\.md$/.test(rel)) group = 'development_report';
  else if (/STAGE24_GAPS\.md$/.test(rel)) group = 'gap_list';
  return record(rel, 'stage24_original_course_asset', {
    asset_group: group,
    archive_source: `learning/bridge-foundation-02@${AUDITED_DEV}`,
    archive_version: 'Stage24-development-audited-7af74da',
  });
});

// 2) Stage24 独立审核资产：全部 60 文件（含审核 Manifest 自身）
const reviewManifestRel = 'experiments/Stage24IndependentReview01/STAGE24_REVIEW_MANIFEST.json';
const reviewManifest = JSON.parse(gitBuf('show', `:${reviewManifestRel}`).toString('utf8'));
const reviewManifestFiles = reviewManifest.files.map((f) => {
  let group = 'review_report';
  if (f.path.endsWith('/README.md')) group = 'review_readme';
  else if (f.path.includes('/evidence/logs/')) group = 'raw_test_log';
  else if (f.path.includes('/evidence/results/')) group = 'rerun_result_json';
  else if (f.path.includes('/evidence/screenshots/')) group = 'screenshot_or_video_frame';
  else if (f.path.includes('/scripts/')) group = 'reproducibility_script';
  else if (f.path.includes('/evidence/')) group = 'evidence_metadata';
  return record(f.path, 'stage24_independent_review_asset', {
    asset_group: group,
    archive_source: `audit/stage24-independent-review-01@${AUDIT_HEAD}`,
    archive_version: 'TASK-STAGE24-INDEPENDENT-REVIEW-01',
  });
});
const reviewManifestSelf = record(reviewManifestRel, 'stage24_independent_review_asset', {
  asset_group: 'review_manifest',
  archive_source: `audit/stage24-independent-review-01@${AUDIT_HEAD}`,
  archive_version: 'TASK-STAGE24-INDEPENDENT-REVIEW-01',
});
const independentReviewAssets = [...reviewManifestFiles, reviewManifestSelf].sort((a, b) => a.path.localeCompare(b.path));

// 3) 本次归档状态修订文件
const revisionDefs = [
  {
    rel: 'experiments/BridgeFoundation01/README.md',
    revision_type: 'modified_status_entry_readme',
    archive_source: `archive base 3c21fcc / dev ${AUDITED_DEV}; WP-02 status revision`,
    archive_version: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  },
  {
    rel: 'experiments/BridgeFoundation01/knowledge/stage24/README.md',
    revision_type: 'modified_status_knowledge_readme',
    archive_source: `archive base 3c21fcc / dev ${AUDITED_DEV}; WP-02 status revision`,
    archive_version: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  },
  {
    rel: 'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md',
    revision_type: 'imported_and_targeted_stage24_status_revision',
    archive_source: `source commit ${STAGE25} (existing total index); introduced to archive branch and Stage24-only edited`,
    archive_version: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  },
  {
    rel: 'experiments/Stage24StatusVerification/README.md',
    revision_type: 'imported_historical_status_record_unchanged',
    archive_source: `audit/stage24-status-verification-01@${STATUS_VER}`,
    archive_version: 'historical record imported unchanged',
  },
  {
    rel: 'experiments/Stage24StatusVerification/STAGE24_EVIDENCE_LEDGER.md',
    revision_type: 'imported_historical_status_record_unchanged',
    archive_source: `audit/stage24-status-verification-01@${STATUS_VER}`,
    archive_version: 'historical record imported unchanged',
  },
  {
    rel: 'experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md',
    revision_type: 'imported_historical_status_record_unchanged',
    archive_source: `audit/stage24-status-verification-01@${STATUS_VER}`,
    archive_version: 'historical record imported unchanged',
  },
  {
    rel: 'experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md',
    revision_type: 'new_archive_status_supplement',
    archive_source: `TASK-STAGE24-OFFICIAL-ARCHIVE-01; references audit HEAD ${AUDIT_HEAD}`,
    archive_version: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  },
];
const statusRevisionFiles = revisionDefs.map((d) => record(d.rel, 'archive_status_revision_file', {
  asset_group: 'status_document',
  revision_type: d.revision_type,
  archive_source: d.archive_source,
  archive_version: d.archive_version,
}));

// 4) 本次归档报告与证据（目录下全部暂存文件，不含 Manifest 自身）
const archiveFilePaths = stagedFiles(ARCHIVE_ROOT).filter((rel) => rel !== MANIFEST_REL);
const archiveFiles = archiveFilePaths.map((rel) => {
  let cat = 'official_archive_evidence';
  let group = 'archive_evidence';
  if (/\/scripts\//.test(rel)) { cat = 'official_archive_script'; group = 'reproducibility_script'; }
  else if (rel.endsWith('.json')) { cat = 'official_archive_machine_readable_evidence'; group = 'machine_readable_json'; }
  else if (rel.endsWith('/README.md')) { cat = 'official_archive_readme'; group = 'directory_readme'; }
  else if (rel.endsWith('.md')) { cat = 'official_archive_report_or_ledger'; group = 'archive_report_markdown'; }
  return record(rel, cat, {
    asset_group: group,
    archive_source: `TASK-STAGE24-OFFICIAL-ARCHIVE-01; based on audit HEAD ${AUDIT_HEAD}`,
    archive_version: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  });
});

// 从归档报告读取已回填的归档提交 SHA / 最终 HEAD 语义
const reportText = gitBuf('show', `:${ARCHIVE_ROOT}/STAGE24_OFFICIAL_ARCHIVE_REPORT.md`).toString('utf8');
const mCommit = /正式归档内容提交 SHA\*\*：`([^`]+)`/.exec(reportText);
const mFinal = /最终归档 HEAD\*\*：`([^`]+)`/.exec(reportText);
const archiveCommitSha = mCommit ? mCommit[1] : 'UNKNOWN';
const finalArchiveHead = mFinal ? mFinal[1] : 'UNKNOWN';

const summarize = (rows) => {
  const by = {};
  let bytes = 0;
  for (const r of rows) {
    bytes += r.bytes;
    by[r.category] = by[r.category] || { files: 0, bytes: 0 };
    by[r.category].files++; by[r.category].bytes += r.bytes;
  }
  return { files: rows.length, bytes, by_category: by };
};

const manifest = {
  manifest_schema: 'stage24-official-archive-manifest-v1',
  task_id: 'TASK-STAGE24-OFFICIAL-ARCHIVE-01',
  archive_date_local: '2026-12-20',
  timezone: 'Asia/Shanghai (UTC+8)',
  archive_branch: 'archive/stage24-bridge-foundation-01',
  archive_base_audit_sha: AUDIT_HEAD,
  audited_development_sha: AUDITED_DEV,
  development_baseline_sha: DEV_BASE,
  protected_remote_reference_shas: {
    main: MAIN,
    'archive/stage25-bridge-foundation-01': STAGE25,
    'archive/stage35-ero-07': STAGE35,
    'learning/bridge-foundation-01': DEV_BASE,
    'audit/stage24-independent-review-01': AUDIT_HEAD,
  },
  independent_review_conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS',
  final_archive_status: 'ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS',
  truthfulness_level: 'STRUCTURE_VALIDATED',
  archive_commit_sha: archiveCommitSha,
  final_archive_head: finalArchiveHead,
  generated_at_utc: GEN_AT,
  manifest_path: MANIFEST_REL,
  hash_algorithm: 'SHA-256',
  hash_method: HASH_METHOD,
  hash_basis: 'Git staged blob canonical bytes; equals remote git show <commit>:<path> bytes after push, independent of local CRLF checkout',
  bytes_definition: 'Git blob byte length',
  category_definitions: {
    stage24_original_course_asset: 'Stage24 original course/model/parameter/test/validation/render assets from audited development SHA 7af74da443627712e10b94d992b08f886a38a01f; excludes the status READMEs modified for archive status. Not authored by this archive task.',
    stage24_independent_review_asset: 'Stage24 independent review reports/evidence/scripts from audit HEAD 3c21fccb8b9d364ef7ec46d9d0502424f729b111 (60 files including review manifest); unmodified by this archive task.',
    archive_status_revision_file: 'Documents introduced/revised for archive status only (two stage entry READMEs, total index imported then Stage24-only edited, 3 imported unchanged historical status verification records, 1 new archive status supplement). Not original Stage24 course assets.',
    official_archive_report_and_evidence: 'New reports, ledger, README, evidence JSON and scripts added under experiments/Stage24OfficialArchive/ by this archive task; never presented as original Stage24 course assets.',
  },
  excluded: [MANIFEST_REL + ' (manifest self; bytes/SHA-256 computed externally after push in WP-07)'],
  summary: {
    stage24_original_course_assets: summarize(originalAssets),
    stage24_independent_review_assets: summarize(independentReviewAssets),
    archive_status_revision_files: summarize(statusRevisionFiles),
    official_archive_report_and_evidence: summarize(archiveFiles),
  },
  files: archiveFiles,
  stage24_original_course_assets: originalAssets,
  stage24_independent_review_assets: independentReviewAssets,
  archive_status_revision_files: statusRevisionFiles,
  manifest_self_note: 'Manifest 自身不列入 files；提交推送后由 WP-07 自检从远程 blob 独立计算并记录字节数与 SHA-256。',
};

fs.writeFileSync(path.join(WT, MANIFEST_REL), JSON.stringify(manifest, null, 2) + '\n');
console.log(`ARCHIVE_MANIFEST_WRITTEN files=${archiveFiles.length} original_assets=${originalAssets.length} review_assets=${independentReviewAssets.length} revision_files=${statusRevisionFiles.length} archive_commit=${archiveCommitSha}`);