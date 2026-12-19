// FIX-C: per-frame terrain-visibility validation for the real 3D camera sequence.
// Checks the actual WebGL canvas region (not the whole page), samples terrain pixels,
// verifies consecutive-frame visibility, and reports every abnormal frame with metrics.
// Usage: node scripts/wp06_cinematic_validate.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FRAMES_DIR = path.join(ROOT, 'outputs/wp06/cinematic_frames');
const MANIFEST = path.join(FRAMES_DIR, 'camera_manifest.json');
const OUT = path.join(ROOT, 'outputs/wp06/cinematic_validation.json');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
if (manifest.total_frames !== 300 || manifest.manifest.length !== 300) throw new Error('manifest frame count != 300');
if (manifest.fps !== 30 || manifest.duration_s !== 10) throw new Error('manifest fps/duration mismatch');

// Canvas region of the 960x540 viewer (left pane); exclude UI panel on the right.
// From diag: canvas client size 580x540 at x=0. Crop x=10..570, y=20..520.
const CROP = { w: 560, h: 500, x: 10, y: 20 };
const MIN_RATIO = 0.02; // >=2% warm terrain pixels in canvas region = terrain visible
const pngs = manifest.manifest.map((m) => path.join(FRAMES_DIR, m.png));
for (const p of pngs) if (!fs.existsSync(p)) throw new Error('missing frame ' + p);

// Decode every frame to raw rgb24 via ffmpeg, stream stdout (no huge buffer).
const args = [
  '-v', 'error',
  '-i', path.join(FRAMES_DIR, 'shot_%04d.png'),
  '-vf', `crop=${CROP.w}:${CROP.h}:${CROP.x}:${CROP.y},format=rgb24`,
  '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
];
const ff = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
const frameBytes = CROP.w * CROP.h * 3;
const results = [];
let pending = Buffer.alloc(0);
let stderr = '';
ff.stderr.on('data', (d) => { stderr += d.toString(); });
ff.stdout.on('data', (chunk) => {
  pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
  while (pending.length >= frameBytes) {
    const buf = pending.subarray(0, frameBytes);
    pending = pending.subarray(frameBytes);
    let terrain = 0, total = 0;
    // Sample every 4th pixel in x and y: 140*125 = 17500 samples/frame.
    for (let y = 0; y < CROP.h; y += 4) {
      for (let x = 0; x < CROP.w; x += 4) {
        const i = (y * CROP.w + x) * 3;
        const r = buf[i], g = buf[i + 1], b = buf[i + 2];
        total++;
        // Terrain is warm tan/sand: r > g > b and r > 90. Sky/UI blue fails; white fails.
        if (r > 90 && r > g + 8 && g > b + 8) terrain++;
      }
    }
    results.push(terrain / total);
  }
});
const exitCode = await new Promise((res) => ff.on('close', res));
if (exitCode !== 0) throw new Error('ffmpeg decode failed: ' + stderr.slice(0, 500));
if (results.length !== 300) throw new Error('decoded frames ' + results.length + ' != 300');

const rows = results.map((ratio, i) => ({
  frame: i,
  terrain_ratio: +ratio.toFixed(5),
  png_bytes: fs.statSync(pngs[i]).size,
  physics_frame: manifest.manifest[i].physics_frame,
  source_step: manifest.manifest[i].source_step,
  physical_time_s: manifest.manifest[i].physical_time_s,
  camera_time_s: manifest.manifest[i].camera_time_s,
  valid: ratio >= MIN_RATIO,
}));
const abnormal = rows.filter((r) => !r.valid);
// Consecutive-frame visibility: no valid frame may be bracketed by two invalid frames
// (isolated 1-frame flicker is flagged as abnormal too, since each frame must show terrain).
let flicker = [];
for (let i = 1; i < rows.length - 1; i++) {
  if (!rows[i].valid && rows[i - 1].valid && rows[i + 1].valid) flicker.push(i);
}
const ratios = rows.map((r) => r.terrain_ratio);
const out = {
  schema: 'stage35-cinematic-frame-validity-v1',
  generated_at: new Date().toISOString(),
  source_manifest: 'outputs/wp06/cinematic_frames/camera_manifest.json',
  source_manifest_sha256: sha(MANIFEST),
  method: {
    decoder: 'ffmpeg rgb24 rawvideo stream',
    canvas_crop: CROP,
    sample_step: 4,
    terrain_pixel_rule: 'r>90 && r>g+8 && g>b+8 (warm sand/tan)',
    min_terrain_ratio: MIN_RATIO,
    note: 'Checks actual WebGL canvas region only, not the whole page/UI.',
  },
  totals: {
    frames: rows.length,
    valid: rows.filter((r) => r.valid).length,
    abnormal: abnormal.length,
    isolated_flicker: flicker.length,
    min_ratio: +Math.min(...ratios).toFixed(5),
    max_ratio: +Math.max(...ratios).toFixed(5),
    mean_ratio: +(ratios.reduce((a, b) => a + b, 0) / ratios.length).toFixed(5),
  },
  abnormal_frames: abnormal.map((r) => ({ frame: r.frame, terrain_ratio: r.terrain_ratio, png_bytes: r.png_bytes, source_step: r.source_step, physical_time_s: r.physical_time_s })),
  isolated_flicker_frames: flicker,
  all_frames: rows,
  verdict: abnormal.length === 0 && flicker.length === 0 ? 'PASS' : 'FAIL',
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.totals));
console.log('abnormal', abnormal.map((r) => r.frame).join(',') || '(none)');
console.log('verdict', out.verdict);
process.exit(out.verdict === 'PASS' ? 0 : 1);
