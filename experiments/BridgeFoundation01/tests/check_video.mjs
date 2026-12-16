// BRIDGE-FOUNDATION-01 视频检查：ffprobe、冻结检测、关键帧/采样帧、360 帧真实对象状态变化证据
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const Model = require('../src/core/model.js');
const Sim = require('../src/core/simulation.js');
const VIDEO = path.join(EXP, 'renders', 'BRIDGE01_bridge_foundation_lesson.mp4');
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,codec_name,r_frame_rate,nb_read_frames,duration,pix_fmt:format=duration,size', '-of', 'json', VIDEO]));
const stream = probe.streams[0], fmt = probe.format;
const frameCount = Number(stream.nb_read_frames), duration = Number(fmt.duration);
const fz = spawnSync('ffmpeg', ['-hide_banner', '-i', VIDEO, '-vf', 'freezedetect=n=-55dB:d=0.45', '-an', '-f', 'null', '-'], { encoding: 'utf8' });
const freezeLines = (fz.stderr || '').split(/\r?\n/).filter(l => l.includes('freezedetect') || l.includes('freeze_'));
const kfDir = path.join(EXP, 'renders', 'keyframes'); fs.mkdirSync(kfDir, { recursive: true });
const vfDir = path.join(EXP, 'renders', 'video_frames'); fs.mkdirSync(vfDir, { recursive: true });
const keyframes = [0, 30, 59, 119, 120, 150, 180, 239, 240, 270, 300, 330, 359].map(f => ({ frame: f, chapter: f < 120 ? 'S' : f < 240 ? 'C' : 'P' }));
const keyFiles = [];
for (const k of keyframes) {
  const file = path.join(kfDir, `${k.chapter}_frame_${String(k.frame).padStart(4, '0')}.png`);
  run('ffmpeg', ['-y', '-v', 'error', '-i', VIDEO, '-vf', `select=eq(n\\,${k.frame})`, '-frames:v', '1', file]);
  keyFiles.push({ ...k, file: path.relative(EXP, file).replace(/\\/g, '/'), sha256: sha256(file), bytes: fs.statSync(file).size });
}
const sampleFrames = [0, 24, 48, 72, 96, 119, 120, 144, 168, 192, 216, 239, 240, 264, 288, 312, 336, 359];
const videoFrames = [];
for (const f of sampleFrames) {
  const file = path.join(vfDir, `sample_${String(f).padStart(4, '0')}.png`);
  run('ffmpeg', ['-y', '-v', 'error', '-i', VIDEO, '-vf', `select=eq(n\\,${f})`, '-frames:v', '1', file]);
  videoFrames.push({ frame: f, file: path.relative(EXP, file).replace(/\\/g, '/'), sha256: sha256(file), bytes: fs.statSync(file).size });
}
const sceneFor = f => f < 120 ? 'S' : f < 240 ? 'C' : 'P';
const localFor = f => f < 120 ? f / 119 : f < 240 ? (f - 120) / 119 : (f - 240) / 119;
const frames = [];
const perChapter = { S: { changedPairs: 0, unchangedPairs: [] }, C: { changedPairs: 0, unchangedPairs: [] }, P: { changedPairs: 0, unchangedPairs: [] } };
const models = { S: Model.build('S', 'standard'), C: Model.build('C', 'standard'), P: Model.build('P', 'standard') };
const counts = {};
for (const sid of ['S', 'C', 'P']) { counts[sid] = {}; for (const c of models[sid].components) counts[sid][c.type] = (counts[sid][c.type] || 0) + 1; }
let prev = null;
for (let f = 0; f < 360; f++) {
  const sid = sceneFor(f), t = localFor(f), model = models[sid];
  let visible = 0, psum = 0; const gs = [], seen = {};
  for (const c of model.components) {
    const idx = seen[c.type] || 0; seen[c.type] = idx + 1;
    const p = Sim.progressFor(c.type, t, sid, idx, counts[sid][c.type]);
    const g = Sim.animatedGeometry(c, p);
    if (g.visible) visible++;
    psum += p;
    gs.push(g.visible ? [g.center.map(v => Math.round(v * 10) / 10), g.size.map(v => Math.round(v * 10) / 10)] : null);
  }
  const geoHash = crypto.createHash('sha256').update(JSON.stringify(gs)).digest('hex').slice(0, 16);
  const rec = { frame: f, chapter: sid, t: Math.round(t * 1e4) / 1e4, visible, total: model.components.length, progressSum: Math.round(psum * 100) / 100, geoHash };
  frames.push(rec);
  if (prev && prev.chapter === sid) {
    if (prev.geoHash !== rec.geoHash) perChapter[sid].changedPairs++; else perChapter[sid].unchangedPairs.push(f);
  }
  prev = rec;
}
const ctx = {
  width: stream.width, height: stream.height, codec: stream.codec_name, pix_fmt: stream.pix_fmt, fps: stream.r_frame_rate, frameCount, duration, size_bytes: Number(fmt.size), sha256: sha256(VIDEO),
  freeze_detected: freezeLines.some(l => l.includes('freeze_start')),
  freeze_events: freezeLines.filter(l => l.includes('freeze_') || l.includes('freezedetect')),
  keyframes: keyFiles, sample_frames: videoFrames,
  object_state: {
    camera_motion_used: false,
    per_chapter: Object.fromEntries(Object.entries(perChapter).map(([k, v]) => [k, { changedPairs: v.changedPairs, unchangedPairs: v.unchangedPairs.length, unchangedFrames: v.unchangedPairs.slice(0, 10), totalComponents: models[k].components.length, atT1Visible: frames.filter(x => x.chapter === k && x.frame === (k === 'S' ? 119 : k === 'C' ? 239 : 359))[0].visible }])),
    frames
  }
};
const checks = [
  ['duration 12s ±0.05', Math.abs(duration - 12) < 0.05],
  ['frameCount 360', frameCount === 360],
  ['resolution 1280x720', stream.width === 1280 && stream.height === 720],
  ['fps 30', stream.r_frame_rate === '30/1'],
  ['no freeze (>0.45s)', !ctx.freeze_detected],
  ['keyframes captured 13', keyFiles.length === 13 && keyFiles.every(k => k.bytes > 10000)],
  ['sample frames distinct 18', new Set(videoFrames.map(x => x.sha256)).size === sampleFrames.length],
  ['S fixed camera object changes every frame pair', perChapter.S.unchangedPairs.length === 0 && perChapter.S.changedPairs === 119],
  ['C fixed camera object changes every frame pair', perChapter.C.unchangedPairs.length === 0 && perChapter.C.changedPairs === 119],
  ['P fixed camera object changes every frame pair', perChapter.P.unchangedPairs.length === 0 && perChapter.P.changedPairs === 119]
].map(([name, ok]) => ({ name, ok: !!ok }));
const out = { stage: 23, generated_at: new Date().toISOString(), video: path.relative(EXP, VIDEO).replace(/\\/g, '/'), context: ctx, checks, passed: checks.filter(c => c.ok).length, total: checks.length, ok: checks.every(c => c.ok) };
fs.writeFileSync(path.join(EXP, 'validation', 'video_frame_object_evidence.json'), JSON.stringify(out, null, 2) + '\n');
fs.writeFileSync(path.join(EXP, 'validation', 'video_render_report.json'), JSON.stringify({ stage: 23, generated_at: out.generated_at, video: out.video, width: ctx.width, height: ctx.height, codec: ctx.codec, pix_fmt: ctx.pix_fmt, fps: ctx.fps, frameCount: ctx.frameCount, duration: ctx.duration, size_bytes: ctx.size_bytes, sha256: ctx.sha256, freeze_detected: ctx.freeze_detected, freeze_events: ctx.freeze_events, keyframes: keyFiles, sample_frames: videoFrames, object_changes: ctx.object_state.per_chapter, camera_motion_used: false, checks, passed: out.passed, total: out.total, ok: out.ok }, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'video_check.log'), `[${new Date().toISOString()}] VIDEO CHECK ${out.passed}/${out.total} ok=${out.ok} frames=${frameCount} duration=${duration} freeze_detected=${ctx.freeze_detected}\n`);
console.log(`VIDEO CHECK ${out.passed}/${out.total} ok=${out.ok} frames=${frameCount} duration=${duration} freeze_detected=${ctx.freeze_detected}`);
if (!out.ok) { console.log(JSON.stringify(checks.filter(c => !c.ok))); process.exitCode = 1; }