import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const sha256 = (full) => crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
const relExp = (full) => path.relative(EXP, full).replace(/\\/g, '/');
const entries = [];
const addFile = (full, group) => {
  if (!fs.existsSync(full)) throw new Error(`missing file: ${full}`);
  const st = fs.statSync(full);
  entries.push({ group, path: relExp(full), bytes: st.size, sha256: sha256(full) });
};
const list = (dir, filter) => fs.readdirSync(path.join(EXP, dir)).filter(filter).sort();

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
// 4. validation reports
const validationFiles = list('validation', f => f.endsWith('.json') && f !== 'render_manifest.json');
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
chk('RM09', validationFiles.length >= 11, `validation reports bound=${validationFiles.length}`);
chk('RM10', entries.every(e => fs.existsSync(path.join(EXP, e.path)) && sha256(path.join(EXP, e.path)) === e.sha256), 'all manifest entries re-hash on disk');
chk('RM11', sampleEntries.length === 18 && sampleEntries.every(k => { const m = vr.sample_frames.find(x => path.basename(x.file) === path.basename(k.path)); return m && m.sha256 === k.sha256 && m.bytes === k.bytes; }), `sample_frames=${sampleEntries.length} (expected 18) all SHA256/bytes match video_render_report.json`);

const passed = checks.filter(c => c.status === 'PASS').length;
const manifest = {
  generated_by: 'tests/write_render_manifest.mjs',
  generated_at: new Date().toISOString(),
  stage: 23,
  branch: 'learning/bridge-foundation-01',
  allOk: passed === checks.length,
  totals: { files: entries.length, checks: checks.length, passed, failed: checks.length - passed },
  video_sha256: videoEntry?.sha256,
  entries,
  checks,
};
fs.writeFileSync(path.join(EXP, 'validation', 'render_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
const lines = [`[${manifest.generated_at}] BRIDGE-FOUNDATION-01 render manifest: files=${entries.length} checks=${passed}/${checks.length} allOk=${manifest.allOk} video_sha256=${manifest.video_sha256}`];
for (const c of checks) lines.push(`[${c.status}] ${c.id} ${c.detail}`);
fs.appendFileSync(path.join(EXP, 'logs', 'render_manifest.log'), lines.join('\n') + '\n');
console.log(`Render manifest: files=${entries.length} checks=${passed}/${checks.length} allOk=${manifest.allOk}`);
for (const c of checks.filter(c => c.status === 'FAIL')) console.log(`FAIL ${c.id} ${c.detail}`);
process.exit(manifest.allOk ? 0 : 1);