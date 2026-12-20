import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const BASE = '64695f2ce0a5394559ef5afaeb89d3544ab83136';
const FIX_BRANCH = 'fix/stage24-archive-fix-01';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const gitBuf = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const oldManifest = JSON.parse(git('show', `${BASE}:experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json`));
const oldOriginal = oldManifest.stage24_original_course_assets || [];
const oldReview = oldManifest.stage24_independent_review_assets || [];
const oldRevision = oldManifest.archive_status_revision_files || [];

function checkRows(rows) {
  const mismatches = [];
  for (const row of rows) {
    let buf;
    try {
      buf = gitBuf('show', `:${row.path}`);
    } catch (e) {
      mismatches.push({ path: row.path, error: 'missing_in_index' });
      continue;
    }
    const bytes = buf.length;
    const digest = sha256(buf);
    if (bytes !== row.bytes || digest !== row.sha256) {
      mismatches.push({ path: row.path, old_bytes: row.bytes, current_bytes: bytes, old_sha256: row.sha256, current_sha256: digest });
    }
  }
  return { total: rows.length, mismatches };
}

const origCheck = checkRows(oldOriginal);
const reviewCheck = checkRows(oldReview);

const stagedStatus = git('diff', '--cached', '--name-status', BASE).trim().split(/\r?\n/).filter(Boolean).map((line) => {
  const m = line.match(/^([A-Z])\t(.+)$/);
  return m ? { status: m[1], path: m[2] } : { status: '?', path: line };
});
const stagedPaths = stagedStatus.map((x) => x.path);
const allowedExact = new Set([
  'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md',
  'experiments/BridgeFoundation01/README.md',
  'experiments/BridgeFoundation01/knowledge/stage24/README.md',
  'experiments/Stage24OfficialArchive/README.md',
  'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_VALIDATION_REPORT.md',
  'experiments/Stage24OfficialArchive/STAGE24_GIT_AND_PROTECTION_AUDIT.md',
  'experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md',
  'experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md',
  'experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json',
  '00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md',
]);
const allowedPrefixes = ['experiments/Stage24ArchiveFix01/'];
const disallowedChanges = stagedPaths.filter((p) => !allowedExact.has(p) && !allowedPrefixes.some((pre) => p.startsWith(pre)));
const changedOriginalOrReview = stagedPaths.filter((p) => oldOriginal.some((r) => r.path === p) || oldReview.some((r) => r.path === p));
const oldRevisionChanged = oldRevision.filter((r) => stagedPaths.includes(r.path)).map((r) => r.path);
const oldRevisionUnchanged = oldRevision.filter((r) => !stagedPaths.includes(r.path)).map((r) => r.path);

const gapsPath = '00_Overview/GAPS.md';
const gapsHeadBlob = git('rev-parse', `HEAD:${gapsPath}`).trim();
const gapsBaseBlob = git('rev-parse', `${BASE}:${gapsPath}`).trim();
const gapsText = fs.readFileSync(path.join(root, gapsPath), 'utf8');
const gapStatuses = {};
for (let i = 166; i <= 173; i++) {
  const id = `GAP-${i}`;
  const line = gapsText.split(/\r?\n/).find((l) => l.startsWith(`| ${id} |`));
  gapStatuses[id] = line ? (line.includes('| OPEN |') ? 'OPEN' : line.includes('| CLOSED |') ? 'CLOSED' : 'UNKNOWN') : 'MISSING';
}
const openCount = (gapsText.match(/\|\s*OPEN\s*\|/g) || []).length;
const closedCount = (gapsText.match(/\|\s*CLOSED\s*\|/g) || []).length;

const remoteText = fs.readFileSync(path.join(root, 'experiments/Stage24ArchiveFix01/evidence/remote_heads_refresh.txt'), 'utf8');
const remoteRefs = {};
for (const line of remoteText.split(/\r?\n/)) {
  const m = line.match(/^([0-9a-f]{40})\trefs\/heads\/(.+)$/);
  if (m) remoteRefs[m[2]] = m[1];
}
const expectedRemote = {
  'archive/stage24-bridge-foundation-01': '64695f2ce0a5394559ef5afaeb89d3544ab83136',
  'archive/stage25-bridge-foundation-01': '0deb0e13a17fe498653f23408901c6418c5f27a3',
  'archive/stage35-ero-07': '0047d59087b8266cf361a6a3bf7d58ee4e126fc0',
  'learning/bridge-foundation-01': '5429362daebf063a882e64a8dc5763cfd698e835',
  'learning/bridge-foundation-02': '7af74da443627712e10b94d992b08f886a38a01f',
  'audit/stage24-independent-review-01': '3c21fccb8b9d364ef7ec46d9d0502424f729b111',
  'audit/stage24-status-verification-01': '91135816a9c46475521b7c9d4c33eec468550478',
  main: '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f',
};
const remoteChecks = Object.fromEntries(Object.entries(expectedRemote).map(([k, v]) => [k, { expected: v, actual: remoteRefs[k] || null, match: remoteRefs[k] === v }]));
const stage36Refs = Object.keys(remoteRefs).filter((k) => /stage36/i.test(k));

