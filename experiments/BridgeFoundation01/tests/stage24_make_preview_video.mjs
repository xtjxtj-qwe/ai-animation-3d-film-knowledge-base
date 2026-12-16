// Stage 24 短验证预览视频：由真实浏览器截图按顺序合成的截图蒙太奇（非施工/结构动画，仅作视觉证据汇总）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const binDir = 'C:/Users/lms89/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin';
const ffmpeg = fs.existsSync(path.join(binDir, 'ffmpeg.exe')) ? path.join(binDir, 'ffmpeg.exe') : 'ffmpeg';
const ffprobe = fs.existsSync(path.join(binDir, 'ffprobe.exe')) ? path.join(binDir, 'ffprobe.exe') : 'ffprobe';
const viewsDir = path.join(EXP_DIR, 'renders', 'stage24', 'views');
const files = [
  'CS_standard_overview.png', 'CS_wide_overview.png', 'CSH_standard_overview.png',
  'SB_standard_overview.png', 'SB_wide_overview.png', 'SUB_standard_overview.png', 'SUB_wide_piles_overview.png',
  'LIB_standard_overview.png', 'CS_standard_top.png', 'CS_standard_front.png', 'CS_standard_side.png',
  'CS_standard_exploded.png', 'CS_single_radial_overview.png', 'CS_three_towers_harp_overview.png',
  'SB_single_span_overview.png', 'SB_explicit_hanger_overview.png'
];
const logLines = [];
for (const f of files) {
  const p = path.join(viewsDir, f);
  if (!fs.existsSync(p)) throw new Error(`missing screenshot ${f}`);
}
const listPath = path.join(EXP_DIR, 'renders', 'stage24', 'preview_concat.txt');
const list = files.map(f => `file '${path.join(viewsDir, f).replace(/\\/g, '/')}'\nduration 1.8`).join('\n') + '\n';
fs.writeFileSync(listPath, list);
const outFile = path.join(EXP_DIR, 'renders', 'stage24', 'stage24_validation_preview.mp4');
const args = ['-y', '-f', 'concat', '-safe', '0', '-i', listPath,
  '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,format=yuv420p',
  '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', outFile];
const run = spawnSync(ffmpeg, args, { encoding: 'utf8' });
logLines.push(`FFMPEG ${args.join(' ')}`);
if (run.status !== 0) {
  logLines.push(run.stdout || '', run.stderr || '');
  fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_video.log'), logLines.join('\n') + '\n');
  throw new Error(`ffmpeg failed status=${run.status}`);
}
const probe = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames', '-of', 'json', outFile], { encoding: 'utf8' });
const info = probe.status === 0 ? JSON.parse(probe.stdout) : {};
const buf = fs.readFileSync(outFile);
const sha = crypto.createHash('sha256').update(buf).digest('hex');
const stream = (info.streams || [])[0] || {};
const report = {
  stage: 24,
  generated_at: new Date().toISOString(),
  kind: 'screenshot_montage_validation_preview',
  note: '由 renders/stage24/views 真实浏览器截图按顺序合成的短验证预览视频；不是施工阶段动画或结构受力动画。',
  source_screenshots: files.length,
  per_image_seconds: 1.8,
  output: 'renders/stage24/stage24_validation_preview.mp4',
  bytes: buf.length,
  sha256: sha,
  duration_seconds: Number(info.format?.duration || 0),
  width: stream.width || null,
  height: stream.height || null,
  r_frame_rate: stream.r_frame_rate || null,
  codec: stream.codec_name || null,
  ok: buf.length > 0 && Number(info.format?.duration || 0) > 10
};
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_video_report.json'), JSON.stringify(report, null, 2) + '\n');
logLines.push(`STAGE24_PREVIEW_VIDEO screenshots=${files.length} duration=${report.duration_seconds}s ${report.width}x${report.height} ${report.r_frame_rate} codec=${report.codec} bytes=${report.bytes} sha256=${sha} ok=${report.ok}`);
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_video.log'), logLines.join('\n') + '\n');
console.log(logLines[logLines.length - 1]);
process.exit(report.ok ? 0 : 1);