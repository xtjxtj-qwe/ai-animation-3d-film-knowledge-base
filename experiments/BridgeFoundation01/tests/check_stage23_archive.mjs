import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const NO_WRITE = process.argv.includes('--no-write');
const RUN_ID = process.env.STAGE23_ARCHIVE_RUN_ID || '';
const GENERATED_AT = new Date().toISOString();
const rel = p => path.relative(ROOT, p).replace(/\\/g, '/');
const read = r => fs.readFileSync(path.join(ROOT, r), 'utf8');
const existsNonEmpty = r => { const p = path.join(ROOT, r); return fs.existsSync(p) && fs.statSync(p).isFile() && fs.statSync(p).size > 0; };
const sha256 = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

const STAGE = 'Stage 23';
const COURSES = 'BRDG-01～04';
const STATUS = '正式归档 / 已通过独立审核';
const AUDIT_SHA = '2d8627e6811d767c7e34b79c6b4943497395980a';
const UPSTREAM_BASELINE = 'caec301e747959042ecdb8e9ccc5442291e95637';
const MAIN_SHA = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const ARCHIVE_DATE = '2026-12-16';
const EXPECTED = {
  S: { std: 'e89a586d', wide: 'a4705e52', comps: 33 },
  C: { std: '48530166', wide: '2e804027', comps: 35 },
  H: { std: '306aaa89', wide: '4abcccbf', comps: 40 },
  A: { std: 'b69145e7', wide: '2a91f500', comps: 57 },
  P: { std: 'cefc40a3', wide: '405b7092', comps: 97 },
};

const checks = [];
const add = (id, desc, file, expected, actual, pass) => checks.push({ id, desc, file, expected, actual, status: pass ? 'PASS' : 'FAIL' });

