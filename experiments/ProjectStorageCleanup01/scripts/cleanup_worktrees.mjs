import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const evidenceDir = path.join(taskDir, 'evidence');
const git = (cwd, args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 });
const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const longPath = (p) => path.resolve(p).startsWith('\\\\?\\') ? p : '\\\\?\\' + path.resolve(p).replace(/\//g, '\\');

const dirStats = (p) => {
  let files = 0, bytes = 0;
  if (!fs.existsSync(p)) return { files, bytes };
  const st = fs.lstatSync(p);
  if (st.isFile()) return { files: 1, bytes: st.size };
  if (st.isSymbolicLink()) return { files: 1, bytes: 0 };
  const stack = [p];
  while (stack.length) {
    const d = stack.pop();
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const q = path.join(d, ent.name);
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) stack.push(q);
      else if (ent.isFile()) { files++; try { bytes += fs.statSync(q).size; } catch {} }
    }
  }
  return { files, bytes };
};
const removeTarget = (p) => {
  if (!fs.existsSync(p)) return false;
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink()) { fs.rmdirSync(p); return true; }
  fs.rmSync(longPath(p), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  return true;
};

const insp = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'dirty_worktree_inspection.json'), 'utf8'));
const inspByWt = new Map(insp.results.map((r) => [r.worktree, r]));
const preSnap = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'pre_cleanup_snapshot.json'), 'utf8'));
const wtPre = new Map(preSnap.git_worktrees.map((w) => [path.basename(w.path), w]));

const allWts = [
  'stage25-archive01-test-wt',
  'stage25-archive01-test2-wt',
  'stage25-archive01-verify-wt',
  'stage25-archive01-verify-wt2',
  'stage25-archive01-wt',
  'stage25-fix01-wt',
  'stage25-review-wt',
  'stage25-review02-test-wt',
  'stage25-review02-wt',
  'archive-stage24-sync-01',
  'stage24-archive-fix01',
  'stage24-finalize-storage-migration01',
];

