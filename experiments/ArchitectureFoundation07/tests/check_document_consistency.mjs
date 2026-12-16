// ARCH-19 文档与证据链一致性检查（8 项 DC01～DC08；不降低历史阶段检查标准）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const REPO = path.resolve(EXP, '..', '..');
const read = rel => fs.readFileSync(path.join(EXP, rel), 'utf8');
const readRepo = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(EXP, rel));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const Model = require('../src/core/model19.js');
const Config = require('../config/floor_system.js');
const results = [];
function add(id, name, ok, detail) { results.push({ id, name, ok: !!ok, detail: detail || '' }); }
const base = '73b9ee779260e49f55a93ce3fdb98e60449a28c3';

// DC01 八课 + 术语表
try {
  const lessons = ['ARCH-19-01.md', 'ARCH-19-02.md', 'ARCH-19-03.md', 'ARCH-19-04.md', 'ARCH-19-05.md', 'ARCH-19-06.md', 'ARCH-19-07.md', 'ARCH-19-08.md'];
  const missing = lessons.filter(f => !exists('lessons/' + f) || fs.statSync(path.join(EXP, 'lessons', f)).size < 800);
  const lessonContentOk = lessons.every(f => { const t = read('lessons/' + f); return /学习目标/.test(t) && /验证|边界/.test(t) && /参考资料/.test(t); });
  const g = read('lessons/GLOSSARY.md');
  const glossaryOk = ['主梁', '次梁', '单向板', '双向板', '压型钢板', '栓钉', '空心板', '叠合板', 'STRUCTURE_VALIDATED', 'GAP'].every(k => g.includes(k));
  add('DC01', '八课文档与术语表齐全且含学习目标/验证边界/参考资料', missing.length === 0 && lessonContentOk && glossaryOk, `lessons=${lessons.length} missing=${missing.join(',') || 'none'} glossary=${glossaryOk}`);
} catch (e) { add('DC01', '八课文档与术语表齐全', false, String(e)); }

