// Actual video render check: ffprobe metadata, SHA256, decoded frame evidence, uniqueness of extracted frames.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { EXP_DIR } from './browser_harness.mjs';

const video = path.join(EXP_DIR, 'renders', 'ARCH17_foundation_lesson.mp4');
const outDir = path.join(EXP_DIR, 'renders', 'video_frames');
fs.mkdirSync(outDir, { recursive: true });
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const probe = spawnSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', video], { encoding: 'utf8' });
if (probe.status !== 0) { console.error(probe.stderr); process.exit(1); }
const meta = JSON.parse(probe.stdout);
const v = meta.streams.find(s => s.codec_type === 'video');
const plateReport = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'plate_render_report.json'), 'utf8'));
const times = [0.5, 2.5, 4.5, 7.0, 9.0, 11.0];
const frames = [];
for (const t of times) {
  const out = path.join(outDir, `video_t${String(t).replace('.', '_')}.jpg`);
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(t), '-i', video, '-frames:v', '1', '-q:v', '2', out], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
  frames.push({ time_s: t, file: path.relative(EXP_DIR, out).replace(/\\/g, '/'), size_bytes: fs.statSync(out).size, sha256: sha256(out) });
}
// scan full video for freezedetect (any frozen stretch >= 0.5s) as an extra motion check
const freeze = spawnSync('ffmpeg', ['-hide_banner', '-i', video, '-vf', 'freezedetect=n=-55dB:d=0.5', '-an', '-f', 'null', '-'], { encoding: 'utf8' });
const freezeHits = (freeze.stderr.match(/freeze_start/g) || []).length;
const result = {
  generated_by: 'tests/check_video.mjs', generated_at: new Date().toISOString(),
  file: 'renders/ARCH17_foundation_lesson.mp4', size_bytes: fs.statSync(video).size, sha256: sha256(video),
  container: meta.format.format_name, duration_s: Number(meta.format.duration), bit_rate: Number(meta.format.bit_rate),
  video: { codec: v.codec_name, width: v.width, height: v.height, pix_fmt: v.pix_fmt, fps: v.r_frame_rate, avg_frame_rate: v.avg_frame_rate, nb_frames: Number(v.nb_frames), duration_s: Number(v.duration) },
  audio_streams: meta.streams.filter(s => s.codec_type === 'audio').length,
  renderer: 'Remotion 4 composition FoundationLesson (360 Three.js WebGL plates + TSX overlays)',
  plates_binding: { plates_written: plateReport.plates_written, hash_binding: plateReport.hash_binding, plates_total_bytes: plateReport.total_bytes },
  decoded_frame_evidence: frames,
  distinct_decoded_frames: new Set(frames.map(f => f.sha256)).size,
  freezedetect_hits: freezeHits,
  checks: []
};
const add = (id, desc, ok, detail) => { result.checks.push({ id, description: desc, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${desc} :: ${detail}`); };
add('V01', 'MP4 文件存在且体积合理', result.size_bytes > 500000, `${result.size_bytes} bytes`);
add('V02', '视频编码 H.264 / 1280×720 / 30fps', v.codec_name === 'h264' && v.width === 1280 && v.height === 720 && v.r_frame_rate === '30/1', `${v.codec_name} ${v.width}x${v.height} ${v.r_frame_rate}`);
add('V03', '总帧数 360、时长约 12.0s', Number(v.nb_frames) === 360 && Math.abs(Number(meta.format.duration) - 12) < 0.2, `frames=${v.nb_frames} duration=${meta.format.duration}s`);
add('V04', '解码抽取的 6 张帧图像互不相同（真实画面变化）', result.distinct_decoded_frames === times.length, `${result.distinct_decoded_frames}/${times.length} distinct`);
add('V05', '全片无 ≥0.5s 冻结段落（画面持续随对象状态变化）', freezeHits === 0, `freezedetect hits=${freezeHits}`);
add('V06', '渲染绑定最终模型哈希（五场景）', Object.keys(plateReport.hash_binding || {}).length === 5, JSON.stringify(Object.fromEntries(Object.entries(plateReport.hash_binding || {}).map(([k, val]) => [k, val.hash]))));
result.ok = result.checks.every(c => c.ok);
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'video_render_report.json'), JSON.stringify(result, null, 2) + '\n');
fs.appendFileSync(path.join(EXP_DIR, 'logs', 'video_check.log'), `[${new Date().toISOString()}] ${result.ok ? 'OK' : 'FAILED'} sha256=${result.sha256} frames=${v.nb_frames}\n`);
if (!result.ok) process.exit(1);