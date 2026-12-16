// ARCH-19 最终证据链审计（AUD01～AUD24）；逐项完整输出同时追加到 logs/final_run_ARCH19.log 与 logs/final_audit.log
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
const BASE = '73b9ee779260e49f55a93ce3fdb98e60449a28c3';
const read = rel => fs.readFileSync(path.join(EXP, rel), 'utf8');
const readRepo = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(EXP, rel));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const Model = require('../src/core/model19.js');
const Config = require('../config/floor_system.js');
const git = args => spawnSync('git', ['-C', REPO, ...args], { encoding: 'utf8' });
const results = [];
const add = (id, name, ok, detail) => results.push({ id, name, ok: !!ok, detail: detail || '' });
const parse = (rel) => JSON.parse(read(rel));

try {
  const branch = git(['branch', '--show-current']).stdout.trim();
  add('AUD01', '当前分支为 learning/architecture-foundation-07', branch === 'learning/architecture-foundation-07', branch);
  const anc = git(['merge-base', '--is-ancestor', BASE, 'HEAD']).status === 0;
  add('AUD02', '基线 73b9ee7 为当前 HEAD 祖先（从 ARCH-18 归档后 HEAD 分出）', anc, `HEAD=${git(['rev-parse', 'HEAD']).stdout.trim()}`);
  const mainL = git(['rev-parse', 'main']).stdout.trim(), mainR = git(['rev-parse', 'origin/main']).stdout.trim();
  add('AUD03', 'main 与 origin/main 保持基线不变', mainL === '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f' && mainR === mainL, `main=${mainL} origin/main=${mainR}`);
  const prot = []; for (let i = 1; i <= 6; i++) prot.push(`experiments/ArchitectureFoundation0${i}`);
  const diffProt = git(['diff', '--name-only', BASE, '--', ...prot]).stdout.trim();
  const arch18Commit = git(['cat-file', '-t', 'fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50']).stdout.trim();
  add('AUD04', 'ARCH-01～18 历史实验目录与 ARCH-18 正式归档成果未修改', !diffProt && arch18Commit === 'commit', `diff=${diffProt || 'none'} arch18_commit=${arch18Commit}`);
  const diffStd = git(['diff', '--name-only', BASE, '--', '00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md', '00_Overview/STATUS_SYSTEM.md']).stdout.trim();
  add('AUD05', '跨领域统一验收标准与状态体系未修改', !diffStd, diffStd || 'unchanged');
} catch (e) { add('AUD01', 'git 保护检查异常', false, String(e)); }

// 模型与验证结果
try {
  const expected = { A: ['11d1a128', '23e1b98c'], B: ['f1df52a1', '0e33878b'], C: ['6b720092', 'f7fb19ea'], D: ['0a87efaf', '779a3b3c'], E: ['4c82f18c', 'a4d464ed'], F: ['89a9d31a', 'f1e0c29d'] };
  const bad = [];
  for (const sid of Model.SCENES) {
    const s = Model.build(sid, 'standard'), w = Model.build(sid, 'wide');
    if (s.hash !== expected[sid][0]) bad.push(sid + '/std=' + s.hash);
    if (w.hash !== expected[sid][1]) bad.push(sid + '/wide=' + w.hash);
    if (s.hash === w.hash) bad.push(sid + '/same-variant-hash');
  }
  add('AUD06', '六类独立场景 current 模型存在且标准/宽变体哈希与基准一致', bad.length === 0 && Object.keys(Config.variants).length === 2, bad.join('; ') || '6 scenes x 2 variants hashes ok');
} catch (e) { add('AUD06', '六场景模型检查异常', false, String(e)); }

