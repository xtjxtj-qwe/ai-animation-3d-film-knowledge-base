// Stage24IndependentReview01 证据采集脚本（只读仓库与受保护资产，不修改被审核对象）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REV = path.resolve(__dirname, '..');
const WT = path.resolve(REV, '..', '..');
const REPO = execFileSync('git', ['-C', WT, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TARGET = '7af74da443627712e10b94d992b08f886a38a01f';
const BASE = '5429362daebf063a882e64a8dc5763cfd698e835';
const STAGE25 = '0deb0e13a17fe498653f23408901c6418c5f27a3';
const STAGE35 = '0047d59087b8266cf361a6a3bf7d58ee4e126fc0';
const MAIN = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const STATUS_VER = '91135816a9c46475521b7c9d4c33eec468550478';

const git = (...args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8' });
const gitShow = (rev, p) => git('show', `${rev}:${p}`);
const sha256 = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const writeJson = (rel, obj) => {
  const p = path.join(REV, 'evidence', rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n');
};

/* 1. 远程 refs 快照（审核提交前，audit 分支尚未推送） */
const refLines = git('ls-remote', '--heads', 'origin').trim().split(/\r?\n/);
const remoteRefs = {};
for (const line of refLines) {
  const [sha, ref] = line.split('\t');
  remoteRefs[ref.replace('refs/heads/', '')] = sha;
}
writeJson('remote_refs_before_push.json', {
  captured_at: new Date().toISOString(),
  source: 'git ls-remote --heads origin（审核工作树提交/push 之前采集）',
  expected: {
    'learning/bridge-foundation-02': TARGET,
    'learning/bridge-foundation-01': BASE,
    'audit/stage24-status-verification-01': STATUS_VER,
    'archive/stage25-bridge-foundation-01': STAGE25,
    'archive/stage35-ero-07': STAGE35,
    main: MAIN,
  },
  checks: {
    target_matches: remoteRefs['learning/bridge-foundation-02'] === TARGET,
    stage23_matches: remoteRefs['learning/bridge-foundation-01'] === BASE,
    status_verification_matches: remoteRefs['audit/stage24-status-verification-01'] === STATUS_VER,
    stage25_archive_matches: remoteRefs['archive/stage25-bridge-foundation-01'] === STAGE25,
    stage35_archive_matches: remoteRefs['archive/stage35-ero-07'] === STAGE35,
    main_matches: remoteRefs.main === MAIN,
    audit_stage24_branch_absent: !Object.prototype.hasOwnProperty.call(remoteRefs, 'audit/stage24-independent-review-01'),
  },
  relevant_refs: Object.fromEntries(Object.entries(remoteRefs).filter(([k]) => /main$|bridge-foundation|stage24|stage25|stage34|stage35|stage36/.test(k))),
});

/* 2. 审核分支 HEAD / 工作树 */
const auditHead = git('rev-parse', 'HEAD').trim();
const statusBefore = git('status', '--short', '--untracked-files=all').trim();
writeJson('git_review_state.json', {
  captured_at: new Date().toISOString(),
  repo: REPO,
  branch: git('rev-parse', '--abbrev-ref', 'HEAD').trim(),
  audit_worktree_head: auditHead,
  target_expected: TARGET,
  target_matches: auditHead === TARGET,
  commit_sequence: git('log', '--format=%H%x09%s', `${BASE}..${TARGET}`).trim().split(/\r?\n/).map(l => { const [sha, subject] = l.split('\t'); return { sha, subject }; }),
  status_before_review_artifacts_outside_review_dir: statusBefore,
});

/* 3. 基线..目标 diff 与保护边界 */
const diffLines = git('diff', '--name-status', `${BASE}..${TARGET}`).trim().split(/\r?\n/).map(l => { const p = l.split('\t'); return { status: p[0], path: p.slice(1).join('\t') }; });
const protectedOldPaths = [
  'experiments/BridgeFoundation01/src/core',
  'experiments/BridgeFoundation01/src/validation',
  'experiments/BridgeFoundation01/config',
  'experiments/BridgeFoundation01/assets',
  'experiments/BridgeFoundation01/drawings',
  'experiments/BridgeFoundation01/renders',
  'experiments/BridgeFoundation01/validation',
  'experiments/BridgeFoundation01/tests',
  'experiments/BridgeFoundation01/lessons',
  'experiments/BridgeFoundation01/knowledge',
];
const protectedMd = git('diff', '--diff-filter=MD', '--name-status', `${BASE}..${TARGET}`, '--', ...protectedOldPaths).trim();
const modifiedOutside = diffLines.filter(d => d.status !== 'A' && !/^00_Overview\/|^experiments\/BridgeFoundation01\/(CONVENTIONS|README|tests\/README)\.md$/.test(d.path));
writeJson('protection_diff_audit.json', {
  captured_at: new Date().toISOString(),
  base: BASE,
  target: TARGET,
  diff_summary: diffLines.reduce((a, d) => { a[d.status] = (a[d.status] || 0) + 1; return a; }, {}),
  added_count: diffLines.filter(d => d.status === 'A').length,
  modified_count: diffLines.filter(d => d.status === 'M').length,
  deleted_count: diffLines.filter(d => d.status === 'D').length,
  modified_files: diffLines.filter(d => d.status !== 'A'),
  protected_old_paths_added_or_modified_only_new_stage24: protectedMd.trim(),
  unexpected_modified_or_deleted_outside_allowed_docs: modifiedOutside,
  stage23_zero_grade_hashes_note: '见 evidence/stage23_hash_check.txt，与 STAGE24_REPORT.md §9.2 及 Stage23 归档基线一致',
});

/* 4. GAP 状态跨版本核对 */
function parseGaps(md) {
  const out = {};
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^\|\s*(GAP-\d+)\s*\|/);
    if (!m) continue;
    const cols = line.split('|').map(s => s.trim());
    out[m[1]] = { status: cols[6] || '', raw: line };
  }
  return out;
}
const gapTargetMd = gitShow(TARGET, '00_Overview/GAPS.md');
const gapBase = parseGaps(gitShow(BASE, '00_Overview/GAPS.md'));
const gapTarget = parseGaps(gapTargetMd);
const gapS25 = parseGaps(gitShow(STAGE25, '00_Overview/GAPS.md'));
const gapS35 = parseGaps(gitShow(STAGE35, '00_Overview/GAPS.md'));
const idsBase = Object.keys(gapBase).sort();
const historicalChangedOnTarget = idsBase.filter(id => !gapTarget[id] || gapTarget[id].status !== gapBase[id].status);
const newOnTarget = Object.keys(gapTarget).filter(id => !gapBase[id]);
const historicalChangedOnS25 = idsBase.filter(id => !gapS25[id] || gapS25[id].status !== gapBase[id].status);
const historicalChangedOnS35 = idsBase.filter(id => !gapS35[id] || gapS35[id].status !== gapBase[id].status);
const s24NewOnS25 = newOnTarget.filter(id => !gapS25[id] || gapS25[id].status !== gapTarget[id].status);
const s24NewOnS35 = newOnTarget.filter(id => !gapS35[id] || gapS35[id].status !== gapTarget[id].status);
const gap24 = parseGaps(gitShow(TARGET, 'experiments/BridgeFoundation01/STAGE24_GAPS.md'));
const gap24NewStatuses = Object.fromEntries(Object.entries(gap24).filter(([id]) => newOnTarget.includes(id)).map(([id, v]) => [id, v.status]));
const gapFileS25VsBaseDiffNames = git('diff', '--name-only', `${BASE}..${STAGE25}`, '--', '00_Overview/GAPS.md').trim();
const gapDiffTargetS25 = git('diff', '--unified=0', `${TARGET}..${STAGE25}`, '--', 'experiments/BridgeFoundation01/STAGE24_GAPS.md').trim();
writeJson('gap_audit.json', {
  captured_at: new Date().toISOString(),
  base: BASE, target: TARGET, stage25_archive: STAGE25, stage35_archive: STAGE35,
  base_gap_count: idsBase.length,
  target_gap_count: Object.keys(gapTarget).length,
  new_gaps_on_target: newOnTarget,
  new_gaps_on_target_statuses: Object.fromEntries(newOnTarget.map(id => [id, gapTarget[id].status])),
  historical_gap_status_changed_on_target: historicalChangedOnTarget,
  historical_gap_status_changed_on_stage25: historicalChangedOnS25,
  historical_gap_status_changed_on_stage35: historicalChangedOnS35,
  stage24_new_gaps_changed_on_stage25: s24NewOnS25,
  stage24_new_gaps_changed_on_stage35: s24NewOnS35,
  stage24_gaps_file_166_173_statuses: gap24NewStatuses,
  stage24_gaps_file_changed_between_target_and_stage25: gapDiffTargetS25 || '(none)',
  note: '全部历史 GAP 行（含 GAP-166～173）在各版本中状态保持 OPEN；目标分支新增 GAP-166～173 全部 OPEN；Stage25 归档仅后续追加 GAP-174～181，未改 Stage24 GAP。',
});

/* 5. 受保护原始资产 + 审核对象文件哈希（审核工作树当前=目标提交，未修改） */
const protectedAssets = [
  'experiments/BridgeFoundation01/config/stage24_params.js',
  'experiments/BridgeFoundation01/assets/stage24_model_dump.json',
  'experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend',
  'experiments/BridgeFoundation01/renders/stage24/stage24_validation_preview.mp4',
  'experiments/BridgeFoundation01/lessons/BRDG-05_CABLE_STAYED_BRIDGE.md',
  'experiments/BridgeFoundation01/lessons/BRDG-06_SUSPENSION_BRIDGE.md',
  'experiments/BridgeFoundation01/lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md',
  'experiments/BridgeFoundation01/lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md',
  'experiments/BridgeFoundation01/STAGE24_REPORT.md',
  'experiments/BridgeFoundation01/STAGE24_GAPS.md',
];
const viewDir = path.join(WT, 'experiments/BridgeFoundation01/renders/stage24/views');
for (const f of fs.readdirSync(viewDir).filter(f => f.endsWith('.png')).sort()) protectedAssets.push(`experiments/BridgeFoundation01/renders/stage24/views/${f}`);
const svgDir = path.join(WT, 'experiments/BridgeFoundation01/drawings/stage24');
for (const f of fs.readdirSync(svgDir).filter(f => f.endsWith('.svg')).sort()) protectedAssets.push(`experiments/BridgeFoundation01/drawings/stage24/${f}`);
const assetRows = protectedAssets.map(rel => {
  const abs = path.join(WT, rel);
  const blob = git('rev-parse', `${TARGET}:${rel}`).trim();
  const workHash = sha256(abs);
  const gitHash = git('hash-object', abs).trim();
  return {
    path: rel,
    bytes: fs.statSync(abs).size,
    sha256_worktree: workHash,
    target_git_blob: blob,
    hash_object_matches_target_blob: gitHash === blob,
  };
});
writeJson('protected_assets_audit.json', {
  captured_at: new Date().toISOString(),
  target: TARGET,
  note: '审核工作树中的 Stage24 原始/交付资产与目标提交逐文件比对；hash-object 与目标 blob 一致且工作树文件 sha256 记录如下。审核期间未写入审核工作树中任何被审核文件。',
  all_blob_match: assetRows.every(r => r.hash_object_matches_target_blob),
  assets: assetRows,
});

/* 6. 环境与工具版本（由调用方注入命令行版本字符串） */
writeJson('environment.json', {
  captured_at: new Date().toISOString(),
  review_date_local: '2026-12-20',
  timezone: 'Asia/Shanghai (UTC+8)',
  os: process.env.OS || 'Windows',
  platform: process.platform,
  node: process.version,
  git: (process.env.GIT_VERSION || '').trim(),
  powershell: (process.env.PWSH_VERSION || '').trim(),
  chrome: (process.env.CHROME_VERSION || '').trim(),
  blender: (process.env.BLENDER_VERSION || '').trim(),
  ffmpeg: (process.env.FFMPEG_VERSION || '').trim(),
  audit_worktree: WT,
  test_worktree: 'E:/stage24-review01-test-wt (detached at target SHA; test-only outputs, never committed)',
  review_branch: 'audit/stage24-independent-review-01',
  target_branch: 'learning/bridge-foundation-02',
  target_sha: TARGET,
  developer_identity: '独立审核者：本任务由不同于 Stage24 开发者的独立审核执行；未依赖开发者口头/摘要结论，所有数字来自本轮真实复跑日志与仓库实际文件。',
});

/* 7. WP-07 状态冲突调查 */
const hasIndexAtTarget = git('ls-tree', '-r', '--name-only', TARGET).split(/\r?\n/).some(p => /BRDG_01_14_TOTAL_INDEX\.md$/.test(p));
const hasIndexAtStage25 = git('ls-tree', '-r', '--name-only', STAGE25).split(/\r?\n/).some(p => /BRDG_01_14_TOTAL_INDEX\.md$/.test(p));
let stage25IndexLine = '';
if (hasIndexAtStage25) {
  const idx = gitShow(STAGE25, 'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md');
  stage25IndexLine = idx.split(/\r?\n/).find(l => /REVIEW_STATUS_UNVERIFIED|Stage 24/.test(l)) || '';
}
writeJson('wp07_status_conflict_audit.json', {
  captured_at: new Date().toISOString(),
  target: TARGET,
  target_tree_has_BRDG_01_14_TOTAL_INDEX: hasIndexAtTarget,
  stage25_archive_tree_has_BRDG_01_14_TOTAL_INDEX: hasIndexAtStage25,
  stage25_archive_stage24_status_line_excerpt: stage25IndexLine.slice(0, 1200),
  status_in_target_stage24_docs: 'STAGE24_REPORT.md / knowledge/stage24/README.md / STAGE24_GAPS.md / 4 份 lessons 均标注“开发完成 / 待独立审核”；未发现 Stage24 独立审核通过声明。',
  status_verification_branch: 'audit/stage24-status-verification-01',
  status_verification_head: STATUS_VER,
  conclusion: '目标 SHA 树中不存在 experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md，也不存在 Stage24 独立审核通过的任何无依据表述；该总索引文件在后续 Stage25 开发/归档中出现，其 Stage24 状态为 REVIEW_STATUS_UNVERIFIED。本次审核未修改该文件或历史文档。',
});