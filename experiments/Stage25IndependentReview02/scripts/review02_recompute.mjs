// Stage 25 第二轮独立审核（TASK-STAGE25-INDEPENDENT-REVIEW-02）独立复算脚本。
// 不读取 FIX-01 报告结论，直接从被审核提交源码/资产/测试 worktree 重新计算 F-03～F-10 与关键数量。
// 运行：TEST_WT=<测试 worktree 根目录> AUDIT_EVIDENCE=<审核 evidence 目录> node review02_recompute.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const TEST_WT = process.env.TEST_WT;
const AUDIT_ROOT_WT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..', '..');
const TEST_EXP = path.join(TEST_WT, 'experiments', 'BridgeFoundation01');
const AUDIT_WT = AUDIT_ROOT_WT;
const AUDIT_EXP = path.join(AUDIT_WT, 'experiments', 'BridgeFoundation01');
const OUT = path.join(AUDIT_ROOT_WT, 'experiments', 'Stage25IndependentReview02', 'evidence', 'recompute_results.json');
const require = createRequire(import.meta.url);
const Model = require(path.join(TEST_EXP, 'src/core/stage25/model25.js'));
const Checks = require(path.join(TEST_EXP, 'src/validation/stage25_checks.js'));
const { timelineMotionPass, asmStatePass, overridePass } = await import('file:///' + path.join(TEST_EXP, 'tests/stage25_review_fix_helpers.mjs').replace(/\\/g, '/'));
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const clone = m => JSON.parse(JSON.stringify(m));
const runCheck = (model, id) => Checks.run(model).results.find(r => r.id === id);
const git = (wt, args) => execFileSync('git', ['-C', wt, ...args], { encoding: 'utf8' });
const out = { task: 'TASK-STAGE25-INDEPENDENT-REVIEW-02', generated_at: new Date().toISOString(), audited_sha: 'c6724800350ec4b1cc909396a5e24240e6b4f1e6', test_worktree: TEST_WT, audit_worktree: AUDIT_WT };

/* ---- F-04 / 核心模型规模：独立构建 9 场景 standard/wide ---- */
const modelSizes = {};
let stdSum = 0;
for (const sid of Model.SCENE_IDS) {
  const s = Model.build(sid, { variant: 'standard' }), w = Model.build(sid, { variant: 'wide' });
  modelSizes[sid] = { standard_components: s.components.length, standard_relations: s.relations.length, standard_hash: s.hash, wide_components: w.components.length, wide_hash: w.hash };
  stdSum += s.components.length;
}
const maxStd = Math.max(...Model.SCENE_IDS.map(id => modelSizes[id].standard_components));
const maxWide = Math.max(...Model.SCENE_IDS.map(id => modelSizes[id].wide_components));
out.model_sizes = { scenes: modelSizes, standard_total: stdSum, max_standard: { scene: Model.SCENE_IDS.find(id => modelSizes[id].standard_components === maxStd), count: maxStd }, max_wide: { scene: Model.SCENE_IDS.find(id => modelSizes[id].wide_components === maxWide), count: maxWide } };
out.F04 = { envv_wide: modelSizes.ENVV.wide_components, envv_standard: modelSizes.ENVV.standard_components, cmp_standard: modelSizes.CMP.standard_components, cmp_wide: modelSizes.CMP.wide_components, expected: { max_wide: 320, max_standard: 301, cmp_wide: 239 }, pass: modelSizes.ENVV.wide_components === 320 && modelSizes.ENVV.standard_components === 301 && modelSizes.CMP.wide_components === 239 && maxSlSatisfies() };
function maxSlSatisfies() { return Model.SCENE_IDS.filter(id => id !== 'ENVV').every(id => modelSizes[id].standard_components <= 301); }

