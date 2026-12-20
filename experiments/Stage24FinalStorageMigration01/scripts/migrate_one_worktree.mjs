import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const repoRoot = 'G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库';
const taskRoot = path.join(repoRoot, '.worktrees', 'stage24-finalize-storage-migration01');
const outJson = path.join(taskRoot, 'experiments', 'Stage24FinalStorageMigration01', 'WORKTREE_BEFORE_AFTER.json');

function git(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}
function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}
function walkFiles(root) {
  const out = [];
  const stack = [''];
  while (stack.length) {
    const relDir = stack.pop();
    const absDir = relDir ? path.join(root, relDir) : root;
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const e of entries) {
      const rel = relDir ? path.join(relDir, e.name) : e.name;
      const abs = path.join(root, rel);
      if (e.isSymbolicLink()) {
        out.push({ rel: rel.split(path.sep).join('/'), type: 'symlink', link: fs.readlinkSync(abs) });
      } else if (e.isDirectory()) {
        stack.push(rel);
      } else if (e.isFile()) {
        out.push({ rel: rel.split(path.sep).join('/'), type: 'file', abs, bytes: fs.statSync(abs).size });
      } else {
        out.push({ rel: rel.split(path.sep).join('/'), type: 'other' });
      }
    }
  }
  out.sort((a, b) => a.rel.localeCompare(b.rel));
  return out;
}
function hashTree(root) {
  const files = walkFiles(root);
  const map = new Map();
  let bytes = 0;
  const hashLines = [];
  for (const f of files) {
    if (f.type === 'file') {
      const buf = fs.readFileSync(f.abs);
      const h = sha256(buf);
      map.set(f.rel, { type: 'file', bytes: buf.length, sha256: h });
      bytes += buf.length;
      hashLines.push(`${f.rel}\tfile\t${buf.length}\t${h}`);
    } else if (f.type === 'symlink') {
      map.set(f.rel, { type: 'symlink', link: f.link });
      hashLines.push(`${f.rel}\tsymlink\t-\t${f.link}`);
    } else {
      map.set(f.rel, { type: 'other' });
      hashLines.push(`${f.rel}\tother\t-\t-`);
    }
  }
  return { filesCount: files.length, bytes, map, manifestSha256: sha256(hashLines.join('\n')) };
}
function parseStatus(raw) {
  return raw.split(/\r?\n/).filter(Boolean).map((line) => ({
    code: line.slice(0, 2),
    path: line.slice(3),
    raw: line,
  }));
}
function hashStatusFiles(root, status, ignoredStatus) {
  const list = [];
  for (const s of status) {
    if (s.code === '??') {
      const abs = path.join(root, s.path);
      const st = fs.lstatSync(abs);
      if (st.isDirectory()) {
        const sub = hashTree(abs);
        list.push({ path: s.path, status: s.code.trim(), type: 'untracked_directory', files: sub.filesCount, bytes: sub.bytes, manifest_sha256: sub.manifestSha256 });
      } else {
        const buf = fs.readFileSync(abs);
        list.push({ path: s.path, status: '??', type: 'untracked_file', bytes: buf.length, sha256: sha256(buf) });
      }
    } else {
      const abs = path.join(root, s.path);
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        const buf = fs.readFileSync(abs);
        list.push({ path: s.path, status: s.code.trim(), type: 'tracked_modified', bytes: buf.length, sha256: sha256(buf) });
      } else {
        list.push({ path: s.path, status: s.code.trim(), type: 'missing_or_deleted' });
      }
    }
  }
  const ignored = parseStatus(ignoredStatus).filter((x) => x.code === '!!');
  return { dirtyFiles: list, ignoredCount: ignored.length };
}

const args = process.argv.slice(2);
if (args.length < 1) {
  console.error('usage: node migrate_one_worktree.mjs <worktree-name>');
  process.exit(2);
}
const name = args[0];
const src = path.join('E:\\', name);
const dst = path.join(repoRoot, '.worktrees', name);
if (!fs.existsSync(src)) throw new Error(`source missing: ${src}`);
if (fs.existsSync(dst)) throw new Error(`destination already exists: ${dst}`);

