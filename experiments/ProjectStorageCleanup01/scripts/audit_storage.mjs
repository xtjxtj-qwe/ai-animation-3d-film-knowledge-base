import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const taskDir = path.resolve(path.dirname(__filename), '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const OUT_JSON = path.join(taskDir, 'STORAGE_AUDIT.json');
const now = new Date().toISOString();
const MB = 1024 * 1024;

const runGit = (cwd, args, opts = {}) => {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { encoding: opts.encoding || 'utf8', maxBuffer: 256 * 1024 * 1024 });
  } catch (e) {
    return null;
  }
};
const norm = (p) => p.replace(/\\/g, '/').replace(/\/+$/, '');
const isUnder = (p, base) => p === base || p.startsWith(base + '/');

// ---------- 1) Filesystem walk (actual bytes) ----------
const files = [];
const errors = [];
const symlinks = [];
const stack = [norm(root)];
while (stack.length) {
  const dir = stack.pop();
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    errors.push({ path: dir, error: String(e.message || e) });
    continue;
  }
  for (const ent of entries) {
    const fp = `${dir}/${ent.name}`;
    if (isUnder(fp, `${norm(root)}/.git`) && fp === `${norm(root)}/.git`) {
      // include .git in size accounting; still descend
    }
    if (ent.isSymbolicLink()) { symlinks.push(fp); continue; }
    if (ent.isDirectory()) { stack.push(fp); continue; }
    if (!ent.isFile()) continue;
    try {
      const st = fs.statSync(fp);
      files.push({ path: fp, bytes: st.size, mtime_ms: Math.round(st.mtimeMs) });
    } catch (e) {
      errors.push({ path: fp, error: String(e.message || e) });
    }
  }
}
files.sort((a, b) => a.path.localeCompare(b.path));
const rootNorm = norm(root);
const relToRoot = (p) => p.startsWith(rootNorm + '/') ? p.slice(rootNorm.length + 1) : p;
const totalBytes = files.reduce((a, f) => a + f.bytes, 0);

// aggregate directory sizes (inclusive)
const dirAgg = new Map();
const addDir = (d, bytes) => {
  const cur = dirAgg.get(d) || { bytes: 0, files: 0 };
  cur.bytes += bytes; cur.files += 1;
  dirAgg.set(d, cur);
};
for (const f of files) {
  let d = path.posix.dirname(f.path);
  while (true) {
    addDir(d, f.bytes);
    if (d === rootNorm) break;
    const nd = path.posix.dirname(d);
    if (nd === d) break;
    d = nd;
  }
}
const dirSizes = [...dirAgg.entries()].map(([dir, v]) => ({ path: dir, bytes: v.bytes, files: v.files }));
dirSizes.sort((a, b) => b.bytes - a.bytes);
const dirSizeOf = (p) => (dirAgg.get(norm(p)) || { bytes: 0, files: 0 });

// ---------- 2) top-level breakdown ----------
const topLevel = fs.readdirSync(root, { withFileTypes: true }).map((ent) => {
  const fp = `${rootNorm}/${ent.name}`;
  if (ent.isDirectory()) {
    const s = dirSizeOf(fp);
    return { name: ent.name, type: 'directory', path: fp, bytes: s.bytes, files: s.files };
  }
  try {
    const st = fs.statSync(fp);
    return { name: ent.name, type: 'file', path: fp, bytes: st.size, files: 1 };
  } catch {
    return { name: ent.name, type: ent.isSymbolicLink() ? 'symlink' : 'other', path: fp, bytes: 0, files: 0 };
  }
}).sort((a, b) => b.bytes - a.bytes);

