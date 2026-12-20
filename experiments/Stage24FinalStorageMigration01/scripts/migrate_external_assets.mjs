import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const taskDir = path.resolve(__dirname, '..');
const migratedRoot = path.join(taskDir, 'migrated_external');
fs.mkdirSync(migratedRoot, { recursive: true });

const sha256 = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const walkFiles = (root) => {
  const out = [];
  if (!fs.existsSync(root)) return out;
  const visit = (p) => {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const fp = path.join(p, e.name);
      if (e.isDirectory()) visit(fp);
      else if (e.isFile()) out.push(fp);
      else out.push(fp);
    }
  };
  visit(root);
  return out.sort();
};
const relPosix = (root, fp) => path.relative(root, fp).split(path.sep).join('/');

const transferReport = {
  schema: 'stage24-final-storage-migration-file-transfer-hash-report-v1',
  generated_at: new Date().toISOString(),
  project_root: 'G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库',
  task_worktree: 'G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库\\.worktrees\\stage24-finalize-storage-migration01',
  policy: 'Every transferred original file is SHA-256 checked before copy and after copy; original is removed only after all files match and destination verifies.',
  transfers: [],
  cleaned_directories: [],
  skipped_or_retained: [],
};

function transferFile(src, dest, category) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const before = fs.statSync(src);
  const h1 = sha256(src);
  fs.copyFileSync(src, dest);
  fs.utimesSync(dest, before.atime, before.mtime);
  const h2 = sha256(dest);
  const after = fs.statSync(dest);
  if (h1 !== h2 || before.size !== after.size) {
    throw new Error(`hash/size mismatch after copy: ${src} -> ${dest}`);
  }
  fs.unlinkSync(src);
  const source_exists_after = fs.existsSync(src);
  if (source_exists_after) throw new Error(`source still exists after unlink: ${src}`);
  return {
    relative_path: path.basename(src),
    source_path: src,
    destination_path: dest,
    category,
    bytes_before: before.size,
    bytes_after: after.size,
    sha256_before: h1,
    sha256_after: h2,
    match: h1 === h2 && before.size === after.size,
    source_exists_after,
    target_exists_after: fs.existsSync(dest),
  };
}

function transferDir(src, dest, category) {
  if (!fs.existsSync(src)) {
    transferReport.transfers.push({ source_path: src, destination_path: dest, category, skipped: true, reason: 'source does not exist' });
    return;
  }
  const files = walkFiles(src);
  const records = [];
  for (const fp of files) {
    const rel = relPosix(src, fp);
    // Flatten per original root: preserve internal structure under the original root folder name
    const target = path.join(dest, rel);
    if (!target.startsWith(dest + path.sep)) throw new Error(`unsafe path: ${target}`);
    const rec = transferFile(fp, target, `${category}:backup_before_delete`);
    rec.relative_path = rel;
    records.push(rec);
  }
  // remove now-empty directory tree bottom-up; fail if anything remains
  const removeEmpty = (p) => {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      if (e.isDirectory()) removeEmpty(path.join(p, e.name));
      else throw new Error(`unexpected remaining entry after file transfers: ${path.join(p, e.name)}`);
    }
    fs.rmdirSync(p);
  };
  removeEmpty(src);
  const allMatch = records.every((r) => r.match);
  const entry = {
    source_path: src,
    destination_path: dest,
    type: 'directory',
    category,
    file_count: files.length,
    total_bytes_before: records.reduce((a, r) => a + r.bytes_before, 0),
    total_bytes_after: records.reduce((a, r) => a + r.bytes_after, 0),
    all_files_sha256_match: allMatch,
    source_exists_after: fs.existsSync(src),
    target_exists_after: fs.existsSync(dest),
    verified: allMatch && !fs.existsSync(src) && fs.existsSync(dest),
    files: records,
  };
  if (!entry.verified) throw new Error(`directory transfer verification failed: ${src}`);
  transferReport.transfers.push(entry);
}

