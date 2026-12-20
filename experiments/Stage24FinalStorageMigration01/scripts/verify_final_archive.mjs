import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(taskDir, '../../../..');
const archiveRoot = path.join(repoRoot, '.worktrees', 'archive-stage24-sync-01');
const ARCHIVE_BRANCH = 'archive/stage24-bridge-foundation-01';
const BASE_ARCHIVE_SHA = '64695f2ce0a5394559ef5afaeb89d3544ab83136';
const FIX_COMMIT_SHA = 'd301bb870afce1f7a9c872f3e8be38b3d363982e';
const MANIFEST_REL = 'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json';
const GAPS_REL = '00_Overview/GAPS.md';
const OUT_JSON = path.join(taskDir, 'STAGE24_FINAL_MANIFEST_CONSISTENCY.json');
const OUT_EVIDENCE = path.join(taskDir, 'evidence', 'archive_sync_verification.json');

const git = (args, opts = {}) => execFileSync('git', args, { cwd: archiveRoot, encoding: opts.encoding || 'utf8', maxBuffer: 128 * 1024 * 1024 });
const gitBuf = (args) => execFileSync('git', args, { cwd: archiveRoot, maxBuffer: 128 * 1024 * 1024 });
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const now = new Date().toISOString();
const localHead = git(['rev-parse', 'HEAD']).trim();
const headTree = git(['rev-parse', `${localHead}^{tree}`]).trim();
const headParent = git(['rev-parse', `${localHead}^`]).trim();
const headSubject = git(['show', '-s', '--format=%s', localHead]).trim();
const fixTree = git(['rev-parse', `${FIX_COMMIT_SHA}^{tree}`]).trim();
const remoteRefs = git(['ls-remote', '--heads', 'origin']);
const remoteHead = (remoteRefs.split(/\r?\n/).find((l) => l.endsWith(`refs/heads/${ARCHIVE_BRANCH}`)) || '').split('\t')[0];
const worktreeStatus = git(['status', '--porcelain']).trim();

const manifestBuf = gitBuf(['show', `${localHead}:${MANIFEST_REL}`]);
const manifest = JSON.parse(manifestBuf.toString('utf8'));
const manifestSha256 = sha256(manifestBuf);
const baseManifest = JSON.parse(git(['show', `${BASE_ARCHIVE_SHA}:${MANIFEST_REL}`]));

const groups = [
  ['stage24_original_course_assets', 'Stage24 原始课程资产', manifest.stage24_original_course_assets || []],
  ['stage24_independent_review_assets', 'Stage24 独立审核资产', manifest.stage24_independent_review_assets || []],
  ['archive_status_revision_files', '归档状态修订文件', manifest.archive_status_revision_files || []],
  ['official_archive_report_and_evidence', 'Stage24 官方归档报告与证据', manifest.files || []],
  ['stage24_archive_fix01_evidence', 'TASK-STAGE24-ARCHIVE-FIX-01 修正证据与工作区规则', manifest.stage24_archive_fix01_evidence || []],
];

const items = [];
const seen = new Set();
const duplicates = [];
const summaryChecks = [];
const groupComputed = {};
for (const [groupKey, label, rows] of groups) {
  let bytes = 0;
  for (const r of rows) {
    if (seen.has(r.path)) duplicates.push(r.path);
    seen.add(r.path);
    let buf = null;
    let error = null;
    try {
      buf = gitBuf(['show', `${localHead}:${r.path}`]);
    } catch {
      error = 'missing_at_archive_head';
    }
    const actualBytes = buf ? buf.length : null;
    const actualSha = buf ? sha256(buf) : null;
    const consistent = buf !== null && actualBytes === r.bytes && actualSha === r.sha256;
    bytes += r.bytes;
    items.push({
      path: r.path,
      stage_group: groupKey,
      category: r.category || null,
      archive_source: r.archive_source || null,
      actual_bytes: actualBytes,
      manifest_recorded_bytes: r.bytes,
      actual_sha256: actualSha,
      manifest_recorded_sha256: r.sha256,
      consistent,
      error,
    });
  }
  groupComputed[groupKey] = { files: rows.length, bytes };
  const declared = manifest.summary?.[groupKey];
  summaryChecks.push({
    group: groupKey,
    declared_files: declared?.files ?? null,
    computed_files: rows.length,
    declared_bytes: declared?.bytes ?? null,
    computed_bytes: bytes,
    consistent: declared?.files === rows.length && declared?.bytes === bytes,
  });
}