// ---------- 3) Git worktrees metadata ----------
const wtText = runGit(root, ['worktree', 'list', '--porcelain']) || '';
const worktreeBlocks = wtText.trim().split(/\r?\n\r?\n/).filter(Boolean);
const remoteRefsText = runGit(root, ['ls-remote', '--heads', 'origin']) || '';
const remoteRefs = {};
for (const line of remoteRefsText.split(/\r?\n/)) {
  const m = /^([0-9a-f]{40})\trefs\/heads\/(.+)$/.exec(line);
  if (m) remoteRefs[m[2]] = m[1];
}
const worktreeRoots = [];
const worktrees = [];
for (const block of worktreeBlocks) {
  const ls = block.split(/\r?\n/);
  const p = norm(ls.find((l) => l.startsWith('worktree ')).slice(9));
  const head = ls.find((l) => l.startsWith('HEAD ')).slice(5);
  const brLine = ls.find((l) => l.startsWith('branch '));
  const branch = brLine ? brLine.slice(7).replace(/^refs\/heads\//, '') : null;
  const detached = !branch;
  const statusLines = (runGit(p, ['status', '--porcelain']) || '').trim().split(/\r?\n/).filter(Boolean);
  const ignoredOut = (runGit(p, ['status', '--porcelain', '--ignored']) || '').trim().split(/\r?\n/).filter(Boolean);
  const ignoredLines = ignoredOut.filter((l) => l.startsWith('!! '));
  const untrackedLines = statusLines.filter((l) => l.startsWith('?? '));
  const modifiedLines = statusLines.filter((l) => !l.startsWith('?? '));
  const contains = (runGit(p, ['branch', '-r', '--contains', head]) || '').trim().split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const trackedSet = new Set((runGit(p, ['ls-files', '-z'], { encoding: 'utf8' }) || '').split('\0').filter(Boolean));
  const s = dirSizeOf(p);
  const name = p === rootNorm ? '(root)' : path.posix.basename(p);
  const rec = {
    name, path: p, bytes: s.bytes, files: s.files,
    branch: branch || 'HEAD(detached)', detached, head,
    head_exists_in_remote_branch: contains.length > 0,
    remote_branches_containing_head: contains,
    branch_remote_sha: branch ? (remoteRefs[branch] || null) : null,
    branch_matches_remote: branch ? remoteRefs[branch] === head : null,
    clean: statusLines.length === 0,
    dirty_entry_count_from_status_porcelain: statusLines.length,
    modified_or_deleted_count: modifiedLines.length,
    untracked_count: untrackedLines.length,
    ignored_entry_count: ignoredLines.length,
    modified_or_deleted_sample: modifiedLines.slice(0, 20),
    untracked_sample: untrackedLines.slice(0, 20),
    ignored_sample: ignoredLines.slice(0, 20),
    tracked_file_count_in_index: trackedSet.size,
  };
  worktrees.push(rec);
  worktreeRoots.push({ path: p, trackedSet, head, remote_contains: contains });
}
worktreeRoots.sort((a, b) => b.path.length - a.path.length);
const worktreeRootOf = (p) => worktreeRoots.find((w) => isUnder(p, w.path)) || null;
const gitStatusOfPath = (p) => {
  const wr = worktreeRootOf(p);
  if (!wr) return { git_tracked: null, git_status: 'outside_worktrees', exists_in_remote_branch: null };
  const rel = p.slice(wr.path.length + 1);
  const tracked = wr.trackedSet.has(rel);
  let ignored = false;
  if (!tracked) {
    try {
      execFileSync('git', ['-C', wr.path, 'check-ignore', '-q', '--no-index', '--', rel], { stdio: 'ignore' });
      ignored = true;
    } catch {}
  }
  const status = tracked ? 'tracked' : ignored ? 'ignored' : 'untracked';
  return {
    git_tracked: tracked,
    git_status: status,
    head_commit_reachable_from_remote: wr.remote_contains.length > 0,
    exists_in_remote_branch: tracked && wr.remote_contains.length > 0 ? true : (tracked ? null : false),
  };
};

// ---------- 4) caches / special dirs ----------
const basenameOf = (p) => path.posix.basename(p);
const cacheDirPatterns = [
  { kind: 'node_modules', test: (p) => basenameOf(p) === 'node_modules' },
  { kind: 'python_cache', test: (p) => ['__pycache__', '.pytest_cache', '.mypy_cache', '.ruff_cache'].includes(basenameOf(p)) },
  { kind: 'web_build_cache', test: (p) => ['.cache', '.next', '.turbo', '.parcel-cache', '.vite', '.webpack', '.rollup.cache'].includes(basenameOf(p)) },
  { kind: 'runtime_profile_or_local_state', test: (p) => p.includes('/.local/') || basenameOf(p) === '.local' || basenameOf(p) === 'profiles' && p.includes('/playwright') },
  { kind: 'playwright_or_test_output', test: (p) => ['playwright-report', 'test-results', 'coverage', 'blob-report'].includes(basenameOf(p)) },
];
const isCacheDir = new Set();
const cacheDirs = [];
const dirsAsc = [...dirSizes].sort((a, b) => a.path.length - b.path.length);
for (const d of dirsAsc) {
  if (d.path === rootNorm) continue;
  for (const pat of cacheDirPatterns) {
    if (pat.test(d.path)) {
      const nested = [...isCacheDir].some((anc) => d.path.startsWith(anc + '/'));
      if (!nested) {
        isCacheDir.add(d.path);
        cacheDirs.push({ kind: pat.kind, path: d.path, bytes: d.bytes, files: d.files, ...gitStatusOfPath(d.path) });
      }
      break;
    }
  }
}
cacheDirs.sort((a, b) => b.bytes - a.bytes);
const cacheSummary = {};
for (const c of cacheDirs) {
  cacheSummary[c.kind] = cacheSummary[c.kind] || { dirs: 0, bytes: 0, files: 0 };
  cacheSummary[c.kind].dirs++; cacheSummary[c.kind].bytes += c.bytes; cacheSummary[c.kind].files += c.files;
}

const categoryPatterns = {
  renders_preview_frames_screenshots_videos: /^(renders?|previews?|frames?|screenshots?|videos?)$/i,
  logs_reports_validation_tmp_temp: /^(logs?|reports?|validation|tmp|temp|.tmp)$/i,
};
const categoryDirs = {};
for (const [cat, re] of Object.entries(categoryPatterns)) {
  const chosen = [];
  for (const d of dirsAsc) {
    if (d.path === rootNorm) continue;
    if (!re.test(basenameOf(d.path))) continue;
    if (chosen.some((c) => d.path.startsWith(c.path + '/'))) continue;
    chosen.push({ path: d.path, bytes: d.bytes, files: d.files, ...gitStatusOfPath(d.path) });
  }
  chosen.sort((a, b) => b.bytes - a.bytes);
  categoryDirs[cat] = {
    dir_count: chosen.length,
    total_bytes: chosen.reduce((a, x) => a + x.bytes, 0),
    total_files: chosen.reduce((a, x) => a + x.files, 0),
    dirs: chosen,
  };
}

// ---------- 5) large files / dirs ----------
const largeFiles = files.filter((f) => f.bytes >= 100 * MB).sort((a, b) => b.bytes - a.bytes).map((f) => ({
  path: f.path, bytes: f.bytes, rel_path: relToRoot(f.path),
  worktree: worktreeRootOf(f.path)?.path || null,
  ...gitStatusOfPath(f.path),
  stage_or_task: relToRoot(f.path).split('/').slice(0, 2).join('/'),
}));
const largeDirs = dirSizes.filter((d) => d.path !== rootNorm && d.bytes >= 500 * MB).map((d) => ({
  path: d.path, bytes: d.bytes, files: d.files, rel_path: relToRoot(d.path),
  ...gitStatusOfPath(d.path),
  stage_or_task: relToRoot(d.path).split('/').slice(0, 2).join('/'),
}));

// ---------- 6) duplicates by content (non-cache, non-.git, size >= 10KB) ----------
const hashCache = new Map();
const sha256File = (fp) => {
  if (hashCache.has(fp)) return hashCache.get(fp);
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(fp, 'r');
  const buf = Buffer.allocUnsafe(2 * 1024 * 1024);
  try {
    while (true) {
      const n = fs.readSync(fd, buf, 0, buf.length, null);
      if (!n) break;
      h.update(buf.subarray(0, n));
    }
  } finally { fs.closeSync(fd); }
  const hex = h.digest('hex');
  hashCache.set(fp, hex);
  return hex;
};
const inCache = (p) => [...isCacheDir].some((anc) => p.startsWith(anc + '/'));
const dupCandidates = files.filter((f) => f.bytes >= 10 * 1024 && !f.path.includes('/.git/') && !inCache(f.path));
const sizeGroups = new Map();
for (const f of dupCandidates) {
  const arr = sizeGroups.get(f.bytes) || [];
  arr.push(f); sizeGroups.set(f.bytes, arr);
}
const duplicateGroups = [];
for (const [bytes, arr] of sizeGroups) {
  if (arr.length < 2) continue;
  const byHash = new Map();
  for (const f of arr) {
    let h;
    try { h = sha256File(f.path); } catch { continue; }
    const a = byHash.get(h) || []; a.push(f.path); byHash.set(h, a);
  }
  for (const [sha, paths] of byHash) {
    if (paths.length < 2) continue;
    duplicateGroups.push({
      sha256: sha, bytes, count: paths.length, wasted_bytes: bytes * (paths.length - 1),
      paths: paths.sort(),
      worktrees_involved: [...new Set(paths.map((p) => worktreeRootOf(p)?.path || rootNorm))],
    });
  }
}
duplicateGroups.sort((a, b) => b.wasted_bytes - a.wasted_bytes);

// ---------- 7) stage/experiment directory sizes ----------
const experimentsRoot = `${rootNorm}/experiments`;
const stageDirs = fs.existsSync(experimentsRoot) ? fs.readdirSync(experimentsRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
  const p = `${experimentsRoot}/${e.name}`; const s = dirSizeOf(p);
  return { path: p, name: e.name, bytes: s.bytes, files: s.files };
}).sort((a, b) => b.bytes - a.bytes) : [];