/* ---- F-08：Git blob/LF vs CRLF 工作树 + 语义一致性 ---- */
const dumpRel = 'experiments/BridgeFoundation01/assets/stage25_model_dump.json';
const blob = execFileSync('git', ['-C', AUDIT_WT, 'cat-file', 'blob', 'c6724800350ec4b1cc909396a5e24240e6b4f1e6:' + dumpRel], { maxBuffer: 64 * 1024 * 1024 });
const auditDump = fs.readFileSync(path.join(AUDIT_EXP, 'assets/stage25_model_dump.json'));
const rerunDump = fs.readFileSync(path.join(TEST_EXP, 'assets/stage25_model_dump.json'));
const jb = JSON.parse(blob.toString('utf8')), jr = JSON.parse(rerunDump.toString('utf8'));
const sameSemantic = (() => { const a = JSON.parse(JSON.stringify(jb)), b = JSON.parse(JSON.stringify(jr)); delete a.generated_at; delete b.generated_at; return JSON.stringify(a) === JSON.stringify(b); })();
out.F08 = {
  git_blob_lf_bytes: blob.length, git_blob_lf_sha256: sha256(blob),
  audit_worktree_bytes: auditDump.length, audit_worktree_sha256: sha256(auditDump), audit_worktree_has_crlf: auditDump.includes(Buffer.from('\r\n')),
  rerun_worktree_bytes: rerunDump.length, rerun_worktree_sha256: sha256(rerunDump), rerun_generated_at: jr.generated_at, committed_generated_at: jb.generated_at,
  equal_excluding_generated_at: sameSemantic,
  pass: blob.length === 4880395 && auditDump.length === 5085064 && sameSemantic
};

/* ---- F-09：CMP 零位移环境构件 ---- */
const cmp = Model.build('CMP', { variant: 'standard' });
const zeroNodes = cmp.assembly_system.nodes.filter(n => { const v = n.explode_vector_mm; return v[0] === 0 && v[1] === 0 && v[2] === 0; });
const cmpP0 = Model.applyAssemblyState(clone(cmp), { mode: 'sequence', direction: 'assemble', progress: 0 });
const cmpP5 = Model.applyAssemblyState(clone(cmp), { mode: 'sequence', direction: 'assemble', progress: 0.5 });
const cmpP1 = Model.applyAssemblyState(clone(cmp), { mode: 'sequence', direction: 'assemble', progress: 1 });
out.F09 = {
  cmp_components: cmp.components.length, assembly_nodes: cmp.assembly_system.nodes.length,
  zero_vector_node_count: zeroNodes.length, zero_vector_node_ids: zeroNodes.map(n => n.node_id), zero_vector_types: [...new Set(zeroNodes.map(n => n.type))],
  tree_nodes: zeroNodes.filter(n => /TREE/.test(n.node_id)).length, building_nodes: zeroNodes.filter(n => /BUILDING/.test(n.node_id)).length,
  p0: cmpP0.assembly_state, p5: cmpP5.assembly_state, p1: cmpP1.assembly_state,
  nonzero_explode_vectors: cmp.assembly_system.nodes.length - zeroNodes.length,
  pass: zeroNodes.length === 12 && zeroNodes.filter(n => /TREE/.test(n.node_id)).length === 8 && zeroNodes.filter(n => /BUILDING/.test(n.node_id)).length === 4 && cmpP0.assembly_state.assembled_count === 12 && cmpP0.assembly_state.total === 221 && cmpP0.assembly_state.offsets_applied === 209
};

/* ---- F-10 / F-06 核心检查在真实模型上的输出 ---- */
const envp = Model.build('ENVP', { variant: 'standard' });
const e05 = runCheck(envp, 'E05');
out.F10 = { status: e05.status, detail: e05.detail, left_cross_slope: envp.environment.roads.left.cross_slope, right_cross_slope: envp.environment.roads.right.cross_slope, contains_left_002: e05.detail.includes('left=0.02'), contains_undefined: e05.detail.includes('undefined') };
const conb = Model.build('CONB', { variant: 'standard' }), anim = Model.build('ANIM', { variant: 'standard' }), asm = Model.build('ASM', { variant: 'standard' });
const c06 = runCheck(conb, 'C06'), t06 = runCheck(anim, 'T06'), a03 = runCheck(asm, 'A03');
out.F06_source_checks = { C06: { status: c06.status, detail: c06.detail }, T06: { status: t06.status, detail: t06.detail }, A03: { status: a03.status, title: a03.title, detail: a03.detail } };

