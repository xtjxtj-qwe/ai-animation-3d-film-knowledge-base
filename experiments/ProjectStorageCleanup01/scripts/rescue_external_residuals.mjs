import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const evidenceDir = path.join(taskDir, 'evidence');
const destRoot = path.join(evidenceDir, 'external_residual_rescued', 'E_Temp');
const sha = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const transfers = [];
const copyOne = (src, dest, note) => {
  if (!fs.existsSync(src)) throw new Error(`Missing external residual ${src}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const before = sha(src);
  const bytes = fs.statSync(src).size;
  fs.copyFileSync(src, dest);
  const after = sha(dest);
  if (before !== after || fs.statSync(dest).size !== bytes) throw new Error(`Copy verification failed ${src}`);
  transfers.push({ source_path: src, destination_path: dest, bytes, sha256_before: before, sha256_after: after, match: true, note });
};
copyOne('E:/Temp/bridge_scene_8892_autosave.blend', path.join(destRoot, 'bridge_scene_8892_autosave.blend'), 'Project-related Blender autosave found in system TEMP on E:; preserved before removing E: copy.');
copyOne('E:/Temp/quit.blend', path.join(destRoot, 'quit.blend'), 'Project-related Blender quit.blend found in system TEMP on E:; preserved before removing E: copy.');
const remotionDirs = ['E:/Temp/remotion-v4.0.550-assets8a9rhska3e', 'E:/Temp/remotion-v4.0.550-assets9r64kg18mj', 'E:/Temp/remotion-v4.0.550-assetsvdfg7uqqms'];
const remotionSrc = `${remotionDirs[0]}/remotion-assets-dir/638791280798614.mp4`;
copyOne(remotionSrc, path.join(destRoot, 'remotion-assets-dir', '638791280798614.mp4'), 'Remotion temp asset found in E:/Temp; three identical copies detected; one canonical copy preserved in task evidence.');
for (const f of ['err.txt', 'out.txt', 'noscene.glb']) {
  copyOne(`E:/Temp/tmp.D1TRVY9zZt/${f}`, path.join(destRoot, 'tmp.D1TRVY9zZt', f), 'Sculta/project geometry temp output found in E:/Temp; preserved before removing E: copy.');
}
// verify the three remotion source copies are identical to canonical
const canonical = transfers.find((t) => t.note.includes('Remotion')).sha256_before;
const remotionHashes = [];
for (const d of remotionDirs) {
  const p = `${d}/remotion-assets-dir/638791280798614.mp4`;
  if (fs.existsSync(p)) { const h = sha(p); remotionHashes.push({ path: p, bytes: fs.statSync(p).size, sha256: h, matches_canonical: h === canonical }); if (h !== canonical) throw new Error(`Unexpected remotion hash mismatch ${p}`); }
}
const removed = [];
const rm = (p, note) => {
  if (!fs.existsSync(p)) return;
  fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  if (fs.existsSync(p)) throw new Error(`External path still exists: ${p}`);
  removed.push({ path: p, note });
};
rm('E:/Temp/bridge_scene_8892_autosave.blend', 'Removed after verified rescue to G: task evidence.');
rm('E:/Temp/quit.blend', 'Removed after verified rescue to G: task evidence.');
for (const d of remotionDirs) rm(d, 'Removed regenerable Remotion temp asset dir after canonical hash preserved on G:.');
rm('E:/Temp/tmp.D1TRVY9zZt', 'Removed after verified rescue to G: task evidence.');
// remove empty project-specific CodeBuddy temp dir
const cbProject = 'E:/Temp/codebuddy-lms89/g-mywork-AI-Project-AI代码动画与3D影视制作知识库';
if (fs.existsSync(cbProject)) {
  const all = fs.readdirSync(cbProject, { recursive: true });
  const nonEmpty = all.filter((x) => fs.statSync(path.join(cbProject, x)).isFile());
  if (nonEmpty.length) throw new Error('CodeBuddy project temp dir unexpectedly contains files; not removing');
  fs.rmSync(cbProject, { recursive: true, force: true });
  removed.push({ path: cbProject, note: 'Removed empty project-specific CodeBuddy TEMP directory (0 files); parent codebuddy-lms89 runtime root left intact/empty.' });
}
const report = {
  schema: 'project-storage-cleanup-external-residual-actions-v1',
  generated_at_utc: new Date().toISOString(),
  scope_note: 'Scan covered C/D/E/F root candidates, E:/Temp (system TEMP/TMP), C: user temp, Desktop/Downloads/Documents top-level plus likely roots, and exact former E:/stage25-* paths. Only confirmed/project-plausible residuals found are listed here; generic system temp files unrelated to the repository were not modified.',
  transfers,
  remotion_duplicate_sources_verified: remotionHashes,
  removed_from_non_project_disks: removed,
  project_related_residual_files_after: 0,
};
fs.writeFileSync(path.join(evidenceDir, 'EXTERNAL_RESIDUAL_ACTIONS.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log('transfers', transfers.length, 'bytes', transfers.reduce((a, t) => a + t.bytes, 0), 'allmatch', transfers.every((t) => t.match));
for (const r of removed) console.log('REMOVED', r.path);
for (const r of remotionHashes) console.log('REMOTION_SRC', r.sha256.slice(0, 12), r.matches_canonical, r.path);