// ---------- 8) git object / archive diagnostics (read-only) ----------
const gitDir = `${rootNorm}/.git`;
const gitCountObjects = runGit(root, ['count-objects', '-vH']) || '';
const gitSize = dirSizeOf(gitDir);
let lfsBytes = 0, lfsFiles = 0;
if (fs.existsSync(`${gitDir}/lfs`)) {
  const l = dirSizeOf(`${gitDir}/lfs`); lfsBytes = l.bytes; lfsFiles = l.files;
}
let objectCounts = { blobs: 0, commits: 0, trees: 0, tags: 0, total_objects: 0, total_bytes: 0, top_blobs: [] };
const allObjects = runGit(root, ['cat-file', '--batch-all-objects', '--batch-check=%(objecttype) %(objectname) %(objectsize)'], { encoding: 'utf8' });
if (allObjects) {
  const blobs = [];
  for (const line of allObjects.split(/\r?\n/)) {
    const [type, oid, sizeStr] = line.split(' ');
    if (!type) continue;
    objectCounts.total_objects++;
    const size = Number(sizeStr || 0);
    objectCounts.total_bytes += size;
    if (type === 'blob') { objectCounts.blobs++; blobs.push({ oid, bytes: size }); }
    else if (type === 'commit') objectCounts.commits++;
    else if (type === 'tree') objectCounts.trees++;
    else if (type === 'tag') objectCounts.tags++;
  }
  blobs.sort((a, b) => b.bytes - a.bytes);
  objectCounts.top_blobs = blobs.slice(0, 30);
}
const localBranches = (runGit(root, ['for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads']) || '').trim().split(/\r?\n/).filter(Boolean).map((l) => { const [name, sha] = l.split(' '); return { name, sha }; });
const remoteBranches = Object.entries(remoteRefs).map(([name, sha]) => ({ name, sha }));
const localOnlyBranches = localBranches.filter((b) => !remoteRefs[b.name]);
const remoteOnlyBranches = remoteBranches.filter((b) => !localBranches.some((x) => x.name === b.name));
const unpublishedLocalCommits = localBranches.filter((b) => remoteRefs[b.name] && remoteRefs[b.name] !== b.sha).map((b) => ({ branch: b.name, local_sha: b.sha, remote_sha: remoteRefs[b.name] }));
const detachedHeads = worktrees.filter((w) => w.detached).map((w) => ({ name: w.name, path: w.path, head: w.head, in_remote: w.head_exists_in_remote_branch, remote_branches: w.remote_branches_containing_head }));