const m = parse('validation/model_structure_checks.json');
add('AUD07', '模型结构/关系检查 standard 63/63、wide 63/63、FAIL=0、NA 单列', m.all_scenes_ok && m.totals.passed === 63 && m.totals.applicable === 63 && m.totals.failed === 0 && m.totals.not_applicable === 135 && m.totals.checks === 198, JSON.stringify(m.totals));
const vt = parse('validation/variant_test_results.json');
add('AUD08', '参数变体同一规则验证 126/126 PASS（standard/wide 各 63）', vt.ok && vt.variants.standard.passed === 63 && vt.variants.wide.passed === 63 && vt.variants.standard.failed === 0 && vt.variants.wide.failed === 0, `standard=${vt.variants.standard.passed}/63 wide=${vt.variants.wide.passed}/63`);
const neg = parse('validation/negative_test_results.json');
add('AUD09', '负向测试 20/20 捕获真实错误（删构件/错位/删关系/改标签等）', neg.ok && neg.passed === 20 && neg.failed === 0 && neg.total === 20, `${neg.passed}/${neg.total}`);
const nt = parse('validation/node_test_results.json');
add('AUD10', 'Node 专项测试 22/22（单位/坐标/判别器/变体/层次/哈希）', nt.ok && nt.passed === 22 && nt.failed === 0, `${nt.passed}/${nt.total}`);
const ht = parse('validation/hash_test_results.json');
add('AUD11', '哈希确定性 18/18（同参一致、双变体差异、双变体检查）', ht.ok && ht.passed === 18 && ht.failed === 0, `${ht.passed}/${ht.total}`);
const pt = parse('validation/progress_state_tests.json');
add('AUD12', '进度状态 7/7（A/C/E 纯函数装配、固定相机无 camera 参数）', pt.ok && pt.passed === 7 && pt.fixed_camera === true, `passed=${pt.passed}/${pt.total} fixed_camera=${pt.fixed_camera}`);
const bl = parse('validation/blender_geometry_report.json');
const blendExists = exists('assets/ARCH19_floor_library.blend') && fs.statSync(path.join(EXP, 'assets/ARCH19_floor_library.blend')).size > 100000;
add('AUD13', 'Blender 几何检查 6 场景 230 对象通过且 .blend 资产存在', bl.ok && bl.total_objects === 230 && Object.keys(bl.scenes).length === 6 && blendExists, `objects=${bl.total_objects} blend=${blendExists}`);
const br = parse('validation/browser_qa_report.json');
const shots = parse('validation/scene_screenshots.json');
const shotOk = shots.screenshots.length === 7 && shots.screenshots.every(s => exists(s.file) && sha256(path.join(EXP, s.file)) === s.sha256);
add('AUD14', '浏览器 QA 29/29、零页面错误、7 张截图哈希一致', br.ok && br.passed === 29 && br.total === 29 && shotOk && br.checks.some(c => c.name === 'NO PAGE ERRORS' && c.ok), `qa=${br.passed}/${br.total} shots=${shots.screenshots.length}`);
const vr = parse('validation/video_render_report.json');
const mp4Path = path.join(EXP, vr.video);
const mp4Ok = fs.existsSync(mp4Path) && sha256(mp4Path) === vr.sha256;
add('AUD15', '视频检查 10/10：360 帧 12.0s 1280×720 30fps H.264、无冻结、SHA 绑定', vr.ok && vr.passed === 10 && vr.total === 10 && vr.frameCount === 360 && Math.abs(vr.duration - 12) < 0.05 && vr.width === 1280 && vr.height === 720 && vr.fps === '30/1' && vr.codec === 'h264' && vr.freeze_detected === false && mp4Ok, `sha=${vr.sha256.slice(0, 12)} freeze=${vr.freeze_detected}`);
const ve = parse('validation/video_frame_object_evidence.json');
const veCh = ['A', 'C', 'E'].every(k => ve.context.object_state.per_chapter[k].changedPairs === 119 && ve.context.object_state.per_chapter[k].unchangedPairs === 0);
add('AUD16', '逐帧对象证据：360 帧、A/C/E 各 119/119 帧对真实几何变化、固定相机', ve.ok && ve.context.object_state.frames.length === 360 && veCh && vr.keyframes.length === 13, JSON.stringify(ve.context.object_state.per_chapter));
const svgs = fs.readdirSync(path.join(EXP, 'drawings')).filter(f => f.endsWith('.svg'));
const svgOk = svgs.length === 9 && svgs.every(f => fs.readFileSync(path.join(EXP, 'drawings', f), 'utf8').startsWith('<svg')) && exists('renders/views/compare_view.png');
add('AUD17', 'SVG 图纸 9 张与统一对比视图截图存在', svgOk, `svg=${svgs.length} compare_view=${exists('renders/views/compare_view.png')}`);
const rm = parse('validation/render_manifest.json');
const manifestVideo = rm.files.find(f => f.path === vr.video);
add('AUD18', '渲染清单 allOk=true、13/13 校验通过、视频 SHA256 与当前文件一致', rm.allOk && rm.checks.every(c => c.ok) && rm.checks.length === 13 && manifestVideo && manifestVideo.sha256 === vr.sha256, `files=${rm.files.length} allOk=${rm.allOk}`);
const dc = parse('validation/document_consistency_report.json');
add('AUD19', '文档一致性检查 8/8 PASS', dc.ok && dc.passed === 8 && dc.total === 8 && dc.checks.every(c => c.ok), `${dc.passed}/${dc.total}`);