const head = git('rev-parse', 'HEAD').trim();
const branch = git('rev-parse', '--abbrev-ref', 'HEAD').trim();
const baseIsAncestor = (() => {
  try { git('merge-base', '--is-ancestor', BASE, 'HEAD'); return true; } catch { return false; }
})();

const checks = {
  fix_branch_name: branch === FIX_BRANCH,
  fix_branch_base_equals_archive_remote_head: git('rev-parse', 'HEAD').trim() === BASE && baseIsAncestor,
  remote_protected_heads_all_match: Object.values(remoteChecks).every((x) => x.match),
  no_stage36_remote_branch: stage36Refs.length === 0,
  original_stage24_assets_unchanged_93: origCheck.total === 93 && origCheck.mismatches.length === 0,
  independent_review_assets_unchanged_60: reviewCheck.total === 60 && reviewCheck.mismatches.length === 0,
  no_original_or_review_asset_in_staged_changes: changedOriginalOrReview.length === 0,
  staged_changes_limited_to_authorized_docs_fix_dir_and_policy: disallowedChanges.length === 0,
  gap_file_blob_unchanged_vs_archive_head: gapsHeadBlob === gapsBaseBlob,
  gap_166_to_173_all_open: Object.values(gapStatuses).every((s) => s === 'OPEN'),
  gap_global_counts_unchanged_166_open_7_closed: openCount === 166 && closedCount === 7,
};
const ok = Object.values(checks).every(Boolean);

const result = {
  schema: 'stage24-archive-fix01-protection-recheck-v1',
  generated_at_utc: new Date().toISOString(),
  checked_local_branch: branch,
  checked_local_head_commit: head,
  note_on_self_sha: 'checked_local_head_commit is the pre-commit base 64695f2 during staging; the fix branch commit SHA is externally recorded after commit/push, never embedded into files of that same commit.',
  archive_base_and_remote_archive_head: BASE,
  fix_branch: FIX_BRANCH,
  remote_heads_evidence: 'experiments/Stage24ArchiveFix01/evidence/remote_heads_refresh.txt',
  checks,
  all_protection_checks_passed: ok,
  originals: { source: 'archive/stage24-bridge-foundation-01@64695f2...:STAGE24_ARCHIVE_MANIFEST.json stage24_original_course_assets', ...origCheck },
  independent_review: { source: 'same old manifest stage24_independent_review_assets', ...reviewCheck },
  revision_files_modified_by_fix: oldRevisionChanged,
  revision_files_unchanged_historical_imports: oldRevisionUnchanged,
  staged_change_count: stagedStatus.length,
  staged_changes: stagedStatus,
  disallowed_changes: disallowedChanges,
  remote_checks: remoteChecks,
  stage36_remote_refs: stage36Refs,
  gaps: {
    path: gapsPath,
    head_blob_sha1: gapsHeadBlob,
    archive_base_blob_sha1: gapsBaseBlob,
    gap_166_to_173_status: gapStatuses,
    global_open_count: openCount,
    global_closed_count: closedCount,
    gap_166_to_173_preserved_open: Object.values(gapStatuses).every((s) => s === 'OPEN'),
  },
  f01_to_f05_and_course_assets_note: 'No Stage24 original course/model/parameter/blender/video/SVG/test asset path is changed; F-01..F-05 therefore remain unmodified; only authorized archive documentation and new archive-fix/policy evidence are changed.',
};
fs.writeFileSync(path.join(root, 'experiments/Stage24ArchiveFix01/evidence/protection_recheck.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ all_protection_checks_passed: ok, checks, staged_change_count: stagedStatus.length, staged_paths: stagedPaths.length, gaps: result.gaps }, null, 2));
if (!ok) process.exit(1);