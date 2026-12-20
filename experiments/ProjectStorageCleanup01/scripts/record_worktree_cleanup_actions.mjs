import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const evidenceDir = path.join(taskDir, 'evidence');
const git = (cwd, args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 });
const pre = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'pre_cleanup_snapshot.json'), 'utf8'));
const insp = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'dirty_worktree_inspection.json'), 'utf8'));
const inspByWt = new Map(insp.results.map((r) => [r.worktree, r]));
const names = [
  'stage25-archive01-test-wt','stage25-archive01-test2-wt','stage25-archive01-verify-wt','stage25-archive01-verify-wt2',
  'stage25-archive01-wt','stage25-fix01-wt','stage25-review-wt','stage25-review02-test-wt','stage25-review02-wt',
  'archive-stage24-sync-01','stage24-archive-fix01','stage24-finalize-storage-migration01',
];
const preByBase = new Map(pre.git_worktrees.map((w) => [path.basename(w.path), w]));
const rescueRefs = {
  'stage25-archive01-test-wt': 'rescue/stage25-archive01-test-wt-147962d6',
  'stage25-archive01-test2-wt': 'rescue/stage25-archive01-test2-wt-d000e845',
};
const ignoredKinds = {
  'stage25-archive01-test-wt': [
    { kind: 'chrome_cdp_profile_cache', files: 204, bytes: 17867273 },
    { kind: 'blender_backup_matches_HEAD_blob', files: 1, bytes: 12645437 },
  ],
  'stage25-review02-test-wt': [
    { kind: 'chrome_cdp_profile_cache', files: 584, bytes: 68108100 },
    { kind: 'blender_backup_matches_HEAD_blob', files: 1, bytes: 12645437 },
    { kind: 'intermediate_animation_frames_formal_mp4_archived', files: 266, bytes: 35988260 },
  ],
};
const actions = [];
for (const name of names) {
  const p = path.join(root, '.worktrees', name);
  const w = preByBase.get(name);
  const r = inspByWt.get(name);
  const branchBefore = w.branch;
  const headBefore = w.head;
  const ref = branchBefore === 'HEAD(detached)' ? (rescueRefs[name] || null) : branchBefore;
  let afterHead = null;
  if (ref) afterHead = git(root, ['rev-parse', `refs/heads/${ref}`]).trim();
  else if (branchBefore === 'HEAD(detached)') {
    const contains = git(root, ['branch', '-r', '--contains', headBefore]).trim().split(/\r?\n/).filter(Boolean);
    afterHead = contains.length ? headBefore : null;
    if (!afterHead) throw new Error(`Detached head not recoverable: ${name} ${headBefore}`);
  }
  if (afterHead !== headBefore) throw new Error(`Head changed for ${name}: ${headBefore} -> ${afterHead}`);
  actions.push({
    worktree: name, path: p, branch: branchBefore, head_before: headBefore,
    bytes_before: w.bytes_excluding_symlink_junctions, files_before: w.files,
    dirty_entries_before: w.dirty_entries,
    rescue_ref: rescueRefs[name] || null,
    rescued_files: r ? r.modified_or_deleted.length + r.untracked.length : 0,
    ignored_removed: ignoredKinds[name] || [],
    restored_tracked_files: r ? r.modified_or_deleted.map((e) => e.path) : [],
    removed_untracked_files: r ? r.untracked.map((e) => ({ path: e.path, bytes: e.bytes, sha256: e.sha256 })) : [],
    removal_command: ref ? 'git -C <root> worktree remove <path> (after rescue verification and targeted git restore)' : 'git -C <root> worktree remove <path>',
    removed: true,
    path_after_exists: fs.existsSync(p),
    branch_after_head: afterHead,
    head_reachable_after: ref ? `refs/heads/${ref}` : `remote branches containing ${headBefore}: ${git(root, ['branch', '-r', '--contains', headBefore]).trim().split(/\r?\n/).filter(Boolean).join(', ')}`,
  });
  if (fs.existsSync(p)) throw new Error(`Path still exists: ${p}`);
  console.log('RECORDED', name, 'bytes', w.bytes_excluding_symlink_junctions, 'files', w.files, 'rescued', actions.at(-1).rescued_files, 'ref', ref || '(remote-contained)');
}
const out = {
  schema: 'project-storage-cleanup-worktree-actions-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  execution_note: 'Executed via scripts/cleanup_worktrees.mjs from the cleanup worktree after changing the shell cwd to repository root; the final worktree directory deletion hit a transient Windows directory lock from the prior shell cwd, Git had already unregistered it, and the remaining empty directory was removed after confirming zero entries. All branch refs and rescue refs were verified unchanged.',
  summary: {
    worktrees_removed: actions.length,
    total_bytes_removed_worktree: actions.reduce((a, x) => a + x.bytes_before, 0),
    total_files_removed_worktree: actions.reduce((a, x) => a + x.files_before, 0),
    dirty_worktrees_processed: actions.filter((a) => a.rescued_files > 0).length,
    rescued_unique_files: actions.reduce((a, x) => a + x.rescued_files, 0),
    local_rescue_refs_created: actions.filter((a) => a.rescue_ref).map((a) => ({ ref: a.rescue_ref, sha: a.head_before, worktree: a.worktree })),
    ignored_cache_backup_frame_files_removed_inside_dirty_worktrees: actions.reduce((a, x) => a + x.ignored_removed.reduce((b, i) => b + i.files, 0), 0),
    ignored_cache_backup_frame_bytes_removed_inside_dirty_worktrees: actions.reduce((a, x) => a + x.ignored_removed.reduce((b, i) => b + i.bytes, 0), 0),
  },
  actions,
  worktree_list_after: git(root, ['worktree', 'list', '--porcelain']),
};
fs.writeFileSync(path.join(evidenceDir, 'WORKTREE_CLEANUP_ACTIONS.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('SUMMARY', JSON.stringify(out.summary, null, 2));