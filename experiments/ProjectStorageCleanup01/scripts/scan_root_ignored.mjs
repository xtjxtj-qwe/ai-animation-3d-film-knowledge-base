import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const git = (args, opts = {}) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, ...opts });
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

// 1) ignored files in root workspace, grouped by directory
const raw = git(['ls-files', '--others', '--ignored', '--exclude-standard', '-z']).split('\0').filter(Boolean);
const groups = new Map();
const files = [];
for (const rel of raw) {
  if (rel.startsWith('.worktrees/')) continue;
  const fp = path.join(root, rel);
  let bytes = 0;
  try { const st = fs.statSync(fp); if (st.isFile()) bytes = st.size; } catch { continue; }
  files.push({ path: rel, bytes });
  const segs = rel.split('/');
  const key = segs.length > 3 ? segs.slice(0, 3).join('/') + '/' : (segs.length > 1 ? segs[0] + '/' + segs[1] + '/' : rel);
  const g = groups.get(key) || { group: key, files: 0, bytes: 0 };
  g.files++; g.bytes += bytes; groups.set(key, g);
}
const sortedGroups = [...groups.values()].sort((a, b) => b.bytes - a.bytes);

// 2) blend1 files outside .worktrees, compare to same-basename blend and HEAD blob
const blend1s = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const q = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name === '.git' || e.name === '.worktrees' || e.name === 'node_modules') continue;
      walk(q);
    } else if (e.name.endsWith('.blend1')) {
      const rel = q.slice(root.length + 1).replace(/\\/g, '/');
      const bytes = fs.statSync(q).size;
      const blob1 = execFileSync('git', ['-C', root, 'hash-object', q], { encoding: 'utf8' }).trim();
      const blend = q.replace(/1$/, '');
      const relBlend = rel.replace(/1$/, '');
      let headBlob = null;
      try { headBlob = git(['rev-parse', `HEAD:${relBlend}`]).trim(); } catch {}
      let sameAsCurrent = false;
      if (fs.existsSync(blend)) sameAsCurrent = execFileSync('git', ['-C', root, 'hash-object', blend], { encoding: 'utf8' }).trim() === blob1;
      let ignored = '';
      try { ignored = git(['check-ignore', '-v', rel]).trim(); } catch {}
      blend1s.push({ path: rel, bytes, git_blob: blob1, head_blend_blob: headBlob, matches_head_blob: headBlob === blob1, matches_current_blend: sameAsCurrent, ignored });
    }
  }
};
walk(path.join(root, 'experiments'));
walk(path.join(root, 'tools'));
walk(path.join(root, 'production'));

const out = {
  schema: 'root-ignored-scan-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  ignored_file_count: files.length,
  ignored_total_bytes: files.reduce((a, f) => a + f.bytes, 0),
  ignored_groups_over_5MB: sortedGroups.filter((g) => g.bytes > 5 * 1024 * 1024),
  blend1_files: blend1s,
};
const outDir = path.join(taskDir, 'evidence');
fs.writeFileSync(path.join(outDir, 'root_ignored_scan.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('ignored files', out.ignored_file_count, 'bytes', out.ignored_total_bytes);
for (const g of out.ignored_groups_over_5MB) console.log('IGN', g.files, g.bytes, g.group);
for (const b of blend1s) console.log('BLEND1', b.bytes, b.matches_head_blob ? 'MATCH_HEAD' : (b.matches_current_blend ? 'MATCH_CURRENT' : 'UNIQUE'), b.path);