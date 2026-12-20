import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const raw = execFileSync('git', ['-C', root, 'ls-files', '--others', '--ignored', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
const skipPrefixes = [
  '.worktrees/',
  'tools/DoubaoWorkFoundation02/.local/',
  'tools/ScultaFoundation02/agent_execution/agent-exec-02/.local/',
  'experiments/ArchitectureFoundation06/node_modules/',
  'experiments/ArchitectureFoundation07/node_modules/',
  'experiments/BridgeFoundation01/node_modules/',
  'experiments/TerrainFoundation10/visualization/remotion/node_modules/',
];
const groups = new Map();
const parents = new Map();
let files = 0, bytes = 0;
for (const rel of raw) {
  if (skipPrefixes.some((p) => rel.startsWith(p))) continue;
  const fp = path.join(root, rel);
  let size = 0;
  try { const st = fs.statSync(fp); if (!st.isFile()) continue; size = st.size; } catch { continue; }
  files++; bytes += size;
  const segs = rel.split('/');
  const key = segs.length > 3 ? segs.slice(0, 3).join('/') + '/' : rel;
  const g = groups.get(key) || { group: key, files: 0, bytes: 0 };
  g.files++; g.bytes += size; groups.set(key, g);
  const parentKey = segs.slice(0, 2).join('/');
  const p = parents.get(parentKey) || { parent: parentKey, files: 0, bytes: 0 };
  p.files++; p.bytes += size; parents.set(parentKey, p);
}
const sorted = [...groups.values()].sort((a, b) => b.bytes - a.bytes);
const parentSorted = [...parents.values()].sort((a, b) => b.bytes - a.bytes);
const out = { schema: 'root-ignored-scan-accurate-v1', generated_at_utc: new Date().toISOString(), project_root: root, ignored_files_excluding_junction_duplicates_and_runtime_profiles: files, ignored_bytes_excluding_junction_duplicates_and_runtime_profiles: bytes, groups_over_2MB: sorted.filter((g) => g.bytes > 2 * 1024 * 1024), parents: parentSorted };
fs.writeFileSync(path.join(taskDir, 'evidence', 'root_ignored_scan_accurate.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('files', files, 'bytes', bytes);
for (const g of out.groups_over_2MB) console.log(g.files, g.bytes, g.group);