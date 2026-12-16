// Stage 26 正式归档独立一致性审计（不改写归档前 test_documents/DOC-09 口径）。
// 验证：归档状态与审核 HEAD/归档提交 SHA 记录、77/77 历史真实结果、证据完整性、
// GAP/真实性状态、技术资产零修改、main 与 Stage 23～25 保护。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const NO_WRITE = process.argv.includes('--no-write');
const BRANCH = 'learning/terrain-foundation-01';
const STATUS = '独立审核通过，正式归档完成';
const AUDIT_SHA = '17690398420a00721b3f0e62bac685661df5aab6';
const MAIN_SHA = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const ARCHIVE_DATE = '2026-12-17';
const rel = p => path.relative(ROOT, p).replace(/\\/g, '/');
const read = r => fs.readFileSync(path.join(ROOT, r), 'utf8');
const existsNonEmpty = r => { const p = path.join(ROOT, r); return fs.existsSync(p) && fs.statSync(p).isFile() && fs.statSync(p).size > 0; };
const sha256 = r => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, r))).digest('hex');
const git = args => { try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'git_error:' + e.message; } };
const checks = [];
const add = (id, desc, expected, actual, pass) => checks.push({ id, desc, expected, actual, pass: !!pass, status: pass ? 'PASS' : 'FAIL' });

const docs = {
  rootReadme: 'README.md',
  index: '00_Overview/INDEX.md',
  changelog: '00_Overview/CHANGELOG.md',
  roadmap: '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md',
  rootGaps: '00_Overview/GAPS.md',
  expReadme: 'experiments/TerrainFoundation01/README.md',
  totalIndex: 'experiments/TerrainFoundation01/TERRAIN_TOTAL_INDEX.md',
  report: 'experiments/TerrainFoundation01/reports/STAGE26_REPORT.md',
  expGaps: 'experiments/TerrainFoundation01/GAPS/STAGE26_GAPS.md',
};
const text = Object.fromEntries(Object.entries(docs).map(([k, p]) => [k, read(p)]));

// A-01 归档状态同步
const statusDocs = ['rootReadme', 'index', 'changelog', 'roadmap', 'expReadme', 'totalIndex', 'report'];
const statusMissing = statusDocs.filter(k => !text[k].includes(STATUS));
add('A-01', '归档状态“独立审核通过，正式归档完成”同步至根 README/INDEX/CHANGELOG/路线图与阶段 README/总索引/报告', STATUS, `missing=${statusMissing.join(',') || 'none'}`, statusMissing.length === 0);

// A-02 最终审核 HEAD 记录
const auditDocs = ['rootReadme', 'index', 'changelog', 'roadmap', 'expReadme', 'totalIndex', 'report'];
const auditMissing = auditDocs.filter(k => !text[k].includes(AUDIT_SHA));
add('A-02', '完整保留最终审核 HEAD 1769039… 于归档文档', AUDIT_SHA, `missing=${auditMissing.join(',') || 'none'}`, auditMissing.length === 0);

// A-03 归档提交 SHA 一致且为 40 位，不是审核 HEAD，占位符已回填
const archiveDocs = ['rootReadme', 'index', 'changelog', 'roadmap', 'expReadme', 'totalIndex', 'report', 'rootGaps'];
const extractArchive = t => { const m = t.match(/本次归档提交 SHA[：:]?\s*`?([0-9a-f]{40})`?/); return m ? m[1] : ''; };
const stage26DocText = k => {
  const t = text[k];
  const markers = {
    roadmap: '## Stage 26 地形基础归档记录',
    rootGaps: '**Stage 26 正式归档记录',
    index: '## 46. 第二十六阶段',
  };
  if (!markers[k]) return t;
  const i = t.indexOf(markers[k]);
  return i >= 0 ? t.slice(i) : t;
};
const shas = Object.fromEntries(archiveDocs.map(k => [k, extractArchive(stage26DocText(k))]));
const uniq = new Set(Object.values(shas).filter(Boolean));
const noPlaceholder = archiveDocs.every(k => !text[k].includes('__ARCHIVE_COMMIT_SHA__'));
const shaOk = Object.values(shas).every(s => /^[0-9a-f]{40}$/.test(s)) && uniq.size === 1 && [...uniq][0] !== AUDIT_SHA && noPlaceholder;
add('A-03', '本次归档提交 SHA 在归档文档中一致回填为 40 位 SHA，且与最终审核 HEAD 明确区分、无占位符残留', 'consistent 40-hex archive SHA != audit SHA; no __ARCHIVE_COMMIT_SHA__', JSON.stringify({ shas: Object.fromEntries(Object.entries(shas).map(([k, v]) => [k, v.slice(0, 12)])), uniq: uniq.size, placeholder: !noPlaceholder }), shaOk);

