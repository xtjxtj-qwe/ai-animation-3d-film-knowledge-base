// Stage 15 frame capture: independent deterministic frame-by-frame adapter (CDP + screenshot).
//
// This is NOT the official HyperFrames Runtime. It drives the same window.seekFrame() the QA uses,
// one output frame at a time, with a FIXED camera, and writes PNGs. See render_manifest.json.
//
//   node tests/capture_scene.mjs --mode=smoke
//   node tests/capture_scene.mjs --mode=keyframes
//   node tests/capture_scene.mjs --mode=video [--view=overview]
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, W, H, sleep } from './browser_harness.mjs';

const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const mode = arg('mode', 'keyframes');
const videoView = arg('view', 'overview');
const sceneRel = 'experiments/MechanicalMultiMechanismPhysics01/src/scenes/multi_mechanism_physics.html';

const KEYFRAMES = [
  [20, 'overview', 'f020_cycle0_feed_advance'],
  [36, 'contact', 'f036_first_contact'],
  [45, 'contact', 'f045_pushing_contact'],
  [48, 'zone', 'f048_part_in_receiver_zone'],
  [62, 'overview', 'f062_feeder_retracted_geneva_indexing'],
  [90, 'overview', 'f090_cycle1_advance_again'],
  [128, 'geneva', 'f128_geneva_index_second_window'],
  [143, 'overview', 'f143_final_rest']
];

async function main() {
  const s = await startSession({ debugPort: 9335, scenePath: sceneRel });
  await s.navigate(s.sceneUrl(sceneRel, 'frame=0&view=overview'));
  await s.waitReady(120000);

  const probeCam = () => s.evaluate('window.__scene.probe()');
  const camera0 = await probeCam();

  async function shot(f, view, file) {
    await s.evaluate(`window.setView(${JSON.stringify(view)})`);
    const info = await s.evaluate(`window.seekFrame(${f})`);
    await sleep(60);
    await s.shot(file);
    return info;
  }

  if (mode === 'smoke') {
    const f = parseInt(arg('frame', '45'), 10), v = arg('view', 'overview');
    const info = await shot(f, v, path.join(EXP_DIR, 'renders', 'keyframes', `smoke_f${f}_${v}.png`));
    console.log('smoke', JSON.stringify(info));
  }

  if (mode === 'keyframes') {
    const dir = path.join(EXP_DIR, 'renders', 'keyframes');
    fs.mkdirSync(dir, { recursive: true });
    const rows = [];
    for (const [f, v, name] of KEYFRAMES) {
      const info = await shot(f, v, path.join(dir, name + '.png'));
      rows.push({ frame: f, view: v, file: `renders/keyframes/${name}.png`, x_m: info.workpiece_x, hash: info.hash, state: info.state, validation: info.validation });
      console.log(name, 'x=', info.workpiece_x.toFixed(5), 'state=', info.state, 'hash=', info.hash);
    }
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'keyframe_manifest.json'), JSON.stringify({
      stage: 15, adapter: 'independent CDP frame adapter (not official HyperFrames Runtime)',
      camera_static: true, camera_probe: camera0, frames: rows
    }, null, 2));
  }

  if (mode === 'video') {
    const frameDir = path.join(EXP_DIR, 'renders', 'frames');
    fs.mkdirSync(frameDir, { recursive: true });
    // select the single static camera BEFORE taking the baseline, then never touch it again
    await s.evaluate(`window.setView(${JSON.stringify(videoView)})`);
    const camStart = await probeCam();
    const trace = [];
    let cameraMoved = false;
    for (let f = 0; f <= 143; f++) {
      const info = await shot(f, videoView, path.join(frameDir, `frame_${String(f).padStart(4, '0')}.png`));
      if (f % 12 === 0) {
        const p = await probeCam();
        if (JSON.stringify(p) !== JSON.stringify(camStart)) cameraMoved = true;
      }
      trace.push({ frame: f, view: videoView, x_m: info.workpiece_x, hash: info.hash, state: info.state, validation: info.validation, cycles: info.cycles.length });
      if (f % 24 === 0) console.log(`frame ${f}/143 x=${info.workpiece_x.toFixed(5)} ${info.state}`);
    }
    const camEnd = await probeCam();
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'video_frame_trace.json'), JSON.stringify({
      stage: 15,
      adapter: 'independent CDP frame adapter (not official HyperFrames Runtime)',
      view: videoView,
      resolution: [W, H],
      fps: 24,
      frames: trace.length,
      camera_static: !cameraMoved && JSON.stringify(camStart) === JSON.stringify(camEnd),
      camera_probe_start: camStart,
      camera_probe_end: camEnd,
      trace
    }, null, 2));
    console.log('captured', trace.length, 'frames; camera_static =', !cameraMoved);
  }

  if (s.pageErrors.length) {
    fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(EXP_DIR, 'logs', 'scene_page_errors.log'), s.pageErrors.join('\n\n'));
    console.log('PAGE ERRORS', s.pageErrors.length);
  }
  await s.close();
}

main().catch(async e => { console.error('CAPTURE_FAILED', e); process.exitCode = 1; });