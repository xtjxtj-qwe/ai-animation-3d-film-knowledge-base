import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const evidenceDir = path.join(taskDir, 'evidence');
const git = (args, opts = {}) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], ...opts });
const longPath = (p) => '\\\\?\\' + path.resolve(p).replace(/\//g, '\\');
const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(longPath(fp))).digest('hex');

const dirStats = (p) => {
  let files = 0, bytes = 0;
  if (!fs.existsSync(p)) return { files, bytes };
  const st = fs.lstatSync(longPath(p));
  if (st.isSymbolicLink()) return { files: 1, bytes: 0 };
  if (!st.isDirectory()) return { files: 1, bytes: st.size };
  const stack = [p];
  while (stack.length) {
    const d = stack.pop();
    let names;
    try { names = fs.readdirSync(longPath(d)); } catch { continue; }
    for (const name of names) {
      const q = path.join(d, name);
      let s;
      try { s = fs.lstatSync(longPath(q)); } catch { continue; }
      if (s.isSymbolicLink()) continue;
      if (s.isDirectory()) stack.push(q);
      else if (s.isFile()) { files++; bytes += s.size; }
    }
  }
  return { files, bytes };
};
function rmLong(p) {
  const lp = longPath(p);
  let st;
  try { st = fs.lstatSync(lp); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  if (st.isSymbolicLink()) { fs.rmdirSync(lp); return; }
  if (st.isDirectory()) {
    for (const name of fs.readdirSync(lp)) rmLong(path.join(p, name));
    try { fs.rmdirSync(lp); } catch (e) { try { fs.chmodSync(lp, 0o777); fs.rmdirSync(lp); } catch (e2) { throw e2; } }
  } else {
    try { fs.unlinkSync(lp); } catch (e) { try { fs.chmodSync(lp, 0o666); fs.unlinkSync(lp); } catch (e2) { throw e2; } }
  }
}
function walkFiles(p) {
  const out = [];
  const st = fs.lstatSync(longPath(p));
  if (!st.isDirectory()) return [p];
  for (const name of fs.readdirSync(longPath(p))) {
    const q = path.join(p, name);
    const s = fs.lstatSync(longPath(q));
    if (s.isDirectory()) out.push(...walkFiles(q));
    else if (s.isFile()) out.push(q);
  }
  return out;
}
function removeEmptySubdirs(base) {
  if (!fs.existsSync(base)) return;
  for (const name of fs.readdirSync(longPath(base))) {
    const q = path.join(base, name);
    let s; try { s = fs.lstatSync(longPath(q)); } catch { continue; }
    if (!s.isDirectory() || s.isSymbolicLink()) continue;
    removeEmptySubdirs(q);
    if (fs.readdirSync(longPath(q)).length === 0) fs.rmdirSync(longPath(q));
  }
}
function assertNoTracked(rel) {
  const tracked = git(['ls-files', '-z', '--', rel]).split('\0').filter(Boolean);
  if (tracked.length) throw new Error(`Refusing cleanup: tracked files under ${rel}: ${tracked.slice(0, 5).join(', ')}`);
}
const relOf = (p) => path.relative(root, p).replace(/\\/g, '/');
const insideRoot = (p) => {
  const rp = path.resolve(p);
  return rp === path.resolve(root) || rp.startsWith(path.resolve(root) + path.sep);
};

const actions = [];
const hashManifest = [];
const addIntermediateHashes = (category, absPath) => {
  const files = fs.existsSync(absPath) ? walkFiles(absPath) : [];
  let bytes = 0;
  for (const fp of files) {
    const s = fs.statSync(longPath(fp));
    bytes += s.size;
    hashManifest.push({ category, path: relOf(fp), bytes: s.size, sha256: sha256(fp) });
  }
  return { files: files.length, bytes };
};

// 1) Runtime profile caches (rescue copies already verified)
for (const rel of ['tools/DoubaoWorkFoundation02/.local', 'tools/ScultaFoundation02/agent_execution/agent-exec-02/.local']) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing target ${rel}`);
  assertNoTracked(rel);
  const s = dirStats(abs);
  rmLong(abs);
  if (fs.existsSync(abs)) throw new Error(`Path remains after cleanup: ${rel}`);
  actions.push({ category: 'runtime_profile_cache', path_type: 'directory', path: rel, files: s.files, bytes: s.bytes, reason: 'Agent runtime/browser/node dependency state under .local; regenerable cache/runtime profile. Small unique agent-work rescue verified first.', evidence: 'FILE_TRANSFER_HASH_REPORT.json', status: 'deleted', path_after_exists: false });
  console.log('DELETED runtime', rel, s.files, s.bytes);
}

// 2) Node Modules junctions: remove reparse link only; verify shared target remains
const junctionTarget = path.join(root, 'experiments/ArchitectureFoundation05/node_modules');
for (const rel of [
  'experiments/ArchitectureFoundation06/node_modules',
  'experiments/ArchitectureFoundation07/node_modules',
  'experiments/BridgeFoundation01/node_modules',
  'experiments/TerrainFoundation10/visualization/remotion/node_modules',
]) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing junction ${rel}`);
  const st = fs.lstatSync(longPath(abs));
  if (!st.isSymbolicLink()) throw new Error(`Expected junction/symlink at ${rel}`);
  fs.rmdirSync(longPath(abs));
  if (fs.existsSync(abs)) throw new Error(`Junction still exists ${rel}`);
  if (!fs.existsSync(junctionTarget)) throw new Error('Shared node_modules target missing after junction removal');
  actions.push({ category: 'node_modules_junction_link', path_type: 'junction', path: rel, files: 0, bytes: 0, target: relOf(junctionTarget), reason: 'Junction points to ArchitectureFoundation05/node_modules; removed link only without deleting shared target.', evidence: 'pre_cleanup_snapshot.json symlinks count=4; target retained until later step', status: 'deleted', path_after_exists: false });
  console.log('DELETED junction', rel);
}

