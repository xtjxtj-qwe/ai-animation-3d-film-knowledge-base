// ArchitectureFoundation03 / 逐帧 PNG → 8 s H.264 样片，并记录 SHA256 与 ffprobe 元数据。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { EXP_DIR } from './browser_harness.mjs';

const framesDir = path.join(EXP_DIR, 'renders', 'frames');
const out = path.join(EXP_DIR, 'renders', 'stage19_site_construction_urban_8s.mp4');
const frames = fs.readdirSync(framesDir).filter(f => /^frame_\d{4}\.png$/.test(f)).sort();
if (frames.length !== 240) throw new Error(`帧数 ${frames.length} ≠ 240`);

const args = [
  '-y', '-framerate', '30', '-i', path.join(framesDir, 'frame_%04d.png'),
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart',
  '-vf', 'scale=1280:720:flags=lanczos', out
];
console.log('ffmpeg ' + args.join(' '));
const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
if (r.status !== 0) { console.error(r.stderr); throw new Error('ffmpeg failed ' + r.status); }

const buf = fs.readFileSync(out);
const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries',
  'stream=width,height,r_frame_rate,nb_frames,codec_name,duration', '-of', 'json', out], { encoding: 'utf8' });

const payload = {
  generated_by: 'tests/encode_video.mjs',
  file: path.relative(EXP_DIR, out).split(path.sep).join('/'),
  bytes: buf.length,
  sha256,
  frames: frames.length,
  fps: 30,
  ffmpeg_exit: r.status,
  probe: probe.status === 0 ? JSON.parse(probe.stdout) : null
};
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'render_encode.json'), JSON.stringify(payload, null, 2) + '\n');
console.log(`ENCODED ${payload.file} ${payload.bytes} B sha256 ${sha256}`);
console.log(JSON.stringify(payload.probe && payload.probe.streams && payload.probe.streams[0]));