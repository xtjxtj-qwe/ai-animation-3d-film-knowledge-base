// Stage 25 独立审核修复（TASK-STAGE25-REVIEW-FIX-01）新增测试：
// 文档状态/数字口径扫描、F-06 断言补强及其负向测试、F-10 E05 日志字段、共享断言函数负向测试、GAP 只读检查。
// 结果写入 experiments/Stage25ReviewFix01/evidence/stage25_fix01_tests_report.json，退出码 0/1 表示通过/失败。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { timelineMotionPass, asmStatePass, overridePass } from './stage25_review_fix_helpers.mjs';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(EXP_DIR, '..', '..');
const OUT_DIR = path.resolve(EXP_DIR, '..', 'Stage25ReviewFix01', 'evidence');
const Model = require('../src/core/stage25/model25.js');
const Checks = require('../src/validation/stage25_checks.js');

const results = [];
function test(id, goal, expected, actual, passed, evidence) {
  results.push({ id, goal, expected, actual, passed: !!passed, evidence });
  if (!passed) console.log('FAIL', id, JSON.stringify(actual).slice(0, 400));
}
const readRel = rel => fs.readFileSync(path.join(EXP_DIR, rel), 'utf8');
const runCheck = (model, cid) => Checks.run(model).results.find(r => r.id === cid);
const clone = m => JSON.parse(JSON.stringify(m));

/* ---------- 1. 文档状态与口径扫描（F-01/F-02/F-03/F-04/F-05/F-07/F-08/F-09/F-10） ---------- */
const index = readRel('BRDG_01_14_TOTAL_INDEX.md');
const readme = readRel('README.md');
const report = readRel('STAGE25_REPORT.md');

test('DOC-INDEX-01', '总索引 Stage 24 状态统一为 REVIEW_STATUS_UNVERIFIED 且无可追溯依据缺失',
  '含 REVIEW_STATUS_UNVERIFIED、等待正式独立审核、Stage24StatusVerification 报告路径与核实分支 SHA；不含“独立审核通过”“待正式归档”',
  { unverified: index.includes('REVIEW_STATUS_UNVERIFIED'), wait: index.includes('等待正式独立审核'), evidencePath: index.includes('experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md'), evidenceSha: index.includes('91135816a9c46475521b7c9d4c33eec468550478'), forbidden: index.match(/独立审核通过|待正式归档/g) || [] },
  index.includes('REVIEW_STATUS_UNVERIFIED') && index.includes('等待正式独立审核') && index.includes('experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md') && index.includes('91135816a9c46475521b7c9d4c33eec468550478') && !/独立审核通过|待正式归档/.test(index), 'BRDG_01_14_TOTAL_INDEX.md');

