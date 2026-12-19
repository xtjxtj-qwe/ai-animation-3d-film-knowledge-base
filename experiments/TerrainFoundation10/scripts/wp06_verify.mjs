// WP-06 render verification: ffprobe metadata, hashes, proxy vs full status, key-frame extraction.
// Usage: node scripts/wp06_verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

function ffprobe(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,profile,pix_fmt,width,height,r_frame_rate,avg_frame_rate,nb_frames,duration,bit_rate', '-show_entries', 'format=duration,size,bit_rate,format_name', '-of', 'json', file], { encoding: 'utf8' });
  return JSON.parse(out);
}
function parseExit(logPath) {
  const txt = fs.readFileSync(logPath, 'utf8');
  const m = txt.match(/(PROXY|FULL)_EXIT=(\d+) SECONDS=(\d+)/);
  if (!m) return { exit: null, seconds: null, completed: false };
  return { exit: Number(m[2]), seconds: Number(m[3]), completed: true };
}
function logTail(logPath) {
  const txt = fs.readFileSync(logPath, 'utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
  return txt.slice(-6);
}

const variants = [
  { id: 'proxy', label: '代理版（960×540 预览，用于快速目视检查）', file: 'outputs/wp06/stage35_lesson_proxy.mp4', log: 'outputs/wp06/logs/render_proxy.txt', expect: { width: 960, height: 540, frames: 1080, fps: 30, duration: 36.0 }, crf: 28, concurrency: 1, scale: 0.5 },
  { id: 'full', label: '正式版（1920×1080 交付，30 fps，36.0 s）', file: 'outputs/wp06/stage35_lesson_full.mp4', log: 'outputs/wp06/logs/render_full.txt', expect: { width: 1920, height: 1080, frames: 1080, fps: 30, duration: 36.0 }, crf: 18, concurrency: 2, scale: 1 },
];

const out = {
  schema: 'stage35-wp06-render-report-v1',
  generated_at: new Date().toISOString(),
  composition: { id: 'Stage35Lesson', entry: 'visualization/remotion/src/index.tsx', fps: 30, width: 1920, height: 1080, duration_frames: 1080, duration_s: 36.0 },
  lesson_data: (() => {
    const p = path.join(ROOT, 'visualization/remotion/src/lesson_data.json');
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'outputs/wp06/lesson_data_manifest.json'), 'utf8'));
    return { path: rel(p), sha256: sha(p), manifest_sha256: m.lesson_data_sha256, matches_manifest: sha(p) === m.lesson_data_sha256, source_payload_hash: m.source_payload_hash, source_data_hash: m.source_data_hash, truth_label: m.truth_label };
  })(),
  variants: {},
  extracted_frames: [],
  note: 'Two render variants are recorded separately: proxy (preview) and full (deliverable). Both are real Remotion renders of the same composition; no value is injected at render time.',
};

for (const v of variants) {
  const abs = path.join(ROOT, v.file);
  const logAbs = path.join(ROOT, v.log);
  const proc = fs.existsSync(logAbs) ? parseExit(logAbs) : { exit: null, seconds: null, completed: false };
  const entry = { label: v.label, file: v.file, crf: v.crf, concurrency: v.concurrency, scale: v.scale, render_log: v.log, log_tail: fs.existsSync(logAbs) ? logTail(logAbs) : [] };
  if (fs.existsSync(abs) && proc.completed && proc.exit === 0) {
    const probe = ffprobe(abs);
    const st = probe.streams[0];
    const fmt = probe.format;
    const fpsNum = st.r_frame_rate.split('/').map(Number);
    const fps = fpsNum[1] ? fpsNum[0] / fpsNum[1] : Number(st.r_frame_rate);
    const nb = Number(st.nb_frames);
    const dur = Number(fmt.duration);
    const ok = st.width === v.expect.width && st.height === v.expect.height && nb === v.expect.frames && Math.abs(fps - v.expect.fps) < 1e-6 && Math.abs(dur - v.expect.duration) < 0.1;
    Object.assign(entry, {
      status: ok ? 'RENDERED' : 'RENDERED_METADATA_MISMATCH',
      render_seconds: proc.seconds,
      file_bytes: fs.statSync(abs).size,
      file_sha256: sha(abs),
      video: { codec: st.codec_name, profile: st.profile, pix_fmt: st.pix_fmt, width: st.width, height: st.height, fps, nb_frames: nb, duration_s: dur, bit_rate: Number(fmt.bit_rate || st.bit_rate || 0) },
      expected: v.expect,
      metadata_ok: ok,
    });
  } else {
    entry.status = 'NOT_RENDERED';
    entry.render_log_present = fs.existsSync(logAbs);
    entry.exit_code = proc.exit;
    entry.blocker = fs.existsSync(logAbs) ? 'render exited non-zero; see log_tail' : 'render log missing';
  }
  out.variants[v.id] = entry;
}

// Extract key frames from the full video for visual review (only if full render exists)
const fullAbs = path.join(ROOT, 'outputs/wp06/stage35_lesson_full.mp4');
if (fs.existsSync(fullAbs) && out.variants.full.status === 'RENDERED') {
  const frameDir = path.join(ROOT, 'outputs/wp06/frames');
  fs.mkdirSync(frameDir, { recursive: true });
  const times = [
    [1.5, 'title'],
    [5.0, 'initial_terrain'],
    [9.0, 'conditions'],
    [13.5, 'erosion_transport'],
    [18.5, 'redistribution_deposition'],
    [23.5, 'profile_ledger'],
    [29.5, 'cross_engine'],
    [34.5, 'provenance'],
  ];
  for (const [t, name] of times) {
    const outPng = path.join(frameDir, `frame_${String(Math.round(t * 10)).padStart(3, '0')}_${name}.png`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', fullAbs, '-frames:v', '1', outPng], { stdio: 'pipe' });
    out.extracted_frames.push({ t_s: t, name, file: rel(outPng), sha256: sha(outPng), bytes: fs.statSync(outPng).size });
  }
}

out.summary = {
  proxy_status: out.variants.proxy.status,
  full_status: out.variants.full.status,
  extracted_frames: out.extracted_frames.length,
  stills_check: fs.existsSync(path.join(ROOT, 'outputs/wp06/stills_check.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'outputs/wp06/stills_check.json'), 'utf8')).summary : null,
};
fs.writeFileSync(path.join(ROOT, 'outputs/wp06/wp06_render_report.json'), JSON.stringify(out, null, 2) + '\n');
console.log('WP06_VERIFY', JSON.stringify(out.summary));
if (out.variants.full.status !== 'RENDERED' || out.variants.proxy.status !== 'RENDERED') process.exit(1);
