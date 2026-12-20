import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const evidenceDir = path.join(taskDir, 'evidence');
const inspPath = path.join(evidenceDir, 'dirty_worktree_inspection.json');
const insp = JSON.parse(fs.readFileSync(inspPath, 'utf8'));
const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const transfers = [];
const copyOne = (src, dest, meta) => {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const before = sha256(src);
  fs.copyFileSync(src, dest);
  const after = sha256(dest);
  const srcBytes = fs.statSync(src).size, destBytes = fs.statSync(dest).size;
  if (before !== after || srcBytes !== destBytes) throw new Error(`Hash/size mismatch: ${src} -> ${dest}`);
  transfers.push({ ...meta, source_path: src.replace(/\\/g, '/'), destination_path: dest.replace(/\\/g, '/'), bytes: srcBytes, sha256_before: before, sha256_after: after, match: true });
};
const walkFiles = (dir) => {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const q = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(q));
    else if (ent.isFile()) out.push(q);
  }
  return out;
};

for (const r of insp.results) {
  for (const kind of ['modified_or_deleted', 'untracked']) {
    for (const e of r[kind]) {
      if (!e.exists) throw new Error(`Missing rescue source ${r.worktree}/${e.path}`);
      const src = path.join(r.path, e.path);
      const dest = path.join(evidenceDir, 'rescued_dirty_files', r.worktree, e.path);
      const meta = {
        rescue_type: 'stage25_worktree_dirty_or_untracked',
        worktree: r.worktree,
        worktree_branch: r.branch,
        worktree_head: r.head,
        original_git_status: e.status,
        original_relative_path: e.path,
        remote_same_as_known_remote_refs: e.remote_same || [],
        note: 'Actual file copied byte-for-byte before targeted restore/worktree removal.',
      };
      copyOne(src, dest, meta);
    }
  }
}

// Rescue small non-cache agent-work outputs from runtime profile before deleting .local
const agentWorkSrc = path.join(root, 'tools/DoubaoWorkFoundation02/.local/agent-work');
if (fs.existsSync(agentWorkSrc)) {
  for (const fp of walkFiles(agentWorkSrc)) {
    const rel = fp.slice(agentWorkSrc.length + 1);
    const dest = path.join(evidenceDir, 'rescued_runtime_agent_work', 'DoubaoWorkFoundation02', '.local', 'agent-work', rel);
    copyOne(fp, dest, {
      rescue_type: 'runtime_agent_work_unique_small_files',
      worktree: 'root',
      original_relative_path: 'tools/DoubaoWorkFoundation02/.local/agent-work/' + rel.replace(/\\/g, '/'),
      note: 'Small output artifacts found inside .local runtime profile; preserved before deleting regenerable .local runtime cache.',
    });
  }
}

const report = {
  schema: 'project-storage-cleanup-file-transfer-hash-report-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  source_inspection: 'evidence/dirty_worktree_inspection.json',
  summary: {
    transfer_count: transfers.length,
    total_bytes: transfers.reduce((a, t) => a + t.bytes, 0),
    all_hashes_match: transfers.every((t) => t.match),
    stage25_dirty_or_untracked_files: transfers.filter((t) => t.rescue_type === 'stage25_worktree_dirty_or_untracked').length,
    runtime_agent_work_files: transfers.filter((t) => t.rescue_type === 'runtime_agent_work_unique_small_files').length,
  },
  transfers,
};
fs.writeFileSync(path.join(evidenceDir, 'FILE_TRANSFER_HASH_REPORT.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report.summary, null, 2));
for (const t of transfers.filter((x) => x.rescue_type !== 'runtime_agent_work_unique_small_files')) console.log(t.worktree, t.original_git_status, t.bytes, t.original_relative_path, t.sha256_after.slice(0, 12));
for (const t of transfers.filter((x) => x.rescue_type === 'runtime_agent_work_unique_small_files')) console.log('RUNTIME', t.bytes, t.original_relative_path, t.sha256_after.slice(0, 12));