const mismatches = items.filter((x) => !x.consistent);
const totalBytes = items.reduce((s, x) => s + x.manifest_recorded_bytes, 0);
const actualTotalBytes = items.reduce((s, x) => s + (x.actual_bytes || 0), 0);
const allDeclared = manifest.summary?.all_registered;
const allSummaryCheck = {
  declared_files: allDeclared?.files ?? null,
  computed_files: items.length,
  declared_bytes: allDeclared?.bytes ?? null,
  computed_bytes: totalBytes,
  actual_bytes_from_blobs: actualTotalBytes,
  consistent: allDeclared?.files === items.length && allDeclared?.bytes === totalBytes && totalBytes === actualTotalBytes,
};
const summaryFieldsConsistent = summaryChecks.every((x) => x.consistent) && allSummaryCheck.consistent;

// Compare original/review asset arrays against base archive manifest
const arrayHash = (arr) => sha256(Buffer.from(JSON.stringify((arr || []).map((r) => ({ path: r.path, bytes: r.bytes, sha256: r.sha256 }))), 'utf8'));
const originalArrayIdentical = arrayHash(manifest.stage24_original_course_assets) === arrayHash(baseManifest.stage24_original_course_assets);
const reviewArrayIdentical = arrayHash(manifest.stage24_independent_review_assets) === arrayHash(baseManifest.stage24_independent_review_assets);
const originalRowNote = 'Only non-content metadata field fix_task_modified=false was added to original/review manifest rows; path/bytes/sha256 projections are identical.';
const originalOnlyAddedMeta = (manifest.stage24_original_course_assets || []).every((r, i) => {
  const b = (baseManifest.stage24_original_course_assets || [])[i];
  const strip = ({ fix_task_modified, ...rest }) => rest;
  return JSON.stringify(strip(r)) === JSON.stringify(b);
});
const reviewOnlyAddedMeta = (manifest.stage24_independent_review_assets || []).every((r, i) => {
  const b = (baseManifest.stage24_independent_review_assets || [])[i];
  const strip = ({ fix_task_modified, ...rest }) => rest;
  return JSON.stringify(strip(r)) === JSON.stringify(b);
});

// Changed paths between base and synced archive head; no original course/review assets changed
const changedPaths = git(['diff', '--name-only', BASE_ARCHIVE_SHA, localHead]).trim().split(/\r?\n/).filter(Boolean);
const originalSet = new Set((manifest.stage24_original_course_assets || []).map((r) => r.path));
const reviewSet = new Set((manifest.stage24_independent_review_assets || []).map((r) => r.path));
const changedOriginals = changedPaths.filter((p) => originalSet.has(p));
const changedReviews = changedPaths.filter((p) => reviewSet.has(p));

// Changed path blob equality with fix commit d301bb8
const changedBlobMismatches = changedPaths.filter((p) => git(['rev-parse', `${FIX_COMMIT_SHA}:${p}`]).trim() !== git(['rev-parse', `${localHead}:${p}`]).trim());

// Excluded self-referential files note checks
const excludedChecks = (manifest.excluded || []).map((ex) => {
  const p = ex.split(' ')[0];
  let existsInTree = false;
  try { gitBuf(['show', `${localHead}:${p}`]); existsInTree = true; } catch {}
  return { path: p, note: ex, exists_at_archive_head: existsInTree, self_reference_exclusion_note_present: /self|circular|circular|自身|自引用/i.test(ex) };
});
const selfReferenceNotePresent = typeof manifest.manifest_self_note === 'string' && manifest.manifest_self_note.length > 0;

