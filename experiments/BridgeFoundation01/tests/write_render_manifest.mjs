import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const RUN_ID = process.env.STAGE23_ARCHIVE_RUN_ID || '';
const GENERATED_AT = new Date().toISOString();
const sha256 = (full) => crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
const relExp = (full) => path.relative(EXP, full).replace(/\\/g, '/');
const relRoot = (full) => path.relative(ROOT, full).replace(/\\/g, '/');
const entries = [];
const addFile = (full, group) => {
  if (!fs.existsSync(full)) throw new Error(`missing file: ${full}`);
  const st = fs.statSync(full);
  entries.push({ group, path: relExp(full), bytes: st.size, sha256: sha256(full) });
};
const list = (dir, filter) => fs.readdirSync(path.join(EXP, dir)).filter(filter).sort();

// 明确的归档自引用排除规则：
// - render_manifest.json 是清单自身，不能绑定自身哈希；
// - archive_consistency_report.json 与 logs/archive_consistency.log 是步骤 3（渲染清单之后）生成的归档自引用证据，
//   纳入清单会形成“清单 -> 归档报告 -> 清单”的循环依赖，并导致清单文件数与归档报告读取数不一致；
// - 其余普通课程、模型、图纸、视频、测试报告与日志均照常绑定，不做规避性排除。
const EXCLUDED_SELF_EVIDENCE = [
  { path: 'validation/render_manifest.json', reason: '渲染清单不能绑定自身（自引用）' },
  { path: 'validation/archive_consistency_report.json', reason: '步骤 3 在渲染清单之后生成，绑定它会形成循环依赖并导致文件数与时间顺序错乱' },
  { path: 'logs/archive_consistency.log', reason: '归档一致性检查日志由步骤 3 生成，属归档自引用证据，不纳入渲染清单哈希绑定' },
];
const EXCLUDED_JSON_BASENAMES = new Set(['render_manifest.json', 'archive_consistency_report.json']);

// 步骤 2 必须先读取步骤 1 的最终文档路径报告，并把它作为本轮验证输入记录到清单中。
const dpRel = 'validation/document_path_report.json';
const dpPath = path.join(EXP, dpRel);
if (!fs.existsSync(dpPath)) throw new Error(`missing final document_path_report: ${dpRel}`);
const dpRaw = fs.readFileSync(dpPath);
const dp = JSON.parse(dpRaw.toString('utf8'));
const dpSha = crypto.createHash('sha256').update(dpRaw).digest('hex');

// 1. model assets
addFile(path.join(EXP, 'assets', 'model_dump.json'), 'model');
addFile(path.join(EXP, 'assets', 'BRIDGE01_bridge_library.blend'), 'model');
// 2. video and keyframes
addFile(path.join(EXP, 'renders', 'BRIDGE01_bridge_foundation_lesson.mp4'), 'video');
for (const f of list('renders/keyframes', f => f.endsWith('.png'))) addFile(path.join(EXP, 'renders', 'keyframes', f), 'keyframe');
for (const f of list('renders/video_frames', f => f.endsWith('.png'))) addFile(path.join(EXP, 'renders', 'video_frames', f), 'sample_frame');
for (const f of list('renders/views', f => f.endsWith('.png'))) addFile(path.join(EXP, 'renders', 'views', f), 'screenshot');
// 3. drawings
const drawings = list('drawings', f => f.endsWith('.svg'));
for (const f of drawings) addFile(path.join(EXP, 'drawings', f), 'drawing');
// 4. validation reports (explicitly excluding self-referential archive evidence only)
const validationFiles = list('validation', f => f.endsWith('.json') && !EXCLUDED_JSON_BASENAMES.has(f));
for (const f of validationFiles) addFile(path.join(EXP, 'validation', f), 'validation');
// 5. core config and docs
for (const f of ['config/bridge_params.js', 'README.md', 'CONVENTIONS.md', 'STAGE23_REPORT.md', 'tests/README.md']) addFile(path.join(EXP, f), 'document');

const dump = JSON.parse(fs.readFileSync(path.join(EXP, 'assets', 'model_dump.json'), 'utf8'));
const vr = JSON.parse(fs.readFileSync(path.join(EXP, 'validation', 'video_render_report.json'), 'utf8'));
const bq = JSON.parse(fs.readFileSync(path.join(EXP, 'validation', 'browser_qa_report.json'), 'utf8'));
const sc = JSON.parse(fs.readFileSync(path.join(EXP, 'validation', 'scene_screenshots.json'), 'utf8'));
const videoEntry = entries.find(e => e.path === 'renders/BRIDGE01_bridge_foundation_lesson.mp4');
const keyframeEntries = entries.filter(e => e.group === 'keyframe');
const sampleEntries = entries.filter(e => e.group === 'sample_frame');
const viewEntries = entries.filter(e => e.group === 'screenshot');
const dpEntry = entries.find(e => e.path === dpRel);
const excludedBoundEntries = entries.filter(e => EXCLUDED_SELF_EVIDENCE.some(x => x.path === e.path));

