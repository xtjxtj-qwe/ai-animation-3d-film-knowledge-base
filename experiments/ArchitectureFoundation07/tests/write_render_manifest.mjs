// ARCH-19 渲染/交付清单：关键文件 SHA256 绑定与跨证据一致性检查
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(EXP, rel));
const sha256 = rel => crypto.createHash('sha256').update(read(rel)).digest('hex');
const Model = require('../src/core/model19.js');
const manifest = { stage: 'ARCH-19', branch: 'learning/architecture-foundation-07', generated_by: 'tests/write_render_manifest.mjs', generated_at: new Date().toISOString(), files: [], cross_checks: [], checks: [], allOk: false };
const addFile = rel => {
  const abs = path.join(EXP, rel);
  if (!fs.existsSync(abs)) { manifest.checks.push({ name: 'file exists ' + rel, ok: false }); return; }
  const st = fs.statSync(abs);
  manifest.files.push({ path: rel.replace(/\\/g, '/'), size: st.size, sha256: sha256(rel) });
};
// 代码/参数
['config/floor_system.js', 'src/core/model19.js', 'src/core/classifier.js', 'src/core/simulation19.js', 'src/validation/checks.js', 'src/scenes/scene.js', 'src/scenes/index.html', 'src/scenes/compare.html', 'src/scenes/control_panel.bundle.js', 'src/ui/panel.tsx', 'src/remotion/index.tsx'].forEach(addFile);
// 文档
['README.md', 'STAGE22_REPORT.md', 'CONVENTIONS.md', 'tests/README.md', 'lessons/GLOSSARY.md'].forEach(addFile);
for (let i = 1; i <= 8; i++) { addFile(`lessons/ARCH-19-0${i}.md`); }
for (const f of ['01_floor_system_classification.md', '02_one_way_two_way_plate.md', '03_beam_slab_support_load_path.md', '04_rib_waffle_flat_slab.md', '05_composite_steel_deck.md', '06_precast_floor.md', '07_openings_boundary_continuity.md', '08_modeling_errors_and_checks.md']) addFile('knowledge/' + f);
// 资产/图纸/视图/关键帧
addFile('assets/model_dump.json'); addFile('assets/ARCH19_floor_library.blend');
const drawings = fs.readdirSync(path.join(EXP, 'drawings')).filter(f => f.endsWith('.svg')).sort(); drawings.forEach(f => addFile('drawings/' + f));
const shots = JSON.parse(read('validation/scene_screenshots.json'));
shots.screenshots.forEach(s => addFile(s.file));
const videoReport = JSON.parse(read('validation/video_render_report.json'));
addFile(videoReport.video);
videoReport.keyframes.forEach(k => addFile(k.file));
videoReport.sample_frames.forEach(k => addFile(k.file));
// 验证报告与测试日志
['validation/model_structure_checks.json', 'validation/variant_test_results.json', 'validation/node_test_results.json', 'validation/negative_test_results.json', 'validation/hash_test_results.json', 'validation/progress_state_tests.json', 'validation/browser_qa_report.json', 'validation/blender_geometry_report.json', 'validation/video_render_report.json', 'validation/video_frame_object_evidence.json', 'validation/scene_screenshots.json', 'validation/document_consistency_report.json', 'logs/model_checks.log', 'logs/variant_tests.log', 'logs/node_tests.log', 'logs/negative_tests.log', 'logs/hash_tests.log', 'logs/progress_tests.log', 'logs/export_model_dump.log', 'logs/generate_drawings.log', 'logs/blender_checks.log', 'logs/browser_qa.log', 'logs/video_check.log', 'logs/document_consistency.log'].forEach(addFile);
const check = (name, ok, detail) => manifest.checks.push({ name, ok: !!ok, detail: detail || '' });
check('all listed files exist and non-zero', manifest.files.length > 40 && manifest.files.every(f => f.size > 0), `files=${manifest.files.length}`);
// 视频 SHA 与报告一致
const mp4Entry = manifest.files.find(f => f.path === videoReport.video);
check('video sha256 matches report', mp4Entry && mp4Entry.sha256 === videoReport.sha256, mp4Entry && mp4Entry.sha256);
check('video report ok 10/10', videoReport.ok && videoReport.passed === 10 && videoReport.total === 10, `${videoReport.passed}/${videoReport.total}`);
check('video keyframes hashes match report', videoReport.keyframes.every(k => manifest.files.find(f => f.path === k.file && f.sha256 === k.sha256)), `keyframes=${videoReport.keyframes.length}`);
check('video sample frames distinct 18 and hashes match', new Set(videoReport.sample_frames.map(k => k.sha256)).size === 18 && videoReport.sample_frames.every(k => manifest.files.find(f => f.path === k.file && f.sha256 === k.sha256)), `samples=${videoReport.sample_frames.length}`);
check('screenshots 7 hashes match scene_screenshots.json', shots.screenshots.length === 7 && shots.screenshots.every(s => manifest.files.find(f => f.path === s.file && f.sha256 === s.sha256)), `shots=${shots.screenshots.length}`);
check('video evidence no freeze & A/C/E 119/119 object changes', videoReport.freeze_detected === false && ['A', 'C', 'E'].every(k => videoReport.object_changes[k].changedPairs === 119 && videoReport.object_changes[k].unchangedPairs === 0), 'fixed camera object state');
// 模型 dump 与当前 Model.build 一致（双变体摘要）
const dump = JSON.parse(read('assets/model_dump.json'));
let dumpOk = true; const mismatches = [];
for (const sid of Model.SCENES) {
  for (const v of ['standard', 'wide']) {
    const m = Model.build(sid, v);
    const ds = dump.variants[v].scenes[sid];
    if (!ds || ds.hash !== m.hash || ds.components !== m.components.length || ds.relations !== m.relations.length || ds.openings !== m.openings.length) { dumpOk = false; mismatches.push(`${sid}/${v}`); }
  }
  if (dump.scenes[sid].hash !== Model.build(sid, 'standard').hash) { dumpOk = false; mismatches.push(`${sid}/standard full`); }
}
check('model_dump 六场景双变体 hash/counts 与当前模型一致', dumpOk, mismatches.join(',') || '6 scenes x 2 variants match');
// 静态证据报告
const br = JSON.parse(read('validation/browser_qa_report.json'));
check('browser QA 29/29 & zero page errors', br.ok && br.passed === 29 && br.total === 29, `${br.passed}/${br.total}`);
const bl = JSON.parse(read('validation/blender_geometry_report.json'));
check('blender 6 scenes 230 objects ok', bl.ok && bl.total_objects === 230 && Object.keys(bl.scenes).length === 6, `${bl.total_objects} objects`);
check('SVG drawings >= 8 and valid', drawings.length >= 8 && drawings.every(f => read('drawings/' + f).subarray(0, 4).toString() === '<svg'), `drawings=${drawings.length}`);
const dc = JSON.parse(read('validation/document_consistency_report.json'));
check('document consistency 8/8 PASS', dc.ok && dc.passed === 8 && dc.total === 8, `${dc.passed}/${dc.total}`);
const vt = JSON.parse(read('validation/variant_test_results.json'));
check('variant tests standard 63/63 & wide 63/63', vt.ok && vt.variants.standard.passed === 63 && vt.variants.wide.passed === 63, '126/126');
manifest.cross_checks = manifest.checks.map(c => ({ name: c.name, ok: c.ok }));
manifest.allOk = manifest.checks.every(c => c.ok);
fs.writeFileSync(path.join(EXP, 'validation', 'render_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'render_manifest.log'), `[${manifest.generated_at}] RENDER MANIFEST allOk=${manifest.allOk} files=${manifest.files.length} checks=${manifest.checks.filter(c => c.ok).length}/${manifest.checks.length}\n`);
for (const c of manifest.checks) console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name} :: ${c.detail || ''}`);
console.log(`RENDER MANIFEST allOk=${manifest.allOk} files=${manifest.files.length} checks=${manifest.checks.filter(c => c.ok).length}/${manifest.checks.length}`);
if (!manifest.allOk) process.exitCode = 1;