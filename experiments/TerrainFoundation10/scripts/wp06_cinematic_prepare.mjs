// FIX-C: prepare Remotion inputs from the validated real-3D camera sequence.
// Requires the per-frame validity report to be PASS. Encodes a high-quality H.264
// sequence video and writes the data-driven cinematic_data.json used by Lesson.tsx.
// Usage: node scripts/wp06_cinematic_prepare.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

const validity = readJson('outputs/wp06/cinematic_validation.json');
if (validity.verdict !== 'PASS') throw new Error('cinematic frame validity not PASS');

const manifest = readJson('outputs/wp06/cinematic_frames/camera_manifest.json');
const lesson = readJson('visualization/remotion/src/lesson_data.json');
const payload = readJson('outputs/payloads/stage32_payload.json');

// High-quality but lossy H.264 for Remotion OffthreadVideo (source PNGs remain the archival originals).
const videoRel = 'visualization/remotion/public/stage35_cinematic_3d.mp4';
const videoAbs = path.join(ROOT, videoRel);
const framePattern = path.join(ROOT, 'outputs/wp06/cinematic_frames/shot_%04d.png');
execFileSync('ffmpeg', [
  '-y', '-v', 'error', '-framerate', '30', '-i', framePattern,
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p',
  '-r', '30', '-movflags', '+faststart', videoAbs,
], { stdio: 'inherit' });

const probe = JSON.parse(execFileSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_frames,duration',
  '-of', 'json', videoAbs,
], { encoding: 'utf8' })).streams[0];
if (probe.width !== 960 || probe.height !== 540 || Number(probe.nb_frames) !== 300) {
  throw new Error('encoded cinematic video metadata mismatch: ' + JSON.stringify(probe));
}

// Snapshot index -> real physics metadata (from payload, never interpolated).
const snapTable = payload.frames.map((f) => ({
  frame_index: f.frame_index,
  source_step: f.source_step,
  physical_time_s: f.physical_time_s,
  animation_time_s: f.animation_time_s,
  interpolated: f.interpolated,
}));

const cinematic = {
  schema: 'stage35-cinematic-data-v1',
  generated_at: new Date().toISOString(),
  truth_label: lesson.truth.truth_label,
  source_payload_hash: lesson.source.payload_hash,
  source_data_hash: lesson.source.source_data_hash,
  renderer: manifest.renderer,
  fps: manifest.fps,
  duration_s: manifest.duration_s,
  total_frames: manifest.total_frames,
  resolution: manifest.resolution,
  terrain_source: manifest.terrain_source,
  camera_time_axis: manifest.camera_time_axis,
  segments: manifest.segments,
  camera_keys: manifest.camera_keys,
  snapshots: snapTable,
  // Compact per-frame table drives subtitles: camera time and physics time are separate axes.
  frames: manifest.manifest.map((m) => ({
    frame: m.frame,
    camera_time_s: m.camera_time_s,
    physics_frame: m.physics_frame,
    source_step: m.source_step,
    physical_time_s: m.physical_time_s,
    camera_position: m.camera.position,
    camera_target: m.camera.target,
    fov: m.camera.fov,
    segment: m.segment,
  })),
  video: {
    path: rel(videoRel),
    sha256: sha(videoAbs),
    bytes: fs.statSync(videoAbs).size,
    codec: probe.codec_name,
    width: probe.width,
    height: probe.height,
    fps: probe.r_frame_rate,
    frames: Number(probe.nb_frames),
    duration_s: Number(probe.duration),
    note: 'High-quality H.264 encode of the real WebGL PNG sequence; archival PNGs remain unchanged.',
  },
  source_sequence: {
    path: 'outputs/wp06/cinematic_frames/',
    sha256_manifest: sha(path.join(ROOT, 'outputs/wp06/cinematic_frames/camera_manifest.json')),
    validity_report: 'outputs/wp06/cinematic_validation.json',
    validity_sha256: sha(path.join(ROOT, 'outputs/wp06/cinematic_validation.json')),
    verdict: validity.verdict,
  },
};
const dataRel = 'visualization/remotion/src/cinematic_data.json';
fs.writeFileSync(path.join(ROOT, dataRel), JSON.stringify(cinematic, null, 2));
console.log('video', cinematic.video.path, cinematic.video.sha256, cinematic.video.bytes);
console.log('data', dataRel, fs.statSync(path.join(ROOT, dataRel)).size, 'frames', cinematic.frames.length);
