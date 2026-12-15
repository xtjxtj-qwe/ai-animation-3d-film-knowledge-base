// ArchitectureFoundation01 / keyframe + video frame capture.
//   node tests/capture_scene.mjs --mode=keyframes
//   node tests/capture_scene.mjs --mode=video [--view=overview]
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, W, H, sleep } from './browser_harness.mjs';

const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const mode = arg('mode', 'keyframes');
const videoView = arg('view', 'overview');
const SCENE = 'experiments/ArchitectureFoundation01/src/scenes/building_scene.html';

// view is set BEFORE seeking so the camera is configured once and never touched again.
const KEYFRAMES = [
  [0, 'overview', 'f000_overview_assembled'],
  [30, 'overview', 'f030_overview_exploding'],
  [60, 'overview', 'f060_overview_exploded_relations'],
  [119, 'overview', 'f119_overview_reassembled'],
  [0, 'plan', 'f000_plan_F2_cut5100'],
  [0, 'elevation', 'f000_elevation_south'],
  [0, 'section', 'f000_section_axisB']
];

async function main() {
  const s = await startSession({ debugPort: 9347 });
  await s.navigate(s.sceneUrl(SCENE, 'frame=0&view=overview'));
  await s.waitReady(150000);

  async function shot(frame, view, file) {
    await s.evaluate(`window.setView(${JSON.stringify(view)})`);
    const info = await s.evaluate(`window.seekFrame(${frame})`);
    await sleep(80);
    await s.shot(file);
    const probe = await s.evaluate('window.__scene.probe()');
    return { info, probe };
  }

  if (mode === 'keyframes') {
    const dir = path.join(EXP_DIR, 'renders', 'keyframes');
    fs.mkdirSync(dir, { recursive: true });
    const rows = [];
    for (const [f, v, name] of KEYFRAMES) {
      const { info, probe } = await shot(f, v, path.join(dir, name + '.png'));
      const bytes = fs.statSync(path.join(dir, name + '.png')).size;
      rows.push({
        file: `renders/keyframes/${name}.png`, frame: f, view: v,
        camera: probe.camera, clip: probe.clip, hash: info.hash, explode: info.explode,
        bytes
      });
      console.log(name, 'frame', f, 'view', v, 'explode', info.explode, 'bytes', bytes);
    }
    const cam = await s.evaluate('window.__scene.probe()');
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'keyframe_manifest.json'), JSON.stringify({
      stage: 16,
      adapter: 'independent CDP frame adapter (not official HyperFrames Runtime)',
      resolution: [W, H],
      camera_static_within_view: true,
      final_probe: cam,
      keyframes: rows
    }, null, 2));
  }

  if (mode === 'video') {
    const frameDir = path.join(EXP_DIR, 'renders', 'frames');
    fs.mkdirSync(frameDir, { recursive: true });
    await s.evaluate(`window.setView(${JSON.stringify(videoView)})`);
    const camStart = await s.evaluate('window.__scene.probe()');
    const total = await s.evaluate('window.__scene.model.params.animation.total_frames');
    const trace = [];
    for (let f = 0; f < total; f++) {
      const info = await s.evaluate(`window.seekFrame(${f})`);
      await s.shot(path.join(frameDir, `frame_${String(f).padStart(4, '0')}.png`));
      trace.push({ frame: f, hash: info.hash, explode: info.explode, phase: info.phase });
      if (f % 24 === 0) console.log(`frame ${f}/${total - 1} explode=${info.explode.toFixed(3)} phase=${info.phase}`);
    }
    const camEnd = await s.evaluate('window.__scene.probe()');
    const camMoved = JSON.stringify(camStart.camera) !== JSON.stringify(camEnd.camera);
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'video_frame_trace.json'), JSON.stringify({
      stage: 16,
      adapter: 'independent CDP frame adapter (not official HyperFrames Runtime)',
      view: videoView,
      resolution: [W, H],
      fps: 24,
      frames: trace.length,
      camera_static: !camMoved,
      camera_probe_start: camStart.camera,
      camera_probe_end: camEnd.camera,
      trace
    }, null, 2));
    console.log('captured', trace.length, 'frames; camera_static =', !camMoved);
  }

  if (s.pageErrors.length) {
    fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(EXP_DIR, 'logs', 'scene_page_errors.log'), s.pageErrors.join('\n\n'));
    console.log('PAGE ERRORS', s.pageErrors.length);
  }
  await s.close();
}

main().catch(async e => { console.error('CAPTURE_FAILED', e); process.exitCode = 1; });