/* ---- F-06 独立负向变异（审核脚本自建，不复用 FIX-01 测试文件） ---- */
const neg = {};
{
  const bad = clone(conb); const st = bad.construction.stages.find(s => s.components.length >= 2); const cid = st.components[1]; st.target_positions_mm[cid][0] += 500;
  const r = runCheck(bad, 'C06'); neg.C06_neg = { status: r.status, detail: r.detail, injected: `${st.stage_id}:${cid}` };
}
{
  const bad = clone(anim); const con = bad.animation.constraints[0]; const ft = bad.animation.tracks.find(t => t.target_id === con.follower_id);
  ft.keyframes = [{ t_s: 0, offset_mm: [0, 0, 0] }, { t_s: con.active_window_s[1], offset_mm: [0, 0, 0] }, { t_s: con.active_window_s[1] + 0.05, offset_mm: [0, 0, 500] }, { t_s: bad.animation.duration_s, offset_mm: [0, 0, 500] }];
  const r = runCheck(bad, 'T06'); neg.T06_neg = { status: r.status, detail: r.detail, window: con.active_window_s };
}
{
  const bad = clone(envp); bad.environment.roads.left.cross_slope = 0; bad.environment.roads.right.cross_slope = 0;
  const r = runCheck(bad, 'E05'); neg.E05_neg = { status: r.status, detail: r.detail };
}
{
  const bad = clone(asm); const node = bad.assembly_system.nodes.find(n => n.parent_id); node.world_position_mm[0] += 100;
  const r = runCheck(bad, 'A03'); neg.A03_neg = { status: r.status, detail: r.detail, node: node.node_id };
}
{
  const r = Model.validateParams('DECK', { variant: 'standard', overrides: { pavement_thickness_mm: -10 } });
  const base = Model.build('DECK', { variant: 'standard' });
  neg.OVR_neg = { validateParams_ok: r.ok, errors: r.errors, overridePass_with_bad_validate: overridePass(r, base, base) };
}
{
  const s0 = Model.applyAssemblyState(clone(asm), { mode: 'sequence', direction: 'assemble', progress: 0 }).assembly_state;
  const s5 = Model.applyAssemblyState(clone(asm), { mode: 'sequence', direction: 'assemble', progress: 0.5 }).assembly_state;
  const s1 = Model.applyAssemblyState(clone(asm), { mode: 'sequence', direction: 'assemble', progress: 1 }).assembly_state;
  neg.ASM_state = { s0, s5, s1, pass0: asmStatePass(s0), pass5: asmStatePass(s5), pass1: asmStatePass(s1) };
}
{
  neg.timelineMotion = {
    anim_ok: timelineMotionPass({ d: 15, moved0: 0, movedMid: 22, movedEnd: 0 }, 'animation'),
    con_ok: timelineMotionPass({ d: 14, moved0: 62, movedMid: 37, movedEnd: 0 }, 'construction'),
    anim_bad_start: timelineMotionPass({ d: 15, moved0: 3, movedMid: 22, movedEnd: 0 }, 'animation'),
    con_bad_start: timelineMotionPass({ d: 14, moved0: 0, movedMid: 37, movedEnd: 0 }, 'construction'),
    bad_end: timelineMotionPass({ d: 15, moved0: 0, movedMid: 22, movedEnd: 4 }, 'animation')
  };
}
out.F06_independent_negative = neg;
out.F06_pass = c06.status === 'PASS' && t06.status === 'PASS' && a03.status === 'PASS' && neg.C06_neg.status === 'FAIL' && neg.T06_neg.status === 'FAIL' && neg.T06_neg.detail.includes('discontinuity_at_window_end') && neg.E05_neg.status === 'FAIL' && neg.A03_neg.status === 'FAIL' && neg.A03_neg.detail.includes('local_world') && neg.OVR_neg.validateParams_ok === false && neg.OVR_neg.overridePass_with_bad_validate === false && neg.ASM_state.pass0 === false && neg.ASM_state.pass5 === true && neg.ASM_state.pass1 === false && neg.timelineMotion.anim_bad_start === false && neg.timelineMotion.con_bad_start === false && neg.timelineMotion.bad_end === false && neg.timelineMotion.anim_ok === true && neg.timelineMotion.con_ok === true;

/* ---- F-03 / F-07：测试 worktree 重捕获统计与已提交资产对比 ---- */
const frameRoot = path.join(TEST_EXP, 'renders', 'stage25', 'frames');
const frames = {};
let frameCount = 0, frameBytes = 0;
for (const d of ['ANIM', 'CONB', 'ASM']) {
  const files = fs.readdirSync(path.join(frameRoot, d)).filter(f => /^f_.*\.png$/.test(f));
  const bytes = files.reduce((s, f) => s + fs.statSync(path.join(frameRoot, d, f)).size, 0);
  frames[d] = { count: files.length, bytes }; frameCount += files.length; frameBytes += bytes;
}
out.F03 = { frames, total_count: frameCount, total_bytes: frameBytes, pass: frameCount === 266 && frameBytes === 35988260 && frames.ANIM.count === 151 && frames.CONB.count === 85 && frames.ASM.count === 30 };