const REPORT = read('experiments/BridgeFoundation01/STAGE23_REPORT.md');
const README = read('experiments/BridgeFoundation01/README.md');
const INDEX = read('00_Overview/INDEX.md');
const ROADMAP = read('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
const GAPS = read('00_Overview/GAPS.md');
const CHANGELOG = read('00_Overview/CHANGELOG.md');
const TESTS_README = read('experiments/BridgeFoundation01/tests/README.md');

// A01-A06 archive status & required report fields
const reportTopOk = REPORT.includes(`## 12. 正式归档记录`) && REPORT.includes(`阶段状态：**${STATUS}**`) && REPORT.includes(`阶段编号：**${STAGE}**`) && REPORT.includes(`课程范围：**${COURSES}`) && REPORT.includes(AUDIT_SHA) && REPORT.includes(ARCHIVE_DATE);
add('A01', 'STAGE23_REPORT 顶部/§12 记录 Stage 23、BRDG-01～04、正式归档状态、审核通过 SHA 与审核日期', 'experiments/BridgeFoundation01/STAGE23_REPORT.md', `Stage 23 + BRDG-01～04 + ${STATUS} + audit SHA + ${ARCHIVE_DATE}`, `topStatus=${REPORT.includes(`阶段状态：**${STATUS}**`)} §12=${REPORT.includes('## 12. 正式归档记录')} audit=${REPORT.includes(AUDIT_SHA)}`, reportTopOk);
const readmeArchiveOk = README.includes('本阶段已正式归档') && README.includes(`阶段状态：**${STATUS}**`) && README.includes(AUDIT_SHA) && README.includes('BRDG-01.md') && README.includes('BRDG-04.md') && README.includes('model_dump.json') && README.includes('STRUCTURE_VALIDATED');
add('A02', 'README 明确本阶段已正式归档并包含课程入口、模型入口、验证/日志/渲染入口与真实性边界', 'experiments/BridgeFoundation01/README.md', '本阶段已正式归档 + 四课入口 + 五模型入口 + 证据入口 + STRUCTURE_VALIDATED', `archived=${README.includes('本阶段已正式归档')} courses=${README.includes('BRDG-04.md')} models=${README.includes('model_dump.json')}`, readmeArchiveOk);
const idx44 = INDEX.slice(INDEX.indexOf('## 44.'));
const indexArchiveOk = idx44.includes(STATUS) && idx44.includes('正式归档') && idx44.includes('experiments/BridgeFoundation01/README.md') && idx44.includes('experiments/BridgeFoundation01/STAGE23_REPORT.md');
add('A03', 'INDEX §44 登记 Stage 23 正式归档并提供阶段入口 README/STAGE23_REPORT 路径', '00_Overview/INDEX.md', `STATUS + experiments/BridgeFoundation01/README.md + STAGE23_REPORT.md`, `status=${idx44.includes(STATUS)} nav=${idx44.includes('experiments/BridgeFoundation01/STAGE23_REPORT.md')}`, indexArchiveOk);
const roadmapOk = ROADMAP.includes('Stage 23（BRDG-01～04') && ROADMAP.includes(STATUS) && ROADMAP.includes('Stage 24（BRDG-05～08') && ROADMAP.includes('Stage 25（BRDG-09～14') && ROADMAP.includes('待开展') && (ROADMAP.match(/^\| BRDG-\d\d \|/gm) || []).length === 14 && ROADMAP.includes('全部必修');
add('A04', 'ROADMAP 确认 Stage 23 正式归档、Stage 24/25 待开展、BRDG 14 模块全部必修且未压缩', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', 'Stage 23 archived + Stage 24/25 待开展 + 14 modules', `stage23=${ROADMAP.includes('Stage 23（BRDG-01～04')} stage24=${ROADMAP.includes('Stage 24（BRDG-05～08')} pending=${ROADMAP.includes('待开展')}`, roadmapOk);
const gapRows = {};
for (const line of GAPS.split(/\r?\n/)) {
  const m = line.match(/^\| (GAP-\d+) \|/);
  if (!m) continue;
  const parts = line.split('|').map(s => s.trim());
  gapRows[m[1]] = { status: parts[6] || '' };
}
const gapNew = Array.from({ length: 9 }, (_, i) => `GAP-${157 + i}`);
const gapBad = gapNew.filter(id => !gapRows[id] || gapRows[id].status !== 'OPEN');
const histBad = Array.from({ length: 34 }, (_, i) => `GAP-${123 + i}`).filter(id => !gapRows[id] || gapRows[id].status !== 'OPEN');
add('A05', 'GAPS 保留 GAP-157～165 与历史 GAP-123～156 全部 OPEN，未因归档关闭任何未完成缺口', '00_Overview/GAPS.md', 'GAP-157..165 OPEN + GAP-123..156 OPEN', `newBad=${gapBad.join(',') || 'none'} histBad=${histBad.join(',') || 'none'}`, gapBad.length === 0 && histBad.length === 0 && gapRows['GAP-165']?.status === 'OPEN');
const clTop = CHANGELOG.slice(0, 9000);
const changelogOk = clTop.includes('BRIDGE-STAGE23-FINAL-ARCHIVE-01') && clTop.includes(STATUS) && clTop.includes(AUDIT_SHA) && clTop.includes('Stage 24') && clTop.includes('Stage 25') && clTop.includes('STRUCTURE_VALIDATED');
add('A06', 'CHANGELOG 顶部记录 Stage 23 正式归档、审核 SHA、主要验证结果、真实性等级与后续阶段入口', '00_Overview/CHANGELOG.md', 'archive entry + audit SHA + truthfulness + Stage 24/25', `archive=${clTop.includes('BRIDGE-STAGE23-FINAL-ARCHIVE-01')} audit=${clTop.includes(AUDIT_SHA)}`, changelogOk);

// A07-A09 audit SHA vs archive SHA distinction (all docs contain audit SHA and archive commit SHA)
const extractArchive = text => {
  const m = text.match(/(?:本次归档提交 SHA|归档提交 SHA)[：:]\s*`?([0-9a-f]{40})`?/);
  return m ? m[1] : '';
};
const archiveShas = {
  report: extractArchive(REPORT),
  readme: extractArchive(README),
  index: extractArchive(idx44),
  roadmap: extractArchive(ROADMAP),
  changelog: extractArchive(CHANGELOG),
};
const allSha = Object.values(archiveShas);
const shaRecorded = allSha.every(s => /^[0-9a-f]{40}$/.test(s));
const shaSame = new Set(allSha).size === 1;
const archiveSha = allSha[0] || '';
const auditRecorded = [REPORT, README, idx44, ROADMAP, CHANGELOG].every(t => t.includes(AUDIT_SHA));
add('A07', '审核通过 SHA 在阶段报告/README/INDEX/ROADMAP/CHANGELOG 均明确记录为 2d8627e…', 'STAGE23_REPORT.md; README.md; 00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG}.md', AUDIT_SHA, `allDocsAudit=${auditRecorded}`, auditRecorded);
add('A08', '归档提交 SHA 已在报告/README/INDEX/ROADMAP/CHANGELOG 回填且一致为 40 位 SHA', 'STAGE23_REPORT.md; README.md; 00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG}.md', 'consistent 40-hex archive SHA', JSON.stringify(archiveShas), shaRecorded && shaSame && archiveSha !== '');
add('A09', '审核通过 SHA 与归档提交 SHA 明确区分（不相等，不互相冒充）', 'STAGE23_REPORT.md; 00_Overview/CHANGELOG.md', 'archiveSha != auditSha', `audit=${AUDIT_SHA.slice(0,7)} archive=${archiveSha.slice(0,7)} distinct=${archiveSha && archiveSha !== AUDIT_SHA}`, shaRecorded && archiveSha !== '' && archiveSha !== AUDIT_SHA);

// A10-A12 archive evidence existence
const requiredEvidence = [
  'experiments/BridgeFoundation01/STAGE23_REPORT.md',
  'experiments/BridgeFoundation01/README.md',
  'experiments/BridgeFoundation01/CONVENTIONS.md',
  'experiments/BridgeFoundation01/tests/README.md',
  'experiments/BridgeFoundation01/lessons/BRDG-01.md',
  'experiments/BridgeFoundation01/lessons/BRDG-02.md',
  'experiments/BridgeFoundation01/lessons/BRDG-03.md',
  'experiments/BridgeFoundation01/lessons/BRDG-04.md',
  'experiments/BridgeFoundation01/lessons/GLOSSARY.md',
  'experiments/BridgeFoundation01/knowledge/01_bridge_principles_and_composition.md',
  'experiments/BridgeFoundation01/knowledge/02_bridge_components_dictionary.md',
  'experiments/BridgeFoundation01/knowledge/03_classification_logic.md',
  'experiments/BridgeFoundation01/knowledge/04_layout_and_alignment_method.md',
  'experiments/BridgeFoundation01/knowledge/05_girder_bridge_modeling.md',
  'experiments/BridgeFoundation01/knowledge/06_arch_bridge_modeling.md',
  'experiments/BridgeFoundation01/knowledge/07_validation_and_truthfulness.md',
  'experiments/BridgeFoundation01/knowledge/08_parameters_sources_and_assumptions.md',
  'experiments/BridgeFoundation01/assets/model_dump.json',
  'experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend',
  'experiments/BridgeFoundation01/validation/model_structure_checks.json',
  'experiments/BridgeFoundation01/logs/model_checks.log',
  'experiments/BridgeFoundation01/validation/node_test_results.json',
  'experiments/BridgeFoundation01/logs/node_tests.log',
  'experiments/BridgeFoundation01/validation/negative_test_results.json',
  'experiments/BridgeFoundation01/logs/negative_tests.log',
  'experiments/BridgeFoundation01/validation/variant_test_results.json',
  'experiments/BridgeFoundation01/logs/variant_tests.log',
  'experiments/BridgeFoundation01/validation/hash_test_results.json',
  'experiments/BridgeFoundation01/logs/hash_tests.log',
  'experiments/BridgeFoundation01/validation/document_consistency_report.json',
  'experiments/BridgeFoundation01/logs/document_consistency.log',
  'experiments/BridgeFoundation01/validation/document_path_report.json',
  'experiments/BridgeFoundation01/logs/document_path_check.log',
  'experiments/BridgeFoundation01/validation/render_manifest.json',
  'experiments/BridgeFoundation01/logs/render_manifest.log',
  'experiments/BridgeFoundation01/validation/video_render_report.json',
  'experiments/BridgeFoundation01/validation/video_frame_object_evidence.json',
  'experiments/BridgeFoundation01/validation/blender_geometry_report.json',
  'experiments/BridgeFoundation01/validation/browser_qa_report.json',
  'experiments/BridgeFoundation01/validation/svg_parameter_report.json',
  'experiments/BridgeFoundation01/validation/scene_screenshots.json',
  'experiments/BridgeFoundation01/renders/BRIDGE01_bridge_foundation_lesson.mp4',
  'experiments/BridgeFoundation01/src/scenes/index.html',
  'experiments/BridgeFoundation01/src/scenes/compare.html',
];
const missingEvidence = requiredEvidence.filter(r => !existsNonEmpty(r));
add('A10', '归档证据索引中的阶段报告/四课/知识/模型/测试报告/日志/视频/场景入口文件全部真实存在且非空', 'experiments/BridgeFoundation01/**', `${requiredEvidence.length} evidence files exist`, `missing=${missingEvidence.join(',') || 'none'}`, missingEvidence.length === 0);
const drawings = fs.readdirSync(path.join(EXP, 'drawings')).filter(f => f.endsWith('.svg'));
const missingDrawings = ['S_plan.svg','S_elevation.svg','S_section.svg','C_plan.svg','C_elevation.svg','C_section.svg','H_plan.svg','H_elevation.svg','H_section.svg','A_plan.svg','A_elevation.svg','A_section.svg','P_plan.svg','P_elevation.svg','P_section.svg','type_beam.svg','type_arch.svg','type_rigid_frame.svg','type_cable_stayed.svg','type_suspension.svg','type_composite.svg'].filter(f => !drawings.includes(f));
add('A11', '21 张 SVG 图纸（五场景 15 张 + 六类桥型 6 张）全部存在', 'experiments/BridgeFoundation01/drawings/*.svg', '21 SVG files', `count=${drawings.length} missing=${missingDrawings.join(',') || 'none'}`, drawings.length === 21 && missingDrawings.length === 0);
const keyframes = fs.readdirSync(path.join(EXP, 'renders/keyframes')).filter(f => f.endsWith('.png'));
const views = fs.readdirSync(path.join(EXP, 'renders/views')).filter(f => f.endsWith('.png'));
const sampleFrames = fs.readdirSync(path.join(EXP, 'renders/video_frames')).filter(f => f.endsWith('.png') && f.startsWith('sample_'));
add('A12', '视频关键帧 13 张、浏览器视图 6 张、采样帧 18 张全部存在且数量匹配', 'experiments/BridgeFoundation01/renders/{keyframes,views,video_frames}', '13 keyframes + 6 views + 18 sample frames', `keyframes=${keyframes.length} views=${views.length} samples=${sampleFrames.length}`, keyframes.length === 13 && views.length === 6 && sampleFrames.length === 18);

// A13-A16 five model assets and zero-grade hash baseline unchanged
const dump = JSON.parse(read('experiments/BridgeFoundation01/assets/model_dump.json'));
const modelKeys = Object.keys(EXPECTED);
const sceneAssetOk = modelKeys.every(s => {
  const sc = dump.scenes && dump.scenes[s];
  return sc && sc.hash === EXPECTED[s].std && Array.isArray(sc.components) && sc.components.length === EXPECTED[s].comps && Array.isArray(sc.relations) && sc.relations.length > 0;
});
add('A13', '五个桥梁模型资产在 model_dump.json 中全部存在且 standard 构件/关系/哈希与基线一致', 'experiments/BridgeFoundation01/assets/model_dump.json', 'S/C/H/A/P scenes with baseline hashes & counts', modelKeys.map(s => `${s}:${dump.scenes?.[s]?.hash}/${dump.scenes?.[s]?.components?.length}`).join(' '), sceneAssetOk);
const M = require('../src/core/model.js');
let codeHashOk = true;
const hashActual = [];
for (const s of modelKeys) {
  const a = M.build(s, 'standard'), b = M.build(s, 'wide');
  if (a.hash !== EXPECTED[s].std || b.hash !== EXPECTED[s].wide) codeHashOk = false;
  hashActual.push(`${s}:${a.hash}/${b.hash}`);
}
add('A14', '零坡度模型哈希基线未被改变：当前核心模型构建 standard/wide 哈希与审核基线一致', 'experiments/BridgeFoundation01/src/core/model.js; assets/model_dump.json', 'S e89a586d/a4705e52; C 48530166/2e804027; H 306aaa89/4abcccbf; A b69145e7/2a91f500; P cefc40a3/405b7092', hashActual.join(' '), codeHashOk);
const blend = path.join(ROOT, 'experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend');
add('A15', 'Blender 桥梁资产文件存在且非空（262 对象资产沿用审核通过版本，未重渲）', 'experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend', 'blend exists nonempty', `${fs.existsSync(blend) ? fs.statSync(blend).size : 0} bytes`, existsNonEmpty('experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend'));
const videoPath = path.join(EXP, 'renders/BRIDGE01_bridge_foundation_lesson.mp4');
const videoReport = JSON.parse(read('experiments/BridgeFoundation01/validation/video_render_report.json'));
const videoOk = fs.existsSync(videoPath) && sha256(videoPath) === videoReport.sha256 && videoReport.ok === true && videoReport.passed === 10 && videoReport.total === 10;
add('A16', '12 秒视频文件存在且 SHA256 与审核通过的 video_render_report.json 一致', 'experiments/BridgeFoundation01/renders/BRIDGE01_bridge_foundation_lesson.mp4', `sha256=${videoReport.sha256} + 10/10 report`, `exists=${fs.existsSync(videoPath)} shaMatch=${fs.existsSync(videoPath) && sha256(videoPath) === videoReport.sha256}`, videoOk);

// A17-A20 technical validation reports & path/consistency reports
const mc = JSON.parse(read('experiments/BridgeFoundation01/validation/model_structure_checks.json'));
const nt = JSON.parse(read('experiments/BridgeFoundation01/validation/node_test_results.json'));
const ng = JSON.parse(read('experiments/BridgeFoundation01/validation/negative_test_results.json'));
const vr = JSON.parse(read('experiments/BridgeFoundation01/validation/variant_test_results.json'));
const hs = JSON.parse(read('experiments/BridgeFoundation01/validation/hash_test_results.json'));
const sv = JSON.parse(read('experiments/BridgeFoundation01/validation/svg_parameter_report.json'));
const reportsOk = mc.totals.passed === 266 && mc.totals.failed === 0 && mc.totals.not_applicable === 214 && nt.totals.passed === 66 && nt.totals.tests === 66 && ng.totals.passed === 27 && ng.totals.tests === 27 && vr.totals.passed === 73 && vr.totals.tests === 73 && hs.totals.passed === 39 && hs.totals.tests === 39 && sv.totals.passed === 78 && sv.totals.tests === 78;
add('A17', '主要技术验证报告真实结果沿用审核通过版本（本轮未重跑，历史技术证据）：模型 266/0/214、Node 66/66、负向 27/27、变体 73/73、哈希 39/39、SVG 78/78', 'experiments/BridgeFoundation01/validation/{model_structure_checks,node_test_results,negative_test_results,variant_test_results,hash_test_results,svg_parameter_report}.json', '266/0/214 + 66/66 + 27/27 + 73/73 + 39/39 + 78/78', `model=${mc.totals.passed}/${mc.totals.failed}/${mc.totals.not_applicable} node=${nt.totals.passed}/${nt.totals.tests} neg=${ng.totals.passed}/${ng.totals.tests} var=${vr.totals.passed}/${vr.totals.tests} hash=${hs.totals.passed}/${hs.totals.tests} svg=${sv.totals.passed}/${sv.totals.tests}`, reportsOk);
const dpPathFull = path.join(EXP, 'validation', 'document_path_report.json');
const rmPathFull = path.join(EXP, 'validation', 'render_manifest.json');
const dpExists = fs.existsSync(dpPathFull) && fs.statSync(dpPathFull).isFile();
const rmExists = fs.existsSync(rmPathFull) && fs.statSync(rmPathFull).isFile();
const dp = dpExists ? JSON.parse(fs.readFileSync(dpPathFull, 'utf8')) : {};
const rm = rmExists ? JSON.parse(fs.readFileSync(rmPathFull, 'utf8')) : {};
const dpSha = dpExists ? sha256(dpPathFull) : '';
const rmSha = rmExists ? sha256(rmPathFull) : '';
const logHeaderCount = (logPath) => {
  if (!fs.existsSync(logPath)) return { exists: false, count: 0, first: '' };
  const lines = fs.readFileSync(logPath, 'utf8').split(/\r?\n/);
  const headers = lines.filter(l => /^\[[^\]]+\] run=\S+ /.test(l));
  return { exists: true, count: headers.length, first: lines[0] || '' };
};
const checkLogFor = (logPath, report, marker) => {
  const info = logHeaderCount(logPath);
  const ok = info.exists && info.count === 1 && RUN_ID !== '' && info.first.startsWith(`[${report.generated_at}] run=${RUN_ID} `) && info.first.includes(marker);
  return { ...info, ok };
};
const dpLog = checkLogFor(path.join(EXP, 'logs', 'document_path_check.log'), dp, 'DOCUMENT PATH CHECK');
const rmLog = checkLogFor(path.join(EXP, 'logs', 'render_manifest.log'), rm, 'render manifest:');
const dpOk = dpExists && dp.ok === true && dp.totals?.failed === 0 && dp.totals?.passed === dp.totals?.references_checked && dp.self_tests && dp.self_tests.passed === dp.self_tests.total && dp.self_tests.failed === 0 && RUN_ID !== '' && dp.run_id === RUN_ID && dpLog.ok;
add('A18', '最终 Markdown 本地路径检查报告存在且无 FAIL、检查器自检全部通过，且日志为同一 run_id 本轮唯一记录（无旧日志混入）', 'experiments/BridgeFoundation01/validation/document_path_report.json; logs/document_path_check.log', 'exists + FAIL=0 + self PASS=total + fresh single-run log', `exists=${dpExists} files=${dp.markdown_files_scanned} total=${dp.totals?.references_checked} PASS=${dp.totals?.passed} FAIL=${dp.totals?.failed} self=${dp.self_tests?.passed}/${dp.self_tests?.total} runMatch=${RUN_ID !== '' && dp.run_id === RUN_ID} logFresh=${dpLog.ok}`, dpOk);
const dc = JSON.parse(read('experiments/BridgeFoundation01/validation/document_consistency_report.json'));
const dcOk = dc.ok === true && dc.totals.tests === 26 && dc.totals.passed === 26 && dc.totals.failed === 0;
add('A19', '归档前文档一致性报告保留为历史证据（26/26 PASS，未改写验证逻辑；本轮未重跑）', 'experiments/BridgeFoundation01/validation/document_consistency_report.json', '26/26 PASS historical', `${dc.totals?.passed}/${dc.totals?.tests}`, dcOk);
const rmEntries = Array.isArray(rm.entries) ? rm.entries : [];
const rmEntryPaths = rmEntries.map(e => e.path);
const rmUnique = new Set(rmEntryPaths).size === rmEntries.length;
const rmAllExist = rmEntries.length > 0 && rmEntries.every(e => fs.existsSync(path.join(EXP, e.path)) && fs.statSync(path.join(EXP, e.path)).isFile());
const rmAllHashMatch = rmEntries.length > 0 && rmEntries.every(e => {
  const full = path.join(EXP, e.path);
  return fs.existsSync(full) && sha256(full) === e.sha256 && fs.statSync(full).size === e.bytes;
});
const rmDpEntry = rmEntries.find(e => e.path === 'validation/document_path_report.json');
const rmInput = rm.inputs?.document_path_report;
const rmSelfPaths = ['validation/render_manifest.json', 'validation/archive_consistency_report.json', 'logs/archive_consistency.log'];
const rmSelfExcluded = Array.isArray(rm.excluded_self_evidence) && rmSelfPaths.every(p => rm.excluded_self_evidence.includes(p)) && Array.isArray(rm.binding_policy?.excluded_self_evidence);
const rmSelfNotBound = rmSelfPaths.every(p => !rmEntryPaths.includes(p)) && Array.isArray(rm.binding_policy?.excluded_self_evidence) && rm.binding_policy.excluded_self_evidence.every(x => !rmEntryPaths.includes(x.path));
const rmInputOk = !!rmInput && rmInput.path === 'experiments/BridgeFoundation01/validation/document_path_report.json' && rmInput.generated_at === dp.generated_at && rmInput.run_id === RUN_ID && rmInput.sha256 === dpSha && !!rmDpEntry && rmDpEntry.sha256 === dpSha && dpExists && rmDpEntry.bytes === fs.statSync(dpPathFull).size;
const rmOk = rmExists && rm.allOk === true && rm.totals?.failed === 0 && rm.totals?.passed === rm.totals?.checks && rm.totals?.files === rmEntries.length && rmUnique && rmAllExist && rmAllHashMatch && rm.run_id === RUN_ID && rmLog.ok && rmSelfExcluded && rmSelfNotBound && rmInputOk;
add('A20', '渲染清单 allOk=true、无失败，文件数与 entries 实际数量一致且全部存在/无重复/SHA256 匹配；排除归档自引用证据并绑定本轮最终文档路径报告', 'experiments/BridgeFoundation01/validation/render_manifest.json; logs/render_manifest.log', 'allOk=true + files=entries + all exists/unique/rehash + final document_path_report input + self evidence excluded', `exists=${rmExists} files=${rm.totals?.files} entries=${rmEntries.length} checks=${rm.totals?.passed}/${rm.totals?.checks} unique=${rmUnique} existsAll=${rmAllExist} rehashAll=${rmAllHashMatch} inputOk=${rmInputOk} selfExcluded=${rmSelfExcluded && rmSelfNotBound} runMatch=${RUN_ID !== '' && rm.run_id === RUN_ID} logFresh=${rmLog.ok}`, rmOk);
const dpTime = Date.parse(dp.generated_at || '');
const rmTime = Date.parse(rm.generated_at || '');
const arTime = Date.parse(GENERATED_AT);
const timeOrderOk = Number.isFinite(dpTime) && Number.isFinite(rmTime) && Number.isFinite(arTime) && dpTime < rmTime && rmTime < arTime;
const runIdOk = RUN_ID !== '' && dp.run_id === RUN_ID && rm.run_id === RUN_ID;
const lineage = {
  document_path_report: { path: 'experiments/BridgeFoundation01/validation/document_path_report.json', generated_at: dp.generated_at ?? null, run_id: dp.run_id ?? null, sha256: dpSha },
  render_manifest: { path: 'experiments/BridgeFoundation01/validation/render_manifest.json', generated_at: rm.generated_at ?? null, run_id: rm.run_id ?? null, sha256: rmSha },
  archive_consistency_report: { path: 'experiments/BridgeFoundation01/validation/archive_consistency_report.json', generated_at: GENERATED_AT, run_id: RUN_ID || null },
};
const evidenceClassification = {
  newly_generated_this_run: [
    'experiments/BridgeFoundation01/validation/document_path_report.json',
    'experiments/BridgeFoundation01/validation/render_manifest.json',
    'experiments/BridgeFoundation01/validation/archive_consistency_report.json',
  ],
  reused_from_audit: [
    'experiments/BridgeFoundation01/validation/model_structure_checks.json',
    'experiments/BridgeFoundation01/validation/node_test_results.json',
    'experiments/BridgeFoundation01/validation/negative_test_results.json',
    'experiments/BridgeFoundation01/validation/variant_test_results.json',
    'experiments/BridgeFoundation01/validation/hash_test_results.json',
    'experiments/BridgeFoundation01/validation/svg_parameter_report.json',
    'experiments/BridgeFoundation01/validation/blender_geometry_report.json',
    'experiments/BridgeFoundation01/validation/browser_qa_report.json',
    'experiments/BridgeFoundation01/validation/video_render_report.json',
    'experiments/BridgeFoundation01/validation/video_frame_object_evidence.json',
    'experiments/BridgeFoundation01/validation/scene_screenshots.json',
    'experiments/BridgeFoundation01/validation/document_consistency_report.json',
  ],
  self_referential_excluded_from_manifest: rmSelfPaths,
  historical_technical_results_rerun: false,
  historical_note: 'A17/A19 等技术审核结果沿用审核通过 SHA 2d8627e6811d767c7e34b79c6b4943497395980a 的历史验证证据，本轮未重跑模型、技术测试、Blender、浏览器或视频渲染；本轮只重新生成文档路径报告、渲染清单与归档一致性报告。',
};
const classificationOk = evidenceClassification.newly_generated_this_run.length === 3 && evidenceClassification.reused_from_audit.length === 12 && rmSelfPaths.every(p => evidenceClassification.self_referential_excluded_from_manifest.includes(p)) && evidenceClassification.historical_technical_results_rerun === false;

// A21-A22 protected core/model files unchanged since audit SHA
const gitDiff = (paths) => {
  try { return execFileSync('git', ['diff', '--name-only', AUDIT_SHA, '--', ...paths], { cwd: ROOT, encoding: 'utf8' }).trim(); }
  catch (e) { return 'git_error:' + e.message; }
};
const protectedDirs = [
  'experiments/BridgeFoundation01/src',
  'experiments/BridgeFoundation01/config',
  'experiments/BridgeFoundation01/assets',
  'experiments/BridgeFoundation01/drawings',
  'experiments/BridgeFoundation01/renders',
  'experiments/BridgeFoundation01/lessons',
  'experiments/BridgeFoundation01/knowledge',
];
const protectedValidation = [
  'experiments/BridgeFoundation01/validation/model_structure_checks.json',
  'experiments/BridgeFoundation01/validation/node_test_results.json',
  'experiments/BridgeFoundation01/validation/negative_test_results.json',
  'experiments/BridgeFoundation01/validation/variant_test_results.json',
  'experiments/BridgeFoundation01/validation/hash_test_results.json',
  'experiments/BridgeFoundation01/validation/svg_parameter_report.json',
  'experiments/BridgeFoundation01/validation/blender_geometry_report.json',
  'experiments/BridgeFoundation01/validation/browser_qa_report.json',
  'experiments/BridgeFoundation01/validation/video_render_report.json',
  'experiments/BridgeFoundation01/validation/video_frame_object_evidence.json',
  'experiments/BridgeFoundation01/validation/scene_screenshots.json',
  'experiments/BridgeFoundation01/validation/document_consistency_report.json',
];
const dirtyCore = gitDiff(protectedDirs.concat(protectedValidation));
add('A21', '自审核通过 SHA 以来核心模型/算法/参数/既有验证逻辑与模型/图纸/视频/资产零修改', 'git diff ' + AUDIT_SHA, 'protected paths diff empty', dirtyCore || 'empty', dirtyCore === '');
const mainNow = execFileSync('git', ['rev-parse', 'main'], { cwd: ROOT, encoding: 'utf8' }).trim();
const originMainNow = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: ROOT, encoding: 'utf8' }).trim();
add('A22', 'main 与 origin/main 保持基线 SHA 未修改（分支保护）', 'git rev-parse main; git rev-parse origin/main', MAIN_SHA, `main=${mainNow} origin/main=${originMainNow}`, mainNow === MAIN_SHA && originMainNow === MAIN_SHA);
const upstreamOk = ROADMAP.includes(UPSTREAM_BASELINE) && REPORT.includes(UPSTREAM_BASELINE) && INDEX.includes(UPSTREAM_BASELINE) && CHANGELOG.includes(UPSTREAM_BASELINE);
add('A23', '上游建筑基础归档基线 caec301e… 记录保留，ARCH-01～19 归档状态未改（仅文档引用同步）', '00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG}.md', UPSTREAM_BASELINE, `upstreamRecorded=${upstreamOk}`, upstreamOk);
const reportEvidenceOk = ['逐项证据索引', '通过独立技术审核', '本次归档提交 SHA', '未解决 GAP', '真实性边界'].every(k => REPORT.includes(k));
const lineageOk = !!dp && !!rm && lineage.document_path_report.sha256 === dpSha && lineage.render_manifest.sha256 === rmSha && lineage.document_path_report.generated_at === dp.generated_at && lineage.render_manifest.generated_at === rm.generated_at;
const metadataOk = reportEvidenceOk && lineageOk && timeOrderOk && runIdOk && classificationOk && rmOk && dpOk;
add('A24', 'STAGE23_REPORT 归档章节字段完整，且归档报告明确记录前序最终产物 lineage SHA256、严格时间顺序、同轮 run_id 与证据分类（本轮新生成/历史沿用/自引用排除）', 'experiments/BridgeFoundation01/STAGE23_REPORT.md; validation/archive_consistency_report.json', 'audit conclusion/date + evidence index + GAP + truthfulness + lineage/time/run_id/classification', `fields=${reportEvidenceOk} lineage=${lineageOk} timeOrder=${timeOrderOk} runId=${runIdOk} classification=${classificationOk} manifestOk=${rmOk} pathOk=${dpOk}`, metadataOk);

