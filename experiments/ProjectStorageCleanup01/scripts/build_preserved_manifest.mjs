import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = path.resolve(taskDir, '../../../..').replace(/\\/g, '/');
const ev = path.join(taskDir, 'evidence');
const read = (name) => JSON.parse(fs.readFileSync(path.join(ev, name), 'utf8'));
const post = read('post_cleanup_snapshot.json');
const transfers = read('FILE_TRANSFER_HASH_REPORT.json');
const external = read('EXTERNAL_RESIDUAL_ACTIONS.json');
const wtActions = read('WORKTREE_CLEANUP_ACTIONS.json');
const sha = (fp) => crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex');
const relOf = (p) => path.relative(root, p).replace(/\\/g, '/');

const media = [];
const walk = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const q = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === '.git' || ent.name === '.worktrees') continue;
      walk(q);
    } else if (ent.isFile() && /\.(mp4|blend|blend1|wav)$/i.test(ent.name)) {
      const st = fs.statSync(q);
      media.push({ path: relOf(q), bytes: st.size, sha256: sha(q), category: /\.mp4$/i.test(ent.name) ? 'formal_video' : /\.blend1$/i.test(ent.name) ? 'retained_unique_blender_backup' : /\.blend$/i.test(ent.name) ? 'formal_blend' : 'formal_audio' });
    }
  }
};
walk(root);
media.sort((a, b) => a.path.localeCompare(b.path));
const byCat = {};
for (const m of media) { const c = byCat[m.category] || { files: 0, bytes: 0 }; c.files++; c.bytes += m.bytes; byCat[m.category] = c; }

const protectedBranchNames = [
  'main',
  'archive/stage24-bridge-foundation-01',
  'archive/stage25-bridge-foundation-01',
  'archive/stage35-ero-07',
  'fix/stage24-archive-fix-01',
  'fix/stage24-finalize-and-storage-migration-01',
  'audit/stage24-independent-review-01',
  'audit/stage25-independent-review-01',
  'audit/stage25-independent-review-02',
  'audit/stage25-review-fix-01',
  'learning/bridge-foundation-01',
  'learning/bridge-foundation-02',
  'learning/bridge-foundation-03',
];
const protectedRefs = protectedBranchNames.map((name) => ({
  branch: name,
  local_sha: post.git_refs.local_branches[name] || null,
  remote_sha: post.git_refs.remote_heads[name] || null,
  local_equals_remote: (post.git_refs.local_branches[name] || null) === (post.git_refs.remote_heads[name] || null),
}));
const stage36Refs = [...Object.keys(post.git_refs.local_branches), ...Object.keys(post.git_refs.remote_heads)].filter((x) => /(^|\/)stage36/i.test(x));

const manifest = {
  schema: 'project-storage-cleanup-preserved-assets-manifest-v1',
  generated_at_utc: new Date().toISOString(),
  project_root: root,
  preservation_principles: [
    'Formal course documents, learning source code, formal .blend source files, formal videos/final renders, independent review evidence, formal archive manifests, reproducible test scripts/reports and valuable failure cases were preserved.',
    'Only verified regenerable caches, intermediate frame/plate sequences superseded by tracked formal MP4/contact sheets, and project-related E: TEMP residuals (after verified copy to task evidence) were removed.',
    'All unique dirty/untracked Stage25 worktree files and small runtime agent-work files were copied byte-for-byte into task evidence and SHA-256 verified before any restore/removal.',
    'Root working tree protected user files and the 5 modified TerrainFoundation10 JSON outputs were not modified; their SHA-256 hashes match pre-cleanup snapshot.',
  ],
  protected_refs: protectedRefs,
  stage36_refs_found: stage36Refs,
  media_assets_preserved: {
    summary: byCat,
    total_files: media.length,
    total_bytes: media.reduce((a, m) => a + m.bytes, 0),
    assets: media,
  },
  rescued_assets: {
    stage25_worktree_unique_files: transfers.summary.stage25_dirty_or_untracked_files,
    runtime_agent_work_files: transfers.summary.runtime_agent_work_files,
    total_transfer_files: transfers.summary.transfer_count,
    total_transfer_bytes: transfers.summary.total_bytes,
    all_sha256_match: transfers.summary.all_hashes_match,
    storage_directory: 'experiments/ProjectStorageCleanup01/evidence/rescued_dirty_files/',
    detailed_manifest: 'evidence/FILE_TRANSFER_HASH_REPORT.json',
  },
  external_residual_rescued_assets: {
    files: external.transfers.length,
    bytes: external.transfers.reduce((a, t) => a + t.bytes, 0),
    all_sha256_match: external.transfers.every((t) => t.match),
    storage_directory: 'experiments/ProjectStorageCleanup01/evidence/external_residual_rescued/E_Temp/',
    detailed_manifest: 'evidence/EXTERNAL_RESIDUAL_ACTIONS.json',
  },
  root_working_tree_protected_entries: {
    count: post.git_root_status.entries.length,
    modified_tracked: post.git_root_status.entries.filter((e) => e.status !== '??').map((e) => ({ path: e.path, status: e.status, bytes: e.bytes, sha256: e.sha256 })),
    untracked_preserved: post.git_root_status.entries.filter((e) => e.status === '??').map((e) => ({ path: e.path, status: e.status, bytes: e.bytes, sha256: e.sha256 })),
  },
  worktree_rescue_refs: wtActions.summary.local_rescue_refs_created,
  retained_unique_blender_backups: media.filter((m) => m.category === 'retained_unique_blender_backup').map((m) => ({ path: m.path, bytes: m.bytes, sha256: m.sha256, reason: 'Unique .blend1 does not match current .blend or any historical Git blob for the same path; retained rather than deleted without confirmation.' })),
};
fs.writeFileSync(path.join(taskDir, 'PRESERVED_ASSETS_MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('media', media.length, 'bytes', manifest.media_assets_preserved.total_bytes, JSON.stringify(byCat));
console.log('protected refs all equal', protectedRefs.every((r) => r.local_sha === r.remote_sha));
console.log('stage36 refs', stage36Refs.length, 'root entries', manifest.root_working_tree_protected_entries.count);