// Placeholder scan in Stage24 relevant docs at archive head
const docPaths = [
  'experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md',
  'experiments/Stage24OfficialArchive/README.md',
  'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_VALIDATION_REPORT.md',
  'experiments/Stage24OfficialArchive/STAGE24_GIT_AND_PROTECTION_AUDIT.md',
  'experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md',
  'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md',
  'experiments/BridgeFoundation01/README.md',
  'experiments/BridgeFoundation01/knowledge/stage24/README.md',
  'experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md',
];
const placeholderTokens = ['PENDING_STAGE2_ARCHIVE_COMMIT_SHA', 'PENDING_STAGE2', 'FINAL_ARCHIVE_HEAD_PENDING', 'FINAL_ARCHIVE_HEAD_TBD', '待远程读取', '待补充SHA'];
const placeholderFindings = [];
for (const p of docPaths) {
  const text = git(['show', `${localHead}:${p}`]);
  for (const tok of placeholderTokens) {
    if (text.includes(tok)) placeholderFindings.push({ path: p, token: tok });
  }
}

// F-01..F-05 and truthfulness checks at archive head
const officialReportText = git(['show', `${localHead}:experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md`]);
const fixReportText = git(['show', `${localHead}:experiments/Stage24ArchiveFix01/STAGE24_ARCHIVE_FIX_REPORT.md`]);
const disclosureTerms = ['F-01', 'F-02', 'F-03', 'F-04', 'F-05'];
const fDisclosures = Object.fromEntries(disclosureTerms.map((t) => [t, officialReportText.includes(t)]));
const negativeValidationContext = /不得宣称.*PHYSICS_VALIDATED|未宣称.*PHYSICS_VALIDATED|不得宣称.*ENGINEERING_VALIDATED|未宣称.*ENGINEERING_VALIDATED/.test(officialReportText + fixReportText);

// GAP check from archive head
const gapsText = git(['show', `${localHead}:${GAPS_REL}`]);
const gapsLines = gapsText.split(/\r?\n/);
const gap166to173 = {};
for (let i = 166; i <= 173; i++) {
  const line = gapsLines.find((l) => l.startsWith(`| GAP-${i} |`));
  gap166to173[`GAP-${i}`] = line ? (line.includes('| OPEN |') ? 'OPEN' : line.includes('| CLOSED |') ? 'CLOSED' : 'UNKNOWN') : 'MISSING';
}
const gapOpenCount = (gapsText.match(/\|\s*OPEN\s*\|/g) || []).length;
const gapClosedCount = (gapsText.match(/\|\s*CLOSED\s*\|/g) || []).length;
const gapsBlobSha = git(['rev-parse', `${localHead}:${GAPS_REL}`]).trim();