// A-04 77/77 真实结果与文档记录
const summary = JSON.parse(read('experiments/TerrainFoundation01/validation/stage26_test_summary.json'));
const sumOk = summary.totals?.suites === 6 && summary.totals?.suites_ok === 6 && summary.totals?.checks === 77 && summary.totals?.passed === 77 && summary.totals?.failed === 0;
const docs77 = ['rootReadme', 'index', 'changelog', 'roadmap', 'expReadme', 'totalIndex', 'report'];
const missing77 = docs77.filter(k => !text[k].includes('77/77'));
add('A-04', '记录最终审核收尾真实 6/6 套件 77/77 PASS/0 FAIL 并保留机器可读汇总', 'stage26_test_summary 6/6 suites 77/77 checks 0 failed; docs mention 77/77', `totals=${JSON.stringify(summary.totals)} all_ok=${summary.all_ok} missingDocs=${missing77.join(',') || 'none'}`, sumOk && summary.all_ok === true && missing77.length === 0);

// A-05 全部测试报告保留且结果一致
const tj = n => JSON.parse(read(`experiments/TerrainFoundation01/validation/${n}`));
const t1 = tj('terrain01_tests.json'), t2 = tj('terrain02_tests.json'), t3 = tj('terrain03_tests.json');
const gen = tj('generic_regression.json'), qa = tj('browser_qa_report.json'), dcr = tj('document_check_report.json');
const repOk = (r, total, passed) => r.ok === true && r.total === total && r.passed === passed && r.failed === 0;
const reportsOk = repOk(t1, 18, 18) && repOk(t2, 10, 10) && repOk(t3, 14, 14) && repOk(gen, 12, 12) && repOk(qa, 12, 12) && repOk(dcr, 11, 11);
add('A-05', '保留全量测试报告：TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 12/12、Three.js 12/12、文档 11/11', 'all reports ok=true and counts 18/10/14/12/12/11 with failed=0', `t1=${t1.passed}/${t1.total} t2=${t2.passed}/${t2.total} t3=${t3.passed}/${t3.total} gen=${gen.passed}/${gen.total} qa=${qa.passed}/${qa.total} doc=${dcr.passed}/${dcr.total}`, reportsOk);

// A-06 DOC-11 保留
const doc11 = dcr.checks?.find(c => c.id === 'DOC-11');
const testDocsSrc = read('experiments/TerrainFoundation01/tests/test_documents.mjs');
add('A-06', 'TERR-03 性能数字一致性检查 DOC-11 保留且通过', 'test_documents.mjs contains DOC-11; document_check_report 11/11 with DOC-11 pass', `doc11=${doc11?.pass === true} total=${dcr.passed}/${dcr.total} sourceHasDOC11=${testDocsSrc.includes('DOC-11')}`, dcr.total === 11 && dcr.passed === 11 && doc11?.pass === true && testDocsSrc.includes('DOC-11'));