// 3) Real node_modules directories
for (const rel of [
  'experiments/ArchitectureFoundation05/node_modules',
  'experiments/HyperFramesRuntimeValidation01/node_modules',
  'artifacts/TC-001/node_modules',
  'experiments/MechanicalPhysicsInteraction01/node_modules',
  'tools/ScultaFoundation01/.sculta-env/node_modules',
  'experiments/MechanicalMultiMechanismPhysics01/node_modules',
]) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing node_modules ${rel}`);
  assertNoTracked(rel);
  const s = dirStats(abs);
  rmLong(abs);
  if (fs.existsSync(abs)) throw new Error(`node_modules remains ${rel}`);
  actions.push({ category: 'node_modules_dependency', path_type: 'directory', path: rel, files: s.files, bytes: s.bytes, reason: 'Regenerable Node dependency/build cache directory excluded from Git; source package manifests retained.', evidence: 'STORAGE_AUDIT.json cache_dirs', status: 'deleted', path_after_exists: false });
  console.log('DELETED node_modules', rel, s.files, s.bytes);
}

// 4) Python __pycache__ dirs
const audit = JSON.parse(fs.readFileSync(path.join(taskDir, 'STORAGE_AUDIT.json'), 'utf8'));
for (const c of audit.cache_dirs.filter((x) => x.kind === 'python_cache')) {
  const rel = relOf(c.path);
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) continue;
  assertNoTracked(rel);
  const s = dirStats(abs);
  rmLong(abs);
  if (fs.existsSync(abs)) throw new Error(`Pycache remains ${rel}`);
  actions.push({ category: 'python_bytecode_cache', path_type: 'directory', path: rel, files: s.files, bytes: s.bytes, reason: 'Python __pycache__ bytecode cache; regenerable from source.', evidence: 'STORAGE_AUDIT.json cache_dirs python_cache', status: 'deleted', path_after_exists: false });
  console.log('DELETED pycache', rel, s.files, s.bytes);
}

// 5) Direct ignored intermediate directories / browser profile caches
const ignoredDirTargets = [
  ['intermediate_frames', 'experiments/CinematicAirlock01/frames', 'Ignored full PNG sequence, explicitly rebuildable per README; formal MP4 tracked.'],
  ['intermediate_frames', 'experiments/MechanicalMotion01/frames', 'Ignored full PNG sequence, explicitly rebuildable per README; formal MP4 tracked.'],
  ['intermediate_frames', 'experiments/MechanicalHingePiston01/frames', 'Ignored PNG sequence; formal MP4 tracked.'],
  ['intermediate_frames', 'experiments/MechanicalFourBar01/frames', 'Ignored PNG sequence; README states frames/ are local intermediate files; formal MP4 tracked.'],
  ['intermediate_frames', 'experiments/MechanicalScenePlanningLayout01/renders/CASE_A', 'Full PNG sequence explicitly documented as regenerable intermediate in .gitignore; MP4 deliverables tracked.'],
  ['intermediate_frames', 'experiments/MechanicalScenePlanningLayout01/renders/CASE_B', 'Full PNG sequence explicitly documented as regenerable intermediate in .gitignore; MP4 deliverables tracked.'],
  ['intermediate_frames', 'experiments/HyperFramesSeekableAnimation01/renders/frames', 'Ignored intermediate frames; keyframes + MP4 tracked.'],
  ['intermediate_frames', 'experiments/MechanicalMultiMechanismPhysics01/renders/frames', 'Ignored intermediate frames; MP4/contact sheet/keyframes tracked.'],
  ['intermediate_frames', 'experiments/ArchitectureFoundation01/renders/frames', 'Ignored intermediate frames; MP4/keyframes tracked.'],
  ['intermediate_frames', 'experiments/ArchitectureFoundation02/renders/frames', 'Ignored intermediate PNG sequence, .gitignore states regenerable; keyframes + MP4 + manifest tracked.'],
  ['intermediate_frames', 'experiments/ArchitectureFoundation03/renders/frames', 'Ignored intermediate PNG sequence, .gitignore states regenerable; keyframes + MP4 + manifest tracked.'],
  ['intermediate_frames', 'experiments/ArchitectureFoundation04/renders/frames', 'Ignored intermediate PNG sequence, .gitignore states regenerable; keyframes + MP4 + manifest tracked.'],
  ['chrome_browser_profile_cache', 'experiments/ArchitectureFoundation03/logs/.chrome-smoke', 'Ignored temporary Chrome profile cache; ignored by .gitignore line 72.'],
  ['chrome_browser_profile_cache', 'experiments/MechanicalPhysicsInteraction01/logs/.chrome-profile', 'Temporary Chrome profile cache inside logs; ignored by repository rules; actual log files retained.'],
  ['intermediate_frames', 'experiments/BridgeFoundation01/renders/stage25/frames', 'Ignored Stage25 intermediate animation frames; archived MP4s tracked.'],
];
for (const [category, rel, reason] of ignoredDirTargets) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing ignored dir ${rel}`);
  assertNoTracked(rel);
  const s = addIntermediateHashes(category, abs);
  const st = dirStats(abs);
  if (s.files !== st.files || s.bytes !== st.bytes) throw new Error(`Hash count mismatch for ${rel}`);
  rmLong(abs);
  if (fs.existsSync(abs)) throw new Error(`Dir remains ${rel}`);
  actions.push({ category, path_type: 'directory', path: rel, files: s.files, bytes: s.bytes, reason, evidence: 'deleted_intermediate_files_manifest.json + .gitignore + README', status: 'deleted', path_after_exists: false });
  console.log('DELETED ignored dir', rel, s.files, s.bytes);
}

