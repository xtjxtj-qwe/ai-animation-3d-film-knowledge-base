import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const outPath = path.join(taskDir, 'evidence', 'dirty_worktree_inspection.json');
const wts = ['stage25-archive01-test-wt', 'stage25-archive01-test2-wt', 'stage25-review02-test-wt'];
const remotes = ['origin/archive/stage25-bridge-foundation-01', 'origin/audit/stage25-review-fix-01', 'origin/audit/stage25-independent-review-01', 'origin/audit/stage25-independent-review-02'];
const hash = (b) => crypto.createHash('sha256').update(b).digest('hex');
const git = (cwd, args, opts = {}) => execFileSync('git', ['-C', cwd, ...args], { encoding: opts.encoding || 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });

const dirSize = (p) => {
  let files = 0, bytes = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const q = path.join(d, e.name);
      if (e.isDirectory()) walk(q);
      else if (e.isFile()) { files++; bytes += fs.statSync(q).size; }
    }
  };
  if (fs.existsSync(p)) { const st = fs.statSync(p); if (st.isFile()) return { files: 1, bytes: st.size }; walk(p); }
  return { files, bytes };
};

const results = [];
for (const name of wts) {
  const p = path.join(root, '.worktrees', name);
  const head = git(p, ['rev-parse', 'HEAD']).trim();
  const branch = (() => { try { return git(p, ['symbolic-ref', '-q', '--short', 'HEAD']).trim(); } catch { return 'HEAD(detached)'; } })();
  const contains = git(p, ['branch', '-r', '--contains', head]).trim().split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const statusLines = git(p, ['status', '--porcelain=v1', '-uall']).replace(/\r?\n$/, '').split(/\r?\n/).filter(Boolean);
  const modified = [];
  const untracked = [];
  for (const line of statusLines) {
    const xy = line.slice(0, 2).trim();
    let rel = line.slice(3);
    if (rel.startsWith('"') && rel.endsWith('"')) rel = JSON.parse(rel);
    const fp = path.join(p, rel);
    const entry = { status: xy, path: rel, exists: fs.existsSync(fp) };
    if (fs.existsSync(fp)) {
      const st = fs.statSync(fp);
      entry.bytes = st.isFile() ? st.size : null;
      if (st.isFile()) {
        const h = hash(fs.readFileSync(fp));
        entry.sha256 = h;
        entry.remote_same = [];
        for (const r of remotes) {
          try {
            const b = git(p, ['show', `${r}:${rel}`], { encoding: 'buffer' });
            if (hash(b) === h) entry.remote_same.push(r);
          } catch {}
        }
        entry.unique_vs_known_remote_refs = entry.remote_same.length === 0;
      } else {
        Object.assign(entry, dirSize(fp));
      }
    }
    if (xy === '??') untracked.push(entry); else modified.push(entry);
  }
  // ignored files recursively, grouped
  const ignoredList = git(p, ['ls-files', '--others', '--ignored', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  const ignoredEntries = [];
  for (const rel of ignoredList) {
    const fp = path.join(p, rel);
    let bytes = 0;
    try { const st = fs.statSync(fp); if (st.isFile()) bytes = st.size; } catch {}
    ignoredEntries.push({ path: rel, bytes });
  }
  const groupMap = new Map();
  for (const e of ignoredEntries) {
    const segs = e.path.split('/');
    // group by first 3 segments if nested, else file path
    const key = segs.length > 3 ? segs.slice(0, 3).join('/') + '/' : (segs.length > 1 ? segs.slice(0, 2).join('/') + '/' : e.path);
    const g = groupMap.get(key) || { group: key, files: 0, bytes: 0, sample: [] };
    g.files++; g.bytes += e.bytes; if (g.sample.length < 5) g.sample.push(e.path);
    groupMap.set(key, g);
  }
  const ignoredGroups = [...groupMap.values()].sort((a, b) => b.bytes - a.bytes);
  results.push({
    worktree: name, path: p, branch, head, head_in_remote_branches: contains,
    modified_or_deleted: modified, untracked,
    ignored_file_count: ignoredEntries.length,
    ignored_total_bytes: ignoredEntries.reduce((a, e) => a + e.bytes, 0),
    ignored_groups: ignoredGroups,
    ignored_entries: ignoredEntries,
  });
}
fs.writeFileSync(outPath, JSON.stringify({ schema: 'stage25-dirty-worktree-inspection-v1', generated_at_utc: new Date().toISOString(), results }, null, 2) + '\n', 'utf8');
for (const r of results) {
  console.log('=====', r.worktree, 'head_in_remote=' + r.head_in_remote_branches.length);
  console.log('modified', r.modified_or_deleted.length, 'untracked', r.untracked.length, 'ignored_files', r.ignored_file_count, 'ignored_bytes', r.ignored_total_bytes);
  for (const x of [...r.modified_or_deleted, ...r.untracked]) console.log(x.status, x.path, 'bytes=' + (x.bytes ?? '?'), 'remoteSame=' + (x.remote_same?.join(',') || 'UNIQUE'), 'sha=' + (x.sha256 || '').slice(0, 12));
  console.log('ignored groups:');
  for (const g of r.ignored_groups) console.log(' ', g.files, g.bytes, g.group);
}