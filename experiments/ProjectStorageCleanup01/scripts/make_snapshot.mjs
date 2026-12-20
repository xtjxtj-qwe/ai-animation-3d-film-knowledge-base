import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const label = process.argv[2] || 'snapshot';
const outPath = process.argv[3] || path.join(taskDir, 'evidence', `${label}_snapshot.json`);
const git = (cwd, args, opts = {}) => {
  try { return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...opts }); }
  catch (e) { return null; }
};
const norm = (p) => p.replace(/\\/g, '/').replace(/\/+$/, '');
const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');

// Walk project exactly as audit_storage.mjs: skip symbolic links/junctions, count real files only.
const dirAgg = new Map();
const stack = [norm(root)];
let totalBytes = 0, totalFiles = 0;
const symlinks = [];
const walkErrors = [];
while (stack.length) {
  const dir = stack.pop();
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { walkErrors.push({ path: dir, error: String(e.message || e) }); continue; }
  for (const ent of ents) {
    const fp = `${dir}/${ent.name}`;
    if (ent.isSymbolicLink()) { symlinks.push(fp); continue; }
    if (ent.isDirectory()) { stack.push(fp); continue; }
    if (!ent.isFile()) continue;
    try {
      const st = fs.statSync(fp);
      totalBytes += st.size; totalFiles++;
      // aggregate ancestors
      let d = path.posix.dirname(fp);
      while (true) {
        const cur = dirAgg.get(d) || { bytes: 0, files: 0 };
        cur.bytes += st.size; cur.files += 1; dirAgg.set(d, cur);
        if (d === norm(root)) break;
        const nd = path.posix.dirname(d); if (nd === d) break; d = nd;
      }
    } catch (e) { walkErrors.push({ path: fp, error: String(e.message || e) }); }
  }
}
const topLevel = fs.readdirSync(root, { withFileTypes: true }).map((ent) => {
  const fp = `${norm(root)}/${ent.name}`;
  if (ent.isDirectory()) { const s = dirAgg.get(fp) || { bytes: 0, files: 0 }; return { name: ent.name, type: 'directory', bytes: s.bytes, files: s.files }; }
  try { const st = fs.statSync(fp); return { name: ent.name, type: 'file', bytes: st.size, files: 1 }; } catch { return { name: ent.name, type: 'other', bytes: 0, files: 0 }; }
}).sort((a, b) => b.bytes - a.bytes);

const rootStatus = (git(root, ['status', '--porcelain=v1', '-uall']) || '').replace(/\r?\n$/, '').split(/\r?\n/).filter(Boolean);
const rootIgnored = (git(root, ['status', '--porcelain=v1', '--ignored']) || '').replace(/\r?\n$/, '').split(/\r?\n/).filter((l) => l.startsWith('!! '));
const dirtyFiles = [];
for (const line of rootStatus) {
  const status = line.slice(0, 2);
  const rel = line.slice(3).replace(/^"|"$/g, '');
  const fp = path.join(root, rel);
  const e = { status: status.trim(), path: rel, exists: fs.existsSync(fp) };
  if (fs.existsSync(fp)) { const st = fs.statSync(fp); e.bytes = st.isFile() ? st.size : null; if (st.isFile()) e.sha256 = sha256(fp); }
  dirtyFiles.push(e);
}

const wtText = git(root, ['worktree', 'list', '--porcelain']) || '';
const worktreeList = [];
for (const block of wtText.trim().split(/\r?\n\r?\n/).filter(Boolean)) {
  const ls = block.split(/\r?\n/);
  const p = norm(ls.find((l) => l.startsWith('worktree ')).slice(9));
  const head = ls.find((l) => l.startsWith('HEAD ')).slice(5);
  const brLine = ls.find((l) => l.startsWith('branch '));
  const branch = brLine ? brLine.slice(7).replace(/^refs\/heads\//, '') : 'HEAD(detached)';
  const st = (git(p, ['status', '--porcelain=v1']) || '').replace(/\r?\n$/, '').split(/\r?\n/).filter(Boolean);
  const s = dirAgg.get(p) || { bytes: 0, files: 0 };
  worktreeList.push({ path: p, branch, head, dirty_entries: st.length, dirty_paths: st.slice(0, 60), bytes_excluding_symlink_junctions: s.bytes, files: s.files });
}

const localBranchesText = git(root, ['for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads']) || '';
const localBranches = {};
for (const l of localBranchesText.split(/\r?\n/).filter(Boolean)) { const i = l.lastIndexOf(' '); localBranches[l.slice(0, i)] = l.slice(i + 1); }
const remoteText = git(root, ['ls-remote', '--heads', 'origin']) || '';
const remoteHeads = {};
for (const l of remoteText.split(/\r?\n/).filter(Boolean)) { const m = /^([0-9a-f]{40})\trefs\/heads\/(.+)$/.exec(l); if (m) remoteHeads[m[2]] = m[1]; }
const gitObjects = {
  count_objects: git(root, ['count-objects', '-vH']),
  branches_local_count: Object.keys(localBranches).length,
  branches_remote_count: Object.keys(remoteHeads).length,
  refs_main: git(root, ['rev-parse', 'refs/heads/main']),
  refs_origin_main: git(root, ['rev-parse', 'refs/remotes/origin/main']),
  head_branch: git(root, ['rev-parse', '--abbrev-ref', 'HEAD']),
  head_sha: git(root, ['rev-parse', 'HEAD']),
};

const exists = (rel) => fs.existsSync(path.join(root, rel));
const snapshot = {
  schema: 'project-storage-cleanup-snapshot-v1',
  label,
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  total_bytes: totalBytes,
  total_files: totalFiles,
  symlink_count: symlinks.length,
  symlinks,
  walk_errors: walkErrors,
  top_level: topLevel,
  git_root_status: { dirty_entries: rootStatus.length, ignored_entries: rootIgnored.length, entries: dirtyFiles },
  git_worktrees: worktreeList,
  git_refs: { local_branches: localBranches, remote_heads: remoteHeads },
  git_state: gitObjects,
  key_paths_exist: Object.fromEntries([
    '.worktrees',
    'tools/DoubaoWorkFoundation02/.local',
    'tools/ScultaFoundation02/agent_execution/agent-exec-02/.local',
    'experiments/ArchitectureFoundation05/node_modules',
    'experiments/ArchitectureFoundation05/renders',
    'experiments/CinematicAirlock01/frames',
    'experiments/MechanicalMotion01/frames',
    'experiments/MechanicalHingePiston01/frames',
    'experiments/MechanicalFourBar01/frames',
    'experiments/MechanicalSceneTransferValidation01/renders/detail_0001.png',
    'experiments/MechanicalScenePlanningLayout01/renders/CASE_A',
    'experiments/MechanicalSceneAutoAssembly01/renders/detail_0001.png',
    'production/TheLastSignal/02_Render/frames',
    'production/TheLastSignal/02_Render/_scratch_archive',
    'production/TheLastSignal/03_Post/THE_LAST_SIGNAL.mp4',
    'experiments/ArchitectureFoundation03/logs/.chrome-smoke',
    'experiments/MechanicalPhysicsInteraction01/logs/.chrome-profile',
  ].map((rel) => [rel, exists(rel)])),
};
fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ label, outPath, total_bytes: totalBytes, total_files: totalFiles, worktree_count: worktreeList.length, root_dirty_entries: rootStatus.length, root_ignored_entries: rootIgnored.length, symlinks: symlinks.length, walk_errors: walkErrors.length }, null, 2));
for (const t of topLevel) console.log(t.type, t.bytes, t.files, t.name);