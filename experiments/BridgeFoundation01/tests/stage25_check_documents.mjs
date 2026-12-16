// Stage 25 文档、资产与证据一致性检查：验证六门课程知识文档的 15 项必备章节、关键文件存在、验证报告通过状态与哈希一致性。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(EXP_DIR, '..', '..');
const Model = require('../src/core/stage25/model25.js');

const lines = [];
const log = s => { lines.push(s); console.log(s); };
const checks = [];
const check = (id, target, ok, detail) => { checks.push({ id, target, ok: !!ok, detail }); if (!ok) log('FAIL', id, target, String(detail).slice(0, 300)); };
const abs = p => path.join(EXP_DIR, p);
const exists = p => fs.existsSync(abs(p));
const read = p => fs.readFileSync(abs(p), 'utf8');

const docs = [
  ['BRDG-09', 'knowledge/stage25/BRDG-09_桥面系与附属设施.md', 'lessons/BRDG-09_桥面系与附属设施.md'],
  ['BRDG-10', 'knowledge/stage25/BRDG-10_桥梁构件连接与空间装配.md', 'lessons/BRDG-10_桥梁构件连接与空间装配.md'],
  ['BRDG-11', 'knowledge/stage25/BRDG-11_桥梁施工阶段.md', 'lessons/BRDG-11_桥梁施工阶段.md'],
  ['BRDG-12', 'knowledge/stage25/BRDG-12_桥梁与道路河流山地组合.md', 'lessons/BRDG-12_桥梁与道路河流山地组合.md'],
  ['BRDG-13', 'knowledge/stage25/BRDG-13_桥梁结构展示动画.md', 'lessons/BRDG-13_桥梁结构展示动画.md'],
  ['BRDG-14', 'knowledge/stage25/BRDG-14_桥梁域综合验证.md', 'lessons/BRDG-14_桥梁域综合验证.md']
];
const requiredSections = ['学习目标', '基础概念', '结构组成', '常见类型', '三维建模方法', '参数化设计方法', '空间关系', '动画或交互方法', 'Blender 实现方法', 'Three.js 实现方法', '常见错误', '验证方法', '可复用模块', '与其他课程的关联', '尚未解决的问题'];
for (const [id, kdoc, ldoc] of docs) {
  check(`doc-exists-${id}`, kdoc, exists(kdoc), exists(kdoc) ? fs.statSync(abs(kdoc)).size : 'missing');
  check(`lesson-exists-${id}`, ldoc, exists(ldoc), exists(ldoc) ? fs.statSync(abs(ldoc)).size : 'missing');
  if (exists(kdoc)) {
    const text = read(kdoc);
    const missing = requiredSections.filter(sec => !new RegExp(`^##\\s*\\d+\\.\\s*${sec}`, 'm').test(text) && !text.includes(sec));
    check(`doc-15-sections-${id}`, `${kdoc} 包含 15 项必备章节`, missing.length === 0, { missing, bytes: text.length });
    check(`doc-evidence-${id}`, `${kdoc} 引用实际证据路径`, /validation\/stage25_/.test(text) && /src\/core\/stage25\//.test(text), 'requires validation/stage25_* and src/core/stage25 references');
    check(`doc-truth-${id}`, `${kdoc} 声明真实性等级与未验证边界`, /STRUCTURE_VALIDATED/.test(text) && /未验证|未做|不得/.test(text), 'truth boundary');
  }
}

/* 关键交付文件 */
const files = [
  'config/stage25_params.js', 'src/core/stage25/component_library25.js', 'src/core/stage25/model25.js',
  'src/core/stage25/bridge_deck.js', 'src/core/stage25/bridge_assembly.js', 'src/core/stage25/bridge_construction.js',
  'src/core/stage25/bridge_environment.js', 'src/core/stage25/bridge_showcase.js', 'src/core/stage25/bridge_comprehensive.js',
  'src/core/stage25/generic/assembly_system.js', 'src/core/stage25/generic/construction_sequence.js', 'src/core/stage25/generic/road_generator.js',
  'src/core/stage25/generic/water_river.js', 'src/core/stage25/generic/terrain.js', 'src/core/stage25/generic/kinematics.js', 'src/core/stage25/generic/scene_composer.js',
  'src/validation/stage25_checks.js', 'src/scenes/stage25.html', 'src/scenes/stage25_scene.js',
  'tests/stage25_run_model_checks.mjs', 'tests/stage25_extra_tests.mjs', 'tests/stage25_export_model_dump.mjs', 'tests/stage25_blender_check.py',
  'tests/stage25_browser_qa.mjs', 'tests/stage25_capture_animations.mjs', 'tests/stage25_check_documents.mjs',
  'assets/stage25_model_dump.json', 'assets/BRIDGE01_stage25_library.blend',
  'renders/stage25/stage25_anim_showcase.mp4', 'renders/stage25/stage25_construction_beam_demo.mp4', 'renders/stage25/stage25_assembly_demo.mp4',
  'renders/stage25/views/DECK_standard_overview.png', 'renders/stage25/views/ASM_standard_overview.png', 'renders/stage25/views/CONB_standard_overview.png',
  'renders/stage25/views/CONC_standard_overview.png', 'renders/stage25/views/ENVP_standard_overview.png', 'renders/stage25/views/ENVV_standard_overview.png',
  'renders/stage25/views/ENVU_standard_overview.png', 'renders/stage25/views/ANIM_standard_overview.png', 'renders/stage25/views/CMP_standard_overview.png',
  'renders/stage25/views/ANIM_animation_t6.5.png', 'renders/stage25/views/CMP_animation_t6.5.png',
  'STAGE25_REPORT.md', 'STAGE25_GAPS.md', 'GENERIC_MODULES_INDEX.md', 'BRDG_01_14_TOTAL_INDEX.md',
  'knowledge/stage25/README.md', 'knowledge/stage25/BRDG-09_桥面系与附属设施.md', 'knowledge/stage25/BRDG-10_桥梁构件连接与空间装配.md',
  'knowledge/stage25/BRDG-11_桥梁施工阶段.md', 'knowledge/stage25/BRDG-12_桥梁与道路河流山地组合.md',
  'knowledge/stage25/BRDG-13_桥梁结构展示动画.md', 'knowledge/stage25/BRDG-14_桥梁域综合验证.md',
  'validation/stage25_model_structure_checks.json', 'validation/stage25_extra_tests.json', 'validation/stage25_browser_qa_report.json',
  'validation/stage25_video_report.json', 'validation/stage25_blender_geometry_report.json'
];
const missingFiles = files.filter(f => !exists(f));
check('deliverables-exist', `全部 ${files.length} 项关键交付文件存在`, missingFiles.length === 0, { missing: missingFiles });

/* 验证报告状态 */
const mc = JSON.parse(read('validation/stage25_model_structure_checks.json'));
const allRuns = mc.runs || mc.results || [];
const mcOk = mc.allOk === true || (mc.summary && mc.summary.allOk === true);
check('report-model-checks', '模型结构检查 allOk=true 且 FAIL=0', mcOk && !JSON.stringify(mc).includes('"ok": false'), { keys: Object.keys(mc).slice(0, 8) });
const ex = JSON.parse(read('validation/stage25_extra_tests.json'));
check('report-extra-tests', '扩展测试 81/81 PASS', ex.ok === true && ex.passed === ex.total && ex.failed === 0, { total: ex.total, passed: ex.passed, failed: ex.failed });
const br = JSON.parse(read('validation/stage25_browser_qa_report.json'));
check('report-browser-qa', '浏览器 QA ok=true 且 FAIL=0', br.ok === true && br.failed === 0, { total: br.total_checks, passed: br.passed, failed: br.failed });
const vr = JSON.parse(read('validation/stage25_video_report.json'));
check('report-video', '动态样片 3 段 ok=true', vr.ok === true && vr.videos.length === 3 && vr.videos.every(v => v.ok), vr.videos.map(v => `${v.id}:${v.ok}`));
const bl = JSON.parse(read('validation/stage25_blender_geometry_report.json'));
check('report-blender', 'Blender 几何检查 ok=true 且 objects=1594', bl.ok === true && bl.totals.objects === 1594 && bl.totals.geometry_failures === 0, { objects: bl.totals.objects, collections: bl.totals.collections, checks: bl.checks.length });

/* 哈希一致性：文档/索引中出现的 standard/wide 哈希必须与当前模型一致 */
const dump = JSON.parse(read('assets/stage25_model_dump.json'));
const hashMismatch = [];
for (const sid of Model.SCENE_IDS) {
  const m = Model.build(sid, { variant: 'standard' });
  const w = Model.build(sid, { variant: 'wide' });
  if (dump.scenes[sid].hash !== m.hash || dump.scenes[sid].hash_full !== m.hash_full) hashMismatch.push(sid + ':dump');
  for (const docPath of ['knowledge/stage25/README.md', 'BRDG_01_14_TOTAL_INDEX.md', `knowledge/stage25/${path.basename(docs.find(d => d[0] === B25course(sid))[1])}`]) {
    const t = read(docPath);
    if (!t.includes(m.hash) || !t.includes(w.hash)) hashMismatch.push(`${sid}:${docPath}`);
  }
}
function B25course(sid) { return { DECK: 'BRDG-09', ASM: 'BRDG-10', CONB: 'BRDG-11', CONC: 'BRDG-11', ENVP: 'BRDG-12', ENVV: 'BRDG-12', ENVU: 'BRDG-12', ANIM: 'BRDG-13', CMP: 'BRDG-14' }[sid]; }
check('hash-consistency', '9 场景 standard/wide 哈希在 dump、知识 README、总索引与课程文档中一致', hashMismatch.length === 0, hashMismatch);
const modelCounts = Model.SCENE_IDS.map(sid => Model.build(sid, { variant: 'standard' }).components.length);
check('dump-consistency', 'dump 构件数与当前模型一致（1594 构件）', dump.scenes && Object.keys(dump.scenes).length === 9 && modelCounts.reduce((a, b) => a + b, 0) === 1594, { total: modelCounts.reduce((a, b) => a + b, 0) });
const totalIndex = read('BRDG_01_14_TOTAL_INDEX.md');
check('total-index-coverage', 'BRDG-01～14 总索引包含全部 14 门课程', Array.from({ length: 14 }, (_, i) => `BRDG-${String(i + 1).padStart(2, '0')}`).every(id => totalIndex.includes(id)), 'BRDG-01..14');
const gaps = read('STAGE25_GAPS.md');
const gapOk = ['GAP-174', 'GAP-175', 'GAP-176', 'GAP-177', 'GAP-178', 'GAP-179', 'GAP-180', 'GAP-181'].every(g => new RegExp(`\\| ${g} \\|.*\\| OPEN \\|`).test(gaps));
check('gaps-stage25', 'Stage 25 新增 GAP-174～181 全部登记且状态 OPEN', gapOk, 'STAGE25_GAPS.md');
const oldGapsKept = ['GAP-166', 'GAP-171', 'GAP-172', 'GAP-173', 'GAP-165', 'GAP-114'].every(g => gaps.includes(g));
check('gaps-history-kept', '旧 GAP 未被删除/重编号（STAGE25_GAPS 引用历史编号）', oldGapsKept && /保持.*OPEN/.test(gaps), 'history GAPs');
const genericIdx = read('GENERIC_MODULES_INDEX.md');
check('generic-index', '通用模块与专用模块索引覆盖 GEN-ASM/CON/ROAD/WAT/TER/KIN/CMP 与 BRDG-M09..M14', ['GEN-ASM-01', 'GEN-CON-01', 'GEN-ROAD-01', 'GEN-WAT-01', 'GEN-TER-01', 'GEN-KIN-01', 'GEN-CMP-01', 'BRDG-M09', 'BRDG-M10', 'BRDG-M11', 'BRDG-M12', 'BRDG-M13', 'BRDG-M14'].every(k => genericIdx.includes(k)), 'GENERIC_MODULES_INDEX.md');
const report = read('STAGE25_REPORT.md');
check('report-exists-content', 'STAGE25_REPORT.md 包含验证结果与真实性等级声明', /STRUCTURE_VALIDATED/.test(report) && /KINEMATICS_VALIDATED/.test(report) && /444/.test(report), 'STAGE25_REPORT.md');
const knowledgeReadme = read('knowledge/stage25/README.md');
check('knowledge-index', 'knowledge/stage25/README.md 链接六门知识文档与统一入口', ['BRDG-09_桥面系与附属设施.md', 'BRDG-10_桥梁构件连接与空间装配.md', 'BRDG-11_桥梁施工阶段.md', 'BRDG-12_桥梁与道路河流山地组合.md', 'BRDG-13_桥梁结构展示动画.md', 'BRDG-14_桥梁域综合验证.md', 'model25.js'].every(k => knowledgeReadme.includes(k)), 'knowledge/stage25/README.md');

/* 禁止把未验证内容写成已验证 */
const forbidden = [];
for (const [, kdoc] of docs) {
  const t = read(kdoc);
  if (/已通过工程验证|已完成工程验证|engineering_validated\s*[:=]\s*true/i.test(t)) forbidden.push(kdoc);
}
check('no-false-engineering-claim', '课程文档不含“已通过工程验证/engineering_validated=true”等越级声称', forbidden.length === 0, forbidden);

const summary = { stage: 25, generated_at: new Date().toISOString(), schema: 'stage25-document-check-v1', total: checks.length, passed: checks.filter(c => c.ok).length, failed: checks.filter(c => !c.ok).length, ok: checks.every(c => c.ok), checks };
fs.writeFileSync(abs('validation/stage25_document_check_report.json'), JSON.stringify(summary, null, 2) + '\n');
log(`STAGE25_DOCUMENT_CHECK total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok}`);
fs.writeFileSync(abs('logs/stage25_document_check.log'), lines.join('\n') + '\n');
process.exit(summary.ok ? 0 : 1);