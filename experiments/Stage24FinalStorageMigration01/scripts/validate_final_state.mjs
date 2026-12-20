import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(taskDir, '../../../..');
const archiveRoot = path.join(repoRoot, '.worktrees', 'archive-stage24-sync-01');
const now = new Date().toISOString();
const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const exists = (p) => fs.existsSync(p);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const gitOut = (cwd, args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 }).trim();

const expectedRemotes = {
  main: '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f',
  'archive/stage24-bridge-foundation-01': '7d619ea0531f01777b3410d651f2c0c25429edde',
  'archive/stage25-bridge-foundation-01': '0deb0e13a17fe498653f23408901c6418c5f27a3',
  'archive/stage35-ero-07': '0047d59087b8266cf361a6a3bf7d58ee4e126fc0',
  'learning/bridge-foundation-01': '5429362daebf063a882e64a8dc5763cfd698e835',
  'learning/bridge-foundation-02': '7af74da443627712e10b94d992b08f886a38a01f',
  'audit/stage24-independent-review-01': '3c21fccb8b9d364ef7ec46d9d0502424f729b111',
  'audit/stage24-status-verification-01': '91135816a9c46475521b7c9d4c33eec468550478',
  'fix/stage24-archive-fix-01': 'd301bb870afce1f7a9c872f3e8be38b3d363982e',
};
const remoteText = gitOut(repoRoot, ['ls-remote', '--heads', 'origin']);
const remoteRefs = {};
for (const line of remoteText.split(/\r?\n/)) {
  const m = /^([0-9a-f]{40})\trefs\/heads\/(.+)$/.exec(line);
  if (m) remoteRefs[m[2]] = m[1];
}
const remoteChecks = Object.entries(expectedRemotes).map(([branch, expected]) => ({
  branch, expected_sha: expected, actual_remote_sha: remoteRefs[branch] || null, match: remoteRefs[branch] === expected,
}));
const stage36Refs = Object.keys(remoteRefs).filter((b) => /stage3[6-9]|stage36/i.test(b));