const result = {
  schema: 'stage24-final-archive-manifest-consistency-v1',
  generated_at_utc: now,
  task_id: 'TASK-STAGE24-FINALIZE-AND-STORAGE-MIGRATION-01',
  archive_branch: ARCHIVE_BRANCH,
  archive_local_head_sha: localHead,
  archive_remote_head_sha: remoteHead,
  archive_local_equals_remote: localHead === remoteHead,
  archive_commit_parent_sha: headParent,
  archive_commit_tree_sha: headTree,
  archive_commit_subject: headSubject,
  archive_sync_source_fix_commit_sha: FIX_COMMIT_SHA,
  archive_tree_equals_fix_commit_tree: headTree === fixTree,
  archive_base_before_sync_sha: BASE_ARCHIVE_SHA,
  archive_worktree_clean: worktreeStatus === '',
  archive_worktree_status_porcelain: worktreeStatus,
  changed_paths_count: changedPaths.length,
  changed_paths: changedPaths,
  changed_blob_mismatches_vs_fix_commit: changedBlobMismatches,
  manifest_path: MANIFEST_REL,
  manifest_sha256_at_archive_head: manifestSha256,
  manifest_self_reference_note_present: selfReferenceNotePresent,
  manifest_self_note: manifest.manifest_self_note,
  excluded_checks: excludedChecks,
  registered_files: items.length,
  registered_total_bytes: totalBytes,
  actual_total_bytes_from_git_blobs: actualTotalBytes,
  mismatch_count: mismatches.length,
  mismatches,
  duplicate_paths: duplicates,
  group_summary_checks: summaryChecks,
  all_registered_summary_check: allSummaryCheck,
  summary_fields_consistent: summaryFieldsConsistent,
  original_course_assets: { count: groupComputed.stage24_original_course_assets.files, bytes: groupComputed.stage24_original_course_assets.bytes, path_bytes_sha256_projection_identical_to_base_archive: originalArrayIdentical, only_fix_task_modified_metadata_added_vs_base: originalOnlyAddedMeta, metadata_note: originalRowNote, changed_paths_after_base: changedOriginals },
  independent_review_assets: { count: groupComputed.stage24_independent_review_assets.files, bytes: groupComputed.stage24_independent_review_assets.bytes, path_bytes_sha256_projection_identical_to_base_archive: reviewArrayIdentical, only_fix_task_modified_metadata_added_vs_base: reviewOnlyAddedMeta, metadata_note: originalRowNote, changed_paths_after_base: changedReviews },
  archive_status_revision_files: groupComputed.archive_status_revision_files,
  official_archive_report_and_evidence: groupComputed.official_archive_report_and_evidence,
  archive_fix01_evidence_and_policy: groupComputed.stage24_archive_fix01_evidence,
  stage24_doc_placeholder_scan: { checked_docs: docPaths, checked_tokens: placeholderTokens, findings: placeholderFindings, pass: placeholderFindings.length === 0 },
  f01_to_f05_disclosure: { present_in_official_report: fDisclosures, not_fixed_claim_preserved: officialReportText.includes('未修复') && fixReportText.includes('F-01～F-05 未修复'), no_positive_physics_or_engineering_validation_claim: negativeValidationContext },
  gaps: { gap_166_to_173: gap166to173, all_open_166_173: Object.values(gap166to173).every((v) => v === 'OPEN'), global_open_count: gapOpenCount, global_closed_count: gapClosedCount, gaps_blob_sha_at_archive_head: gapsBlobSha },
  conclusion: {
    manifest_zero_mismatch: mismatches.length === 0 && duplicates.length === 0,
    summary_zero_mismatch: summaryFieldsConsistent,
    original_assets_93_intact: originalArrayIdentical && changedOriginals.length === 0 && groupComputed.stage24_original_course_assets.files === 93,
    independent_review_assets_60_intact: reviewArrayIdentical && changedReviews.length === 0 && groupComputed.stage24_independent_review_assets.files === 60,
    no_placeholder_in_stage24_docs: placeholderFindings.length === 0,
    f01_to_f05_preserved: Object.values(fDisclosures).every(Boolean),
    gap_166_173_all_open: Object.values(gap166to173).every((v) => v === 'OPEN'),
  },
  items,
};

fs.writeFileSync(OUT_JSON, JSON.stringify(result, null, 2) + '\n', 'utf8');
const evidence = {
  schema: 'stage24-archive-sync-verification-v1',
  generated_at_utc: now,
  archive_branch: ARCHIVE_BRANCH,
  archive_base_before_sync_sha: BASE_ARCHIVE_SHA,
  archive_sync_commit_sha: localHead,
  archive_sync_parent_sha: headParent,
  archive_sync_tree_sha: headTree,
  fix_commit_sha: FIX_COMMIT_SHA,
  fix_commit_tree_sha: fixTree,
  trees_equal: headTree === fixTree,
  changed_paths_count: changedPaths.length,
  changed_blob_mismatches_vs_fix_commit: changedBlobMismatches,
  archive_remote_head_sha: remoteHead,
  archive_local_equals_remote: localHead === remoteHead,
  manifest_mismatch_count: mismatches.length,
  manifest_registered_files: items.length,
  manifest_registered_total_bytes: totalBytes,
  conclusion: result.conclusion,
};
fs.writeFileSync(OUT_EVIDENCE, JSON.stringify(evidence, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ out: OUT_JSON, summary: { archive_remote_head: remoteHead, local_head: localHead, trees_equal: headTree === fixTree, changed_paths: changedPaths.length, registered_files: items.length, total_bytes: totalBytes, mismatch_count: mismatches.length, duplicates: duplicates.length, summary_fields_consistent: summaryFieldsConsistent, placeholder_findings: placeholderFindings.length, original_93: result.conclusion.original_assets_93_intact, review_60: result.conclusion.independent_review_assets_60_intact, gap166_173_all_open: result.conclusion.gap_166_173_all_open, gap_open: gapOpenCount, gap_closed: gapClosedCount } }, null, 2));