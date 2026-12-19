// Stage 25 第二轮独立审核：GAP 只读统计 + Git 保护边界对照（不写仓库、不改 GAP）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = path.resolve(__dirname, '..');
const WT = path.resolve(AUDIT, '..', '..');
const OUT = path.join(AUDIT, 'evidence');
const git = (args, cwd = WT) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const parseGaps = text => {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\|\s*(GAP-\d+)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(OPEN|CLOSED|PARTIAL|[A-Z_]+)\s*\|\s*(.*?)\s*\|/);
    if (m) rows.push({ id: m[1], num: Number(m[1].slice(4)), topic: m[2], field: m[3], date: m[4], priority: m[5], status: m[6], note: m[7].slice(0, 160) });
  }
  return rows;
};
const refs = { base_review01: '37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6', candidate: 'c6724800350ec4b1cc909396a5e24240e6b4f1e6', original_stage25: '03b745f1b84bd53221c5451332bc27abe4ed5219', stage24_verify: '91135816a9c46475521b7c9d4c33eec468550478', stage35_archive: '0047d59087b8266cf361a6a3bf7d58ee4e126fc0' };
const gapTexts = {}; const gapRows = {};
for (const [k, sha] of Object.entries({ ...refs, main: 'origin/main' })) {
  try { const t = git(['show', `${sha}:00_Overview/GAPS.md`]); gapTexts[k] = t; gapRows[k] = parseGaps(t); } catch (e) { gapRows[k] = null; gapTexts[k] = null; }
}
const cand = gapRows.candidate;
const ids = cand.map(r => r.num); const sorted = [...ids].sort((a, b) => a - b);
const dupIds = sorted.filter((v, i) => i > 0 && v === sorted[i - 1]);
const missingNums = []; for (let n = 1; n <= Math.max(...ids); n++) if (!ids.includes(n)) missingNums.push(n);
const statusCounts = cand.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const byId = Object.fromEntries(cand.map(r => [r.id, r]));
const histIds = sorted.filter(n => n <= 173);
const histNonOpen = histIds.filter(n => byId[`GAP-${String(n).padStart(3, '0')}`]?.status !== 'OPEN').map(n => ({ id: `GAP-${String(n).padStart(3, '0')}`, status: byId[`GAP-${String(n).padStart(3, '0')}`]?.status }));
const newRange = []; for (let n = 174; n <= 181; n++) { const id = `GAP-${n}`; newRange.push({ id, status: byId[id]?.status || 'MISSING', topic: byId[id]?.topic || '' }); }
const compareRef = (a, b) => {
  if (!gapTexts[a] || !gapTexts[b]) return { comparable: false };
  const A = gapRows[a], B = gapRows[b]; const ma = new Map(A.map(r => [r.id, r])); const mb = new Map(B.map(r => [r.id, r]));
  const added = [...mb.keys()].filter(k => !ma.has(k)); const removed = [...ma.keys()].filter(k => !mb.has(k));
  const changedStatus = A.filter(r => mb.has(r.id) && mb.get(r.id).status !== r.status).map(r => ({ id: r.id, from: r.status, to: mb.get(r.id).status }));
  const changedText = A.filter(r => mb.has(r.id) && JSON.stringify(mb.get(r.id)) !== JSON.stringify(r)).map(r => r.id);
  return { comparable: true, identical_text: gapTexts[a] === gapTexts[b], count_a: A.length, count_b: B.length, added, removed, changedStatus, changedText };
};
const gapAudit = {
  file_bytes_candidate: Buffer.byteLength(gapTexts.candidate, 'utf8'), row_count: cand.length, unique_ids: new Set(ids).size, duplicate_ids: dupIds, missing_numbers_in_range_1_to_max: missingNums, max_id: Math.max(...ids),
  status_counts: statusCounts, historical_1_to_173_count: histIds.length, historical_non_open: histNonOpen, new_gap_174_181: newRange,
  gap_174_181_all_open: newRange.every(r => r.status === 'OPEN'),
  compare_candidate_vs_review01: compareRef('base_review01', 'candidate'), compare_candidate_vs_original_stage25: compareRef('original_stage25', 'candidate'), compare_candidate_vs_main: compareRef('main', 'candidate'),
  note: 'Stage24/Stage25 相关 GAP 具体条目状态需在报告中结合全文引用列出；脚本已保留全文行级状态映射。'
};
const protection = {};
protection.refs = {};
for (const [k, sha] of Object.entries({ ...refs, main: 'origin/main' })) protection.refs[k] = git(['rev-parse', `${sha}^{commit}`]);
protection.remote_ls_remote = git(['ls-remote', 'origin']);
const lsLines = protection.remote_ls_remote.split(/\r?\n/).filter(Boolean);
protection.remote_heads = Object.fromEntries(lsLines.filter(l => l.endsWith('HEAD') === false).map(l => { const [sha, ref] = l.split(/\s+/); return [ref, sha]; }));
protection.diff_37ba646_c672480_name_status = git(['diff', '--name-status', `${refs.base_review01}..${refs.candidate}`]).split(/\r?\n/).filter(Boolean);
protection.diff_original_stage25_candidate_name_status = git(['diff', '--name-status', `${refs.original_stage25}..${refs.candidate}`]).split(/\r?\n/).filter(Boolean);
protection.protected_paths_diff_37ba646_c672480 = git(['diff', '--name-status', `${refs.base_review01}..${refs.candidate}`, '--', '00_Overview/GAPS.md', 'experiments/Stage24StatusVerification', 'experiments/Stage35', 'experiments/Stage25IndependentReview', 'experiments/BridgeFoundation01/assets', 'experiments/BridgeFoundation01/renders', 'experiments/BridgeFoundation01/logs', 'experiments/BridgeFoundation01/validation', 'experiments/ArchitectureFoundation05']).split(/\r?\n/).filter(Boolean);
protection.protected_paths_diff_original_candidate = git(['diff', '--name-status', `${refs.original_stage25}..${refs.candidate}`, '--', '00_Overview/GAPS.md', 'experiments/Stage24StatusVerification', 'experiments/Stage35', 'experiments/Stage25IndependentReview', 'experiments/BridgeFoundation01/assets', 'experiments/BridgeFoundation01/renders', 'experiments/BridgeFoundation01/logs', 'experiments/BridgeFoundation01/validation']).split(/\r?\n/).filter(Boolean);
protection.commit_chain = git(['log', '--format=%H%x09%P%x09%s', `${refs.base_review01}..${refs.candidate}`]).split(/\r?\n/).filter(Boolean);
const parsedChain = protection.commit_chain.map(l => { const [h, p, ...s] = l.split('\t'); return { commit: h, parents: p.split(' ').filter(Boolean), subject: s.join(' ') }; });
protection.commit_chain_parsed = parsedChain;
protection.merge_commits_in_range = git(['rev-list', '--merges', `${refs.base_review01}..${refs.candidate}`]).split(/\r?\n/).filter(Boolean);
protection.ancestor_37ba646_of_c672480 = (() => { try { execFileSync('git', ['-C', WT, 'merge-base', '--is-ancestor', refs.base_review01, refs.candidate]); return true; } catch { return false; } })();
protection.ancestor_original_stage25_of_review01 = (() => { try { execFileSync('git', ['-C', WT, 'merge-base', '--is-ancestor', refs.original_stage25, refs.base_review01]); return true; } catch { return false; } })();
protection.all_commits_single_parent = parsedChain.every(c => c.parents.length === 1) && parsedChain.every((c, i) => i === parsedChain.length - 1 ? c.parents[0] === refs.base_review01 : c.parents[0] === parsedChain[i + 1].commit);
protection.linear_parent_chain_verified = protection.all_commits_single_parent;
protection.original_asset_blobs = {};
for (const p of ['experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend', 'experiments/BridgeFoundation01/assets/stage25_model_dump.json', 'experiments/BridgeFoundation01/renders/stage25/stage25_anim_showcase.mp4', 'experiments/BridgeFoundation01/renders/stage25/stage25_construction_beam_demo.mp4', 'experiments/BridgeFoundation01/renders/stage25/stage25_assembly_demo.mp4']) {
  protection.original_asset_blobs[p] = { at_original: git(['rev-parse', `${refs.original_stage25}:${p}`]), at_candidate: git(['rev-parse', `${refs.candidate}:${p}`]), at_review01: git(['rev-parse', `${refs.base_review01}:${p}`]) };
}
protection.worktree_status = git(['status', '--porcelain']).split(/\r?\n/).filter(Boolean);
protection.head = git(['rev-parse', 'HEAD']); protection.branch = git(['branch', '--show-current']);
const out = { task: 'TASK-STAGE25-INDEPENDENT-REVIEW-02', generated_at: new Date().toISOString(), gap_audit: gapAudit, protection };
fs.writeFileSync(path.join(OUT, 'gap_and_protection_audit.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ gap: { row_count: gapAudit.row_count, unique_ids: gapAudit.unique_ids, duplicate_ids: gapAudit.duplicate_ids, missing: gapAudit.missing_numbers_in_range_1_to_max, status_counts: gapAudit.status_counts, historical_1_to_173_count: gapAudit.historical_1_to_173_count, historical_non_open: gapAudit.historical_non_open, gap_174_181_all_open: gapAudit.gap_174_181_all_open, cmp_review01: gapAudit.compare_candidate_vs_review01, cmp_main: gapAudit.compare_candidate_vs_main }, protection: { refs: protection.refs, remote_main: protection.remote_heads['refs/heads/main'], remote_fix: protection.remote_heads['refs/heads/audit/stage25-review-fix-01'], remote_stage35: protection.remote_heads['refs/heads/archive/stage35-ero-07'], remote_review02: protection.remote_heads['refs/heads/audit/stage25-independent-review-02'] || null, diff_review01: protection.diff_37ba646_c672480_name_status.length, diff_original: protection.diff_original_stage25_candidate_name_status, protected_diff_review01: protection.protected_paths_diff_37ba646_c672480, protected_diff_original: protection.protected_paths_diff_original_candidate, commit_chain: protection.commit_chain, merges: protection.merge_commits_in_range, anc: [protection.ancestor_37ba646_of_c672480, protection.ancestor_original_stage25_of_review01], single: protection.all_commits_single_parent, blobs: protection.original_asset_blobs } }, null, 2));