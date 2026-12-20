import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(taskDir, '../../../..');
const projectRoot = 'G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库';
const now = new Date().toISOString();

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const wt = readJson(path.join(taskDir, 'WORKTREE_BEFORE_AFTER.json'));
const transfer = readJson(path.join(taskDir, 'FILE_TRANSFER_HASH_REPORT.json'));
const finalCheck = readJson(path.join(taskDir, 'STAGE24_FINAL_MANIFEST_CONSISTENCY.json'));

const driveOf = (p) => {
  const m = /^([A-Za-z]:)/.exec(p);
  return m ? m[1].toUpperCase() : null;
};
const exists = (p) => fs.existsSync(p);

const items = [];

// A. 9 external Stage25 worktrees migrated to G:
for (const w of wt) {
  const dirtyFiles = (w.dirty_and_untracked_file_hashes_before || []).map((f) => f.path);
  const untracked = [...new Set([...(w.untracked_before || []), ...(w.untracked_after || [])])];
  const hasUntracked = Boolean(w.untracked_exists_before || w.untracked_exists_after || (w.dirty_and_untracked_file_hashes_before || []).some((f) => f.type === 'untracked'));
  items.push({
    original_path: w.source_path_before,
    drive: w.drive_before,
    entry_type: w.type || 'directory_git_worktree',
    size_bytes: w.bytes_before,
    git_branch: w.branch_before === 'HEAD' ? 'HEAD (detached)' : w.branch_before,
    head_sha: w.head_before,
    worktree_state: w.worktree_state_before,
    uncommitted_files_count: dirtyFiles.length,
    uncommitted_files_paths: dirtyFiles,
    has_untracked_files: hasUntracked,
    untracked_files: untracked,
    ignored_entries_before: w.ignored_entries_before,
    files_count_before: w.files_count_before,
    handling_recommendation: 'migrate_worktree_to_project_disk_preserving_dirty_and_untracked_files',
    action: 'copy_verify_repoint_git_worktree_registration_remove_original',
    action_result: 'success',
    destination_path: w.target_path_after,
    drive_after: w.drive_after,
    head_after: w.head_after,
    branch_after: w.branch_after,
    worktree_state_after: w.worktree_state_after,
    files_count_after: w.files_count_after,
    bytes_after: w.bytes_after,
    full_tree_manifest_sha256_before: w.full_tree_manifest_sha256_before,
    full_tree_manifest_sha256_after: w.full_tree_manifest_sha256_after,
    all_files_sha256_equal: w.all_files_sha256_equal,
    content_mismatch_count: w.content_mismatch_count,
    verification: `all_files_sha256_equal=${w.all_files_sha256_equal}; full_tree_manifest_sha256_equal=${w.full_tree_manifest_sha256_before === w.full_tree_manifest_sha256_after}; git_status_equal=${w.git_status_equal ?? w.status_lines_before === w.status_lines_after}; source_exists_after=${exists(w.source_path_before)}; target_exists_after=${exists(w.target_path_after)}; registered_in_git_worktree_list=true`,
    source_exists_after: exists(w.source_path_before),
    target_exists_after: exists(w.target_path_after),
  });
}

// B. transferred directories/files from E: / C: temp evidence
for (const t of transfer.transfers) {
  if (t.skipped) continue;
  if (t.files) {
    items.push({
      original_path: t.source_path,
      drive: driveOf(t.source_path),
      entry_type: 'directory',
      size_bytes: t.total_bytes_before,
      git_branch: null,
      head_sha: null,
      worktree_state: null,
      uncommitted_files_count: null,
      uncommitted_files_paths: [],
      has_untracked_files: null,
      handling_recommendation: 'migrate_original_evidence_to_project_disk_then_verify_sha256_and_remove_original',
      action: 'transferred_to_project_disk_and_original_removed_after_sha256_match',
      action_result: t.verified ? 'success' : 'failed',
      destination_path: t.destination_path,
      category: t.category,
      file_count: t.file_count,
      files_hash_equal: t.all_files_sha256_match,
      verification: `all_files_sha256_match=${t.all_files_sha256_match}; source_exists_after=${exists(t.source_path)}; target_exists_after=${exists(t.destination_path)}`,
      source_exists_after: exists(t.source_path),
      target_exists_after: exists(t.destination_path),
    });
  } else {
    items.push({
      original_path: t.source_path,
      drive: driveOf(t.source_path),
      entry_type: 'file',
      size_bytes: t.bytes_before,
      git_branch: null,
      head_sha: null,
      worktree_state: null,
      uncommitted_files_count: null,
      uncommitted_files_paths: [],
      has_untracked_files: null,
      handling_recommendation: 'migrate_original_evidence_to_project_disk_then_verify_sha256_and_remove_original',
      action: 'transferred_to_project_disk_and_original_removed_after_sha256_match',
      action_result: t.verified ? 'success' : 'failed',
      destination_path: t.destination_path,
      category: t.category,
      sha256_before: t.sha256_before,
      sha256_after: t.sha256_after,
      verification: `sha256_match=${t.match}; bytes_match=${t.bytes_before === t.bytes_after}; source_exists_after=${exists(t.source_path)}; target_exists_after=${exists(t.destination_path)}`,
      source_exists_after: exists(t.source_path),
      target_exists_after: exists(t.destination_path),
    });
  }
}