// A-07 调查原始证据与修正前后 Blender 报告
const originalPath = 'experiments/TerrainFoundation01/validation/karst_original_blender_geometry_report.json';
const currentPath = 'experiments/TerrainFoundation01/validation/blender_geometry_report.json';
const karstPath = 'experiments/TerrainFoundation01/validation/karst_normal_anomaly_report.json';
const original = JSON.parse(read(originalPath)), current = JSON.parse(read(currentPath)), karst = JSON.parse(read(karstPath));
const origKarst = original.objects?.find(o => o.object === 'TERR02_karst_peak_forest');
const curKarst = current.objects?.find(o => o.object === 'TERR02_karst_peak_forest');
const originalSha = sha256(originalPath);
const evidenceOk = existsNonEmpty(originalPath) && existsNonEmpty(currentPath) && existsNonEmpty(karstPath)
  && existsNonEmpty('experiments/TerrainFoundation01/reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md')
  && originalSha === '6e9a530c085d7d307c0158994ecf59ac1f36ae2583f7badceea6df17a31f81f5'
  && original.winding_negative_total === 3 && origKarst?.winding_negative_polygons === 3 && origKarst?.winding_asset_normal_dot_min === -0.1078
  && current.ok === true && current.totals?.objects_ok === 16 && current.winding_negative_total === 3 && curKarst?.winding_negative_polygon_indices?.join(',') === '361,1135,1686'
  && current.winding_negative_kind === 'analytic_vertex_normal_mismatch_not_winding_order'
  && karst.summary?.anomaly_count === 3 && karst.summary?.is_actual_winding_error === false && karst.summary?.topology_changed === false;
add('A-07', '保留三个陡峰三角形原始调查与修正前/后 Blender 几何报告（快照 SHA 与内容可核）', 'original snapshot sha 6e9a530c…, 3 anomalies; current 16/16 ok, winding_total=3, kind=analytic_vertex_normal_mismatch_not_winding_order', `origSha=${originalSha.slice(0, 12)} origNeg=${original.winding_negative_total} origDot=${origKarst?.winding_asset_normal_dot_min} curOk=${current.ok} curObjects=${current.totals?.objects_ok} curNeg=${current.winding_negative_total} curKind=${current.winding_negative_kind}`, evidenceOk);

// A-08 mesh_metrics 保留且与资产/Blender 报告一致
const mm = JSON.parse(read('experiments/TerrainFoundation01/validation/mesh_metrics.json'));
const blendSha = sha256('experiments/TerrainFoundation01/assets/TERRAIN01_stage26_library.blend');
const assetSha = sha256('experiments/TerrainFoundation01/assets/terrain_meshes.json');
const mmOk = Object.keys(mm.timings || {}).length === 18 && mm.assets?.sha256 === assetSha && mm.assets?.bytes === 1243897 && current.blend_sha256 === blendSha && current.source_asset_sha256 === assetSha;
add('A-08', '保留最新 mesh_metrics.json（18 项 timings）且资产/Blender 报告 SHA 一致', 'timings=18; terrain_meshes SHA=df651134…; blend SHA=9311e192… matches report', `timings=${Object.keys(mm.timings || {}).length} assetSha=${assetSha.slice(0, 12)} blendSha=${blendSha.slice(0, 12)} reportAsset=${current.source_asset_sha256?.slice(0, 12)} reportBlend=${current.blend_sha256?.slice(0, 12)}`, mmOk);

// A-09 GAP-182～190 与历史 GAP 保持 OPEN
const parseGaps = t => { const m = {}; for (const line of t.split(/\r?\n/)) { const x = line.match(/^\|\s*(GAP-\d+)\s*\|/); if (!x) continue; const cells = line.split('|').map(s => s.trim()); m[x[1]] = cells[6] || ''; } return m; };
const rootGaps = parseGaps(text.rootGaps), expGaps = parseGaps(text.expGaps);
const newGaps = Array.from({ length: 9 }, (_, i) => `GAP-${182 + i}`);
const histGaps = ['GAP-163', 'GAP-177', 'GAP-181'];
const gapBad = [...newGaps.filter(id => rootGaps[id] !== 'OPEN' || expGaps[id] !== 'OPEN'), ...histGaps.filter(id => rootGaps[id] !== 'OPEN')];
add('A-09', 'GAP-182～190 全部保持 OPEN，历史 GAP-163/177/181 保持 OPEN', 'GAP-182..190 OPEN in root & STAGE26_GAPS; GAP-163/177/181 OPEN in root', `new=${newGaps.map(id => `${id}:${rootGaps[id]}/${expGaps[id]}`).join(' ')} hist=${histGaps.map(id => `${id}:${rootGaps[id]}`).join(' ')}`, gapBad.length === 0);

