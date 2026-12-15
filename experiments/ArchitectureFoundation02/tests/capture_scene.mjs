// ArchitectureFoundation02 / 关键帧与逐帧捕获（CDP 截图，帧号确定）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation02/src/scenes/demo_scene.html';
const mode = process.argv.includes('--frames') ? 'frames' : 'keyframes';
const outDir = path.join(EXP_DIR, 'renders', mode === 'frames' ? 'frames' : 'keyframes');
fs.mkdirSync(outDir, { recursive: true });

const KEYFRAMES = [
  { f: 0, name: 'f000_state_A_overview' },
  { f: 30, name: 'f030_state_A_envelope_fade' },
  { f: 60, name: 'f060_state_B_structure' },
  { f: 90, name: 'f090_state_B_core_lift' },
  { f: 120, name: 'f120_state_C_exploded' },
  { f: 150, name: 'f150_state_C_return' },
  { f: 179, name: 'f179_state_A_reassembled' }
];

const s = await startSession({ debugPort: 9403 });
const shots = [];
try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.waitReady(120000);

  /* 模型元数据必须在主场景页取（系统样本页的 HUD 被隐藏、模型是 sample），
     且要在切到体系图之前取；否则 hash/components/relations 会是 null / 0（STAGE17-FIX）。 */
  const info = await s.evaluate('JSON.stringify(window.ARCH02.getInfo())').then(JSON.parse);

  if (mode === 'frames') {
    for (let f = 0; f < 180; f++) {
      await s.evaluate(`window.ARCH02.seekFrame(${f})`);
      const file = await s.shot(path.join(outDir, `frame_${String(f).padStart(4, '0')}.png`));
      shots.push({ frame: f, file: path.relative(EXP_DIR, file).split(path.sep).join('/') });
      if (f % 30 === 0) console.log(`captured frame ${f}`);
    }
  } else {
    for (const k of KEYFRAMES) {
      await s.evaluate(`window.ARCH02.seekFrame(${k.f})`);
      const file = await s.shot(path.join(outDir, `${k.name}.png`));
      shots.push({ frame: k.f, file: path.relative(EXP_DIR, file).split(path.sep).join('/') });
      console.log(`captured ${k.name}`);
    }
    // 剖切与平面视图
    await s.evaluate('window.ARCH02.seekFrame(60); window.ARCH02.setView("section")');
    shots.push({ frame: 60, view: 'section', file: path.relative(EXP_DIR, await s.shot(path.join(outDir, 'f060_view_section.png'))).split(path.sep).join('/') });
    await s.evaluate('window.ARCH02.setView("plan")');
    shots.push({ frame: 60, view: 'plan', file: path.relative(EXP_DIR, await s.shot(path.join(outDir, 'f060_view_plan.png'))).split(path.sep).join('/') });
    await s.evaluate('window.ARCH02.setView("overview")');
  }

  /* 六种结构体系示意图 */
  const sysDir = path.join(EXP_DIR, 'renders', 'systems');
  fs.mkdirSync(sysDir, { recursive: true });
  const systems = [];
  if (mode !== 'frames') {
    for (const id of ['masonry', 'frame', 'shear_wall', 'frame_shear', 'frame_core', 'steel_frame']) {
      await s.navigate(s.sceneUrl(SCENE, 'system=' + id));
      await s.waitReady(60000);
      await sleep(300);
      const file = await s.shot(path.join(sysDir, `system_${id}.png`));
      systems.push({ id, file: path.relative(EXP_DIR, file).split(path.sep).join('/') });
      console.log(`captured system ${id}`);
    }
  }

  const model = {
    hash: info.hash, components: info.components, relations: info.relations,
    checks: info.checks, three: info.three, scene_phase: info.phase
  };
  if (!model.hash || !(model.components > 0) || !(model.relations > 0)) {
    throw new Error(`模型元数据缺失：hash=${model.hash} components=${model.components} relations=${model.relations}`);
  }
  if (mode !== 'frames') {
    fs.writeFileSync(path.join(EXP_DIR, 'validation', 'keyframe_manifest.json'), JSON.stringify({
      scene: SCENE, fps: 30, total_frames: 180, model, keyframes: shots, systems
    }, null, 2) + '\n');
  }
  fs.writeFileSync(path.join(EXP_DIR, 'validation', mode === 'frames' ? 'frame_manifest.json' : 'keyframe_runs.json'), JSON.stringify({
    mode, count: shots.length, shots, page_errors: s.pageErrors
  }, null, 2) + '\n');
  console.log(`SUMMARY captured ${shots.length} shots`);
} finally {
  await s.close();
}