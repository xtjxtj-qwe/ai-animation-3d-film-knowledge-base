import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const repoRelPrefix = 'experiments/Stage36Preflight';
const exclude = new Set(['EVIDENCE_MANIFEST.json']);
const files = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.isFile()) files.push(p);
  }
}
walk(taskDir);
const rows = [];
for (const abs of files) {
  const relTask = path.relative(taskDir, abs).split(path.sep).join('/');
  if (exclude.has(relTask)) continue;
  const buf = fs.readFileSync(abs);
  let role = 'evidence';
  if (relTask === 'README.md') role = 'delivery-readme';
  else if (relTask.startsWith('STAGE36_PREFLIGHT_REPORT.')) role = 'main-report';
  else if (relTask.startsWith('ASSET_SOURCE_LEDGER.')) role = 'asset-source-ledger';
  else if (relTask === 'VALIDATION_MATRIX.md') role = 'validation-matrix';
  else if (relTask === 'TECHNICAL_ENVIRONMENT_AUDIT.md') role = 'wp04-technical-environment-audit';
  else if (relTask === 'DEPENDENCY_AND_GAP_AUDIT.md') role = 'wp06-dependency-gap-audit';
  else if (relTask === 'ARCHIVE_PROTECTION_REPORT.md') role = 'wp06-archive-protection-report';
  else if (relTask === 'STORAGE_POLICY_COMPLIANCE.md') role = 'wp07-storage-compliance';
  else if (relTask.startsWith('scripts/')) role = 'reproducible-script';
  else if (relTask.startsWith('evidence/blender_smoke/')) role = 'blender-smoke-output';
  else if (relTask.startsWith('evidence/logs/')) role = 'execution-log';
  else if (relTask.endsWith('.json')) role = 'machine-readable-evidence';
  rows.push({ path: `${repoRelPrefix}/${relTask}`, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), role });
}
rows.sort((a, b) => a.path.localeCompare(b.path));
const manifest = {
  schema: 'stage36-preflight-evidence-manifest-v1',
  generated_at_utc: new Date().toISOString(),
  scope: 'All files under experiments/Stage36Preflight except EVIDENCE_MANIFEST.json itself (self-hash not representable in the same file).',
  hash_algorithm: 'SHA-256',
  file_count: rows.length,
  total_bytes: rows.reduce((a, f) => a + f.bytes, 0),
  note: 'Hashes recomputed from working-tree files in the task worktree at manifest generation time. This manifest is included in the task commit; final commit SHA is recorded externally/push receipt to avoid self-reference.',
  files: rows,
};
fs.writeFileSync(path.join(taskDir, 'EVIDENCE_MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('manifest files', rows.length, 'total bytes', manifest.total_bytes);