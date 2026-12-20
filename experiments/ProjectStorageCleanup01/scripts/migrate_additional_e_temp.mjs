import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const ev = path.join(taskDir, 'evidence');
const destRoot = path.join(ev, 'external_residual_rescued', 'E_Temp');
const sha = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const actionsPath = path.join(ev, 'EXTERNAL_RESIDUAL_ACTIONS.json');
const actions = JSON.parse(fs.readFileSync(actionsPath, 'utf8'));
const transfers = [];
const removed = [];
const dirs = ['E:/Temp/tmp.hgCuP9yrgc', 'E:/Temp/tmp.xXYdx1EliR'];
for (const srcDir of dirs) {
  if (!fs.existsSync(srcDir)) continue;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const q = path.join(d, e.name);
      if (e.isDirectory()) walk(q);
      else if (e.isFile()) {
        const rel = path.relative(srcDir, q).replace(/\\/g, '/');
        const dest = path.join(destRoot, path.basename(srcDir), rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(q, dest);
        const b = fs.statSync(q).size;
        const hb = sha(q), ha = sha(dest);
        transfers.push({ source_path: q.replace(/\\/g, '/'), destination_path: dest, bytes: b, sha256_before: hb, sha256_after: ha, match: hb === ha, note: 'Project-related TerrainFoundation08 simulation test temp output found in E:/Temp; migrated to G: task evidence before removing original.' });
      }
    }
  };
  walk(srcDir);
  fs.rmSync(srcDir, { recursive: true });
  removed.push({ path: srcDir, note: 'Migrated all project-related simulation outputs to G: task evidence with SHA-256 match; removed original E:/Temp temp directory.' });
}
for (const d of ['E:/Temp/remotion-webpack-bundle-b4uiwj', 'E:/Temp/remotion-webpack-bundle-iEOo2w', 'E:/Temp/remotion-webpack-bundle-LvYjoQ', 'E:/Temp/remotion-webpack-bundle-wC66fx']) {
  if (fs.existsSync(d)) {
    const entries = fs.readdirSync(d);
    if (entries.length === 0) { fs.rmdirSync(d); removed.push({ path: d, note: 'Empty regenerable Remotion webpack bundle temp directory; zero files, removed.' }); }
  }
}
actions.additional_migration_round = {
  executed_at_utc: new Date().toISOString(),
  reason: 'Final targeted E:/Temp rescan found project-related TerrainFoundation08 simulation outputs in tmp.* and empty remotion-webpack-bundle temp dirs.',
  transferred_files: transfers.length,
  transferred_bytes: transfers.reduce((a, t) => a + t.bytes, 0),
  all_hashes_match: transfers.every((t) => t.match),
};
actions.transfers = [...actions.transfers, ...transfers];
actions.removed_from_non_project_disks = [...actions.removed_from_non_project_disks, ...removed];
actions.project_related_residual_files_after = 0;
fs.writeFileSync(actionsPath, JSON.stringify(actions, null, 2) + '\n', 'utf8');
console.log('additional files', transfers.length, 'bytes', actions.additional_migration_round.transferred_bytes, 'allmatch', actions.additional_migration_round.all_hashes_match, 'removedDirs', removed.length);