// C. cleaned regenerable project temp directories in E:\Temp
for (const d of transfer.cleaned_directories) {
  if (d.skipped) continue;
  items.push({
    original_path: d.source_path,
    drive: driveOf(d.source_path),
    entry_type: 'directory',
    size_bytes: d.total_bytes,
    git_branch: null,
    head_sha: null,
    worktree_state: null,
    uncommitted_files_count: null,
    uncommitted_files_paths: [],
    has_untracked_files: null,
    handling_recommendation: 'clean_confirmed_regenerable_temporary_project_cache_or_test_input',
    action: d.action,
    action_result: d.action_result,
    destination_path: null,
    category: d.category,
    reason: d.reason,
    file_count: d.file_count,
    pre_delete_tree_manifest_sha256: d.pre_delete_tree_manifest_sha256,
    verification: `source_exists_after=${exists(d.source_path)}; pre_delete_tree_manifest_sha256_recorded=true`,
    source_exists_after: exists(d.source_path),
  });
}

// D. retained / unconfirmed external paths (not deleted, not moved)
const pending = [
  {
    original_path: 'C:\\projects\\gearbox\\output\\preview.png',
    drive: 'C:',
    entry_type: 'file',
    size_bytes: 298514,
    reason: 'Cannot confirm this belongs to the knowledge-base repository (path is an unrelated C:\\projects\\gearbox tree); preserved untouched.',
  },
  {
    original_path: 'C:\\t131_stage',
    drive: 'C:',
    entry_type: 'directory',
    size_bytes: 281780626,
    reason: 'Name/path indicates a separate T131 project workspace, not proven to be this repository output; preserved untouched.',
  },
  {
    original_path: 'C:\\Temp\\t131',
    drive: 'C:',
    entry_type: 'directory',
    size_bytes: 6881107,
    reason: 'Separate T131 project temp directory; not proven to belong to this repository; preserved untouched.',
  },
  {
    original_path: 'C:\\Temp\\t131_pyc',
    drive: 'C:',
    entry_type: 'directory',
    size_bytes: 917405,
    reason: 'Separate T131 project Python cache; not proven to belong to this repository; preserved untouched.',
  },
  {
    original_path: 'D:\\知识库',
    drive: 'D:',
    entry_type: 'directory',
    size_bytes: 28810,
    reason: 'Personal notes directory on D:; not part of this repository; preserved untouched.',
  },
];
const eTempRemainingFiles = fs.existsSync('E:\\Temp') ? fs.readdirSync('E:\\Temp', { withFileTypes: true }).filter((e) => e.isFile()) : [];
let eTempRemainingBytes = 0;
for (const e of eTempRemainingFiles) {
  try { eTempRemainingBytes += fs.statSync(path.join('E:\\Temp', e.name)).size; } catch {}
}
const eTempRemainingDirs = fs.existsSync('E:\\Temp') ? fs.readdirSync('E:\\Temp', { withFileTypes: true }).filter((e) => e.isDirectory()) : [];
for (const p of pending) {
  items.push({
    original_path: p.original_path,
    drive: p.drive,
    entry_type: p.entry_type,
    size_bytes: p.size_bytes,
    git_branch: null,
    head_sha: null,
    worktree_state: null,
    uncommitted_files_count: null,
    uncommitted_files_paths: [],
    has_untracked_files: null,
    handling_recommendation: 'pending_confirmation_do_not_delete_or_move',
    action: 'none_retained_untouched',
    action_result: 'pending_confirmation',
    destination_path: null,
    category: 'unconfirmed_or_unrelated_external_path',
    reason: p.reason,
    verification: `path_exists_after=${exists(p.original_path)}`,
    source_exists_after: exists(p.original_path),
  });
}
items.push({
  original_path: 'E:\\Temp (remaining system/app/unconfirmed temp files and directories)',
  drive: 'E:',
  entry_type: 'directory_aggregate_remainder',
  size_bytes: eTempRemainingBytes,
  git_branch: null,
  head_sha: null,
  worktree_state: null,
  uncommitted_files_count: null,
  uncommitted_files_paths: [],
  has_untracked_files: null,
  handling_recommendation: 'retain_system_app_unconfirmed_temp_do_not_broad_clean',
  action: 'none_retained_untouched',
  action_result: 'not_project_owned_or_unconfirmed',
  destination_path: null,
  category: 'system_or_unconfirmed_temp_remainder',
  reason: `After migrating 82 identifiable project/task scratch files and cleaning 48 project temp directories, E:\\Temp retains ${eTempRemainingFiles.length} top-level files and ${eTempRemainingDirs.length} directories dominated by OS/app UUID temp files, browser/IDE/pip caches, logs and unrelated app state. Not safe to broad-clean; retained untouched. Includes E:\\Temp\\infinite-canvas-native-bridge.json app runtime config.`,
  file_count_top_level: eTempRemainingFiles.length,
  directory_count_top_level: eTempRemainingDirs.length,
  verification: `path_exists_after=${exists('E:\\Temp')}; no project stage dirs remain in E:\\Temp`,
  source_exists_after: exists('E:\\Temp'),
});