const checks = [];
const chk = (id, ok, detail) => checks.push({ id, status: ok ? 'PASS' : 'FAIL', detail });
const scenes = ['S', 'C', 'H', 'A', 'P'];
chk('RM01', scenes.every(s => dump.scenes && dump.scenes[s] && dump.scenes[s].hash && dump.scenes[s].components && dump.scenes[s].relations), 'model_dump contains S/C/H/A/P hashes/components/relations');
chk('RM02', drawings.length === 21, `drawings=${drawings.length} (expected 21)`);
chk('RM03', keyframeEntries.length === 13, `keyframes=${keyframeEntries.length} (expected 13)`);
chk('RM04', viewEntries.length === 6, `screenshots=${viewEntries.length} (expected 6)`);
chk('RM05', videoEntry && videoEntry.sha256 === vr.sha256 && videoEntry.bytes === vr.size_bytes, `manifestVideoSha=${videoEntry?.sha256} reportSha=${vr.sha256} bytes=${videoEntry?.bytes}/${vr.size_bytes}`);
chk('RM06', keyframeEntries.every(k => { const m = vr.keyframes.find(x => path.basename(x.file) === path.basename(k.path)); return m && m.sha256 === k.sha256 && m.bytes === k.bytes; }), 'all 13 keyframe SHA256/bytes match video_render_report.json');
chk('RM07', viewEntries.length === sc.screenshots.length && sc.screenshots.every(s => { const p = path.basename(s.file || s.path || s); return viewEntries.some(v => path.basename(v.path) === p); }), 'scene_screenshots entries match files on disk');
chk('RM08', bq.ok === true && vr.ok === true, `browserOk=${bq.ok} videoOk=${vr.ok}`);
chk('RM09', validationFiles.length >= 10 && validationFiles.includes('document_path_report.json') && !validationFiles.includes('render_manifest.json') && !validationFiles.includes('archive_consistency_report.json'), `validation reports bound=${validationFiles.length}; excluded self evidence=${EXCLUDED_SELF_EVIDENCE.map(x => x.path).join(',')}`);
chk('RM10', entries.every(e => fs.existsSync(path.join(EXP, e.path)) && sha256(path.join(EXP, e.path)) === e.sha256), 'all manifest entries re-hash on disk');
chk('RM11', sampleEntries.length === 18 && sampleEntries.every(k => { const m = vr.sample_frames.find(x => path.basename(x.file) === path.basename(k.path)); return m && m.sha256 === k.sha256 && m.bytes === k.bytes; }), `sample_frames=${sampleEntries.length} (expected 18) all SHA256/bytes match video_render_report.json`);
chk('RM12', dp.ok === true && dp.totals?.failed === 0 && dp.totals?.passed === dp.totals?.references_checked && dp.self_tests?.passed === dp.self_tests?.total && dp.self_tests?.failed === 0 && RUN_ID !== '' && dp.run_id === RUN_ID, `final document_path_report run=${dp.run_id} generated_at=${dp.generated_at} total=${dp.totals?.references_checked} PASS=${dp.totals?.passed} FAIL=${dp.totals?.failed} self=${dp.self_tests?.passed}/${dp.self_tests?.total}`);
chk('RM13', !!dpEntry && dpEntry.sha256 === dpSha && dpEntry.bytes === dpRaw.length && dp.run_id === RUN_ID, `manifest document_path_report entry sha256=${dpEntry?.sha256} actual=${dpSha} bytes=${dpEntry?.bytes}/${dpRaw.length}`);
chk('RM14', excludedBoundEntries.length === 0 && validationFiles.includes('document_path_report.json'), `excluded self evidence bound=${excludedBoundEntries.map(e => e.path).join(',') || 'none'}; document_path_report included=${validationFiles.includes('document_path_report.json')}`);

const passed = checks.filter(c => c.status === 'PASS').length;
const manifest = {
  generated_by: 'tests/write_render_manifest.mjs',
  generated_at: GENERATED_AT,
  run_id: RUN_ID || null,
  archive_verification_task: 'BRIDGE-STAGE23-ARCHIVE-EVIDENCE-FIX-01',
  step: 2,
  stage: 23,
  branch: 'learning/bridge-foundation-01',
  allOk: passed === checks.length,
  totals: { files: entries.length, checks: checks.length, passed, failed: checks.length - passed },
  video_sha256: videoEntry?.sha256,
  inputs: {
    document_path_report: {
      path: relRoot(dpPath),
      entry_path: dpRel,
      generated_at: dp.generated_at,
      run_id: dp.run_id ?? null,
      sha256: dpSha,
      bytes: dpRaw.length,
      ok: dp.ok,
      references_checked: dp.totals?.references_checked,
      passed: dp.totals?.passed,
      failed: dp.totals?.failed,
      self_tests_passed: dp.self_tests?.passed,
      self_tests_total: dp.self_tests?.total,
    },
  },
  binding_policy: {
    description: '渲染清单绑定普通模型/视频/图纸/文档/测试报告与文档路径报告；仅排除清单自身与步骤 3 才生成的归档自引用证据，避免循环依赖。',
    excluded_self_evidence: EXCLUDED_SELF_EVIDENCE,
  },
  excluded_self_evidence: EXCLUDED_SELF_EVIDENCE.map(x => x.path),
  entries,
  checks,
};
fs.writeFileSync(path.join(EXP, 'validation', 'render_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
const lines = [`[${manifest.generated_at}] run=${RUN_ID || 'UNSET'} BRIDGE-FOUNDATION-01 render manifest: files=${entries.length} checks=${passed}/${checks.length} allOk=${manifest.allOk} video_sha256=${manifest.video_sha256}`];
for (const c of checks) lines.push(`[${c.status}] ${c.id} ${c.detail}`);
const rmLogText = lines.join('\n') + '\n';
const rmLogFile = path.join(EXP, 'logs', 'render_manifest.log');
if (process.env.STAGE23_ARCHIVE_FRESH_LOG === '1') fs.writeFileSync(rmLogFile, rmLogText);
else fs.appendFileSync(rmLogFile, rmLogText);
console.log(`Render manifest: files=${entries.length} checks=${passed}/${checks.length} allOk=${manifest.allOk}`);
for (const c of checks.filter(c => c.status === 'FAIL')) console.log(`FAIL ${c.id} ${c.detail}`);
process.exit(manifest.allOk ? 0 : 1);