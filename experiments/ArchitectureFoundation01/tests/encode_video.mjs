// ArchitectureFoundation01 / encode the captured frames into the short verification clip.
// Runs ffmpeg for real, captures stdout/stderr/exit code, then ffprobe + SHA256.
//   node tests/encode_video.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const FRAMES = path.join(EXP, 'renders', 'frames');
const OUT = path.join(EXP, 'renders', 'architecture_structure_5s.mp4');
const LOG = path.join(EXP, 'logs', 'render_ffmpeg.log');
const JSON_OUT = path.join(EXP, 'validation', 'render_encode.json');

const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';
const FPS = 24;

if (!fs.existsSync(FRAMES)) {
  console.error('NO FRAMES at', FRAMES, '- run: node tests/capture_scene.mjs --mode=video');
  process.exit(1);
}
const frames = fs.readdirSync(FRAMES).filter(f => /^frame_\d{4}\.png$/.test(f)).sort();
if (!frames.length) { console.error('NO frame_####.png'); process.exit(1); }

const args = [
  '-y', '-framerate', String(FPS), '-i', path.join(FRAMES, 'frame_%04d.png'),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-movflags', '+faststart', OUT
];

const t0 = Date.now();
const res = spawnSync(FFMPEG, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const elapsed = Date.now() - t0;

const version = spawnSync(FFMPEG, ['-version'], { encoding: 'utf8' }).stdout.split('\n').slice(0, 3).join('\n');
const logLines = [
  `# ArchitectureFoundation01 render log`,
  `# frames: ${frames.length} (${frames[0]} .. ${frames[frames.length - 1]})  fps ${FPS}`,
  `# command: ${FFMPEG} ${args.join(' ')}`,
  `# exit code: ${res.status}`,
  `# elapsed_ms: ${elapsed}`,
  `# --- ffmpeg -version ---`,
  version,
  `# --- stdout ---`,
  res.stdout || '',
  `# --- stderr ---`,
  res.stderr || ''
];
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
fs.writeFileSync(LOG, logLines.join('\n') + '\n');

if (res.status !== 0) {
  console.error('FFMPEG_FAILED', res.status);
  console.error(res.stderr.slice(-2000));
  process.exit(1);
}

const probe = JSON.parse(execFileSync(FFPROBE, [
  '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', OUT
], { encoding: 'utf8' }));

const buf = fs.readFileSync(OUT);
const info = {
  generated_by: 'tests/encode_video.mjs',
  encoder: 'ffmpeg libx264',
  ffmpeg_version_line: version.split('\n')[0],
  command: [FFMPEG, ...args].join(' '),
  exit_code: res.status,
  elapsed_ms: elapsed,
  input_frames: frames.length,
  fps: FPS,
  file: 'renders/architecture_structure_5s.mp4',
  bytes: buf.length,
  sha256: crypto.createHash('sha256').update(buf).digest('hex'),
  duration_s: Number(probe.format.duration),
  format: probe.format.format_name,
  streams: probe.streams.map(s => ({
    codec_type: s.codec_type, codec_name: s.codec_name,
    width: s.width, height: s.height, r_frame_rate: s.r_frame_rate,
    nb_frames: s.nb_frames, pix_fmt: s.pix_fmt
  }))
};
fs.writeFileSync(JSON_OUT, JSON.stringify(info, null, 2));
console.log(`encoded ${info.file} ${info.bytes} B ${info.duration_s}s sha256 ${info.sha256}`);
console.log(`streams ${JSON.stringify(info.streams)}`);