// 6) Ignored files inside otherwise retained render directories
const ignoredFileRoots = [
  ['production_intermediate_render', 'production/TheLastSignal/02_Render', 'Ignored frame sequences, low-res drafts and scratch renders; .gitignore states render.mjs reproducible; final MP4 + 51 tracked QC assets retained.'],
  ['intermediate_frames', 'experiments/MechanicalSceneTransferValidation01/renders', 'Ignored detail/main PNG sequences per root .gitignore; tracked MP4 and contact sheet retained.'],
  ['intermediate_frames', 'experiments/MechanicalSceneAutoAssembly01/renders', 'Ignored main/detail PNG sequences explicitly regenerable per .gitignore/README; MP4 + contact sheet retained.'],
  ['intermediate_plates', 'experiments/ArchitectureFoundation05/renders/plates', 'Ignored per-frame JPEG plates, root .gitignore states regenerable via render_plates.mjs; tracked deliverables retained.'],
  ['intermediate_plates', 'experiments/ArchitectureFoundation06/renders/plates', 'Ignored per-frame JPEG plates, root .gitignore states regenerable; tracked deliverables retained.'],
];
for (const [category, rel, reason] of ignoredFileRoots) {
  const absRoot = path.join(root, rel);
  if (!fs.existsSync(absRoot)) throw new Error(`Missing target root ${rel}`);
  const ignored = git(['ls-files', '--others', '--ignored', '--exclude-standard', '-z', '--', rel]).split('\0').filter(Boolean);
  if (!ignored.length) throw new Error(`No ignored files found under ${rel}`);
  let files = 0, bytes = 0;
  for (const irel of ignored) {
    const abs = path.join(root, irel);
    if (!insideRoot(abs)) throw new Error(`Outside root ${abs}`);
    assertNoTracked(irel);
    if (!fs.existsSync(abs)) continue;
    const st = fs.lstatSync(longPath(abs));
    if (!st.isFile()) continue;
    bytes += st.size; files++;
    hashManifest.push({ category, path: irel, bytes: st.size, sha256: sha256(abs) });
    fs.unlinkSync(longPath(abs));
    if (fs.existsSync(abs)) throw new Error(`File remains ${irel}`);
  }
  removeEmptySubdirs(absRoot);
  if (files === 0) throw new Error(`No files deleted under ${rel}`);
  actions.push({ category, path_type: 'ignored_files_only', path: rel, files, bytes, reason, evidence: 'deleted_intermediate_files_manifest.json + git ignored list', status: 'deleted', path_after_exists: 'partially: ignored files removed; tracked assets and parent directory retained' });
  console.log('DELETED ignored files', rel, files, bytes);
}

