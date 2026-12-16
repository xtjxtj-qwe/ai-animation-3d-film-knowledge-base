import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const P = require('../config/bridge_params.js');

const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');
const read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');
const checks = [];
const add = (id, description, file, expected, actual, pass) => {
  checks.push({ id, description, file, expected, actual, status: pass ? 'PASS' : 'FAIL' });
};

const README = read('experiments/BridgeFoundation01/README.md');
const REPORT = read('experiments/BridgeFoundation01/STAGE23_REPORT.md');
const INDEX = read('00_Overview/INDEX.md');
const ROADMAP = read('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
const CHANGELOG = read('00_Overview/CHANGELOG.md');
const GAPS = read('00_Overview/GAPS.md');
const CONVENTIONS = read('experiments/BridgeFoundation01/CONVENTIONS.md');

const BASELINE = 'caec301e747959042ecdb8e9ccc5442291e95637';
const STAGE_STATUS = '开发完成 / 待独立审核';

// D01 README current status
add('D01', 'README 当前阶段状态为开发完成 / 待独立审核', 'experiments/BridgeFoundation01/README.md', `阶段状态：**${STAGE_STATUS}**`, (README.match(/阶段状态：\*\*[^*]+\*\*/) || [''])[0], README.includes(`阶段状态：**${STAGE_STATUS}**`));
// D02 README does not claim archived/passed
add('D02', 'README 未把当前状态写为正式通过 / 已归档', 'experiments/BridgeFoundation01/README.md', '不含「当前状态为正式通过/已归档」', README.includes('尚未正式归档') && !/阶段状态：\*\*正式通过/.test(README), README.includes('尚未正式归档') && !/阶段状态：\*\*正式通过/.test(README));
// D03 REPORT current status
add('D03', 'STAGE23_REPORT 当前状态为开发完成 / 待独立审核', 'experiments/BridgeFoundation01/STAGE23_REPORT.md', `当前状态：**${STAGE_STATUS}**`, (REPORT.match(/当前状态：\*\*[^*]+\*\*/) || [''])[0], REPORT.includes(`当前状态：**${STAGE_STATUS}**`));
// D04 branch and baseline
add('D04', 'STAGE23_REPORT 记录分支 learning/bridge-foundation-01 与基线 SHA', 'experiments/BridgeFoundation01/STAGE23_REPORT.md', `learning/bridge-foundation-01 + ${BASELINE}`, `branch=${REPORT.includes('learning/bridge-foundation-01')} baseline=${REPORT.includes(BASELINE)}`, REPORT.includes('learning/bridge-foundation-01') && REPORT.includes(BASELINE));
// D05 four courses listed
const courses = ['BRDG-01', 'BRDG-02', 'BRDG-03', 'BRDG-04'];
const missingCourses = courses.filter(c => !REPORT.includes(c) || !INDEX.includes(c));
add('D05', '课程 BRDG-01～04 在 STAGE23_REPORT 与 INDEX 均出现', 'experiments/BridgeFoundation01/STAGE23_REPORT.md; 00_Overview/INDEX.md', courses.join(','), missingCourses.length ? `missing:${missingCourses.join(',')}` : 'all present', missingCourses.length === 0);
// D06 lessons/knowledge files exist
const lessonFiles = ['BRDG-01.md', 'BRDG-02.md', 'BRDG-03.md', 'BRDG-04.md', 'GLOSSARY.md'];
const knowledgeFiles = fs.readdirSync(path.join(EXP, 'knowledge')).filter(f => f.endsWith('.md'));
const missingLessons = lessonFiles.filter(f => !fs.existsSync(path.join(EXP, 'lessons', f)));
add('D06', '四课 + 术语表 + 8 份知识文档存在', 'experiments/BridgeFoundation01/lessons; knowledge', '5 lesson/glossary files + 8 knowledge files', `missingLessons=${missingLessons.length} knowledge=${knowledgeFiles.length}`, missingLessons.length === 0 && knowledgeFiles.length === 8);
// D07 config 14 modules exact stage mapping 23:01-04, 24:05-08, 25:09-14
const mods = P.bridgeModules || [];
const mapOk = mods.length === 14 && mods.every(m => {
  const n = Number(m[0].split('-')[1]);
  const expected = n <= 4 ? 23 : n <= 8 ? 24 : 25;
  return m[2] === expected;
});
add('D07', 'config 14 个 BRDG 模块全部必修且 Stage 23/24/25 映射正确（01-04/05-08/09-14）', 'experiments/BridgeFoundation01/config/bridge_params.js', '14 modules; 23:BRDG-01~04,24:BRDG-05~08,25:BRDG-09~14', mods.map(m => `${m[0]}=${m[2]}`).join(','), mapOk);
// D08 roadmap stage split 23/24/25
const stageText = ROADMAP.includes('Stage 23（BRDG-01～04') && ROADMAP.includes('Stage 24（BRDG-05～08') && ROADMAP.includes('Stage 25（BRDG-09～14');
add('D08', 'ROADMAP 桥梁阶段拆分为 Stage 23（BRDG-01～04）/24（05～08）/25（09～14）', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', 'Stage 23 BRDG-01~04, Stage 24 BRDG-05~08, Stage 25 BRDG-09~14', `23=${ROADMAP.includes('Stage 23（BRDG-01～04')} 24=${ROADMAP.includes('Stage 24（BRDG-05～08')} 25=${ROADMAP.includes('Stage 25（BRDG-09～14')}`, stageText);
// D09 roadmap 14 modules all required & no deletion
const bridgeTableCount = (ROADMAP.slice(ROADMAP.indexOf('## 4. C. 桥梁基础体系'), ROADMAP.indexOf('## 5. D. 地形')).match(/^\| BRDG-\d\d \|/gm) || []).length;
add('D09', 'ROADMAP 保留 BRDG 14 模块完整表格且全部必修', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', '14 BRDG rows; 全部必修', `rows=${bridgeTableCount} allRequired=${ROADMAP.includes('全部必修')}`, bridgeTableCount === 14 && ROADMAP.includes('全部必修'));
// D10 TERR conflict note preserved
add('D10', 'ROADMAP 保留 TERR 原 Stage 23～25 原文并登记 GAP-163 冲突待重排', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', 'TERR 原文 + GAP-163', `terrText=${ROADMAP.includes('Stage 23（TERR-01~04')} gap163=${ROADMAP.includes('GAP-163')}`, ROADMAP.includes('Stage 23（TERR-01~04') && ROADMAP.includes('GAP-163'));
// D11 roadmap board BRDG progress
add('D11', 'ROADMAP 进度看板 BRDG 为 4 门有资产+证据（Stage 23）、10 门未开始', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', '| BRDG | 14 | 4（Stage 23：BRDG-01～04 开发完成 / 待独立审核... | 10（Stage 24...', (ROADMAP.match(/^\| BRDG \| 14 \|.*$/m) || [''])[0].slice(0, 80), /^\| BRDG \| 14 \| 4（Stage 23：BRDG-01～04 开发完成 \/ 待独立审核/m.test(ROADMAP) && /\| 0 \| 10（Stage 24 BRDG-05～08、Stage 25 BRDG-09～14 未开始） \|/.test(ROADMAP));
// D12 INDEX §44 status
const idx44 = INDEX.slice(INDEX.indexOf('## 44.'));
add('D12', 'INDEX §44 记录 Stage 23 / BRDG-01～04 当前状态为开发完成 / 待独立审核', '00_Overview/INDEX.md', `阶段状态：**${STAGE_STATUS}**`, (idx44.match(/阶段状态：\*\*[^*]+\*\*/) || [''])[0], idx44.includes(`阶段状态：**${STAGE_STATUS}**`));
// D13 INDEX branch/base
add('D13', 'INDEX §44 记录分支 learning/bridge-foundation-01 与基线 SHA', '00_Overview/INDEX.md', `branch + ${BASELINE}`, `branch=${idx44.includes('learning/bridge-foundation-01')} base=${idx44.includes(BASELINE)}`, idx44.includes('learning/bridge-foundation-01') && idx44.includes(BASELINE));
// D14 INDEX BRDG progress 4/14 & 10 未开始
add('D14', 'INDEX 总览记录 BRDG 4 门有资产+证据、10 门未开始', '00_Overview/INDEX.md', 'BRDG 14 模块中 4 门有资产+证据（Stage 23）、10 门未开始', INDEX.includes('BRDG 14 模块中 4 门有资产+证据（Stage 23）、10 门未开始') ? 'present' : 'missing', INDEX.includes('BRDG 14 模块中 4 门有资产+证据（Stage 23）、10 门未开始'));
// D15 INDEX ARCH-19 archive preserved
add('D15', 'INDEX §43 ARCH-19 归档状态与正式归档提交保持存在', '00_Overview/INDEX.md', 'ARCH-19 正式通过 / 已归档 + f89887dd3e7973a8674c49ab800c38f3645eaab0', `section43=${INDEX.includes('## 43. 第二十二阶段')} archiveSha=${INDEX.includes('f89887dd3e7973a8674c49ab800c38f3645eaab0')}`, INDEX.includes('## 43. 第二十二阶段') && INDEX.includes('f89887dd3e7973a8674c49ab800c38f3645eaab0'));
// D16 CHANGELOG top entry
const clTop = CHANGELOG.slice(0, 8000);
add('D16', 'CHANGELOG 顶部追加 BRIDGE-FOUNDATION-01 记录（状态开发完成/待独立审核）', '00_Overview/CHANGELOG.md', 'BRIDGE-FOUNDATION-01 + 开发完成 / 待独立审核 + branch + baseline', `title=${clTop.includes('BRIDGE-FOUNDATION-01')} status=${clTop.includes(STAGE_STATUS)} branch=${clTop.includes('learning/bridge-foundation-01')} base=${clTop.includes(BASELINE)}`, clTop.includes('BRIDGE-FOUNDATION-01') && clTop.includes(STAGE_STATUS) && clTop.includes('learning/bridge-foundation-01') && clTop.includes(BASELINE));
// D17 GAPS GAP-157..164 rows exist & all OPEN
const gapRows = {};
for (const line of GAPS.split(/\r?\n/)) {
  const m = line.match(/^\| (GAP-\d+) \|/);
  if (!m) continue;
  const parts = line.split('|').map(s => s.trim());
  gapRows[m[1]] = { status: parts[6], line: line.slice(0, 120) };
}
const newIds = Array.from({ length: 8 }, (_, i) => `GAP-${157 + i}`);
const newBad = newIds.filter(id => !gapRows[id] || gapRows[id].status !== 'OPEN');
add('D17', 'GAPS 新增 GAP-157～164 全部存在且状态 OPEN', '00_Overview/GAPS.md', 'GAP-157..164 all OPEN', newBad.length ? newBad.map(id => `${id}:${gapRows[id]?.status || 'missing'}`).join(',') : 'all 8 OPEN', newBad.length === 0);
// D18 historical GAP-123..156 all OPEN unchanged
const histIds = Array.from({ length: 34 }, (_, i) => `GAP-${123 + i}`);
const histBad = histIds.filter(id => !gapRows[id] || gapRows[id].status !== 'OPEN');
add('D18', 'GAPS 历史 GAP-123～156 全部保持 OPEN 且未删除/重编号', '00_Overview/GAPS.md', 'GAP-123..156 all OPEN', histBad.length ? histBad.map(id => `${id}:${gapRows[id]?.status || 'missing'}`).join(',') : 'all 34 OPEN', histBad.length === 0);
// D19 GAPS bridge review note present
add('D19', 'GAPS 含 BRIDGE-FOUNDATION-01 复核记录且明确未提前归档', '00_Overview/GAPS.md', 'BRIDGE-FOUNDATION-01 复核记录 + 开发完成 / 待独立审核', GAPS.includes('BRIDGE-FOUNDATION-01 复核记录') ? 'present' : 'missing', GAPS.includes('BRIDGE-FOUNDATION-01 复核记录') && GAPS.includes('GAP-157～164 全部 OPEN'));
// D20 truthfulness level
add('D20', 'README/STAGE23_REPORT 真实性等级保持 STRUCTURE_VALIDATED，未宣称 PHYSICS/ENGINEERING 通过', 'experiments/BridgeFoundation01/README.md; STAGE23_REPORT.md', 'STRUCTURE_VALIDATED + 未达/不得声称 PHYSICS/ENGINEERING', `readme=${README.includes('真实性等级：**STRUCTURE_VALIDATED**')} report=${REPORT.includes('真实性等级：**STRUCTURE_VALIDATED**')}`, README.includes('真实性等级：**STRUCTURE_VALIDATED**') && REPORT.includes('真实性等级：**STRUCTURE_VALIDATED**'));
// D21 validation totals consistency with docs
const mc = JSON.parse(read('experiments/BridgeFoundation01/validation/model_structure_checks.json'));
const nt = JSON.parse(read('experiments/BridgeFoundation01/validation/node_test_results.json'));
const ng = JSON.parse(read('experiments/BridgeFoundation01/validation/negative_test_results.json'));
const hs = JSON.parse(read('experiments/BridgeFoundation01/validation/hash_test_results.json'));
const vr = JSON.parse(read('experiments/BridgeFoundation01/validation/variant_test_results.json'));
const sv = JSON.parse(read('experiments/BridgeFoundation01/validation/svg_parameter_report.json'));
const totalActual = `model=${mc.totals.passed}/${mc.totals.failed}/${mc.totals.not_applicable} node=${nt.totals.passed}/${nt.totals.tests} neg=${ng.totals.passed}/${ng.totals.tests} hash=${hs.totals.passed}/${hs.totals.tests} variant=${vr.totals.passed}/${vr.totals.tests} svg=${sv.totals.passed}/${sv.totals.tests}`;
const docHasTotals = README.includes('PASS 266 / FAIL 0 / NOT_APPLICABLE 214') && README.includes('66/66') && README.includes('27/27') && README.includes('39/39') && README.includes('73/73') && README.includes('78/78');
const dataMatches = mc.totals.passed === 266 && mc.totals.failed === 0 && mc.totals.not_applicable === 214 && nt.totals.passed === 66 && nt.totals.tests === 66 && ng.totals.passed === 27 && ng.totals.tests === 27 && hs.totals.passed === 39 && hs.totals.tests === 39 && vr.totals.passed === 73 && vr.totals.tests === 73 && sv.totals.passed === 78 && sv.totals.tests === 78;
add('D21', '验证 JSON 汇总与 README/报告一致且测试无失败', 'experiments/BridgeFoundation01/validation/*.json; README.md', 'model 266/0/214, node 66/66, neg 27/27, hash 39/39, variant 73/73, svg 78/78', totalActual + ` docs=${docHasTotals}`, dataMatches && docHasTotals);
// D22 Blender/browser/video reports ok
const bl = JSON.parse(read('experiments/BridgeFoundation01/validation/blender_geometry_report.json'));
const bq = JSON.parse(read('experiments/BridgeFoundation01/validation/browser_qa_report.json'));
const vd = JSON.parse(read('experiments/BridgeFoundation01/validation/video_render_report.json'));
const ev = JSON.parse(read('experiments/BridgeFoundation01/validation/video_frame_object_evidence.json'));
const objOk = ['S', 'C', 'P'].every(k => vd.object_changes[k].changedPairs === 119 && vd.object_changes[k].unchangedPairs === 0);
add('D22', 'Blender 262 对象/浏览器 28/28/视频 10/10 与固定相机对象逐帧变化证据一致', 'experiments/BridgeFoundation01/validation/{blender_geometry_report,browser_qa_report,video_render_report,video_frame_object_evidence}.json', 'blender ok true 262 objects; browser 28/28; video 10/10; S/C/P 119/119 unchanged=0', `blender=${bl.ok}/${bl.total_objects} browser=${bq.passed}/${bq.total} video=${vd.passed}/${vd.total} evidence=${ev.passed}/${ev.total} obj=${objOk}`, bl.ok === true && bl.total_objects === 262 && bq.passed === 28 && bq.total === 28 && vd.passed === 10 && vd.total === 10 && ev.passed === 10 && ev.total === 10 && objOk);
// D23 docs exist
add('D23', 'README/CONVENTIONS/STAGE23_REPORT/tests README 存在且非空', 'experiments/BridgeFoundation01/*.md', '4 docs > 500 chars', `${README.length}/${CONVENTIONS.length}/${REPORT.length}/${read('experiments/BridgeFoundation01/tests/README.md').length}`, README.length > 500 && CONVENTIONS.length > 500 && REPORT.length > 500 && read('experiments/BridgeFoundation01/tests/README.md').length > 500);
// D24 no premature archival wording in key current status lines
const archiveClaim = /阶段状态[：:]\s*\*\*正式通过|当前状态[：:]\s*\*\*正式通过/.test(README) || /当前状态[：:]\s*\*\*正式通过/.test(REPORT) || idx44.includes('阶段状态：**正式通过');
add('D24', 'README/STAGE23_REPORT/INDEX §44 均无当前状态提前写成正式通过/已归档的矛盾记录', 'README.md; STAGE23_REPORT.md; 00_Overview/INDEX.md', 'no current status = 正式通过', `archiveClaim=${archiveClaim}`, !archiveClaim);

// D25 document path report PASS and self-test PASS
const dp = JSON.parse(read('experiments/BridgeFoundation01/validation/document_path_report.json'));
const dpOk = dp.ok === true && dp.totals.references_checked === dp.totals.passed && dp.totals.failed === 0 && dp.self_tests && dp.self_tests.failed === 0 && dp.self_tests.passed === dp.self_tests.total && dp.markdown_files_scanned >= 17;
add('D25', '文档路径检查报告无 FAIL 且检查器自检全部通过（外部 URL 排除，缺失路径/目录误写可检出）', 'experiments/BridgeFoundation01/validation/document_path_report.json', 'references PASS=checked, FAIL=0, self PASS=total, md>=17', `files=${dp.markdown_files_scanned} total=${dp.totals.references_checked} PASS=${dp.totals.passed} FAIL=${dp.totals.failed} self=${dp.self_tests?.passed}/${dp.self_tests?.total}`, dpOk);
// D26 review-fix records synchronized, status remains pending, GAP-165 OPEN
const hasReview = [README, REPORT, CHANGELOG, INDEX].every(x => x.includes('BRDG-STAGE23-REVIEW-FIX-01'));
const gap165 = gapRows['GAP-165'];
const reviewOk = hasReview && gap165 && gap165.status === 'OPEN' && !/阶段状态：\*\*正式通过/.test(README) && !/当前状态：\*\*正式通过/.test(REPORT) && !/阶段状态：\*\*正式通过/.test(idx44) && REPORT.includes('566c1c3df1ffda15901d4f0f14a01fce405d361b');
add('D26', '审核修正记录在 README/STAGE23_REPORT/CHANGELOG/INDEX 同步，修正基线正确，GAP-165 OPEN，状态仍为开发完成/待独立审核', 'README.md; STAGE23_REPORT.md; 00_Overview/{CHANGELOG,INDEX,GAPS}.md', 'review fix record + baseline 566c1c3 + GAP-165 OPEN + status pending', `reviewRecords=${hasReview} gap165=${gap165?.status || 'missing'} baseline=${REPORT.includes('566c1c3df1ffda15901d4f0f14a01fce405d361b')}`, reviewOk);
const passed = checks.filter(c => c.status === 'PASS').length;
const report = {
  generated_by: 'tests/check_document_consistency.mjs',
  generated_at: new Date().toISOString(),
  stage: 23,
  branch: 'learning/bridge-foundation-01',
  baseline: BASELINE,
  status_under_review: STAGE_STATUS,
  totals: { tests: checks.length, passed, failed: checks.length - passed, not_applicable: 0 },
  ok: passed === checks.length,
  checks,
};
fs.writeFileSync(path.join(EXP, 'validation', 'document_consistency_report.json'), JSON.stringify(report, null, 2) + '\n');
const lines = [`[${report.generated_at}] BRIDGE-FOUNDATION-01 document consistency: ${passed}/${checks.length} PASS (failed=${checks.length - passed})`];
for (const c of checks) lines.push(`[${c.status}] ${c.id} ${c.description} | file=${c.file} | expected=${c.expected} | actual=${c.actual}`);
fs.appendFileSync(path.join(EXP, 'logs', 'document_consistency.log'), lines.join('\n') + '\n');
console.log(`Document consistency: ${passed}/${checks.length} PASS`);
for (const c of checks.filter(c => c.status === 'FAIL')) console.log(`FAIL ${c.id} ${c.description} :: expected=${c.expected} actual=${c.actual}`);
process.exit(report.ok ? 0 : 1);