// ---------- 9) output ----------
const audit = {
  schema: 'project-storage-audit-v1',
  task_id: 'TASK-PROJECT-STORAGE-CLEANUP-01',
  generated_at_utc: now,
  project_root: rootNorm,
  scan_method: 'Filesystem enumeration with actual byte sizes (no count-based estimates); git worktree/index/remote metadata; SHA-256 for duplicate candidates >=10KB outside .git and detected cache trees; no cleanup performed before this snapshot.',
  total: {
    bytes: totalBytes, files: files.length,
    GB_decimal: +(totalBytes / 1e9).toFixed(3), GiB: +(totalBytes / (1024 ** 3)).toFixed(3),
  },
  pre_task_baseline_measured_before_creating_cleanup_worktree: {
    bytes: 14936176315, files: 109265,
    note: 'Measured by initial scan before creating .worktrees/project-storage-cleanup-01; this value includes all 13 pre-existing worktrees and .git.',
  },
  top_level: topLevel,
  git_worktrees_total: { bytes: dirSizeOf(`${rootNorm}/.worktrees`).bytes, files: dirSizeOf(`${rootNorm}/.worktrees`).files },
  worktrees,
  worktree_count: worktrees.length,
  experiments_stage_dirs: stageDirs,
  cache_summary: cacheSummary,
  cache_dirs: cacheDirs,
  category_dirs: categoryDirs,
  large_files_over_100MB: largeFiles,
  large_dirs_over_500MB: largeDirs,
  duplicate_summary: {
    method: 'SHA-256 exact content comparison for files >=10KB outside .git and cache dirs; candidates with unique size skipped; wasted_bytes = bytes * (count-1).',
    duplicate_group_count: duplicateGroups.length,
    duplicate_file_count: duplicateGroups.reduce((a, g) => a + g.count, 0),
    wasted_bytes: duplicateGroups.reduce((a, g) => a + g.wasted_bytes, 0),
    wasted_GiB: +(duplicateGroups.reduce((a, g) => a + g.wasted_bytes, 0) / (1024 ** 3)).toFixed(3),
    groups: duplicateGroups,
  },
  git_object_diagnostics: {
    git_dir_size: gitSize,
    count_objects_vH: gitCountObjects.trim().split(/\r?\n/),
    lfs_dir_bytes: lfsBytes, lfs_dir_files: lfsFiles,
    object_counts: objectCounts,
    local_branch_count: localBranches.length,
    remote_branch_count: remoteBranches.length,
    local_only_branches: localOnlyBranches,
    remote_only_branches: remoteOnlyBranches,
    unpublished_local_branch_heads: unpublishedLocalCommits,
    detached_heads: detachedHeads,
  },
  scan_errors: errors.slice(0, 100),
  symlink_count: symlinks.length,
  scanned_file_count: files.length,
};
fs.writeFileSync(OUT_JSON, JSON.stringify(audit, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({
  out: OUT_JSON,
  total: audit.total,
  top_level: topLevel.slice(0, 10),
  worktree_count: worktrees.length,
  worktrees_bytes: audit.git_worktrees_total.bytes,
  experiments_stage_top: stageDirs.slice(0, 15).map((x) => [x.name, x.bytes, x.files]),
  cache_summary: cacheSummary,
  cache_top: cacheDirs.slice(0, 15).map((x) => [x.kind, x.path.replace(rootNorm + '/', ''), x.bytes, x.files]),
  category_top: Object.fromEntries(Object.entries(categoryDirs).map(([k, v]) => [k, { dirs: v.dir_count, bytes: v.total_bytes, files: v.total_files }])),
  large_files_count: largeFiles.length,
  large_files_top: largeFiles.slice(0, 15).map((x) => [x.rel_path, x.bytes]),
  large_dirs_count: largeDirs.length,
  large_dirs_top: largeDirs.slice(0, 20).map((x) => [x.rel_path, x.bytes, x.files]),
  duplicates: { groups: duplicateGroups.length, files: audit.duplicate_summary.duplicate_file_count, wasted_bytes: audit.duplicate_summary.wasted_bytes },
  dup_top: duplicateGroups.slice(0, 12).map((g) => [g.bytes, g.count, g.wasted_bytes, g.paths[0].replace(rootNorm + '/', '')]),
  scan_errors: errors.length,
  symlinks: symlinks.length,
}, null, 2));