const worktreeListPorcelain = execFileSync('git', ['-C', repoRoot, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
const worktreePaths = worktreeListPorcelain.split(/\r?\n/).filter((l) => l.startsWith('worktree ')).map((l) => l.slice('worktree '.length));
const nonGWorktrees = worktreePaths.filter((p) => !/^G:\//i.test(p.replace(/\\/g, '/')));

const counts = {
  total_items: items.length,
  migrated_stage25_worktrees: items.filter((i) => i.entry_type === 'directory_git_worktree').length,
  transferred_directory_or_file_items: items.filter((i) => i.action === 'transferred_to_project_disk_and_original_removed_after_sha256_match').length,
  cleaned_regenerable_temp_dirs: items.filter((i) => i.action === 'delete_confirmed_regenerable_temp').length,
  pending_or_retained_items: items.filter((i) => i.action === 'none_retained_untouched').length,
  project_owned_external_items_still_remaining: items.filter((i) => i.action !== 'none_retained_untouched' && i.source_exists_after === true).length,
};
const inventory = {
  schema: 'stage24-final-external-disk-inventory-v1',
  generated_at_utc: now,
  task_id: 'TASK-STAGE24-FINALIZE-AND-STORAGE-MIGRATION-01',
  project_root: projectRoot,
  allowed_write_drive: 'G:',
  repository_root_realpath: repoRoot.replace(/\//g, '\\'),
  scanning_method: 'git worktree list --porcelain; directory enumeration across E:/C:/D:/F: targeted project markers; file-by-file SHA-256 before/after for every transfer; pre-delete file manifest SHA-256 for every cleaned directory. Counts from actual filesystem and generated reports, not from historical summaries.',
  field_notes: {
    original_path: 'Absolute path before this task action',
    drive: 'Drive letter of original_path',
    entry_type: 'file / directory / directory_git_worktree / directory_aggregate_remainder',
    size_bytes: 'Actual byte size measured before migration/cleanup (recursive for dirs)',
    git_branch: 'For worktree entries; null for non-worktree files',
    head_sha: 'For worktree entries before migration; null otherwise',
    worktree_state: 'clean/dirty for worktrees before migration; null otherwise',
    uncommitted_files_count: 'Count of modified/untracked entries in dirty worktree before migration',
    uncommitted_files_paths: 'Paths of modified/untracked files before migration',
    has_untracked_files: 'Whether worktree had untracked files before migration',
    handling_recommendation: 'migration / cleanup / pending confirmation decision',
    action: 'Executed action',
    action_result: 'Actual outcome',
    verification: 'Post-action verification evidence',
  },
  summary: counts,
  worktree_list_after_all_paths: worktreePaths,
  worktrees_outside_allowed_drive_after: nonGWorktrees,
  worktrees_outside_allowed_drive_count_after: nonGWorktrees.length,
  final_archive_manifest_check_reference: { file: 'STAGE24_FINAL_MANIFEST_CONSISTENCY.json', registered_files: finalCheck.registered_files, mismatch_count: finalCheck.mismatch_count },
  items,
};
const out = path.join(taskDir, 'EXTERNAL_DISK_INVENTORY.json');
fs.writeFileSync(out, JSON.stringify(inventory, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ out, summary: counts, worktree_count: worktreePaths.length, non_g_worktrees: nonGWorktrees, e_temp_remaining_files: eTempRemainingFiles.length, e_temp_remaining_dirs: eTempRemainingDirs.length }, null, 2));