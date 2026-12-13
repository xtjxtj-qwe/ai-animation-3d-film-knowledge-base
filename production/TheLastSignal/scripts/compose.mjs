// 合成：1800 张 PNG + 原创 WAV → H.264 / AAC / stereo MP4。
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT = path.resolve(HERE, '..');
const frames = path.join(PROJECT, '02_Render/frames/frame-%04d.png');
const audio = path.join(PROJECT, '02_Render/audio/soundtrack.wav');
const output = path.join(PROJECT, '03_Post/THE_LAST_SIGNAL.mp4');

const args = [
  '-y', '-hide_banner', '-loglevel', 'error',
  '-framerate', '24', '-start_number', '0', '-i', frames,
  '-i', audio,
  '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
  '-r', '24', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
  '-shortest', output
];
const r = spawnSync('ffmpeg', args, { encoding: 'utf8' });
if (r.status !== 0) {
  console.error(r.stderr || r.error);
  process.exit(1);
}
console.log(JSON.stringify({ output: path.relative(PROJECT, output), bytes: (await import('node:fs')).statSync(output).size }));
