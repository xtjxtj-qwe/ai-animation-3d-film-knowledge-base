// Stage 25 第二轮独立审核：ANIM 时间轴镜头运动真实视图影响探针（区分默认视图与镜头 override）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EVID = path.resolve(__dirname, '..', 'evidence');
const SAMPLE = path.join(EVID, 'browser_samples');
const TEST_WT = process.env.TEST_WT;
const harness = await import(pathToFileURL(path.join(TEST_WT, 'experiments/BridgeFoundation01/tests/browser_harness.mjs')).href);
const res = { task: 'TASK-STAGE25-INDEPENDENT-REVIEW-02', generated_at: new Date().toISOString(), camera_probe: {} };
const session = await harness.startSession({ viewport: [1280, 720] });
try {
  await session.navigate(session.sceneUrl('experiments/BridgeFoundation01/src/scenes/stage25.html'));
  await session.evaluate(`new Promise((res, rej) => { const t0 = Date.now(); (function poll(){ if (window.BRIDGE25 && window.BRIDGE25.ready === true && window.__ready === true) return res(true); if (Date.now() - t0 > 90000) return rej(new Error('ready timeout')); setTimeout(poll, 250); })(); })`);
  const setup = await session.evaluate(`(() => { const w = window.BRIDGE25; w.setScene('ANIM'); w.setTimelineSource('animation'); w.setTime(6.5); w.setCameraMotion(false); w.setView('overview'); w.probe(); return w.getInfo().timeline; })()`);
  await session.sleep(300);
  await session.shot(path.join(SAMPLE, 'CAM_camera_off_default.png'));
  const offProbe = await session.evaluate(`(() => { const p = window.BRIDGE25.probe(); return { timeline: window.BRIDGE25.getInfo().timeline, probe: p, girder: window.BRIDGE25.meshPositions()['ANIM-GIRDER-S1-02'] }; })()`);
  await session.sleep(200);
  const onInfo = await session.evaluate(`(() => { window.BRIDGE25.setCameraMotion(true); const p = window.BRIDGE25.probe(); return { timeline: window.BRIDGE25.getInfo().timeline, probe: p, girder: window.BRIDGE25.meshPositions()['ANIM-GIRDER-S1-02'] }; })()`);
  await session.sleep(300);
  await session.shot(path.join(SAMPLE, 'CAM_camera_on_override.png'));
  const onAgain = await session.evaluate(`(() => { const p = window.BRIDGE25.probe(); return { timeline: window.BRIDGE25.getInfo().timeline, probe: p }; })()`);
  // 关闭镜头运动后再显式重置视图到默认 overview，验证恢复默认视角
  const resetInfo = await session.evaluate(`(() => { const w = window.BRIDGE25; w.setCameraMotion(false); w.setView('overview'); const p = w.probe(); return { timeline: w.getInfo().timeline, probe: p }; })()`);
  await session.sleep(300);
  await session.shot(path.join(SAMPLE, 'CAM_camera_off_after_reset.png'));
  res.camera_probe = { setup, offProbe, onInfo, onAgain, resetInfo, page_errors: session.pageErrors };
  res.camera_probe.note = '镜头 override 仅相机位姿变化，构件位置 girder 在 on/off 间应保持一致；像素差异由后续 ffmpeg ssim/psnr 量化。关闭镜头运动不会立即复位视角，需 setView 或切换场景复位（已在此记录为行为特征）。';
  fs.writeFileSync(path.join(EVID, 'camera_probe.json'), JSON.stringify(res, null, 2) + '\n');
  console.log(JSON.stringify(res, null, 2));
} finally { await session.close(); }
process.exit(0);