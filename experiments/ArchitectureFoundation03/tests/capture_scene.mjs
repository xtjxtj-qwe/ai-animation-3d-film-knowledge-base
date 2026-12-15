// ArchitectureFoundation03 / 关键帧 + 逐帧 + 视图截图（CDP，帧号确定）。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation03/src/scenes/demo_scene.html';
const mode = process.argv.includes('--frames') ? 'frames' : 'keyframes';
const outDir = path.join(EXP_DIR, 'renders', mode === 'frames' ? 'frames' : 'keyframes');
fs.mkdirSync(outDir, { recursive: true });
const TOTAL = 240;

const KEYFRAMES = [
  { f: 0, name: 'f000_complete_building' },
  { f: 36, name: 'f036_door_opening' },
  { f: 70, name: 'f070_door_open_windows_opening' },
  { f: 110, name: 'f110_sliding_awning_state' },
  { f: 140, name: 'f140_curtain_intact' },
  { f: 190, name: 'f190_curtain_panels_exploded' },
  { f: 210, name: 'f210_material_layers' },
  { f: 239, name: 'f239_final_state' }
];

const VIEWS = ['facade', 'curtain', 'materials', 'interior', 'plan', 'section', 'overview'];

const s = await startSession({ debugPort: 9416 });
const shots = [];
try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.waitReady(180000);
  const info = await s.evaluate('JSON.stringify(window.ARCH03.getInfo())').then(JSON.parse);

  if (mode === 'frames') {
    for (let f = 0; f < TOTAL; f++) {
      await s.evaluate(`window.ARCH03.seekFrame(${f})`);
      const file = await s.shot(path.join(outDir, `frame_${String(f).padStart(4, '0')}.png`));
      shots.push({ frame: f, file: path.relative(EXP_DIR, file).split(path.sep).join('/') });
      if (f % 40 === 0) console.log(`captured frame ${f}`);
    }
  } else {
    for (const k of KEYFRAMES) {
      await s.evaluate(`window.ARCH03.seekFrame(${k.f})`);
      const file = await s.shot(path.join(outDir, `${k.name}.png`));
      shots.push({ frame: k.f, name: k.name, file: path.relative(EXP_DIR, file).split(path.sep).join('/') });
      console.log(`captured ${k.name}`);
    }
    const viewDir = path.join(EXP_DIR, 'renders', 'views');
    fs.mkdirSync(viewDir, { recursive: true });
    const views = [];
    for (const v of VIEWS) {
      const frame = v === 'curtain' ? 190 : v === 'materials' ? 210 : v === 'facade' ? 70 : 96;
      await s.evaluate(`window.ARCH03.seekFrame(${frame}); window.ARCH03.setView("${v}")`);
      await sleep(200);
      const file = await s.shot(path.join(viewDir, `view_${v}.png`));
      views.push({ view: v, frame, file: path.relative(EXP_DIR, file).split(path.sep).join('/') });
      console.log(`captured view ${v} @${frame}`);
    }
    await s.evaluate('window.ARCH03.setView("overview")');

    const model = {
      hash: info.hash, hash_full: info.hash_full, components: info.components, relations: info.relations,
      checks: info.checks, three: info.three, materials: info.materials,
      openings: info.openings, kinematics: info.kinematics
    };
    if (!model.hash || !(model.components > 0) || !(model.relations > 0)) {
      throw new Error(`模型元数据缺失：hash=${model.hash} components=${model.components} relations=${model.relations}`);
    }
    if (!model.checks || model.checks.ok !== true) throw new Error('浏览器内校验未通过，关键帧清单不能判 ok');
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'keyframe_manifest.json'), JSON.stringify({
      scene: SCENE, fps: 30, total_frames: TOTAL, model, keyframes: shots, views
    }, null, 2) + '\n');
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'keyframe_runs.json'), JSON.stringify({
      mode, count: shots.length + views.length, shots, views, page_errors: s.pageErrors
    }, null, 2) + '\n');
    console.log(`SUMMARY captured ${shots.length} keyframes + ${views.length} views`);
  }
  if (mode === 'frames') {
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'frame_manifest.json'), JSON.stringify({
      mode, count: shots.length, shots, page_errors: s.pageErrors
    }, null, 2) + '\n');
    console.log(`SUMMARY captured ${shots.length} frames`);
  }
} finally {
  await s.close();
}