// local worktrees all inside G and match expected state
const worktreePorcelain = execFileSync('git', ['-C', repoRoot, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
const worktreePaths = worktreePorcelain.split(/\r?\n/).filter((l) => l.startsWith('worktree ')).map((l) => l.slice('worktree '.length));
const nonGWorktrees = worktreePaths.filter((p) => !/^G:\//i.test(p.replace(/\\/g, '/')));
const wt = readJson(path.join(taskDir, 'WORKTREE_BEFORE_AFTER.json'));
const worktreeResults = wt.map((w) => {
  const target = w.target_path_after;
  const targetExists = exists(target);
  const sourceExists = exists(w.source_path_before);
  let headAfter = null, branchAfter = 'MISSING', statusCount = null, statusMatches = false;
  if (targetExists) {
    headAfter = gitOut(target, ['rev-parse', 'HEAD']);
    try { branchAfter = gitOut(target, ['symbolic-ref', '-q', '--short', 'HEAD']); } catch { branchAfter = 'HEAD'; }
    const status = gitOut(target, ['status', '--porcelain']);
    statusCount = status ? status.split(/\r?\n/).filter(Boolean).length : 0;
    statusMatches = statusCount === w.status_lines_before;
  }
  let dirtyHashChecks = [];
  if (targetExists) {
    dirtyHashChecks = (w.dirty_and_untracked_file_hashes_before || []).map((f) => {
      const fp = path.join(target, f.path);
      const actual = exists(fp) ? sha256(fp) : null;
      return { path: f.path, status: f.status, before_sha256: f.sha256, after_sha256: actual, match: actual === f.sha256 };
    });
  }
  return {
    name: w.name,
    source_path_before: w.source_path_before,
    source_exists_after: sourceExists,
    target_path_after: target,
    target_exists_after: targetExists,
    head_before: w.head_before,
    head_after: headAfter,
    head_equal: headAfter === w.head_before,
    branch_before: w.branch_before,
    branch_after: branchAfter,
    branch_equal: branchAfter === w.branch_before,
    status_lines_before: w.status_lines_before,
    status_lines_after: statusCount,
    git_status_equal: statusMatches,
    dirty_file_hash_checks: dirtyHashChecks,
    dirty_file_hashes_equal: dirtyHashChecks.every((x) => x.match),
    full_tree_hash_equal_recorded: w.full_tree_manifest_sha256_before === w.full_tree_manifest_sha256_after,
  };
});

// external paths absent checks
const transfer = readJson(path.join(taskDir, 'FILE_TRANSFER_HASH_REPORT.json'));
const absenceChecks = [];
const checkAbsent = (label, p) => absenceChecks.push({ label, path: p, exists_after: exists(p), passed: !exists(p) });
checkAbsent('previous task external Stage24 worktree', 'E:\\stage24-archive01-wt');
for (const w of wt) checkAbsent(`migrated Stage25 worktree source: ${w.name}`, w.source_path_before);
for (const t of transfer.transfers.filter((t) => !t.skipped)) checkAbsent(`transferred source: ${t.source_path}`, t.source_path);
for (const d of transfer.cleaned_directories.filter((d) => !d.skipped)) checkAbsent(`cleaned temp dir: ${d.source_path}`, d.source_path);
checkAbsent('C experiments parent', 'C:\\experiments');
checkAbsent('C evidence parent', 'C:\\evidence');

// targeted residual scan
const eRoot = fs.readdirSync('E:\\').filter((n) => /stage2[45]|verify_manifest|verify_staged|stage36/i.test(n));
const eTempDirs = fs.readdirSync('E:\\Temp', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  .filter((n) => /^(arch18_probe|cdp-stage35-|cdp-test-stage35|stage33-blender-|stage33-dual-)/.test(n));
const residualScan = {
  e_drive_root_project_matches: eRoot,
  e_temp_project_temp_dirs_remaining: eTempDirs,
  c_experiments_exists: exists('C:\\experiments'),
  c_evidence_exists: exists('C:\\evidence'),
  worktrees_outside_g_count: nonGWorktrees.length,
  worktrees_outside_g: nonGWorktrees,
};

// archive protected content / GAP blob compare
const base = '64695f2ce0a5394559ef5afaeb89d3544ab83136';
const archiveHead = '7d619ea0531f01777b3410d651f2c0c25429edde';
const gapsBlobBase = gitOut(archiveRoot, ['rev-parse', `${base}:00_Overview/GAPS.md`]);
const gapsBlobHead = gitOut(archiveRoot, ['rev-parse', `${archiveHead}:00_Overview/GAPS.md`]);
const changedPaths = gitOut(archiveRoot, ['diff', '--name-only', base, archiveHead]).split(/\r?\n/).filter(Boolean);
const manifest = JSON.parse(gitOut(archiveRoot, ['show', `${archiveHead}:experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json`]));
const origSet = new Set(manifest.stage24_original_course_assets.map((r) => r.path));
const revSet = new Set(manifest.stage24_independent_review_assets.map((r) => r.path));
const stage24AssetChanges = changedPaths.filter((p) => origSet.has(p) || revSet.has(p));

const manifestCheck = readJson(path.join(taskDir, 'STAGE24_FINAL_MANIFEST_CONSISTENCY.json'));
const result = {
  schema: 'stage24-final-state-validation-v1',
  generated_at_utc: now,
  task_id: 'TASK-STAGE24-FINALIZE-AND-STORAGE-MIGRATION-01',
  repo_root_expected: 'G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库',
  archive_branch_remote_head: remoteRefs['archive/stage24-bridge-foundation-01'] || null,
  archive_local_head: gitOut(archiveRoot, ['rev-parse', 'HEAD']),
  archive_local_equals_remote: gitOut(archiveRoot, ['rev-parse', 'HEAD']) === remoteRefs['archive/stage24-bridge-foundation-01'],
  remote_checks: remoteChecks,
  all_expected_remote_heads_match: remoteChecks.every((x) => x.match),
  stage36_or_later_learning_refs: stage36Refs,
  no_stage36_branch: stage36Refs.length === 0,
  worktree_list_paths: worktreePaths,
  worktree_count: worktreePaths.length,
  worktrees_outside_g: nonGWorktrees,
  worktree_migration_results: worktreeResults,
  all_worktrees_migrated_verified: worktreeResults.every((r) => !r.source_exists_after && r.target_exists_after && r.head_equal && r.branch_equal && r.git_status_equal && r.dirty_file_hashes_equal && r.full_tree_hash_equal_recorded),
  absence_checks: absenceChecks,
  all_removed_sources_absent: absenceChecks.every((x) => x.passed),
  residual_scan: residualScan,
  no_targeted_external_project_residuals: eRoot.length === 0 && eTempDirs.length === 0 && !exists('C:\\experiments') && !exists('C:\\evidence') && nonGWorktrees.length === 0,
  stage24_archive_manifest_check: { registered_files: manifestCheck.registered_files, mismatch_count: manifestCheck.mismatch_count, conclusion: manifestCheck.conclusion },
  gap_protection: {
    gaps_blob_base: gapsBlobBase,
    gaps_blob_archive_head: gapsBlobHead,
    gaps_unchanged: gapsBlobBase === gapsBlobHead,
    gap_166_173: manifestCheck.gaps.gap_166_to_173,
    gap_166_173_all_open: manifestCheck.gaps.all_open_166_173,
    global_open_count: manifestCheck.gaps.global_open_count,
    global_closed_count: manifestCheck.gaps.global_closed_count,
  },
  stage24_original_and_review_asset_changes_between_base_and_synced_archive: stage24AssetChanges,
  no_stage24_original_or_review_asset_changed: stage24AssetChanges.length === 0,
  file_transfer_summary: transfer.totals,
};
const out = path.join(taskDir, 'evidence', 'final_state_validation.json');
fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ out, remote_all_match: result.all_expected_remote_heads_match, archive_local_equals_remote: result.archive_local_equals_remote, worktrees_ok: result.all_worktrees_migrated_verified, all_removed_absent: result.all_removed_sources_absent, residual_clean: result.no_targeted_external_project_residuals, stage36_refs: stage36Refs, gap_unchanged: result.gap_protection.gaps_unchanged, stage24_asset_changes: stage24AssetChanges.length }, null, 2));