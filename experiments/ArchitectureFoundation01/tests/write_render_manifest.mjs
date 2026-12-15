// ArchitectureFoundation01 / render manifest + contact sheet.
//   node tests/write_render_manifest.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const KF = path.join(EXP, 'renders', 'keyframes');
const OUT = path.join(EXP, 'validation', 'render_manifest.json');
const SHEET = path.join(EXP, 'renders', 'contact_sheet.png');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';

const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files = fs.readdirSync(KF).filter(f => f.endsWith('.png')).sort();
if (!files.length) { console.error('NO keyframes'); process.exit(1); }

const keyframes = files.map(f => {
  const p = path.join(KF, f);
  const st = fs.statSync(p);
  return { file: `renders/keyframes/${f}`, bytes: st.size, sha256: sha(p) };
});

// 2x3 contact sheet from the 6 structural keyframes (overview/plan/elev/section/exploded)
const sheetSources = [
  'f000_overview_assembled.png', 'f030_overview_exploding.png', 'f060_overview_exploded_relations.png',
  'f000_plan_F2_cut5100.png', 'f000_elevation_south.png', 'f000_section_axisB.png'
].filter(f => files.includes(f));
let sheetInfo = null;
if (sheetSources.length === 6) {
  const args = ['-y'];
  for (const f of sheetSources) args.push('-i', path.join(KF, f));
  args.push('-filter_complex',
    '[0:v]scale=640:360[a];[1:v]scale=640:360[b];[2:v]scale=640:360[c];[3:v]scale=640:360[d];[4:v]scale=640:360[e];[5:v]scale=640:360[f];' +
    '[a][b][c][d][e][f]xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0[out]',
    '-map', '[out]', '-frames:v', '1', SHEET);
  const r = spawnSync(FFMPEG, args, { encoding: 'utf8' });
  sheetInfo = { file: 'renders/contact_sheet.png', ok: r.status === 0, exit_code: r.status, bytes: fs.existsSync(SHEET) ? fs.statSync(SHEET).size : 0 };
  if (r.status !== 0) sheetInfo.stderr_tail = (r.stderr || '').split('\n').slice(-6).join('\n');
}

const videoPath = path.join(EXP, 'renders', 'architecture_structure_5s.mp4');
const encodePath = path.join(EXP, 'validation', 'render_encode.json');
const encode = fs.existsSync(encodePath) ? JSON.parse(fs.readFileSync(encodePath, 'utf8')) : null;

const manifest = {
  stage: 16,
  adapter: 'independent CDP frame adapter + ffmpeg (NOT the official HyperFrames Runtime)',
  resolution: [1280, 720],
  fps: 24,
  camera: 'static per view (camera probe recorded per keyframe in validation/keyframe_manifest.json)',
  keyframes,
  contact_sheet: sheetInfo,
  video: videoPath && fs.existsSync(videoPath) ? {
    file: 'renders/architecture_structure_5s.mp4',
    bytes: fs.statSync(videoPath).size,
    sha256: sha(videoPath),
    duration_s: encode ? encode.duration_s : null,
    frames: encode ? encode.input_frames : null,
    reproducible_encode: encode ? { command: encode.command, sha256: encode.sha256, identical_to_file: encode.sha256 === sha(videoPath) } : null
  } : null,
  note: '关键帧与样片均为自研逐帧适配器输出；未使用官方 HyperFrames render，故不得声称官方运行时验证'
};
fs.writeFileSync(OUT, JSON.stringify(manifest, null, 2));
console.log(`manifest: ${keyframes.length} keyframes, contact sheet ${sheetInfo ? sheetInfo.ok : 'n/a'}, video ${manifest.video ? manifest.video.bytes + ' B' : 'missing'}`);