// DC02 8 份知识文档 11 节结构
try {
  const kdocs = ['01_floor_system_classification.md', '02_one_way_two_way_plate.md', '03_beam_slab_support_load_path.md', '04_rib_waffle_flat_slab.md', '05_composite_steel_deck.md', '06_precast_floor.md', '07_openings_boundary_continuity.md', '08_modeling_errors_and_checks.md'];
  const required = ['## 1. 学习目标', '## 2. 基本原理', '## 3. 真实构件组成', '## 4. 典型构造', '## 5. 三维建模方法', '## 6. 参数和量级', '## 7. 常见错误', '## 8. 已验证内容', '## 9. 教学假设', '## 10. 未验证内容', '## 11. 参考资料与来源链接'];
  const bad = [];
  for (const f of kdocs) {
    if (!exists('knowledge/' + f)) { bad.push(f + ':missing'); continue; }
    const t = read('knowledge/' + f);
    const miss = required.filter(h => !t.includes(h));
    if (miss.length) bad.push(f + ':' + miss.length + ' missing');
    if (!/https:\/\//.test(t)) bad.push(f + ':no-link');
  }
  add('DC02', '八份正式知识文档均含 11 个规定章节与参考链接', bad.length === 0 && kdocs.length === 8, bad.join('; ') || '8/8 x 11 sections');
} catch (e) { add('DC02', '八份知识文档结构', false, String(e)); }

// DC03 文档场景数字/哈希与权威模型一致
try {
  const report = read('STAGE22_REPORT.md'), readme = read('README.md');
  const bad = [];
  for (const sid of Model.SCENES) {
    const m = Model.build(sid, 'standard'), w = Model.build(sid, 'wide');
    for (const [docName, doc] of [['STAGE22_REPORT', report], ['README', readme]]) {
      if (!doc.includes(m.hash)) bad.push(`${docName}:${sid}:standard hash`);
    }
    const tok = `${m.components.length} / ${m.relations.length} / ${m.openings.length}`;
    if (!report.includes(tok)) bad.push(`STAGE22_REPORT:${sid}:${tok}`);
    if (!report.includes(w.hash)) bad.push(`STAGE22_REPORT:${sid}:wide hash`);
  }
  add('DC03', 'README/STAGE22 与权威模型六场景数量/哈希一致（双变体）', bad.length === 0, bad.join('; ') || '6 scenes standard+wide consistent');
} catch (e) { add('DC03', '文档场景数字/哈希一致', false, String(e)); }

// DC04 真实性等级与状态口径（不得提前归档）
try {
  const statusDocs = ['README.md', 'STAGE22_REPORT.md', 'CONVENTIONS.md'];
  const report = read('STAGE22_REPORT.md'), readme = read('README.md');
  const bad = [];
  for (const f of statusDocs) {
    const t = read(f);
    if (!t.includes('STRUCTURE_VALIDATED')) bad.push(f + ':no STRUCTURE_VALIDATED');
    if (/真实性等级[：: ]+\*{0,2}(PHYSICS_VALIDATED|ENGINEERING_VALIDATED)/.test(t)) bad.push(f + ':upgraded claim');
  }
  if (!/当前状态：\*\*开发完成 \/ 待独立审核/.test(report)) bad.push('STAGE22 status not 开发完成 / 待独立审核');
  if (!/当前状态：\*\*开发完成 \/ 待独立审核/.test(readme)) bad.push('README status not 开发完成 / 待独立审核');
  if (/当前状态：\*\*正式通过 \/ 已归档/.test(report) || /当前状态：\*\*正式通过 \/ 已归档/.test(readme)) bad.push('premature archive claim');
  const idx = readRepo('00_Overview/INDEX.md');
  if (!idx.includes('ARCH-19 楼盖体系与楼板类型 开发完成 / 待独立审核') || !idx.includes('§43')) bad.push('INDEX status/section missing');
  add('DC04', '真实性等级 STRUCTURE_VALIDATED 且 ARCH-19 为开发完成/待独立审核（未提前归档）', bad.length === 0, bad.join('; ') || 'STRUCTURE_VALIDATED; 开发完成 / 待独立审核');
} catch (e) { add('DC04', '真实性等级与状态口径', false, String(e)); }

// DC05 总览 INDEX/ROADMAP/CHANGELOG/GAPS 同步
try {
  const idx = readRepo('00_Overview/INDEX.md'), rm = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'), cl = readRepo('00_Overview/CHANGELOG.md'), gaps = readRepo('00_Overview/GAPS.md');
  const bad = [];
  if (!idx.includes('learning/architecture-foundation-07')) bad.push('INDEX branch');
  if (!idx.includes('已归档 18 门') || !idx.includes('待独立审核 1 门')) bad.push('INDEX counts');
  const mustRoad = ['ARCH-19', '开发完成 / 待独立审核', 'Stage 22', 'ARCH-19-01'.slice(0, 6), '楼盖体系概论', '单向板与双向板', '梁板式', '肋梁', '无梁', '压型钢板', '预制', '综合建模'];
  for (const k of mustRoad) if (!rm.includes(k)) bad.push('ROADMAP missing ' + k);
  if (!rm.includes('已正式归档 18 门') || !rm.includes('待独立审核 1 门')) bad.push('ROADMAP counts');
  if (!cl.includes('STAGE-22 / ARCH-19') || !cl.includes('开发完成 / 待独立审核') || !cl.includes('GAP-149～156')) bad.push('CHANGELOG');
  for (let n = 149; n <= 156; n++) {
    if (!new RegExp(`\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`).test(gaps)) bad.push(`GAPS missing OPEN GAP-${n}`);
  }
  add('DC05', 'INDEX/ROADMAP/CHANGELOG/GAPS 同步 Stage22/ARCH-19 状态与计数', bad.length === 0, bad.join('; ') || 'INDEX+ROADMAP+CHANGELOG+GAPS synced');
} catch (e) { add('DC05', '总览文件同步', false, String(e)); }

// DC06 保护范围：main/ARCH-01~18/历史 GAP/未跟踪 .miora
try {
  const bad = [];
  const mainRev = spawnSync('git', ['-C', REPO, 'rev-parse', 'main'], { encoding: 'utf8' }).stdout.trim();
  if (mainRev !== '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f') bad.push('main moved ' + mainRev);
  // 受保护历史目录与验收标准不得相对基线有差异（含已提交和未提交跟踪改动）
  const protectedPaths = [];
  for (let i = 1; i <= 6; i++) protectedPaths.push(`experiments/ArchitectureFoundation0${i}`);
  protectedPaths.push('00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md', '00_Overview/STATUS_SYSTEM.md');
  const diffProt = spawnSync('git', ['-C', REPO, 'diff', '--name-only', base, '--', ...protectedPaths], { encoding: 'utf8' }).stdout.trim();
  if (diffProt) bad.push('protected modified: ' + diffProt.split(/\r?\n/).slice(0, 5).join(','));
  const status = spawnSync('git', ['-C', REPO, 'status', '--porcelain'], { encoding: 'utf8' }).stdout;
  for (const line of status.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const rel = line.slice(3).replace(/\\/g, '/').trim();
    if (rel.endsWith('.miora')) continue; // 用户既有未跟踪文件，保持不动且不得提交
    if (!(rel.startsWith('experiments/ArchitectureFoundation07/') || rel === '.gitignore' || ['00_Overview/INDEX.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', '00_Overview/CHANGELOG.md', '00_Overview/GAPS.md'].includes(rel))) bad.push('unexpected change ' + rel);
  }
  const diffMiora = spawnSync('git', ['-C', REPO, 'diff', '--name-only', base, '--', '*.miora'], { encoding: 'utf8' }).stdout.trim();
  if (diffMiora) bad.push('new miora tracked/staged');
  add('DC06', '保护范围：main 不变、ARCH-01～18 与统一验收标准零变更、无越界改动', bad.length === 0, bad.join('; ') || 'main=' + mainRev.slice(0, 8) + ' protected diff empty');
} catch (e) { add('DC06', '保护范围', false, String(e)); }

// DC07 视频/帧/截图/Blender/图纸证据链与文件校验
try {
  const bad = [];
  const v = JSON.parse(read('validation/video_render_report.json'));
  if (!v.ok || v.frameCount !== 360 || Math.abs(v.duration - 12) > 0.05 || v.width !== 1280 || v.height !== 720 || v.fps !== '30/1' || v.freeze_detected) bad.push('video meta/freeze');
  const mp4 = path.join(EXP, 'renders', 'ARCH19_floor_system_lesson.mp4');
  if (!fs.existsSync(mp4) || sha256(mp4) !== v.sha256) bad.push('video sha mismatch');
  const ev = JSON.parse(read('validation/video_frame_object_evidence.json'));
  for (const k of ['A', 'C', 'E']) { const pc = ev.context.object_state.per_chapter[k]; if (!pc || pc.changedPairs !== 119 || pc.unchangedPairs !== 0) bad.push('object changes ' + k); }
  const shots = JSON.parse(read('validation/scene_screenshots.json'));
  if (shots.screenshots.length !== 7) bad.push('shots count');
  for (const s of shots.screenshots) { const f = path.join(EXP, s.file); if (!fs.existsSync(f) || sha256(f) !== s.sha256) bad.push('shot hash ' + s.file); }
  const b = JSON.parse(read('validation/blender_geometry_report.json'));
  if (!b.ok || b.total_objects !== 230 || Object.keys(b.scenes).length !== 6) bad.push('blender report');
  if (!fs.existsSync(path.join(EXP, 'assets', 'ARCH19_floor_library.blend'))) bad.push('blend missing');
  const svgs = fs.readdirSync(path.join(EXP, 'drawings')).filter(f => f.endsWith('.svg'));
  if (svgs.length < 8 || !svgs.every(f => { const t = fs.readFileSync(path.join(EXP, 'drawings', f), 'utf8'); return t.startsWith('<svg') && t.length > 2000; })) bad.push('svg drawings');
  add('DC07', '视频/逐帧对象证据/截图/Blender/SVG 文件与哈希一致', bad.length === 0, bad.join('; ') || `video sha=${v.sha256.slice(0, 12)} frames=360 shots=7 blend=230 svg=${svgs.length}`);
} catch (e) { add('DC07', '证据链文件与哈希', false, String(e)); }

// DC08 各专项结果 JSON/日志一致且六场景双变体全部通过
try {
  const bad = [];
  const m = JSON.parse(read('validation/model_structure_checks.json'));
  const varj = JSON.parse(read('validation/variant_test_results.json'));
  const n = JSON.parse(read('validation/node_test_results.json'));
  const neg = JSON.parse(read('validation/negative_test_results.json'));
  const h = JSON.parse(read('validation/hash_test_results.json'));
  const p = JSON.parse(read('validation/progress_state_tests.json'));
  const br = JSON.parse(read('validation/browser_qa_report.json'));
  const bl = JSON.parse(read('validation/blender_geometry_report.json'));
  if (!m.all_scenes_ok || m.totals.passed !== 63 || m.totals.failed !== 0) bad.push('model checks');
  if (!varj.ok || varj.variants.standard.passed !== 63 || varj.variants.wide.passed !== 63 || varj.variants.standard.failed || varj.variants.wide.failed) bad.push('variants');
  if (!n.ok || n.passed !== 22 || n.failed !== 0) bad.push('node tests');
  if (!neg.ok || neg.passed !== 20 || neg.failed !== 0) bad.push('negative');
  if (!h.ok || h.passed !== 18) bad.push('hash');
  if (!p.ok || p.passed !== 7) bad.push('progress');
  if (!br.ok || br.passed !== 29 || br.total !== 29) bad.push('browser');
  if (!bl.ok) bad.push('blender');
  for (const sid of Model.SCENES) {
    const sm = Model.build(sid, 'standard'), sw = Model.build(sid, 'wide');
    if (varj.variants.standard.scenes[sid].hash !== sm.hash || varj.variants.wide.scenes[sid].hash !== sw.hash) bad.push('variant hash mismatch ' + sid);
  }
  if (!Config.meta || Config.meta.grading_ceiling !== 'STRUCTURE_VALIDATED' || Config.meta.teaching_only !== true) bad.push('config meta');
  for (const log of ['model_checks.log', 'node_tests.log', 'negative_tests.log', 'hash_tests.log', 'variant_tests.log', 'progress_tests.log', 'browser_qa.log', 'video_check.log', 'blender_checks.log', 'export_model_dump.log', 'generate_drawings.log']) {
    if (!exists('logs/' + log) || fs.statSync(path.join(EXP, 'logs', log)).size < 30) bad.push('log missing ' + log);
  }
  add('DC08', '专项验证 JSON/日志齐全且六场景双变体结果与当前模型一致', bad.length === 0, bad.join('; ') || 'model 63/63 + wide 63/63; neg20 node22 hash18 variant126 progress7 browser29 blender230');
} catch (e) { add('DC08', '专项结果一致性', false, String(e)); }

const passed = results.filter(r => r.ok).length;
const report = { stage: 'ARCH-19', generated_by: 'tests/check_document_consistency.mjs', generated_at: new Date().toISOString(), checks: results.map(r => ({ id: r.id, name: r.name, ok: r.ok, detail: r.detail })), passed, total: results.length, ok: passed === results.length };
fs.writeFileSync(path.join(EXP, 'validation', 'document_consistency_report.json'), JSON.stringify(report, null, 2) + '\n');
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
fs.appendFileSync(path.join(EXP, 'logs', 'document_consistency.log'), `[${report.generated_at}] DOC CONSISTENCY ${passed}/${results.length} ok=${report.ok}\n`);
for (const r of results) { console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.name} :: ${r.detail}`); if (!r.ok) fs.appendFileSync(path.join(EXP, 'logs', 'document_consistency.log'), `FAIL ${r.id} ${r.name} :: ${r.detail}\n`); }
console.log(`DOCUMENT CONSISTENCY ${passed}/${results.length} ok=${report.ok}`);
if (!report.ok) process.exitCode = 1;