// A-10 真实性等级保持 GEOMETRY_VALIDATED
const truthDocs = ['rootReadme', 'index', 'changelog', 'roadmap', 'expReadme', 'totalIndex', 'report', 'expGaps'];
const truthMissing = truthDocs.filter(k => !text[k].includes('GEOMETRY_VALIDATED'));
const falseUpgrade = truthDocs.filter(k => /真实性等级(?:上限)?[：:]\s*\*\*?(?:PHYSICS_VALIDATED|ENGINEERING_VALIDATED)/.test(text[k]));
add('A-10', '真实性等级保持 GEOMETRY_VALIDATED，未标记为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED', 'all archive docs GEOMETRY_VALIDATED; no affirmative upgrade status', `missing=${truthMissing.join(',') || 'none'} falseUpgrade=${falseUpgrade.join(',') || 'none'}`, truthMissing.length === 0 && falseUpgrade.length === 0);

// A-11 归档不修改技术源码/知识/资产/测试与技术报告（相对最终审核 HEAD）
const protectedPaths = [
  'experiments/TerrainFoundation01/src',
  'experiments/TerrainFoundation01/config',
  'experiments/TerrainFoundation01/assets',
  'experiments/TerrainFoundation01/data',
  'experiments/TerrainFoundation01/drawings',
  'experiments/TerrainFoundation01/renders',
  'experiments/TerrainFoundation01/knowledge',
  'experiments/TerrainFoundation01/scripts',
  'experiments/TerrainFoundation01/tests/test_terrain01.mjs',
  'experiments/TerrainFoundation01/tests/test_terrain02.mjs',
  'experiments/TerrainFoundation01/tests/test_terrain03.mjs',
  'experiments/TerrainFoundation01/tests/test_generic_regression.mjs',
  'experiments/TerrainFoundation01/tests/test_browser_qa.mjs',
  'experiments/TerrainFoundation01/tests/test_documents.mjs',
  'experiments/TerrainFoundation01/tests/run_all.mjs',
  'experiments/TerrainFoundation01/validation/mesh_metrics.json',
  'experiments/TerrainFoundation01/validation/blender_geometry_report.json',
  'experiments/TerrainFoundation01/validation/karst_normal_anomaly_report.json',
  'experiments/TerrainFoundation01/validation/karst_original_blender_geometry_report.json',
  'experiments/TerrainFoundation01/validation/browser_qa_report.json',
  'experiments/TerrainFoundation01/validation/stage26_test_summary.json',
  'experiments/TerrainFoundation01/validation/document_check_report.json',
  'experiments/TerrainFoundation01/validation/terrain01_tests.json',
  'experiments/TerrainFoundation01/validation/terrain02_tests.json',
  'experiments/TerrainFoundation01/validation/terrain03_tests.json',
  'experiments/TerrainFoundation01/validation/generic_regression.json',
  'experiments/TerrainFoundation01/reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md',
];
const dirtyProtected = git(['diff', '--name-only', AUDIT_SHA, '--', ...protectedPaths]);
add('A-11', '归档相对最终审核 HEAD 未修改技术源码/参数/资产/知识/渲染/测试源码与技术验证报告', 'git diff protected paths empty', dirtyProtected || 'empty', dirtyProtected === '');

// A-12 Stage 23～25 已归档成果未覆盖
const dirtyPrior = git(['diff', '--name-only', AUDIT_SHA, '--', 'experiments/BridgeFoundation01', 'experiments/ArchitectureFoundation01', 'experiments/ArchitectureFoundation02', 'experiments/ArchitectureFoundation03', 'experiments/ArchitectureFoundation04', 'experiments/ArchitectureFoundation05', 'experiments/ArchitectureFoundation06', 'experiments/ArchitectureFoundation07']);
add('A-12', 'Stage 23～25 及既有建筑/桥梁归档目录相对最终审核 HEAD 零修改', 'git diff prior archive dirs empty', dirtyPrior || 'empty', dirtyPrior === '');

