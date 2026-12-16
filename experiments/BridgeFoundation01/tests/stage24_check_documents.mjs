// Stage 24 文档路径与验证证据一致性检查（非 Stage 23 归档检查的替代；仅用于 Stage 24 文档/证据自检）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const REPO_DIR = path.resolve(EXP_DIR, '..', '..');
const generated_at = new Date().toISOString();
const checks = [];
const logLines = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: !!ok, detail: String(detail).slice(0, 500) });
  logLines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`);
}
function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(EXP_DIR, rel), 'utf8')); }
function existsExp(rel) { return fs.existsSync(path.join(EXP_DIR, rel)); }

const docs = [
  'lessons/BRDG-05_CABLE_STAYED_BRIDGE.md', 'lessons/BRDG-06_SUSPENSION_BRIDGE.md',
  'lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md', 'lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md',
  'knowledge/stage24/README.md', 'knowledge/stage24/01_cable_stayed_modeling.md', 'knowledge/stage24/02_suspension_modeling.md',
  'knowledge/stage24/03_substructure_bearings_foundations.md', 'knowledge/stage24/04_component_library_and_interfaces.md',
  'knowledge/stage24/05_validation_truthfulness_and_roadmap.md', 'knowledge/stage24/06_sources_and_references.md',
  'STAGE24_REPORT.md', 'STAGE24_GAPS.md', 'README.md', 'CONVENTIONS.md', 'tests/README.md'
];
for (const d of docs) check(`文档存在 ${d}`, existsExp(d));
for (const d of ['00_Overview/GAPS.md', '00_Overview/INDEX.md', '00_Overview/CHANGELOG.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md']) {
  check(`总览文档存在 ${d}`, fs.existsSync(path.join(REPO_DIR, d)));
}

// 1) Markdown 本地链接检查（排除 http/https/#/mailto）
let linkTotal = 0, linkFail = 0;
for (const d of docs) {
  const p = path.join(EXP_DIR, d);
  const text = fs.readFileSync(p, 'utf8');
  const re = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let m;
  while ((m = re.exec(text))) {
    let target = m[1].trim().replace(/^<|>$/g, '');
    if (/^(https?:|mailto:|#)/i.test(target)) continue;
    target = target.split('#')[0];
    if (!target) continue;
    linkTotal++;
    const full = path.resolve(path.dirname(p), target);
    if (!fs.existsSync(full)) { linkFail++; logLines.push(`  BROKEN LINK ${d} -> ${target}`); }
  }
}
check('Markdown 本地链接全部存在', linkFail === 0, `links=${linkTotal} missing=${linkFail}`);

// 2) 关键路径引用（反引号中形如 path/to/file.ext 的仓库/项目路径）抽查存在性
const refPatterns = [
  'config/stage24_params.js', 'src/core/stage24/component_library.js', 'src/core/stage24/cable_stayed.js',
  'src/core/stage24/suspension.js', 'src/core/stage24/substructure.js', 'src/core/stage24/library_scene.js',
  'src/core/stage24/model24.js', 'src/validation/stage24_checks.js', 'src/scenes/stage24.html', 'src/scenes/stage24_scene.js',
  'assets/stage24_model_dump.json', 'assets/BRIDGE01_stage24_library.blend', 'drawings/stage24',
  'renders/stage24/views', 'renders/stage24/stage24_validation_preview.mp4', 'STAGE24_REPORT.md', 'STAGE24_GAPS.md'
];
for (const r of refPatterns) check(`关键路径引用存在 ${r}`, existsExp(r));

// 3) 验证证据一致性
const mc = readJson('validation/stage24_model_structure_checks.json');
check('模型结构检查 allOk=true 且 PASS/FAIL/NA 准确', mc.allOk === true && mc.totals.total === 480 && mc.totals.applicable === 260 && mc.totals.passed === 260 && mc.totals.failed === 0 && mc.totals.not_applicable === 220, JSON.stringify(mc.totals));
const nt = readJson('validation/stage24_node_test_results.json');
check('Node 测试 58/58 PASS', nt.ok === true && nt.total === 58 && nt.passed === 58 && nt.failed === 0, `total=${nt.total} pass=${nt.passed} fail=${nt.failed}`);
const ng = readJson('validation/stage24_negative_test_results.json');
check('负向测试 48/48 detected', ng.ok === true && ng.total === 48 && ng.detected === 48 && ng.passed === 48 && ng.failed === 0, `total=${ng.total} detected=${ng.detected}`);
const vt = readJson('validation/stage24_variant_test_results.json');
check('参数变体测试 29/29 PASS', vt.allOk === true && vt.total === 29 && vt.passed === 29 && vt.failed === 0, `total=${vt.total} pass=${vt.passed}`);
const ht = readJson('validation/stage24_hash_test_results.json');
check('哈希测试 8/8 PASS', ht.ok === true && ht.total === 8 && ht.passed === 8 && ht.failed === 0, `total=${ht.total} pass=${ht.passed}`);
const svg = readJson('validation/stage24_svg_parameter_report.json');
check('SVG 参数检查 17 文件 / 22 检查 PASS', svg.ok === true && svg.total_files === 17 && svg.on_disk === 17 && svg.total_checks === 22 && svg.passed === 22 && svg.failed === 0, `files=${svg.total_files}/${svg.on_disk} checks=${svg.total_checks} pass=${svg.passed} fail=${svg.failed}`);
const bl = readJson('validation/stage24_blender_geometry_report.json');
check('Blender 几何检查 5 collections / 537 objects / 0 failures', bl.ok === true && bl.totals.collections === 5 && bl.totals.objects === 537 && bl.totals.expected_objects === 537 && bl.totals.geometry_failures === 0 && bl.checks.every(c => c.ok), JSON.stringify(bl.totals));
const br = readJson('validation/stage24_browser_qa_report.json');
const brPass = br.checks.filter(c => c.ok).length;
check('浏览器 QA 52/52 PASS 且 16 截图 / 0 页面错误', br.ok === true && br.checks.length === 52 && brPass === 52 && br.screenshots.length === 16 && br.pageErrors.length === 0, `checks=${brPass}/${br.checks.length} screenshots=${br.screenshots.length} pageErrors=${br.pageErrors.length}`);
const vd = readJson('validation/stage24_video_report.json');
check('短验证视频报告 ok 且 1280x720/30fps/H.264', vd.ok === true && vd.width === 1280 && vd.height === 720 && vd.r_frame_rate === '30/1' && vd.codec === 'h264' && vd.duration_seconds > 20 && vd.duration_seconds < 40, `duration=${vd.duration_seconds} sha256=${vd.sha256}`);
const dump = readJson('assets/stage24_model_dump.json');
const dumpTotal = Object.values(dump.scenes).reduce((s, x) => s + x.component_count, 0);
check('模型 dump 5 场景 537 构件且带真实性字段', Object.keys(dump.scenes).length === 5 && dumpTotal === 537 && dump.truthfulness_level === 'STRUCTURE_VALIDATED', `scenes=${Object.keys(dump.scenes).length} components=${dumpTotal} level=${dump.truthfulness_level}`);
for (const [id, expected] of Object.entries({ CS: 168, CSH: 168, SB: 126, SUB: 36, LIB: 39 })) {
  check(`场景 ${id} 构件数=${expected}`, dump.scenes[id].component_count === expected, `actual=${dump.scenes[id].component_count} hash=${dump.scenes[id].hash}`);
}

// 4) 文档状态与 GAP 保护
const gapsText = fs.readFileSync(path.join(EXP_DIR, 'STAGE24_GAPS.md'), 'utf8');
const globalGaps = fs.readFileSync(path.join(REPO_DIR, '00_Overview/GAPS.md'), 'utf8');
check('STAGE24_GAPS 含 GAP-166～173 且全部 OPEN', Array.from({ length: 8 }, (_, i) => 166 + i).every(n => new RegExp(`\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`).test(gapsText)));
check('00_Overview/GAPS 含 GAP-166～173 且全部 OPEN', Array.from({ length: 8 }, (_, i) => 166 + i).every(n => new RegExp(`\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`).test(globalGaps)));
check('00_Overview/GAPS 保留 GAP-157～165（OPEN）', Array.from({ length: 9 }, (_, i) => 157 + i).every(n => new RegExp(`\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`).test(globalGaps)));
const reportText = fs.readFileSync(path.join(EXP_DIR, 'STAGE24_REPORT.md'), 'utf8');
check('STAGE24_REPORT 标记开发完成 / 待独立审核且未提前归档', reportText.includes('开发完成 / 待独立审核') && !reportText.includes('正式归档 / 已通过独立审核'));
check('STAGE24_REPORT 标记 STRUCTURE_VALIDATED 且不宣称 PHYSICS/ENGINEERING 已达成', reportText.includes('STRUCTURE_VALIDATED') && reportText.includes('不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED'));
check('Stage 25 保持待开展', reportText.includes('Stage 25') && reportText.includes('待开展'));
const roadmap = fs.readFileSync(path.join(REPO_DIR, '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'), 'utf8');
check('路线图已同步 Stage 24 开发完成状态与 Stage 25 待开展', /Stage 24[^\n]*BRDG-05～08[^\n]*开发完成 \/ 待独立审核/.test(roadmap) && roadmap.includes('Stage 25（BRDG-09～14）待开展'));
const index = fs.readFileSync(path.join(REPO_DIR, '00_Overview/INDEX.md'), 'utf8');
check('总索引已新增 Stage 24 章节', index.includes('## 45. 第二十四阶段') && index.includes('BRDG-05～08'));
const changelog = fs.readFileSync(path.join(REPO_DIR, '00_Overview/CHANGELOG.md'), 'utf8');
check('CHANGELOG 已记录 Stage 24', changelog.includes('Stage 24') && changelog.includes('BRDG-05～08'));

const failed = checks.filter(c => !c.ok);
const report = {
  stage: 24,
  generated_at,
  checker: 'experiments/BridgeFoundation01/tests/stage24_check_documents.mjs',
  total: checks.length,
  passed: checks.length - failed.length,
  failed: failed.length,
  ok: failed.length === 0,
  checks
};
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_document_check_report.json'), JSON.stringify(report, null, 2) + '\n');
logLines.push(`STAGE24_DOCUMENT_CHECK total=${report.total} pass=${report.passed} fail=${report.failed} ok=${report.ok}`);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_document_check.log'), logLines.join('\n') + '\n');
console.log(logLines.slice(-1)[0]);
console.log(failed.map(x => 'FAIL ' + x.name + ' :: ' + x.detail).join('\n'));
process.exit(report.ok ? 0 : 1);