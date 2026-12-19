// Stage 25 第二轮独立审核：独立 Three.js 浏览器实物探针（不复用 browser QA 脚本）。
// 覆盖：ENVV wide 场景、CMP 场景、装配/拆解真实位移、时间轴边界、相机运动实际影响画面、零位移环境构件。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIT_ROOT = path.resolve(__dirname, '..');
const EVID = path.join(AUDIT_ROOT, 'evidence');
const SAMPLE = path.join(EVID, 'browser_samples');
fs.mkdirSync(SAMPLE, { recursive: true });
const TEST_WT = process.env.TEST_WT;
const harness = await import(pathToFileURL(path.join(TEST_WT, 'experiments/BridgeFoundation01/tests/browser_harness.mjs')).href);
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const result = { task: 'TASK-STAGE25-INDEPENDENT-REVIEW-02', generated_at: new Date().toISOString(), browser_probe: {} };
const session = await harness.startSession({ viewport: [1280, 720] });
try {
  await session.navigate(session.sceneUrl('experiments/BridgeFoundation01/src/scenes/stage25.html'));
  await session.evaluate(`new Promise((res, rej) => { const t0 = Date.now(); (function poll(){ if (window.BRIDGE25 && window.BRIDGE25.ready === true && window.__ready === true) return res(true); if (window.__initError) return rej(new Error(window.__initError)); if (Date.now() - t0 > 90000) return rej(new Error('ready timeout')); setTimeout(poll, 250); })(); })`);
  // 1) ENVV wide
  result.browser_probe.envv_wide = await session.evaluate(`(() => { const info = window.BRIDGE25.setScene('ENVV'); window.BRIDGE25.setVariant('wide'); const i2 = window.BRIDGE25.getInfo(); const p = window.BRIDGE25.probe(); const comps = window.BRIDGE25.getModel().components; const types = {}; for (const c of comps) types[c.type] = (types[c.type] || 0) + 1; return { sceneId: i2.sceneId, variant: i2.variant, components: i2.components, visible: i2.visible, hash: i2.hash, probe: p, layerCount: i2.layers.length, sampleIds: comps.slice(0, 8).map(c => c.id), relationCount: i2.relations, types: Object.fromEntries(Object.entries(types).sort((a,b)=>b[1]-a[1]).slice(0,12)) }; })()`);
  await session.shot(path.join(SAMPLE, 'ENVV_wide_probe.png'));
  // 2) CMP assembly / disassembly with real meshPositions
  result.browser_probe.cmp_assembly = await session.evaluate(`(() => {
    const w = window.BRIDGE25; w.setScene('CMP');
    const base = w.meshPositions();
    w.setAssemblyState({ direction: 'assemble', progress: 0 }); const p0 = w.probe(); const info0 = w.getInfo(); const pos0 = w.meshPositions();
    w.setAssemblyState({ direction: 'assemble', progress: 0.5 }); const p5 = w.probe(); const info5 = w.getInfo(); const pos5 = w.meshPositions();
    w.setAssemblyState({ direction: 'assemble', progress: 1 }); const p1 = w.probe(); const info1 = w.getInfo(); const pos1 = w.meshPositions();
    w.setAssemblyState({ direction: 'disassemble', progress: 0.25 }); const pd = w.probe(); const infod = w.getInfo(); const posd = w.meshPositions();
    const keys = Object.keys(base);
    const movedCount = (a, b) => keys.filter(k => Math.hypot(a[k][0]-b[k][0], a[k][1]-b[k][1], a[k][2]-b[k][2]) > 1e-6).length;
    const envCheck = ['CMP-TREE-L-01','CMP-TREE-R-01','CMP-BUILDING-01'].map(k => ({ id: k, posAtP0: pos0[k], base: base[k], movedAtP0: Math.hypot(pos0[k][0]-base[k][0], pos0[k][1]-base[k][1], pos0[k][2]-base[k][2]) > 1e-6 }));
    const bridgeId = 'CMP-GIRDER-S1-02';
    return { components: info0.components, variant: info0.variant,
      p0: { state: info0.assembly.state, probe: p0, movedVsBase: movedCount(base, pos0) },
      p5: { state: info5.assembly.state, probe: p5, movedVsBase: movedCount(base, pos5) },
      p1: { state: info1.assembly.state, probe: p1, movedVsBase: movedCount(base, pos1) },
      dis25: { state: infod.assembly.state, probe: pd, movedVsBase: movedCount(base, posd), diffVsP5: movedCount(posd, pos5), diffVsP0: movedCount(posd, pos0) },
      envCheck, bridgeSample: { id: bridgeId, base: base[bridgeId], p0: pos0[bridgeId], p1: pos1[bridgeId] } };
  })()`);
  await session.evaluate(`window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: 0 })`);
  await session.shot(path.join(SAMPLE, 'CMP_assembly_p0.png'));
  await session.evaluate(`window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: 0.5 })`);
  await session.shot(path.join(SAMPLE, 'CMP_assembly_p05.png'));
  await session.evaluate(`window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: 1 })`);
  await session.shot(path.join(SAMPLE, 'CMP_assembly_p1.png'));
  // 3) ANIM timeline boundaries + camera real pixel effect
  result.browser_probe.anim_timeline = await session.evaluate(`(() => {
    const w = window.BRIDGE25; w.setScene('ANIM'); w.setTimelineSource('animation');
    const dur = w.getInfo().timeline.duration;
    w.setTime(0); const t0 = { probe: w.probe(), info: w.getInfo().timeline, girder: w.meshPositions()['ANIM-GIRDER-S1-02'], hoist: w.meshPositions()['ANIM-HOIST-01'] };
    w.setTime(6.5); const t65 = { probe: w.probe(), info: w.getInfo().timeline, girder: w.meshPositions()['ANIM-GIRDER-S1-02'], hoist: w.meshPositions()['ANIM-HOIST-01'] };
    w.setTime(dur); const tEnd = { probe: w.probe(), info: w.getInfo().timeline, girder: w.meshPositions()['ANIM-GIRDER-S1-02'], hoist: w.meshPositions()['ANIM-HOIST-01'] };
    w.setTime(dur + 100); const tOver = { timeClamped: w.getInfo().timeline.time, moved: w.probe().movedMeshes };
    w.setTime(12.6); const tAfterWin = { probe: w.probe(), girder: w.meshPositions()['ANIM-GIRDER-S1-02'], hoist: w.meshPositions()['ANIM-HOIST-01'], info: w.getInfo().timeline };
    const trackInfo = w.getModel().animation.tracks.filter(t => t.kind === 'camera' || t.target_id === 'ANIM-GIRDER-S1-02').map(t => ({ track_id: t.track_id, kind: t.kind, target_id: t.target_id, keyframes: t.keyframes.length, first: t.keyframes[0], mid: t.keyframes[Math.floor(t.keyframes.length/2)], last: t.keyframes[t.keyframes.length-1] }));
    return { duration: dur, t0, t65, tEnd, tOver, tAfterWin, camera_track_declared: w.getModel().animation.tracks.some(t => t.kind === 'camera'), trackInfo };
  })()`);
  await session.evaluate(`window.BRIDGE25.setScene('ANIM'); window.BRIDGE25.setTimelineSource('animation'); window.BRIDGE25.setTime(6.5); window.BRIDGE25.setCameraMotion(true); window.BRIDGE25.probe()`);
  await session.shot(path.join(SAMPLE, 'ANIM_t6.5_camera_on.png'));
  const camOffInfo = await session.evaluate(`(() => { window.BRIDGE25.setTime(6.5); window.BRIDGE25.setCameraMotion(false); const p = window.BRIDGE25.probe(); return { info: window.BRIDGE25.getInfo().timeline, probe: p }; })()`);
  await session.shot(path.join(SAMPLE, 'ANIM_t6.5_camera_off.png'));
  const camOnAgain = await session.evaluate(`(() => { window.BRIDGE25.setTime(6.5); window.BRIDGE25.setCameraMotion(true); const p = window.BRIDGE25.probe(); return { info: window.BRIDGE25.getInfo().timeline, probe: p }; })()`);
  await session.shot(path.join(SAMPLE, 'ANIM_t6.5_camera_on_repeat.png'));
  const objOff = await session.evaluate(`(() => { window.BRIDGE25.setTime(6.5); window.BRIDGE25.setObjectMotion(false); const p = window.BRIDGE25.probe(); const pos = window.BRIDGE25.meshPositions()['ANIM-GIRDER-S1-02']; window.BRIDGE25.setObjectMotion(true); return { probe: p, girder: pos }; })()`);
  await session.shot(path.join(SAMPLE, 'ANIM_t6.5_object_off.png'));
  result.camera_pixel_check = {
    files: ['ANIM_t6.5_camera_on.png', 'ANIM_t6.5_camera_off.png', 'ANIM_t6.5_camera_on_repeat.png', 'ANIM_t6.5_object_off.png'].map(f => ({ file: f, bytes: fs.statSync(path.join(SAMPLE, f)).size, sha256: sha(path.join(SAMPLE, f)) })),
    camOffInfo, camOnAgain, objOff
  };
  result.camera_pixel_check.camera_on_vs_off_visual_diff = result.camera_pixel_check.files[0].sha256 !== result.camera_pixel_check.files[1].sha256;
  result.camera_pixel_check.camera_on_repeat_identical = result.camera_pixel_check.files[0].sha256 === result.camera_pixel_check.files[2].sha256;
  result.page_errors = session.pageErrors;
  result.browser_probe.ok = result.browser_probe.envv_wide.components === 320 && result.browser_probe.envv_wide.probe.glError === 0 && result.browser_probe.envv_wide.probe.nonBackgroundRatio > 0.01 && result.browser_probe.cmp_assembly.p0.movedVsBase === 209 && result.browser_probe.cmp_assembly.p1.movedVsBase === 0 && result.browser_probe.cmp_assembly.envCheck.every(e => e.movedAtP0 === false) && result.browser_probe.anim_timeline.t0.probe.movedMeshes === 0 && result.browser_probe.anim_timeline.t65.probe.movedMeshes > 0 && result.browser_probe.anim_timeline.tEnd.probe.movedMeshes === 0 && result.browser_probe.anim_timeline.tOver.timeClamped === result.browser_probe.anim_timeline.duration && result.camera_pixel_check.camera_on_vs_off_visual_diff === true && session.pageErrors.length === 0;
  fs.writeFileSync(path.join(EVID, 'browser_probe.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ ok: result.browser_probe.ok, envv: { components: result.browser_probe.envv_wide.components, variant: result.browser_probe.envv_wide.variant, probe: result.browser_probe.envv_wide.probe }, cmp: { p0: result.browser_probe.cmp_assembly.p0, p5: result.browser_probe.cmp_assembly.p5, p1: result.browser_probe.cmp_assembly.p1, dis25: result.browser_probe.cmp_assembly.dis25, envCheck: result.browser_probe.cmp_assembly.envCheck }, anim: { t0: result.browser_probe.anim_timeline.t0, t65: result.browser_probe.anim_timeline.t65, tEnd: result.browser_probe.anim_timeline.tEnd, tOver: result.browser_probe.anim_timeline.tOver, tAfterWin: result.browser_probe.anim_timeline.tAfterWin }, camera: result.camera_pixel_check, page_errors: session.pageErrors }, null, 2));
} finally { await session.close(); }
process.exit(result.browser_probe.ok ? 0 : 1);