const viewsDir = path.join(AUDIT_EXP, 'renders', 'stage25', 'views');
const viewFiles = fs.readdirSync(viewsDir).filter(f => f.endsWith('.png')).sort();
const views = viewFiles.map(f => { const a = fs.readFileSync(path.join(viewsDir, f)), b = fs.readFileSync(path.join(TEST_EXP, 'renders', 'stage25', 'views', f)); return { file: f, committed_bytes: a.length, rerun_bytes: b.length, committed_sha256: sha256(a), rerun_sha256: sha256(b), identical: sha256(a) === sha256(b) }; });
const videos = ['stage25_anim_showcase.mp4', 'stage25_construction_beam_demo.mp4', 'stage25_assembly_demo.mp4'].map(f => { const a = fs.readFileSync(path.join(AUDIT_EXP, 'renders', 'stage25', f)), b = fs.readFileSync(path.join(TEST_EXP, 'renders', 'stage25', f)); return { file: f, bytes: a.length, committed_sha256: sha256(a), rerun_sha256: sha256(b), identical: sha256(a) === sha256(b) }; });
out.F07 = { views_total: views.length, byte_identical: views.filter(v => v.identical).length, different: views.filter(v => !v.identical), views, videos, videos_all_identical: videos.every(v => v.identical) };

/* ---- F-05 环境 ---- */
out.F05 = { node: process.version, node_modules_in_test_exp: fs.existsSync(path.join(TEST_EXP, 'node_modules')), architecture05_node_modules_in_test_repo: fs.existsSync(path.join(TEST_WT, 'experiments', 'ArchitectureFoundation05', 'node_modules')), test_dependencies: 'Node.js built-in modules + relative source; Chrome headless (browser QA/capture); Blender 4.5.10 (geometry/assets); ffmpeg 9.1 (capture encode)' };

/* ---- 已提交资产哈希（审核 worktree 中读取） ---- */
const filesToHash = ['assets/BRIDGE01_stage25_library.blend', 'assets/stage25_model_dump.json', 'renders/stage25/views/CMP_animation_t6.5.png', 'renders/stage25/views/ENVU_standard_overview.png'];
out.asset_hashes = Object.fromEntries(filesToHash.map(rel => { const b = fs.readFileSync(path.join(AUDIT_EXP, rel)); return [rel, { bytes: b.length, sha256: sha256(b) }]; }));
out.asset_hashes_rerun = { blend: { bytes: fs.statSync(path.join(TEST_EXP, 'assets/BRIDGE01_stage25_library.blend')).size, sha256: sha256(fs.readFileSync(path.join(TEST_EXP, 'assets/BRIDGE01_stage25_library.blend'))) } };

/* ---- 来源与统计口径（源码文本事实） ---- */
const srcChecks = fs.readFileSync(path.join(AUDIT_EXP, 'src/validation/stage25_checks.js'), 'utf8');
out.source_facts = {
  c06_iterates_all_components: /for \(const cid of s\.components\)/.test(srcChecks),
  t06_checks_window_end: srcChecks.includes('discontinuity_at_window_end'),
  e05_uses_left_cross_slope: srcChecks.includes('left=${left.cross_slope}') && !srcChecks.includes('left.cross_section.cross_slope'),
  a03_labeled_non_independent_geometry: srcChecks.includes('非独立几何验证') && srcChecks.includes('派生字段自洽')
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ F03: out.F03, F04: out.F04, F05: out.F05, F07: { byte_identical: out.F07.byte_identical, total: out.F07.views_total, different: out.F07.different.map(x => x.file), videos_all_identical: out.F07.videos_all_identical }, F08: out.F08, F09: out.F09, F10: out.F10, F06_pass: out.F06_pass, source_facts: out.source_facts }, null, 2));
process.exit((out.F03.pass && out.F04.pass && out.F08.pass && out.F09.pass && out.F10.status === 'PASS' && out.F10.contains_left_002 && !out.F10.contains_undefined && out.F06_pass) ? 0 : 1);