const beforeHead = git(src, ['rev-parse', 'HEAD']).trim();
const beforeBranch = git(src, ['rev-parse', '--abbrev-ref', 'HEAD']).trim();
const beforeStatusRaw = git(src, ['status', '--porcelain', '--untracked-files=all']);
const beforeStatus = parseStatus(beforeStatusRaw);
const beforeStatusIgnoredRaw = git(src, ['status', '--porcelain', '--ignored', '--untracked-files=all']);
const beforeHashes = hashTree(src);
const beforeDirty = hashStatusFiles(src, beforeStatus, beforeStatusIgnoredRaw);

const commonGitDir = git(taskRoot, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim().replace(/\\/g, '/');
const adminDir = path.join(commonGitDir.replace(/\//g, path.sep), 'worktrees', name);
const adminGitdirFile = path.join(adminDir, 'gitdir');
const beforeAdminGitdir = fs.readFileSync(adminGitdirFile, 'utf8').trim();

console.log(`[${name}] before: head=${beforeHead} branch=${beforeBranch} status=${beforeStatus.length} ignored=${beforeDirty.ignoredCount} files=${beforeHashes.filesCount} bytes=${beforeHashes.bytes}`);

// Copy full worktree directory across drives without mirror/delete flags.
// robocopy exit codes 0-7 are success; >=8 failure.
const copy = spawnSync('robocopy', [src, dst, '/E', '/COPY:DAT', '/DCOPY:T', '/R:1', '/W:1', '/XJ', '/NP', '/NDL', '/NFL', '/NJH', '/NJS', '/MT:8'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (copy.status === null || copy.status >= 8) {
  throw new Error(`robocopy failed with status=${copy.status} for ${name}: ${copy.stdout}\n${copy.stderr}`);
}
console.log(`[${name}] robocopy exit=${copy.status}`);

const afterHashes = hashTree(dst);
const missingInDst = [...beforeHashes.map.keys()].filter((k) => !afterHashes.map.has(k));
const extraInDst = [...afterHashes.map.keys()].filter((k) => !beforeHashes.map.has(k));
const contentMismatches = [];
for (const [k, v] of beforeHashes.map) {
  const w = afterHashes.map.get(k);
  if (!w) continue;
  if (v.type !== w.type) contentMismatches.push({ path: k, reason: 'type_mismatch' });
  else if (v.type === 'file' && (v.bytes !== w.bytes || v.sha256 !== w.sha256)) contentMismatches.push({ path: k, before: v, after: w });
  else if (v.type === 'symlink' && v.link !== w.link) contentMismatches.push({ path: k, reason: 'symlink_mismatch' });
}
const copyVerified = missingInDst.length === 0 && extraInDst.length === 0 && contentMismatches.length === 0 && beforeHashes.manifestSha256 === afterHashes.manifestSha256;
if (!copyVerified) {
  throw new Error(`copy verification failed for ${name}: missing=${missingInDst.length} extra=${extraInDst.length} contentMismatch=${contentMismatches.length}`);
}

// Repair Git worktree administrative pointer to the new project-drive path.
const newGitdirValue = dst.replace(/\\/g, '/') + '/.git';
fs.writeFileSync(adminGitdirFile, newGitdirValue + '\n', 'utf8');

const afterHead = git(dst, ['rev-parse', 'HEAD']).trim();
const afterBranch = git(dst, ['rev-parse', '--abbrev-ref', 'HEAD']).trim();
const afterStatusRaw = git(dst, ['status', '--porcelain', '--untracked-files=all']);
const afterStatus = parseStatus(afterStatusRaw);
const afterStatusIgnoredRaw = git(dst, ['status', '--porcelain', '--ignored', '--untracked-files=all']);
const afterDirty = hashStatusFiles(dst, afterStatus, afterStatusIgnoredRaw);
const afterTop = git(dst, ['rev-parse', '--show-toplevel']).trim();

const statusEqual = beforeStatusRaw === afterStatusRaw;
const ignoredEqual = beforeStatusIgnoredRaw === afterStatusIgnoredRaw;
const gitVerified = afterHead === beforeHead && afterBranch === beforeBranch && statusEqual && ignoredEqual;
if (!gitVerified) {
  throw new Error(`git verification failed after pointer repair for ${name}: head=${beforeHead}/${afterHead} branch=${beforeBranch}/${afterBranch} statusEq=${statusEqual} ignoredEq=${ignoredEqual}`);
}

// Recheck repository worktree list points to new path before deleting old drive directory.
const wtList = git(repoRoot, ['worktree', 'list', '--porcelain']);
const registeredNew = wtList.includes(`worktree ${dst.replace(/\\/g, '/')}`) || wtList.includes(`worktree ${dst.replace(/\\/g, '/').replace('/G:/', 'G:/')}`) || wtList.includes(dst);
if (!registeredNew) throw new Error(`new worktree path not found in git worktree list for ${name}`);

fs.rmSync(src, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
const sourceRemoved = !fs.existsSync(src);

const entry = {
  name,
  source_path_before: src,
  target_path_after: dst,
  type: 'directory_git_worktree',
  drive_before: 'E:',
  drive_after: 'G:',
  branch_before: beforeBranch,
  branch_after: afterBranch,
  head_before: beforeHead,
  head_after: afterHead,
  worktree_state_before: beforeStatus.length === 0 ? 'clean' : 'dirty',
  worktree_state_after: afterStatus.length === 0 ? 'clean' : 'dirty',
  status_lines_before: beforeStatus.length,
  status_lines_after: afterStatus.length,
  modified_tracked_before: beforeStatus.filter((s) => s.code !== '??').length,
  modified_tracked_after: afterStatus.filter((s) => s.code !== '??').length,
  untracked_before: beforeStatus.filter((s) => s.code === '??').map((s) => s.path),
  untracked_after: afterStatus.filter((s) => s.code === '??').map((s) => s.path),
  ignored_entries_before: beforeDirty.ignoredCount,
  ignored_entries_after: afterDirty.ignoredCount,
  untracked_exists_before: beforeStatus.some((s) => s.code === '??'),
  untracked_exists_after: afterStatus.some((s) => s.code === '??'),
  files_count_before: beforeHashes.filesCount,
  files_count_after: afterHashes.filesCount,
  bytes_before: beforeHashes.bytes,
  bytes_after: afterHashes.bytes,
  hash_method: 'SHA-256 over every regular file in the worktree directory (including .git pointer file and all ignored/untracked files)',
  full_tree_manifest_sha256_before: beforeHashes.manifestSha256,
  full_tree_manifest_sha256_after: afterHashes.manifestSha256,
  all_files_sha256_equal: copyVerified,
  content_mismatch_count: contentMismatches.length,
  dirty_and_untracked_file_hashes_before: beforeDirty.dirtyFiles,
  dirty_and_untracked_file_hashes_after: afterDirty.dirtyFiles,
  git_status_equal: statusEqual,
  git_ignored_status_equal: ignoredEqual,
  admin_gitdir_before: beforeAdminGitdir,
  admin_gitdir_after: newGitdirValue,
  admin_gitdir_file: adminGitdirFile,
  resolved_show_toplevel_after: afterTop,
  repo_worktree_list_registered_new_path: registeredNew,
  source_path_exists_after: fs.existsSync(src),
  source_path_removed: sourceRemoved,
  target_path_exists_after: fs.existsSync(dst),
  action: 'copy_verify_sha256_repair_admin_pointer_verify_git_delete_source',
  action_result: copyVerified && gitVerified && registeredNew && sourceRemoved ? 'success' : 'FAILED',
};

let arr = [];
if (fs.existsSync(outJson)) arr = JSON.parse(fs.readFileSync(outJson, 'utf8'));
arr = arr.filter((x) => x.name !== name);
arr.push(entry);
arr.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(outJson, JSON.stringify(arr, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ name, action_result: entry.action_result, files: entry.files_count_after, bytes: entry.bytes_after, dirty: entry.status_lines_after, ignored: entry.ignored_entries_after, source_exists: entry.source_path_exists_after, target_exists: entry.target_path_exists_after, head: afterHead, branch: afterBranch, manifest_sha256: afterHashes.manifestSha256 }, null, 2));