// 文档、真实性、GAP
try {
  const lessons = Array.from({ length: 8 }, (_, i) => `lessons/ARCH-19-0${i + 1}.md`);
  const kdocs = fs.readdirSync(path.join(EXP, 'knowledge')).filter(f => f.endsWith('.md'));
  const bad = [];
  if (!lessons.every(f => exists(f) && fs.statSync(path.join(EXP, f)).size > 800)) bad.push('lessons');
  if (!exists('lessons/GLOSSARY.md') || !exists('README.md') || !exists('STAGE22_REPORT.md')) bad.push('glossary/readme/report');
  const req = ['## 1. 学习目标', '## 2. 基本原理', '## 3. 真实构件组成', '## 4. 典型构造', '## 5. 三维建模方法', '## 6. 参数和量级', '## 7. 常见错误', '## 8. 已验证内容', '## 9. 教学假设', '## 10. 未验证内容', '## 11. 参考资料与来源链接'];
  if (kdocs.length !== 8 || !kdocs.every(f => { const t = read('knowledge/' + f); return req.every(h => t.includes(h)); })) bad.push('knowledge structure');
  add('AUD20', '八课 + 术语表 + 8 份知识文档（每份 11 节）+ README/STAGE22 齐全', bad.length === 0, bad.join('; ') || 'lessons=8 knowledge=8');
} catch (e) { add('AUD20', '文档完整性异常', false, String(e)); }
try {
  const report = read('STAGE22_REPORT.md'), readme = read('README.md'), idx = readRepo('00_Overview/INDEX.md'), rm = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
  const ok = report.includes('当前状态：**开发完成 / 待独立审核**') && readme.includes('当前状态：**开发完成 / 待独立审核**') && report.includes('STRUCTURE_VALIDATED') && !/真实性等级[：: ]+\*{0,2}(PHYSICS_VALIDATED|ENGINEERING_VALIDATED)/.test(report + readme) && idx.includes('ARCH-19 楼盖体系与楼板类型 开发完成 / 待独立审核') && rm.includes('开发完成 / 待独立审核') && !/当前状态：\*\*正式通过 \/ 已归档/.test(report + readme);
  add('AUD21', '真实性等级 STRUCTURE_VALIDATED；ARCH-19 开发完成/待独立审核，未提前归档', ok, 'STRUCTURE_VALIDATED; status 开发完成 / 待独立审核');
} catch (e) { add('AUD21', '真实性/状态口径异常', false, String(e)); }
try {
  const gaps = readRepo('00_Overview/GAPS.md'); const bad = [];
  for (let n = 123; n <= 156; n++) if (!new RegExp(`\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`).test(gaps)) bad.push('GAP-' + n);
  const hasNew = [149, 150, 151, 152, 153, 154, 155, 156].every(n => new RegExp(`\\| GAP-${n} \\|`).test(gaps));
  add('AUD22', '历史 GAP-123～148 保持 OPEN；新增 GAP-149～156 全部 OPEN', bad.length === 0 && hasNew && gaps.includes('| GAP-114 |'), bad.join(',') || '123..156 OPEN');
} catch (e) { add('AUD22', 'GAP 状态异常', false, String(e)); }
try {
  const logs = { model: 'logs/model_checks.log', variant: 'logs/variant_tests.log', node: 'logs/node_tests.log', negative: 'logs/negative_tests.log', hash: 'logs/hash_tests.log', progress: 'logs/progress_tests.log', browser: 'logs/browser_qa.log', video: 'logs/video_check.log', blender: 'logs/blender_checks.log', doc: 'logs/document_consistency.log' };
  const need = { model: 'TOTAL scenes=6 PASS=63/63 FAIL=0 NA=135 all_scenes_ok=true', variant: 'standard=63/63 wide=63/63 ok=true', node: 'Node tests 22/22 ok=true', negative: 'Negative tests caught 20/20 ok=true', hash: 'Hash/variant tests 18/18 ok=true', progress: 'Progress tests 7/7 ok=true', browser: 'BROWSER QA 29/29 ok=true', video: 'VIDEO CHECK 10/10 ok=true', blender: 'objects=230 ok=True', doc: 'DOC CONSISTENCY 8/8 ok=true' };
  const bad = Object.keys(logs).filter(k => !exists(logs[k]) || !read(logs[k]).includes(need[k]));
  add('AUD23', '真实测试日志最新摘要与各权威 JSON 一致', bad.length === 0, bad.join(',') || '10 logs consistent');
} catch (e) { add('AUD23', '日志一致性异常', false, String(e)); }
try {
  const dump = parse('assets/model_dump.json'); const bad = [];
  for (const sid of Model.SCENES) for (const v of ['standard', 'wide']) { const live = Model.build(sid, v); const d = dump.variants[v].scenes[sid]; if (!d || d.hash !== live.hash || d.components !== live.components.length || d.relations !== live.relations.length || d.openings !== live.openings.length) bad.push(`${sid}/${v}`); }
  const status = git(['status', '--porcelain']).stdout; const allowed = [];
  for (const line of status.split(/\r?\n/)) { if (!line.trim()) continue; const rel = line.slice(3).replace(/\\/g, '/').trim(); if (rel.endsWith('.miora')) continue; if (rel.startsWith('experiments/ArchitectureFoundation07/') || rel === '.gitignore' || ['00_Overview/INDEX.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', '00_Overview/CHANGELOG.md', '00_Overview/GAPS.md'].includes(rel)) continue; allowed.push(rel); }
  const diffMiora = git(['diff', '--name-only', BASE, '--', '*.miora']).stdout.trim();
  add('AUD24', 'model_dump 与当前模型双变体一致；改动范围仅限 ARCH-19/总览/.gitignore，无越界或新增 .miora', bad.length === 0 && allowed.length === 0 && !diffMiora, bad.concat(allowed).join(',') || 'dump match; scope allowed');
} catch (e) { add('AUD24', '模型导出/范围检查异常', false, String(e)); }

const passed = results.filter(r => r.ok).length;
const audit = { stage: 'ARCH-19', generated_by: 'tests/final_audit.mjs', generated_at: new Date().toISOString(), branch: 'learning/architecture-foundation-07', baseline: BASE, head: git(['rev-parse', 'HEAD']).stdout.trim(), results, passed, total: results.length, ok: passed === results.length };
fs.writeFileSync(path.join(EXP, 'validation', 'final_audit.json'), JSON.stringify(audit, null, 2) + '\n');
const lines = [`[${audit.generated_at}] ARCH-19 FINAL AUDIT branch=${audit.branch} head=${audit.head}`, ...results.map(r => `${r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.name} :: ${r.detail}`), `[${audit.generated_at}] FINAL AUDIT RESULT ${passed}/${results.length} ok=${audit.ok}`].join('\n') + '\n';
fs.appendFileSync(path.join(EXP, 'logs', 'final_run_ARCH19.log'), lines);
fs.appendFileSync(path.join(EXP, 'logs', 'final_audit.log'), lines);
process.stdout.write(lines);
if (!audit.ok) process.exitCode = 1;