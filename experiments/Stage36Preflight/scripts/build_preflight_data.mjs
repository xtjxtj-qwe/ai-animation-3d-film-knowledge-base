import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = process.env.PREFLIGHT_PROJECT_ROOT;
const worktree = process.env.PREFLIGHT_WORKTREE;
const ev = path.join(taskDir, 'evidence');
if (!root || !worktree) throw new Error('PREFLIGHT_PROJECT_ROOT / PREFLIGHT_WORKTREE missing');
const run = (args, opts = {}) => spawnSync('git', ['-C', root, ...args], { maxBuffer: 100 * 1024 * 1024, ...opts });
const gitText = (args) => { const r = run(args, { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`); return r.stdout; };
const gitBuf = (args) => { const r = run(args); if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${String(r.stderr)}`); return r.stdout; };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const blob = (ref, p) => gitBuf(['show', `${ref}:${p}`]);
const blobInfo = (ref, p) => { const b = blob(ref, p); return { path: p, bytes: b.length, sha256: sha256(b), git_blob_sha1: (() => { const x = crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); return x; })() }; };

const REFS = {
  maintenance: 'origin/maintenance/project-storage-cleanup-01',
  stage24Archive: 'origin/archive/stage24-bridge-foundation-01',
  stage25Archive: 'origin/archive/stage25-bridge-foundation-01',
  stage35Archive: 'origin/archive/stage35-ero-07',
  roadmapFix02: 'origin/audit/post-stage35-roadmap-fix-02',
  main: 'origin/main',
};
const EXPECTED = {
  'maintenance/project-storage-cleanup-01': 'ead265aae7d421bd09e68ffe1a27e14d0df9ce5d',
  'archive/stage24-bridge-foundation-01': '7d619ea0531f01777b3410d651f2c0c25429edde',
  'archive/stage25-bridge-foundation-01': '0deb0e13a17fe498653f23408901c6418c5f27a3',
  'archive/stage35-ero-07': '0047d59087b8266cf361a6a3bf7d58ee4e126fc0',
  'audit/post-stage35-roadmap-fix-02': '4f9c2f2a7c90e2bc3b22035a7d96f89070966357',
  'main': '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f',
};
const remoteText = gitText(['ls-remote', '--heads', 'origin']);
const remote = {};
for (const line of remoteText.trim().split(/\r?\n/)) { const [sha, name] = line.split('\t'); remote[name.replace('refs/heads/', '')] = sha; }
const baselineChecks = Object.entries(EXPECTED).map(([name, expected]) => ({ branch: name, expected_sha: expected, actual_remote_sha: remote[name] || null, match: remote[name] === expected }));
const taskBranchNow = spawnSync('git', ['-C', worktree, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
const taskHeadBeforeCommit = spawnSync('git', ['-C', worktree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
const worktreeListBefore = spawnSync('git', ['-C', root, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' }).stdout;
const stage36Remote = Object.keys(remote).filter((n) => /stage36|bridge-production|bridge-foundation-04/i.test(n));
const stage36Local = gitText(['for-each-ref', '--format=%(refname:short)', 'refs/heads']).trim().split(/\r?\n/).filter((n) => /stage36|bridge-production|bridge-foundation-04/i.test(n));
const baseline = {
  schema: 'stage36-preflight-git-baseline-v1',
  checked_at_utc: new Date().toISOString(),
  repository: 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base',
  project_root: root,
  preflight_worktree: worktree,
  worktree_list_porcelain_at_check: worktreeListBefore.trim().split(/\r?\n/).filter(Boolean),
  task_branch: taskBranchNow,
  task_branch_start_sha: taskHeadBeforeCommit,
  task_branch_start_equals_maintenance_head: taskHeadBeforeCommit === EXPECTED['maintenance/project-storage-cleanup-01'],
  required_baseline_checks: baselineChecks,
  all_required_baselines_match: baselineChecks.every((x) => x.match),
  remote_head_count: Object.keys(remote).length,
  stage36_remote_branches_found: stage36Remote,
  stage36_local_branches_found: stage36Local,
  other_protected_remote_refs: Object.fromEntries(Object.entries(remote).filter(([n]) => /^archive\/stage(24|25|35)|^audit\/stage24|^audit\/stage25|^fix\/stage24|^learning\/bridge-foundation-0[123]$|^learning\/terrain-foundation-10/.test(n)).sort(([a], [b]) => a.localeCompare(b))),
  remote_heads_snapshot: remote,
};
fs.writeFileSync(path.join(ev, 'git_baseline.json'), JSON.stringify(baseline, null, 2) + '\n', 'utf8');

// Archive protection: key SHA-256 + expected known hashes + tree size summary
const s24 = REFS.stage24Archive, s25 = REFS.stage25Archive, s35 = REFS.stage35Archive;
const keyChecks = [
  { ref: s24, path: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend', expected_sha256: '0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649', expected_from: 'INDEX §45.2 / Stage24 report' },
  { ref: s24, path: 'experiments/BridgeFoundation01/assets/stage24_model_dump.json', expected_sha256: null },
  { ref: s24, path: 'experiments/BridgeFoundation01/renders/stage24/stage24_validation_preview.mp4', expected_sha256: null },
  { ref: s24, path: 'experiments/BridgeFoundation01/STAGE24_REPORT.md', expected_sha256: null },
  { ref: s24, path: 'experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md', expected_sha256: null },
  { ref: s25, path: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend', expected_sha256: '1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d', expected_from: 'Stage25 report / Stage35 task history' },
  { ref: s25, path: 'experiments/BridgeFoundation01/assets/stage25_model_dump.json', expected_sha256: null, expected_from: 'FIX-02 audit cites checkout CRLF hash 3c0f504f... (5,085,064 B); archive blob LF hash is 46671bca... (4,880,395 B): byte-basis difference, recorded in supplemental_encoding_checks' },
  { ref: s25, path: 'experiments/BridgeFoundation01/renders/stage25/stage25_anim_showcase.mp4', expected_sha256: null },
  { ref: s25, path: 'experiments/BridgeFoundation01/STAGE25_REPORT.md', expected_sha256: null },
  { ref: s25, path: 'experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md', expected_sha256: null },
  { ref: s35, path: 'experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_full_45s.mp4', expected_sha256: 'cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191', expected_from: 'STAGE35_ARCHIVE_REPORT §8' },
  { ref: s35, path: 'experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_proxy_45s.mp4', expected_sha256: '0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206', expected_from: 'STAGE35_ARCHIVE_REPORT §8' },
  { ref: s35, path: 'experiments/TerrainFoundation10/visualization/remotion/public/stage35_cinematic_3d.mp4', expected_sha256: '8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73', expected_from: 'STAGE35_ARCHIVE_REPORT §8' },
  { ref: s35, path: 'experiments/TerrainFoundation10/outputs/wp05/stage35_stage32.blend', expected_sha256: '7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19', expected_from: 'STAGE35_ARCHIVE_REPORT §8' },
  { ref: s35, path: 'experiments/TerrainFoundation10/outputs/wp05/cycles_stage32_frame00.png', expected_sha256: '2841f6157b52dc85c86a9150ce8708280ba96feddbd3a998cc735c6b7489bc4b', expected_from: 'STAGE35_POST_ARCHIVE_BASELINE_AUDIT §2' },
  { ref: s35, path: 'experiments/TerrainFoundation10/outputs/wp05/cycles_stage32_frame06.png', expected_sha256: '6cc16fcdc4da309049fc5dc3ac9c95454956eaa6cb5a66b2225922c55e57d4ae', expected_from: 'STAGE35_POST_ARCHIVE_BASELINE_AUDIT §2' },
  { ref: s35, path: 'experiments/TerrainFoundation10/visualization/threejs/vendor/three.module.js', expected_sha256: null },
  { ref: s35, path: 'experiments/TerrainFoundation10/outputs/wp07/verification_report.json', expected_sha256: null },
  { ref: s35, path: 'experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md', expected_sha256: null }
];
const hashChecks = keyChecks.map((k) => { const info = blobInfo(k.ref, k.path); return { ...k, ...info, expected_match: k.expected_sha256 ? info.sha256 === k.expected_sha256 : null }; });
function treeSummary(ref, prefix) {
  const lines = gitText(['ls-tree', '-r', '-l', ref, prefix]).trim().split(/\r?\n/).filter(Boolean);
  let bytes = 0; const files = [];
  for (const ln of lines) { const [meta, p] = ln.split('\t'); const parts = meta.trim().split(/\s+/); const size = Number(parts[3]); bytes += size; files.push({ path: p, size }); }
  return { ref, prefix, file_count: files.length, total_bytes: bytes };
}
const protection = {
  schema: 'stage36-preflight-archive-protection-v1',
  checked_at_utc: new Date().toISOString(),
  method: 'git ls-remote origin --heads; git show <ref>:<path> byte SHA-256 (independent of local checkout line endings); git ls-tree -r -l archive tree',
  protected_remote_equals_expected: baselineChecks.every((x) => x.match),
  key_asset_hash_checks: hashChecks,
  all_expected_hashes_match: hashChecks.filter((x) => x.expected_match !== null).every((x) => x.expected_match),
  keys_checked: hashChecks.length,
  keys_with_expected: hashChecks.filter((x) => x.expected_match !== null).length,
  keys_mismatch: hashChecks.filter((x) => x.expected_match === false).map((x) => x.path),
  supplemental_encoding_checks: (() => {
    const p = path.join(root, 'experiments', 'BridgeFoundation01', 'assets', 'stage25_model_dump.json');
    if (!fs.existsSync(p)) return [];
    const b = fs.readFileSync(p);
    const actual = sha256(b);
    const expectedCrlf = '3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62';
    return [{ path: 'experiments/BridgeFoundation01/assets/stage25_model_dump.json', basis: 'project root CRLF checkout bytes (same Git blob as archive, text EOL checked out as CRLF)', bytes: b.length, sha256: actual, expected_crlf_sha256: expectedCrlf, expected_match: actual === expectedCrlf, canonical_archive_blob_sha256: hashChecks.find((x) => x.path === 'experiments/BridgeFoundation01/assets/stage25_model_dump.json').sha256, explanation: 'Git blob canonical LF bytes are 4,880,395 B (SHA256 46671bca...); CRLF checkout bytes are 5,085,064 B (SHA256 3c0f504f...). Both agree with archived Stage25 source; do not mix byte bases.' }];
  })(),
  tree_summaries: [
    treeSummary(s24, 'experiments/BridgeFoundation01'),
    treeSummary(s25, 'experiments/BridgeFoundation01'),
    treeSummary(s35, 'experiments/TerrainFoundation10'),
  ],
  historical_head_citation_note: 'Stage24 archive HEAD is 7d619ea0531f01777b3410d651f2c0c25429edde (sync commit). Documents inside that branch still cite 64695f2ce0a5394559efaeb89d3544ab83136 as the earlier verified HEAD (self-reference limitation); 7d619ea is a descendant sync commit and is current remote HEAD. No archive file was modified by this preflight task.',
};
fs.writeFileSync(path.join(ev, 'archive_protection.json'), JSON.stringify(protection, null, 2) + '\n', 'utf8');

// GAP audit: parse global GAPS.md from FIX-02 branch (and compare with Stage35 archive copy)
const gapTextFix02 = blob(REFS.roadmapFix02, '00_Overview/GAPS.md').toString('utf8');
const gapTextS35 = blob(s35, '00_Overview/GAPS.md').toString('utf8');
const gapRows = [];
for (const line of gapTextFix02.split(/\r?\n/)) {
  const m = line.match(/^\|\s*(GAP-\d{3})\s*\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|\s*([^|]*?)\s*\|\s*(.*?)\s*\|\s*$/);
  if (m) gapRows.push({ id: m[1], topic: m[2].trim(), related_area: m[3].trim(), found_date: m[4].trim(), priority: m[5].trim(), status: m[6].trim(), note: m[7] });
}
const openRows = gapRows.filter((r) => r.status === 'OPEN');
const closedRows = gapRows.filter((r) => r.status === 'CLOSED');
const targetIds = new Set();
for (const r of gapRows) { const n = Number(r.id.slice(4)); if ((n >= 166 && n <= 181) || (n >= 215 && n <= 224)) targetIds.add(r.id); }
const outOfRange = gapRows.filter((r) => !/^GAP-\d{3}$/.test(r.id) || !['OPEN', 'CLOSED'].includes(r.status));
const gapAudit = {
  schema: 'stage36-preflight-gap-audit-v1',
  checked_at_utc: new Date().toISOString(),
  source_ref: REFS.roadmapFix02,
  source_path: '00_Overview/GAPS.md',
  source_sha256: sha256(Buffer.from(gapTextFix02, 'utf8')),
  source_bytes: Buffer.byteLength(gapTextFix02, 'utf8'),
  stage35_archive_gaps_sha256: sha256(Buffer.from(gapTextS35, 'utf8')),
  identical_to_stage35_archive_gaps: gapTextFix02 === gapTextS35,
  total_gap_rows: gapRows.length,
  open_count: openRows.length,
  closed_count: closedRows.length,
  closed_ids: closedRows.map((r) => r.id),
  open_ids_first_last: openRows.length ? [openRows[0].id, openRows[openRows.length - 1].id] : [],
  duplicate_ids: gapRows.map((r) => r.id).filter((id, i, a) => a.indexOf(id) !== i),
  invalid_rows: outOfRange.length,
  stage24_25_relevant_gaps: gapRows.filter((r) => targetIds.has(r.id) || /Stage ?24|Stage ?25/.test(r.note) || /桥梁/.test(r.topic)),
  stage35_relevant_gaps: gapRows.filter((r) => /GAP-2(1[5-9]|2[0-4])/.test(r.id)),
  stage36_candidate_gap_ids_not_registered: ['GAP-225 (建议，仅规划提案，未登记)', 'GAP-226 (建议)', 'GAP-227 (建议)', 'GAP-228 (建议)', 'GAP-229 (建议)', 'GAP-230 (建议)', 'GAP-231 (建议)'],
  prerequisite_gap_analysis: [
    '不存在单独编号的阻塞 GAP；前置阻塞来自阶段状态与资产授权，而非 GAP 行。',
    'Stage24/25 已归档后，GAP-166～181 仍全部 OPEN（均为教学近似/未验算/未动画/施工仿真等边界披露），不阻止 Stage36 作为表现阶段只读引用，但禁止宣称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED 或工程结论。',
    'GAP-221（Cycles 历史仅 2 静帧）与 GAP-174/179（施工为程序化运动学、Remotion/Blender 动画缺口）为 Stage36 预计推进方向，但推进不等于关闭，Stage36 不得关闭/合并/重编号。',
    '新 GAP-225～231 仅为路线审计建议，本任务不登记、不修改 GAPS.md。'
  ],
};
fs.writeFileSync(path.join(ev, 'gap_audit.json'), JSON.stringify(gapAudit, null, 2) + '\n', 'utf8');

// Status conflict scan on FIX-02 branch global docs and archive docs.
function scanLines(ref, p, patterns) {
  const text = blob(ref, p).toString('utf8'); const out = [];
  text.split(/\r?\n/).forEach((line, i) => { if (patterns.some((re) => re.test(line))) out.push({ line: i + 1, text: line.slice(0, 900) }); });
  return { ref, path: p, sha256: sha256(Buffer.from(text, 'utf8')), matches: out };
}
const statusConflicts = {
  schema: 'stage36-preflight-status-conflict-scan-v1',
  checked_at_utc: new Date().toISOString(),
  actual_current_state_from_archive_evidence: {
    stage24: { status: 'ARCHIVED_WITH_DISCLOSED_LIMITATIONS', archive_branch: 'archive/stage24-bridge-foundation-01', archive_head: remote['archive/stage24-bridge-foundation-01'], archive_report_conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS', archive_final_status: 'ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS', independent_review: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS (audit/stage24-independent-review-01 @ 3c21fccb8b9d364ef7ec46d9d0502424f729b111; audited learning/bridge-foundation-02 @ 7af74da443627712e10b94d992b08f886a38a01f)', disclosed_findings: 'F-01～F-05 remain disclosed/unfixed', gap_166_173: 'OPEN' },
    stage25: { status: 'ARCHIVED_WITH_DISCLOSED_LIMITATIONS', archive_branch: 'archive/stage25-bridge-foundation-01', archive_head: remote['archive/stage25-bridge-foundation-01'], official_archive_status: 'ARCHIVED_WITH_DISCLOSED_LIMITATIONS', independent_review_01: 'audit/stage25-independent-review-01 @ 37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6', review_fix_baseline: 'audit/stage25-review-fix-01 @ c6724800350ec4b1cc909396a5e24240e6b4f1e6', independent_review_02: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS @ audit/stage25-independent-review-02 @ e062df6bbb65f604b4815eb2c83dd9c250714d43', gap_174_181: 'OPEN' },
    stage35: { status: 'ARCHIVED', archive_branch: 'archive/stage35-ero-07', archive_head: remote['archive/stage35-ero-07'], conclusion: 'ACCEPTED_WITH_DISCLOSED_LIMITATIONS', gap_215_224: 'OPEN' },
    stage36: { status: 'NOT_STARTED', development_branch_created: false, candidate_only: true },
    stage37_and_later: { status: 'NOT_STARTED / MUST_NOT_START' }
  },
  historical_roadmap_fix02_audit_status_vs_current_reality: 'FIX-02 reports (baseline 4f9c2f2, 2026-12-20) recorded Stage24 REVIEW_STATUS_UNVERIFIED and Stage25 DEVELOPMENT_COMPLETE_PENDING_INDEPENDENT_REVIEW / not archived, and five hard gates 1–3 NOT_MET. Those statements were accurate at that audit time before TASK-STAGE24-OFFICIAL-ARCHIVE-01 and TASK-STAGE25-OFFICIAL-ARCHIVE-01; current remote archive branches 7d619ea (Stage24) and 0deb0e13 (Stage25) supersede them. Historical audits remain unmodified as historical records.',
  stale_or_conflicting_statements_in_global_docs_on_fix02_branch: [
    scanLines(REFS.roadmapFix02, '00_Overview/INDEX.md', [/当前索引维护分支.*Stage 24 \/ BRDG-05～08 开发完成 \/ 待独立审核/, /Stage\s*36|Stage36/]),
    scanLines(REFS.roadmapFix02, '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', [/V1\.9/, /Stage25\s*(待开展|开发完成|待独立审核)|Stage 25\s*(BRDG-09～14)?\s*(待开展|开发完成|待独立审核)/, /Stage\s*36|Stage36/]),
    scanLines(REFS.roadmapFix02, '00_Overview/GAPS.md', [/BRIDGE-FOUNDATION-0[23].*(开发完成|待独立审核)/, /Stage 35 记录（开发完成，等待独立审核，未归档/]),
    scanLines(REFS.roadmapFix02, 'experiments/TerrainFoundation10/README.md', [/开发完成|等待独立审核|未归档/]),
    scanLines(REFS.roadmapFix02, 'experiments/BridgeFoundation01/STAGE24_REPORT.md', [/开发完成|待独立审核/]),
    scanLines(REFS.roadmapFix02, 'experiments/BridgeFoundation01/STAGE25_REPORT.md', [/开发完成|待独立审核/]),
  ],
  notes: [
    'All stale statements above are in historical/global documents on the FIX-02 audit branch; they were NOT modified by this preflight task.',
    'Current stage state must be read from archive branches and their official archive/independent review reports, not from stale header lines in FIX-02 branch global index.',
    'Stage24 archive reports still cite prior verified HEAD 64695f2 internally because a commit cannot contain its own SHA; actual remote HEAD 7d619ea is a descendant metadata sync commit. This is a HEAD-citation lag, not a branch mismatch.',
  ]
};
fs.writeFileSync(path.join(ev, 'status_conflicts.json'), JSON.stringify(statusConflicts, null, 2) + '\n', 'utf8');
console.log('baseline all match', baseline.all_required_baselines_match, 'branch', taskBranchNow, 'start', taskHeadBeforeCommit);
console.log('protection expected match', protection.all_expected_hashes_match, 'mismatch', protection.keys_mismatch);
console.log('gaps', gapRows.length, 'open', openRows.length, 'closed', closedRows.length, 'closed ids', closedRows.map((r) => r.id).join(','));
console.log('gap hash', gapAudit.source_sha256, 'identical to s35', gapAudit.identical_to_stage35_archive_gaps);
console.log('stale matches', statusConflicts.stale_or_conflicting_statements_in_global_docs_on_fix02_branch.map((x) => `${x.path}:${x.matches.length}`).join(' | '));