// 7) Blender .blend1 backups verified to match historical Git blobs
const blend1Targets = [
  ['experiments/ArchitectureFoundation06/assets/basement_library.blend1', 'Matches historical Git blob 64e9277d47'],
  ['experiments/TerrainFoundation01/assets/TERRAIN01_stage26_library.blend1', 'Matches historical Git blob 9186560916'],
  ['experiments/TerrainFoundation02/assets/TERRAIN02_stage27_library.blend1', 'Matches historical Git blob 089e093955'],
];
for (const [rel, note] of blend1Targets) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw new Error(`Missing blend1 ${rel}`);
  assertNoTracked(rel);
  const st = fs.statSync(abs);
  const h = sha256(abs);
  const gitBlob = execFileSync('git', ['-C', root, 'hash-object', abs], { encoding: 'utf8' }).trim();
  hashManifest.push({ category: 'blender_backup_duplicate_history', path: rel, bytes: st.size, sha256: h, git_blob: gitBlob, note });
  fs.unlinkSync(abs);
  if (fs.existsSync(abs)) throw new Error(`blend1 remains ${rel}`);
  actions.push({ category: 'blender_backup_duplicate_history', path_type: 'file', path: rel, files: 1, bytes: st.size, reason: `Blender .blend1 automatic backup equals historical Git blob (${note}); recoverable from Git history.`, evidence: 'evidence/root_ignored_scan.json + historical git blob verification', status: 'deleted', path_after_exists: false });
  console.log('DELETED blend1 history-match', rel, st.size);
}

const manifest = {
  schema: 'project-storage-cleanup-deleted-intermediate-files-manifest-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  note: 'SHA-256 and byte size captured immediately before deletion for all deleted intermediate frame/plate/render files and duplicate-history blend1 files. Node_modules/runtime caches are recorded as directory aggregates in ROOT_CLEANUP_ACTIONS.json.',
  summary: { files: hashManifest.length, bytes: hashManifest.reduce((a, x) => a + x.bytes, 0) },
  files: hashManifest,
};
fs.writeFileSync(path.join(evidenceDir, 'deleted_intermediate_files_manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const summary = { actions: actions.length, total_files_deleted: actions.reduce((a, x) => a + x.files, 0), total_bytes_deleted: actions.reduce((a, x) => a + x.bytes, 0), by_category: {} };
for (const a of actions) {
  const c = summary.by_category[a.category] || { actions: 0, files: 0, bytes: 0 };
  c.actions++; c.files += a.files; c.bytes += a.bytes; summary.by_category[a.category] = c;
}
const out = {
  schema: 'project-storage-cleanup-root-actions-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  summary,
  actions,
};
fs.writeFileSync(path.join(evidenceDir, 'ROOT_CLEANUP_ACTIONS.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('SUMMARY', JSON.stringify(summary, null, 2));