// Map of known ignored cache/backup/intermediate targets inside dirty worktrees to remove before restore
const ignoredInsideDirty = {
  'stage25-archive01-test-wt': [
    { rel: 'experiments/BridgeFoundation01/logs/.chrome-cdp-profile-23', kind: 'chrome_cdp_profile_cache' },
    { rel: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend1', kind: 'blender_backup_matches_HEAD_blob' },
  ],
  'stage25-archive01-test2-wt': [],
  'stage25-review02-test-wt': [
    { rel: 'experiments/BridgeFoundation01/logs/.chrome-cdp-profile-23', kind: 'chrome_cdp_profile_cache' },
    { rel: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend1', kind: 'blender_backup_matches_HEAD_blob' },
    { rel: 'experiments/BridgeFoundation01/renders/stage25/frames', kind: 'intermediate_animation_frames_formal_mp4_archived' },
  ],
};

const actions = [];
const wtsBefore = [];
for (const name of allWts) {
  const wtPath = path.join(root, '.worktrees', name);
  const statBefore = dirStats(wtPath);
  const listed = git(root, ['worktree', 'list', '--porcelain']).includes(wtPath.replace(/\//g, '\\')) || git(root, ['worktree', 'list', '--porcelain']).includes(wtPath);
  const headBefore = git(wtPath, ['rev-parse', 'HEAD']).trim();
  let branchBefore;
  try { branchBefore = git(wtPath, ['symbolic-ref', '-q', '--short', 'HEAD']).trim(); } catch { branchBefore = 'HEAD(detached)'; }
  const beforeStatusLines = git(wtPath, ['status', '--porcelain=v1']).replace(/\r?\n$/, '').split(/\r?\n/).filter(Boolean);
  const record = {
    worktree: name, path: wtPath, branch: branchBefore, head_before: headBefore,
    bytes_before: statBefore.bytes, files_before: statBefore.files,
    dirty_entries_before: beforeStatusLines.length,
    rescue_ref: null, rescued_files: 0, ignored_removed: [], restored_tracked_files: [], removed_untracked_files: [],
    removal_command: null, removed: false, path_after_exists: true, branch_after_head: null,
  };
  const r = inspByWt.get(name);
  if (r) {
    // verify rescue copies before touching this dirty worktree
    const report = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'FILE_TRANSFER_HASH_REPORT.json'), 'utf8'));
    const res = report.transfers.filter((t) => t.worktree === name && t.rescue_type === 'stage25_worktree_dirty_or_untracked');
    const expectedCount = r.modified_or_deleted.length + r.untracked.length;
    if (res.length !== expectedCount) throw new Error(`Rescue count mismatch for ${name}: ${res.length}/${expectedCount}`);
    for (const t of res) {
      if (!fs.existsSync(t.destination_path)) throw new Error(`Missing rescue copy ${t.destination_path}`);
      if (sha256(t.destination_path) !== t.sha256_before) throw new Error(`Rescue hash mismatch ${t.destination_path}`);
    }
    record.rescued_files = res.length;
    if (branchBefore === 'HEAD(detached)') {
      const branches = git(wtPath, ['branch', '-r', '--contains', headBefore]).trim().split(/\r?\n/).filter(Boolean);
      if (branches.length === 0) {
        const refName = `rescue/${name}-${headBefore.slice(0, 8)}`;
        try { git(root, ['branch', refName, headBefore]); } catch (e) { if (!git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${refName}`])) throw e; }
        record.rescue_ref = refName;
      }
    }
    for (const item of ignoredInsideDirty[name] || []) {
      const target = path.join(wtPath, item.rel);
      if (item.kind === 'blender_backup_matches_HEAD_blob') {
        const blob1 = git(wtPath, ['hash-object', target]).trim();
        const headBlob = git(wtPath, ['rev-parse', `HEAD:${item.rel.replace(/1$/, '')}`]).trim();
        if (blob1 !== headBlob) throw new Error(`Refusing to delete non-duplicate blend1 ${target}`);
      }
      const s = dirStats(target);
      if (removeTarget(target)) record.ignored_removed.push({ path: item.rel, kind: item.kind, bytes: s.bytes, files: s.files });
    }
    // targeted restore tracked modified files (NOT git reset --hard)
    const modPaths = r.modified_or_deleted.map((e) => e.path);
    if (modPaths.length) {
      git(wtPath, ['restore', '--worktree', '--', ...modPaths]);
      record.restored_tracked_files = modPaths;
    }
    for (const e of r.untracked) {
      const fp = path.join(wtPath, e.path);
      if (fs.existsSync(fp)) { fs.unlinkSync(fp); record.removed_untracked_files.push({ path: e.path, bytes: e.bytes, sha256: e.sha256 }); }
    }
    const afterCleanupStatus = git(wtPath, ['status', '--porcelain=v1']).replace(/\r?\n$/, '').split(/\r?\n/).filter(Boolean);
    if (afterCleanupStatus.length !== 0) throw new Error(`Worktree ${name} not clean after rescue/restore: ${afterCleanupStatus.join('; ')}`);
  }
  // remove worktree without force (clean now)
  const out = execFileSync('git', ['-C', root, 'worktree', 'remove', wtPath], { encoding: 'utf8' });
  record.removal_command = `git -C <root> worktree remove <path>`;
  record.removed = true;
  record.path_after_exists = fs.existsSync(wtPath);
  if (record.path_after_exists) throw new Error(`Worktree path still exists after removal: ${wtPath}`);
  // verify branch/ref still resolves to headBefore
  const refName = branchBefore === 'HEAD(detached)' ? (record.rescue_ref || null) : branchBefore;
  if (refName) record.branch_after_head = git(root, ['rev-parse', `refs/heads/${refName}`]).trim();
  record.bytes_removed_worktree = statBefore.bytes;
  actions.push(record);
  console.log(name, 'removed=', record.removed, 'bytes=', statBefore.bytes, 'files=', statBefore.files, 'rescue_ref=', record.rescue_ref, 'ignored_removed=', record.ignored_removed.map((x) => `${x.path}:${x.bytes}`).join(','));
}

const afterList = git(root, ['worktree', 'list', '--porcelain']);
const outActions = {
  schema: 'project-storage-cleanup-worktree-actions-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  summary: {
    worktrees_removed: actions.filter((a) => a.removed).length,
    total_bytes_removed_worktree: actions.reduce((a, x) => a + x.bytes_before, 0),
    total_files_removed_worktree: actions.reduce((a, x) => a + x.files_before, 0),
    dirty_worktrees_processed: actions.filter((a) => a.rescued_files > 0).length,
    rescued_unique_files: actions.reduce((a, x) => a + x.rescued_files, 0),
    local_rescue_refs_created: actions.filter((a) => a.rescue_ref).map((a) => ({ ref: a.rescue_ref, sha: a.head_before, worktree: a.worktree })),
  },
  actions,
  worktree_list_after: afterList,
};
fs.writeFileSync(path.join(evidenceDir, 'WORKTREE_CLEANUP_ACTIONS.json'), JSON.stringify(outActions, null, 2) + '\n', 'utf8');
console.log('SUMMARY', JSON.stringify(outActions.summary, null, 2));