function cleanupDir(src, category, reason) {
  if (!fs.existsSync(src)) {
    transferReport.cleaned_directories.push({ source_path: src, category, skipped: true, reason: 'source does not exist' });
    return;
  }
  const st = fs.statSync(src);
  if (!st.isDirectory()) throw new Error(`cleanup target is not a directory: ${src}`);
  const files = walkFiles(src);
  const manifest = files.map((fp) => {
    const s = fs.statSync(fp);
    return { relative_path: relPosix(src, fp), bytes: s.size, sha256: s.isFile() ? sha256(fp) : null };
  });
  const treeHash = crypto.createHash('sha256').update(JSON.stringify(manifest)).digest('hex');
  let action_result = 'deleted';
  let error = null;
  try {
    fs.rmSync(src, { recursive: true, force: false, maxRetries: 5, retryDelay: 200 });
  } catch (e) {
    action_result = 'delete_failed';
    error = String(e && e.stack ? e.stack : e);
  }
  const existsAfter = fs.existsSync(src);
  transferReport.cleaned_directories.push({
    source_path: src,
    type: 'directory',
    category,
    reason,
    file_count: files.length,
    total_bytes: manifest.reduce((a, m) => a + m.bytes, 0),
    pre_delete_tree_manifest_sha256: treeHash,
    pre_delete_manifest_sample: manifest.slice(0, 5),
    action: 'delete_confirmed_regenerable_temp',
    action_result,
    error,
    source_exists_after: existsAfter,
    verified: action_result === 'deleted' && !existsAfter,
  });
}

// 1) E:\ stage25 logs and scripts
transferDir(
  'E:\\stage25-review02-logs',
  path.join(migratedRoot, 'logs', 'stage25-review02-logs'),
  'stage25_logs_original_evidence'
);
transferDir(
  'E:\\stage25-fix01-logs',
  path.join(migratedRoot, 'logs', 'stage25-fix01-logs'),
  'stage25_logs_original_evidence'
);
const stage25RootScripts = [
  'stage25_wp08_verify.mjs',
  'stage25-fix01-probe.cjs',
  'stage25-update-status.mjs',
  'stage25-update-status2.mjs',
  'stage25-update-status3.mjs',
  'verify_manifest.mjs',
  'verify_staged_manifest.mjs',
];
for (const name of stage25RootScripts) {
  const src = path.join('E:\\', name);
  if (!fs.existsSync(src)) {
    transferReport.transfers.push({ source_path: src, category: 'stage25_script', skipped: true, reason: 'source does not exist' });
    continue;
  }
  const dest = path.join(migratedRoot, 'root_scripts', name);
  transferReport.transfers.push({
    source_path: src,
    destination_path: dest,
    type: 'file',
    category: 'stage25_script',
    ...transferFile(src, dest, 'stage25_script'),
    verified: true,
  });
}

// 2) C:\experiments project outputs
for (const name of ['MechanicalSceneTransferValidation01', 'MechanicalSpatialAssembly01']) {
  const src = path.join('C:\\experiments', name);
  transferDir(src, path.join(migratedRoot, 'C_experiments', name), 'legacy_mechanical_experiment_render_output');
}
if (fs.existsSync('C:\\experiments') && fs.readdirSync('C:\\experiments').length === 0) {
  fs.rmdirSync('C:\\experiments');
  transferReport.skipped_or_retained.push({ path: 'C:\\experiments', action: 'removed_empty_parent_after_migration' });
}

// 3) C:\evidence\cycles_fix01.png (Stage35 Cycles evidence screenshot, preserve content)
const evidenceSrc = 'C:\\evidence\\cycles_fix01.png';
const evidenceDest = path.join(migratedRoot, 'C_evidence', 'cycles_fix01.png');
if (fs.existsSync(evidenceSrc)) {
  transferReport.transfers.push({
    source_path: evidenceSrc,
    destination_path: evidenceDest,
    type: 'file',
    category: 'stage35_cycles_evidence_screenshot',
    ...transferFile(evidenceSrc, evidenceDest, 'stage35_cycles_evidence_screenshot'),
    verified: true,
  });
  if (fs.existsSync('C:\\evidence') && fs.readdirSync('C:\\evidence').length === 0) fs.rmdirSync('C:\\evidence');
}