const passed = checks.filter(c => c.status === 'PASS').length;
const failed = checks.length - passed;
const report = {
  generated_by: 'tests/check_stage23_archive.mjs',
  generated_at: GENERATED_AT,
  run_id: RUN_ID || null,
  archive_verification_task: 'BRIDGE-STAGE23-ARCHIVE-EVIDENCE-FIX-01',
  step: 3,
  task: 'BRIDGE-STAGE23-FINAL-ARCHIVE-01',
  stage: 23,
  courses: 'BRDG-01～04',
  branch: 'learning/bridge-foundation-01',
  status: STATUS,
  audit_sha: AUDIT_SHA,
  archive_commit_sha: archiveSha,
  upstream_architecture_archive_baseline: UPSTREAM_BASELINE,
  main_sha: MAIN_SHA,
  archive_date: ARCHIVE_DATE,
  verification_flow: [
    { step: 1, artifact: 'experiments/BridgeFoundation01/validation/document_path_report.json', generated_at: dp.generated_at ?? null, run_id: dp.run_id ?? null, sha256: dpSha },
    { step: 2, artifact: 'experiments/BridgeFoundation01/validation/render_manifest.json', generated_at: rm.generated_at ?? null, run_id: rm.run_id ?? null, sha256: rmSha },
    { step: 3, artifact: 'experiments/BridgeFoundation01/validation/archive_consistency_report.json', generated_at: GENERATED_AT, run_id: RUN_ID || null, note: '本报告由步骤 3 生成，属归档自引用证据，不纳入渲染清单绑定范围' },
  ],
  lineage,
  render_manifest_files: rm.totals?.files ?? null,
  render_manifest_checks: { allOk: rm.allOk ?? false, passed: rm.totals?.passed ?? null, checks: rm.totals?.checks ?? null, files: rm.totals?.files ?? null, entries: rmEntries.length },
  document_path_totals: dp.totals ?? null,
  document_path_self_tests: dp.self_tests ? { passed: dp.self_tests.passed, total: dp.self_tests.total, failed: dp.self_tests.failed } : null,
  evidence_classification: evidenceClassification,
  totals: { tests: checks.length, passed, failed, not_applicable: 0 },
  ok: failed === 0,
  checks,
};
if (!NO_WRITE) {
  fs.writeFileSync(path.join(EXP, 'validation', 'archive_consistency_report.json'), JSON.stringify(report, null, 2) + '\n');
  const lines = [`[${report.generated_at}] run=${RUN_ID || 'UNSET'} BRIDGE-STAGE23-FINAL-ARCHIVE-01 archive consistency: ${passed}/${checks.length} PASS (failed=${failed}) audit=${AUDIT_SHA} archive=${archiveSha}`];
  for (const c of checks) lines.push(`[${c.status}] ${c.id} ${c.desc} | file=${c.file} | expected=${c.expected} | actual=${c.actual}`);
  const archiveLogText = lines.join('\n') + '\n';
  const archiveLogFile = path.join(EXP, 'logs', 'archive_consistency.log');
  if (process.env.STAGE23_ARCHIVE_FRESH_LOG === '1') fs.writeFileSync(archiveLogFile, archiveLogText);
  else fs.appendFileSync(archiveLogFile, archiveLogText);
}
console.log(`Archive consistency: ${passed}/${checks.length} PASS (failed=${failed}) audit=${AUDIT_SHA.slice(0,7)} archive=${archiveSha.slice(0,7)} run=${RUN_ID || 'UNSET'}`);
for (const c of checks.filter(c => c.status === 'FAIL')) console.log(`FAIL ${c.id} ${c.desc} :: expected=${c.expected} actual=${c.actual}`);
process.exit(report.ok ? 0 : 1);
