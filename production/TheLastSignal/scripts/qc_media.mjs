// 成片媒体 QC：ffprobe 结构检查 + WAV 削波/同步能量检查 + 全片解码可播放性。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '..');
const mp4 = path.join(PROJECT, '03_Post/THE_LAST_SIGNAL.mp4');
const wav = path.join(PROJECT, '02_Render/audio/soundtrack.wav');
const SR = 48000, FPS = 24;
const checks = [];
function check(name, ok, expected, actual) {
  checks.push({ name, status: ok ? 'PASS' : 'FAIL', expected, actual });
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr || r.error}`);
  return r.stdout;
}

// 1) 结构
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4]));
const v = probe.streams.find((s) => s.codec_type === 'video');
const a = probe.streams.find((s) => s.codec_type === 'audio');
check('video codec h264', v?.codec_name === 'h264', 'h264', v?.codec_name);
check('resolution 1920x1080', v?.width === 1920 && v?.height === 1080, '1920x1080', `${v?.width}x${v?.height}`);
check('fps 24', v?.r_frame_rate === '24/1', '24/1', v?.r_frame_rate);
check('audio codec aac', a?.codec_name === 'aac', 'aac', a?.codec_name);
check('stereo', a?.channels === 2, 2, a?.channels);
check('audio sample rate 48k', Number(a?.sample_rate) === SR, SR, a?.sample_rate);
const duration = Number(probe.format?.duration);
check('duration 75s', Math.abs(duration - 75) < 0.15, '75±0.15s', duration);

const countOut = run('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', mp4]).trim();
check('video frame count 1800', Number(countOut) === 1800, 1800, Number(countOut));

// 2) 全片解码（可播放性）
const decode = spawnSync('ffmpeg', ['-v', 'error', '-i', mp4, '-f', 'null', '-'], { encoding: 'utf8' });
check('full decode no error', decode.status === 0 && !decode.stderr.trim(), 'exit=0, stderr empty', `exit=${decode.status}, stderr=${decode.stderr.trim().slice(0, 160)}`);

// 3) WAV 采样：削波 + 事件能量
const pcmBuf = spawnSync('ffmpeg', ['-v', 'error', '-i', wav, '-f', 'f32le', '-ac', '2', '-ar', String(SR), 'pipe:1'],
  { encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 });
if (pcmBuf.status !== 0) throw new Error(pcmBuf.stderr.toString());
const pcm = new Float32Array(pcmBuf.stdout.buffer.slice(pcmBuf.stdout.byteOffset, pcmBuf.stdout.byteOffset + pcmBuf.stdout.byteLength));
let clipped = 0, peak = 0;
for (let i = 0; i < pcm.length; i++) { const x = Math.abs(pcm[i]); if (x >= 0.999) clipped++; if (x > peak) peak = x; }
check('no clipped samples', clipped === 0, 0, clipped);
check('peak <= -1 dBFS', peak <= 0.892, '<=0.892', Number(peak.toFixed(4)));

function rmsAt(frame, radiusFrames = 3) {
  const c = Math.round((frame / FPS) * SR);
  const r = Math.round((radiusFrames / FPS) * SR);
  let sum = 0, n = 0;
  for (let i = Math.max(0, c - r); i < Math.min(pcm.length / 2, c + r); i++) {
    const l = pcm[i * 2], rr = pcm[i * 2 + 1];
    sum += l * l + rr * rr; n += 2;
  }
  return Math.sqrt(sum / Math.max(1, n));
}
const events = [48, 900, 1000, 1080, 1440, 1506, 1740];
const baselineValues = [];
for (let f = 24; f < 1800; f += 36) baselineValues.push(rmsAt(f));
baselineValues.sort((a, b) => a - b);
const baseline = baselineValues[Math.floor(baselineValues.length / 2)];
const sync = events.map((f) => {
  const on = rmsAt(f);
  return { frame: f, on_rms: Number(on.toFixed(5)), baseline_rms: Number(baseline.toFixed(5)), ratio: Number((on / Math.max(1e-8, baseline)).toFixed(2)) };
});
check('audio events detectable at expected frames', sync.every((s) => s.ratio > 1.1), 'all ratio>1.1 vs median', sync.map((s) => s.ratio));

const report = {
  schema: 'media-qc/v1',
  project: 'THE LAST SIGNAL',
  generated: new Date().toISOString(),
  summary: { total: checks.length, passed: checks.filter((c) => c.status === 'PASS').length, failed: checks.filter((c) => c.status === 'FAIL').length },
  checks,
  audio_event_sync: sync,
  note: '自动化媒体检查不等于艺术质量通过；艺术评价见 independent_review.md。'
};
await fs.mkdir(path.join(PROJECT, '04_QC'), { recursive: true });
await fs.writeFile(path.join(PROJECT, '04_QC/media-qc.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report.summary));
if (report.summary.failed) process.exit(1);