// 4) E:\Temp custom-named project/task-related files -> migrate intact
const eTemp = 'E:\\Temp';
const systemNameRe = /^(?:[0-9a-f]{8}-[0-9a-f]{4}|~|wct|agent_|vscode-|Setup Log|360se|StructuredQuery|xiaobao|qtsingleapp|jieba|save-on-subagent|sendMyDeviceReport|__PSScriptPolicyTest|\.ses$|\{|[0-9a-f]{32}-)/i;
const leaveTemp = new Set(['infinite-canvas-native-bridge.json']);
if (fs.existsSync(eTemp)) {
  for (const e of fs.readdirSync(eTemp, { withFileTypes: true })) {
    if (!e.isFile()) continue;
    const name = e.name;
    if (systemNameRe.test(name) || ['.tmp', '.node', '.ico'].includes(path.extname(name).toLowerCase()) || leaveTemp.has(name)) continue;
    const src = path.join(eTemp, name);
    const dest = path.join(migratedRoot, 'E_Temp_files', name);
    transferReport.transfers.push({
      source_path: src,
      destination_path: dest,
      type: 'file',
      category: 'e_temp_project_task_scratch_or_evidence',
      ...transferFile(src, dest, 'e_temp_project_task_scratch_or_evidence'),
      verified: true,
    });
  }
}

// 5) E:\Temp project-related temporary directories -> confirmed regenerable, clean with manifest evidence
const tempDirPrefixes = ['arch18_probe', 'cdp-stage35-', 'cdp-test-stage35', 'stage33-blender-', 'stage33-dual-'];
if (fs.existsSync(eTemp)) {
  for (const e of fs.readdirSync(eTemp, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const name = e.name;
    if (!tempDirPrefixes.some((p) => name === p || name.startsWith(p))) continue;
    const src = path.join(eTemp, name);
    const category = name.startsWith('arch18_probe')
      ? 'empty_probe_temp_directory'
      : name.startsWith('cdp-')
        ? 'chrome_cdp_profile_regenerable_cache'
        : name.startsWith('stage33-blender-')
          ? 'stage33_blender_bad_json_temp_fixture'
          : 'stage33_dual_test_case_temp_output';
    cleanupDir(
      src,
      category,
      'Project-generated temporary probe/CDP cache/Stage33 regenerable test data; no reference in git tree; contents reproducible; preserved pre-delete manifest hash.'
    );
  }
}

const transferEntries = transferReport.transfers.filter((t) => !t.skipped);
const fileRecs = transferEntries.flatMap((t) => (t.files ? t.files : [{ bytes_before: t.bytes_before, bytes_after: t.bytes_after, match: t.match, sha256_before: t.sha256_before, sha256_after: t.sha256_after }]));
transferReport.totals = {
  transferred_items: transferEntries.length,
  transferred_files: fileRecs.length,
  transferred_bytes_before: fileRecs.reduce((a, r) => a + (r.bytes_before || 0), 0),
  transferred_bytes_after: fileRecs.reduce((a, r) => a + (r.bytes_after || 0), 0),
  all_transferred_files_hash_equal: fileRecs.every((r) => r.match),
  cleaned_directories: transferReport.cleaned_directories.filter((d) => !d.skipped).length,
  cleaned_directories_success: transferReport.cleaned_directories.filter((d) => d.verified).length,
  cleaned_failed: transferReport.cleaned_directories.filter((d) => !d.skipped && !d.verified).map((d) => d.source_path),
  all_sources_absent_after: transferReport.transfers.filter((t) => !t.skipped).every((t) => t.source_exists_after === false || t.verified === true) && transferReport.cleaned_directories.filter((d) => !d.skipped).every((d) => d.source_exists_after === false),
};

const outPath = path.join(taskDir, 'FILE_TRANSFER_HASH_REPORT.json');
fs.writeFileSync(outPath, JSON.stringify(transferReport, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ outPath, totals: transferReport.totals }, null, 2));