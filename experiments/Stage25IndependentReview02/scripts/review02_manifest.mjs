// 生成审核目录全量文件 SHA256/字节清单（排除 manifest 自身）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = path.resolve(__dirname, '..');
const WT = path.resolve(AUDIT, '..', '..');
const MANIFEST = path.join(AUDIT, 'evidence', 'EVIDENCE_MANIFEST.json');
const walk = dir => {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else if (p !== MANIFEST) out.push(p);
  }
  return out;
};
const files = walk(AUDIT).sort((a, b) => a.localeCompare(b)).map(p => {
  const buf = fs.readFileSync(p);
  return { path: path.relative(AUDIT, p).replace(/\\/g, '/'), bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
});
const git = args => execFileSync('git', ['-C', WT, ...args], { encoding: 'utf8' }).trim();
const manifest = {
  task: 'TASK-STAGE25-INDEPENDENT-REVIEW-02',
  generated_at: new Date().toISOString(),
  audited_sha: 'c6724800350ec4b1cc909396a5e24240e6b4f1e6',
  audit_branch: 'audit/stage25-independent-review-02',
  audit_branch_head_at_manifest_time: git(['rev-parse', 'HEAD']),
  audit_worktree_status_entries: git(['status', '--porcelain']).split(/\r?\n/).filter(Boolean),
  excluded: ['evidence/EVIDENCE_MANIFEST.json'],
  file_count: files.length,
  total_bytes: files.reduce((a, f) => a + f.bytes, 0),
  files
};
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ file_count: manifest.file_count, total_bytes: manifest.total_bytes, head: manifest.audit_branch_head_at_manifest_time, status_entries: manifest.audit_worktree_status_entries.length }, null, 2));