// A-13 分支与 main 保护
const branch = git(['branch', '--show-current']);
const mainNow = git(['rev-parse', 'main']);
const originMainNow = git(['rev-parse', 'origin/main']);
add('A-13', '仅在现有 learning/terrain-foundation-01 分支操作，main 与 origin/main 保持 2e090561… 未修改', `${BRANCH}; main=${MAIN_SHA}; origin/main=${MAIN_SHA}`, `branch=${branch} main=${mainNow} origin/main=${originMainNow}`, branch === BRANCH && mainNow === MAIN_SHA && originMainNow === MAIN_SHA);

// A-14 归档文档/脚本存在且归档日期一致
const archiveDocsExist = [docs.expReadme, docs.totalIndex, docs.report, 'experiments/TerrainFoundation01/tests/check_stage26_archive.mjs', 'experiments/TerrainFoundation01/GAPS/STAGE26_GAPS.md'].every(existsNonEmpty);
const dateDocs = ['expReadme', 'totalIndex', 'report', 'changelog', 'index', 'roadmap'];
const dateOk = dateDocs.every(k => text[k].includes(ARCHIVE_DATE));
add('A-14', '归档日期 2026-12-17 与归档入口文件齐全', 'archive date in docs; README/TOTAL_INDEX/REPORT/GAPS/archive script exist', `exists=${archiveDocsExist} date=${dateOk}`, archiveDocsExist && dateOk);

// A-15 归档前后状态对照明确且历史记录未删除
const historyOk = text.report.includes('开发完成，等待独立审核') && text.report.includes('独立审核通过，正式归档完成') && text.expGaps.includes('GAP-182～190 全部保持 OPEN') && text.rootGaps.includes('GAP-182～190 全部保持 OPEN');
add('A-15', '保留归档前状态历史与归档后状态对照，未删除历史问题记录', 'report contains before & after status; GAPS retain GAP-182..190 OPEN', `reportBeforeAfter=${text.report.includes('开发完成，等待独立审核') && text.report.includes(STATUS)} gaps=${text.expGaps.includes('GAP-182～190 全部保持 OPEN') && text.rootGaps.includes('GAP-182～190 全部保持 OPEN')}`, historyOk);

const passed = checks.filter(c => c.pass).length;
const failed = checks.length - passed;
const archiveCommit = [...uniq][0] || '';
const report = {
  schema: 'terrain-stage26-archive-consistency-v1',
  generated_by: 'tests/check_stage26_archive.mjs',
  generated_at: new Date().toISOString(),
  task: 'TERRAIN-FOUNDATION-01-STAGE26-FINAL-ARCHIVE',
  stage: 26,
  branch: BRANCH,
  status: STATUS,
  archive_date: ARCHIVE_DATE,
  audit_sha: AUDIT_SHA,
  archive_commit_sha: archiveCommit,
  checked_head: git(['rev-parse', 'HEAD']),
  main_sha: MAIN_SHA,
  totals: { tests: checks.length, passed, failed },
  ok: failed === 0,
  checks,
};
if (!NO_WRITE) {
  fs.writeFileSync(path.join(EXP, 'validation', 'archive_consistency_report.json'), JSON.stringify(report, null, 2) + '\n');
  const lines = [`[${report.generated_at}] TERRAIN-FOUNDATION-01-STAGE26-FINAL-ARCHIVE archive consistency: ${passed}/${checks.length} PASS (failed=${failed}) audit=${AUDIT_SHA} archive=${archiveCommit}`];
  for (const c of checks) lines.push(`[${c.status}] ${c.id} ${c.desc} | expected=${c.expected} | actual=${c.actual}`);
  fs.writeFileSync(path.join(EXP, 'logs', 'archive_consistency.log'), lines.join('\n') + '\n');
}
console.log(`Stage 26 archive consistency: ${passed}/${checks.length} PASS (failed=${failed}) audit=${AUDIT_SHA.slice(0, 7)} archive=${archiveCommit.slice(0, 7)}`);
for (const c of checks.filter(c => !c.pass)) console.log(`FAIL ${c.id} ${c.desc} :: expected=${c.expected} actual=${c.actual}`);
process.exit(report.ok ? 0 : 1);