test('DOC-INDEX-02', '总索引 Stage 25 状态为两轮独立审核完成、正式归档已获授权执行',
  '含 ACCEPTED_WITH_DISCLOSED_LIMITATIONS、archive/stage25-bridge-foundation-01、第二轮审核 SHA、两轮审核/修复报告路径，且不再以修复/复审待完成为当前状态',
  { accepted: index.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS'), archiveBranch: index.includes('archive/stage25-bridge-foundation-01'), review2Sha: index.includes('e062df6bbb65f604b4815eb2c83dd9c250714d43'), reviewReport: index.includes('experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md'), fixReport: index.includes('experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md'), review2Report: index.includes('experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md'), oldPending: (index.match(/独立审核修复\/复审待完成|尚未通过最终独立复审/g) || []) },
  index.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS') && index.includes('archive/stage25-bridge-foundation-01') && index.includes('e062df6bbb65f604b4815eb2c83dd9c250714d43') && index.includes('experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md') && index.includes('experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md') && index.includes('experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md') && !/独立审核修复\/复审待完成|尚未通过最终独立复审/.test(index), 'BRDG_01_14_TOTAL_INDEX.md');

test('DOC-README-01', '入口 README 已更新当前阶段状态且无过期表述',
  '含 REVIEW_STATUS_UNVERIFIED、archive/stage25-bridge-foundation-01、ACCEPTED_WITH_DISCLOSED_LIMITATIONS、第二轮审核分支/SHA、第一轮审核/修复/第二轮审核报告路径；不含旧“Stage 25 保持待开展”等',
  { unverified: readme.includes('REVIEW_STATUS_UNVERIFIED'), archiveBranch: readme.includes('archive/stage25-bridge-foundation-01'), accepted: readme.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS'), review2Branch: readme.includes('audit/stage25-independent-review-02'), review2Sha: readme.includes('e062df6bbb65f604b4815eb2c83dd9c250714d43'), reviewReport: readme.includes('experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md'), fixReport: readme.includes('experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md'), review2Report: readme.includes('experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md'), stale: (readme.match(/当前开发分支为\s*`learning\/bridge-foundation-02`|Stage 25 保持待开展|Stage 25 本阶段尚未启动|尚未通过最终独立复审/g) || []) },
  readme.includes('REVIEW_STATUS_UNVERIFIED') && readme.includes('archive/stage25-bridge-foundation-01') && readme.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS') && readme.includes('audit/stage25-independent-review-02') && readme.includes('e062df6bbb65f604b4815eb2c83dd9c250714d43') && readme.includes('experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md') && readme.includes('experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md') && readme.includes('experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md') && !/当前开发分支为\s*`learning\/bridge-foundation-02`|Stage 25 保持待开展|Stage 25 本阶段尚未启动|尚未通过最终独立复审/.test(readme), 'README.md');

test('DOC-REPORT-STATUS', 'STAGE25_REPORT 状态声明一致（两轮独立审核完成、正式归档已获授权执行）',
  '含 ACCEPTED_WITH_DISCLOSED_LIMITATIONS、archive/stage25-bridge-foundation-01、第二轮审核 SHA、历史记录说明，且不再以“等待人工审核/已通过上述验证”作为当前状态',
  { accepted: report.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS'), archiveBranch: report.includes('archive/stage25-bridge-foundation-01'), review2Sha: report.includes('e062df6bbb65f604b4815eb2c83dd9c250714d43'), review2Report: report.includes('experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md'), historicalNote: report.includes('历史记录说明'), oldWaitingManual: report.includes('等待人工审核；不自动开始其他领域'), oldPassedAll: report.includes('均已交付并通过上述验证') },
  report.includes('ACCEPTED_WITH_DISCLOSED_LIMITATIONS') && report.includes('archive/stage25-bridge-foundation-01') && report.includes('e062df6bbb65f604b4815eb2c83dd9c250714d43') && report.includes('experiments/Stage25IndependentReview02/STAGE25_INDEPENDENT_REVIEW_02_REPORT.md') && report.includes('历史记录说明') && !report.includes('等待人工审核；不自动开始其他领域') && !report.includes('均已交付并通过上述验证'), 'STAGE25_REPORT.md 文首/§11/§13');

test('DOC-REPORT-F03', 'F-03 逐帧统计口径修正',
  '含 266 张 PNG / 35,988,260 / 34.3 MiB / 不是已提交资产数量；不含旧“280 文件”“37.3 MB”',
  { count: report.includes('266 张 PNG'), bytes: report.includes('35,988,260'), mib: report.includes('34.3 MiB'), notCommitted: report.includes('不是已提交资产数量'), old280: report.includes('280 文件'), old373: report.includes('37.3 MB') },
  report.includes('266 张 PNG') && report.includes('35,988,260') && report.includes('34.3 MiB') && report.includes('不是已提交资产数量') && !report.includes('280 文件') && !report.includes('37.3 MB'), 'STAGE25_REPORT.md');

test('DOC-REPORT-F04', 'F-04 构件数量口径修正',
  '含 320 构件 / ENVV wide / 标准最大 301 / CMP wide 239；不含“321 构件”',
  { c320: report.includes('320 构件'), envvWide: report.includes('ENVV wide'), c301: report.includes('301'), c239: report.includes('239'), old321: report.includes('321 构件') },
  report.includes('320 构件') && report.includes('ENVV wide') && report.includes('301') && report.includes('239') && !report.includes('321 构件'), 'STAGE25_REPORT.md');

test('DOC-REPORT-F05', 'F-05 Node 环境说明修正',
  '明确不依赖 npm/node_modules，列出 Node 内置模块、Chrome、Blender；不含“node_modules 继续指向”',
  { noNpm: report.includes('不依赖 npm'), builtin: report.includes('Node.js 内置模块'), chrome: report.includes('Chrome'), blender: report.includes('Blender 4.5.10'), oldPath: report.includes('node_modules 继续指向') },
  report.includes('不依赖 npm') && report.includes('Node.js 内置模块') && report.includes('Chrome') && report.includes('Blender 4.5.10') && !report.includes('node_modules 继续指向') && report.includes('没有 `experiments/ArchitectureFoundation05/node_modules`'), 'STAGE25_REPORT.md §2');

test('DOC-REPORT-F07', 'F-07 截图复现性问题已披露',
  '记录 9/11 一致、2/11 哈希差异及文件、视觉辅助证据定位、原始截图保留',
  { nine: report.includes('9/11'), two: report.includes('2/11'), cmp: report.includes('CMP_animation_t6.5.png'), envu: report.includes('ENVU_standard_overview.png'), visual: report.includes('视觉辅助证据'), keepOrig: report.includes('原始提交截图全部保留') },
  report.includes('9/11') && report.includes('2/11') && report.includes('CMP_animation_t6.5.png') && report.includes('ENVU_standard_overview.png') && report.includes('视觉辅助证据') && report.includes('原始提交截图全部保留'), 'STAGE25_REPORT.md §12.5');

test('DOC-REPORT-F08', 'F-08 模型导出 LF/CRLF 字节说明',
  '记录 4,880,395 / 5,085,064 / CRLF / generated_at / 语义一致',
  { lf: report.includes('4,880,395'), crlf: report.includes('5,085,064'), crlfWord: report.includes('CRLF'), gen: report.includes('generated_at'), semantic: report.includes('语义完全一致') },
  report.includes('4,880,395') && report.includes('5,085,064') && report.includes('CRLF') && report.includes('generated_at') && report.includes('语义完全一致'), 'STAGE25_REPORT.md §12.4');

test('DOC-REPORT-F09', 'F-09 CMP 零位移构件说明',
  '记录 8 棵树 + 4 栋建筑 = 12、12 / 221、moved = 209、不参与拆解位移、零位移不等于构件缺失',
  { trees: report.includes('8 棵树'), buildings: report.includes('4 栋建筑'), twelve: report.includes('12 / 221'), moved: report.includes('moved = 209'), noExplode: report.includes('不参与拆解位移'), notMissing: report.includes('零位移不等于构件缺失') },
  report.includes('8 棵树') && report.includes('4 栋建筑') && report.includes('12 / 221') && report.includes('moved = 209') && report.includes('不参与拆解位移') && report.includes('零位移不等于构件缺失'), 'STAGE25_REPORT.md §12.6');

test('DOC-REPORT-F06', 'F-06 测试补强决定已记录于报告',
  '包含 C06/T06/timeline_motion/OVR/API-ASM-STATE/A03 六项处理及负向测试说明',
  { c06: report.includes('C06'), t06: report.includes('T06'), tl: report.includes('timeline_motion'), ovr: report.includes('OVR'), api: report.includes('API-ASM-STATE'), a03: report.includes('A03'), negative: report.includes('负向'), derived: report.includes('派生字段自洽') },
  ['C06', 'T06', 'timeline_motion', 'OVR', 'API-ASM-STATE', 'A03', '负向', '派生字段自洽'].every(k => report.includes(k)), 'STAGE25_REPORT.md §12.3');

test('SRC-INTEGRATION', '源码与测试已实际接入补强逻辑',
  'stage25_checks.js 含全构件遍历/终点跳变/left.cross_slope/非独立几何；extra_tests 使用 overridePass/asmStatePass 且不再硬编码 ok:true；browser_qa 使用 timelineMotionPass',
  { c06All: /for \(const cid of s\.components\)/.test(readRel('src/validation/stage25_checks.js')), t06End: readRel('src/validation/stage25_checks.js').includes('discontinuity_at_window_end'), e05Field: readRel('src/validation/stage25_checks.js').includes('left=${left.cross_slope}'), a03Note: readRel('src/validation/stage25_checks.js').includes('非独立几何验证'), ovrHelper: readRel('tests/stage25_extra_tests.mjs').includes('overridePass(vr, base, mod)'), ovrHardcoded: readRel('tests/stage25_extra_tests.mjs').includes('{ ok: true, baseHash'), asmHelper: readRel('tests/stage25_extra_tests.mjs').includes('asmStatePass(st.assembly_state)'), browserHelper: readRel('tests/stage25_browser_qa.mjs').includes('timelineMotionPass(tl, src)'), browserOld: readRel('tests/stage25_browser_qa.mjs').includes('tl.movedMid > 0,') },
  ['src/validation/stage25_checks.js', 'tests/stage25_extra_tests.mjs', 'tests/stage25_browser_qa.mjs'].every((p, i) => { const src = readRel(p); if (i === 0) return /for \(const cid of s\.components\)/.test(src) && src.includes('discontinuity_at_window_end') && src.includes('left=${left.cross_slope}') && src.includes('非独立几何验证'); if (i === 1) return src.includes('overridePass(vr, base, mod)') && !src.includes('{ ok: true, baseHash') && src.includes('asmStatePass(st.assembly_state)'); return src.includes('timelineMotionPass(tl, src)') && !src.includes('tl.movedMid > 0,'); }), '源码/测试文件文本检查');

/* ---------- 2. F-06 / F-10 正向与负向测试 ---------- */
{
  const m = Model.build('CONB', { variant: 'standard' });
  const r = runCheck(m, 'C06');
  test('C06-POS', 'C06 正常 CONB 全部构件端点正确', 'PASS 且 detail 标明全部参与构件', { status: r.status, detail: r.detail.slice(0, 160) }, r.status === 'PASS' && r.detail.includes('各阶段全部参与构件'), 'stage25_checks C06 + CONB standard');

  const bad = clone(m);
  const st = bad.construction.stages.find(s => s.components.length >= 2);
  const cid = st.components[1];
  st.target_positions_mm[cid][0] += 500;
  const rb = runCheck(bad, 'C06');
  test('C06-NEG', 'C06 负向：篡改非首构件目标位应 FAIL', 'FAIL 且 detail 指向被篡改构件（traj_end 或 traj_rest）', { status: rb.status, detail: rb.detail, mutated: `${st.stage_id}:${cid}` }, rb.status === 'FAIL' && (rb.detail.includes('traj_end:' + st.stage_id + ':' + cid) || rb.detail.includes('traj_rest:' + st.stage_id + ':' + cid)), 'C06 负向变异');
}
{
  const m = Model.build('ANIM', { variant: 'standard' });
  const r = runCheck(m, 'T06');
  test('T06-POS', 'T06 正常 ANIM 窗口起点/终点连续', 'PASS 且 detail 同时给出起点与终点跳变', { status: r.status, detail: r.detail }, r.status === 'PASS' && r.detail.includes('窗口起点边界位移跳变') && r.detail.includes('窗口终点边界位移跳变'), 'stage25_checks T06 + ANIM standard');

  const bad = clone(m);
  const con = bad.animation.constraints[0];
  const ft = bad.animation.tracks.find(t => t.target_id === con.follower_id);
  ft.keyframes = [{ t_s: 0, offset_mm: [0, 0, 0] }, { t_s: con.active_window_s[1], offset_mm: [0, 0, 0] }, { t_s: con.active_window_s[1] + 0.05, offset_mm: [0, 0, 500] }, { t_s: bad.animation.duration_s, offset_mm: [0, 0, 500] }];
  const rb = runCheck(bad, 'T06');
  test('T06-NEG', 'T06 负向：窗口终点后紧邻时刻制造 follower 跳变应 FAIL', 'FAIL 且 detail 含 discontinuity_at_window_end', { status: rb.status, detail: rb.detail }, rb.status === 'FAIL' && rb.detail.includes('discontinuity_at_window_end'), 'T06 负向变异（follower 轨道 12.5s→12.55s 0→500 mm）');
}
{
  const m = Model.build('ENVP', { variant: 'standard' });
  const r = runCheck(m, 'E05');
  test('E05-POS', 'E05 正常 ENVP 日志输出真实横坡数值', 'PASS 且 detail 含 left=0.02 / right=0.02，不含 undefined', { status: r.status, detail: r.detail }, r.status === 'PASS' && r.detail.includes('left=0.02') && r.detail.includes('right=0.02') && !r.detail.includes('undefined'), 'stage25_checks E05 + ENVP standard');

  const bad = clone(m);
  bad.environment.roads.left.cross_slope = 0;
  bad.environment.roads.right.cross_slope = 0;
  const rb = runCheck(bad, 'E05');
  test('E05-NEG', 'E05 负向：横坡置 0 应 FAIL', 'FAIL 且 detail 含 cross_slope', { status: rb.status, detail: rb.detail }, rb.status === 'FAIL' && rb.detail.includes('cross_slope'), 'E05 负向变异');
}
{
  const m = Model.build('ASM', { variant: 'standard' });
  const r = runCheck(m, 'A03');
  test('A03-POS', 'A03 正常 ASM PASS 且明确为派生字段自洽/非独立几何验证', 'PASS，title 含“非独立几何验证”，detail 含“派生字段”', { status: r.status, title: r.title, detail: r.detail }, r.status === 'PASS' && r.title.includes('非独立几何验证') && r.detail.includes('派生字段'), 'stage25_checks A03 + ASM standard');

  const bad = clone(m);
  const node = bad.assembly_system.nodes.find(n => n.parent_id);
  node.world_position_mm[0] += 100;
  const rb = runCheck(bad, 'A03');
  test('A03-NEG', 'A03 负向：篡改非根节点派生 world 坐标应 FAIL', 'FAIL 且 detail 含 local_world:<node_id>', { status: rb.status, detail: rb.detail, node: node.node_id }, rb.status === 'FAIL' && rb.detail.includes('local_world:' + node.node_id), 'A03 负向变异');
}
{
  const base = Model.build('DECK', { variant: 'standard' });
  const ov = { pavement_thickness_mm: (base.params.pavement_thickness_mm || 100) + 10 };
  const vr = Model.validateParams('DECK', { variant: 'standard', overrides: ov });
  const mod = Model.build('DECK', { variant: 'standard', overrides: ov });
  test('OVR-POS', 'OVR 正向：真实 validateParams 返回 ok=true 且 hash 变化/构件数一致', 'overridePass=true', { vr, hashChanged: mod.hash !== base.hash, sameComponents: mod.components.length === base.components.length }, overridePass(vr, base, mod) === true, 'model25.validateParams/build');

  const vrBad = Model.validateParams('DECK', { variant: 'standard', overrides: { pavement_thickness_mm: -10 } });
  test('OVR-NEG-1', 'OVR 负向：非法参数 validateParams 返回 ok=false，判定拒绝', 'vr.ok=false 且 overridePass=false', { vr: vrBad, pass: overridePass(vrBad, base, mod) }, vrBad.ok === false && overridePass(vrBad, base, mod) === false, 'model25.validateParams 非法覆盖');

  test('OVR-NEG-2', 'OVR 负向：覆盖未改变参数（hash 相同）判定拒绝', 'validateParams ok=true 但 mod.hash===base.hash 时 overridePass=false', { vrOk: vr.ok, pass: overridePass(vr, base, base) }, vr.ok === true && overridePass(vr, base, base) === false, 'OVR 判定辅助函数');
}
{
  const state = Model.applyAssemblyState(Model.build('ASM', { variant: 'standard' }), { mode: 'sequence', direction: 'assemble', progress: 0.5 }).assembly_state;
  test('ASM-POS', 'API-ASM-STATE 正向：progress=0.5 为 assembling 且 0<assembled_count<total', 'asmStatePass=true', state, asmStatePass(state) === true, 'model25.applyAssemblyState');

  const m = Model.build('ASM', { variant: 'standard' });
  const s0 = Model.applyAssemblyState(clone(m), { mode: 'sequence', direction: 'assemble', progress: 0 }).assembly_state;
  const s1 = Model.applyAssemblyState(clone(m), { mode: 'sequence', direction: 'assemble', progress: 1 }).assembly_state;
  test('ASM-NEG', 'API-ASM-STATE 负向：progress=0 与 progress=1 边界均判定拒绝', 's0.assembled_count=0 且 s1.assembled_count=total 时 asmStatePass=false', { s0, s1, pass0: asmStatePass(s0), pass1: asmStatePass(s1) }, s0.assembled_count === 0 && s1.assembled_count === s1.total && asmStatePass(s0) === false && asmStatePass(s1) === false, 'applyAssemblyState progress 0/1 + 边界合成值');

  test('ASM-NEG-SYN', 'API-ASM-STATE 负向：过弱旧断言样例 assembled_count=0 / state_label 非 assembling 均拒绝', 'asmStatePass=false', { zero: asmStatePass({ state_label: 'assembling', assembled_count: 0, total: 147 }), wrongLabel: asmStatePass({ state_label: 'assembled', assembled_count: 147, total: 147 }) }, asmStatePass({ state_label: 'assembling', assembled_count: 0, total: 147 }) === false && asmStatePass({ state_label: 'assembled', assembled_count: 147, total: 147 }) === false, '辅助函数边界');
}
{
  test('TL-POS', 'timeline_motion 正向：动画初末静止；施工初态离位/末态归位', '全部 true', { anim: timelineMotionPass({ d: 15, moved0: 0, movedMid: 22, movedEnd: 0 }, 'animation'), con: timelineMotionPass({ d: 15, moved0: 62, movedMid: 37, movedEnd: 0 }, 'construction') }, timelineMotionPass({ d: 15, moved0: 0, movedMid: 22, movedEnd: 0 }, 'animation') === true && timelineMotionPass({ d: 15, moved0: 62, movedMid: 37, movedEnd: 0 }, 'construction') === true, 'timelineMotionPass');
  test('TL-NEG', 'timeline_motion 负向：动画初态移动、施工初态静止、末态未归位、中点静止均拒绝', '全部 false', { animMovedAtStart: timelineMotionPass({ d: 15, moved0: 3, movedMid: 22, movedEnd: 0 }, 'animation'), conZeroStart: timelineMotionPass({ d: 15, moved0: 0, movedMid: 37, movedEnd: 0 }, 'construction'), endNotZero: timelineMotionPass({ d: 15, moved0: 0, movedMid: 22, movedEnd: 4 }, 'animation'), midZero: timelineMotionPass({ d: 15, moved0: 0, movedMid: 0, movedEnd: 0 }, 'animation') }, [timelineMotionPass({ d: 15, moved0: 3, movedMid: 22, movedEnd: 0 }, 'animation'), timelineMotionPass({ d: 15, moved0: 0, movedMid: 37, movedEnd: 0 }, 'construction'), timelineMotionPass({ d: 15, moved0: 0, movedMid: 22, movedEnd: 4 }, 'animation'), timelineMotionPass({ d: 15, moved0: 0, movedMid: 0, movedEnd: 0 }, 'animation')].every(v => v === false), 'timelineMotionPass 负向输入');
}

/* ---------- 3. GAP 历史只读检查（仅验证不得被修改，不写任何 GAP） ---------- */
{
  const gaps = fs.readFileSync(path.join(REPO_ROOT, '00_Overview', 'GAPS.md'), 'utf8');
  const lines = gaps.split(/\r?\n/);
  const bad = [];
  for (let n = 174; n <= 181; n++) {
    const hits = lines.filter(l => new RegExp('^\\|\\s*GAP-' + n + '\\s*\\|').test(l));
    if (hits.length !== 1 || !hits.some(l => /\|\s*OPEN\s*\|/.test(l))) bad.push({ id: 'GAP-' + n, hits: hits.map(h => h.slice(0, 140)) });
  }
  test('GAP-174-181-OPEN', 'GAP-174～181 全部仍为 OPEN，未关闭/合并/重编号', '每个编号表格行恰有 1 条且状态列为 OPEN、不含 CLOSED', { bad }, bad.length === 0, '00_Overview/GAPS.md 只读扫描');
}

const summary = { stage: 25, task: 'TASK-STAGE25-REVIEW-FIX-01', generated_at: new Date().toISOString(), schema: 'stage25-fix01-tests-v1', total: results.length, passed: results.filter(r => r.passed).length, failed: results.filter(r => !r.passed).length, ok: results.every(r => r.passed), results };
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'stage25_fix01_tests_report.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`STAGE25_FIX01_TESTS total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok}`);
process.exit(summary.ok ? 0 : 1);