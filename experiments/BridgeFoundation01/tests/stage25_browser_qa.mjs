// Stage 25 Three.js 浏览器交互与加载验证（headless Chrome CDP，复用 tests/browser_harness.mjs）
// 覆盖：9 个场景加载、网格数=构件数、像素探针、分层显隐、拆解因子、装配/拆解演示、施工/动画时间轴播放控制、截图。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';
import { timelineMotionPass } from './stage25_review_fix_helpers.mjs';

const outDir = path.join(EXP_DIR, 'renders', 'stage25', 'views');
fs.mkdirSync(outDir, { recursive: true });
const logLines = [];
const log = (...a) => { const s = a.join(' '); logLines.push(s); console.log(s); };
const report = { stage: 25, schema: 'stage25-browser-qa-v1', started_at: new Date().toISOString(), scenes: [], checks: [], ok: false };

function addCheck(id, scene, target, method, expected, actual, passed, evidence) {
  report.checks.push({ id, scene, target, method, expected, actual, passed, evidence });
  if (!passed) log('FAIL', id, scene, target, 'actual=', JSON.stringify(actual));
}

const session = await startSession();
let fatal = null;
try {
  const url = session.sceneUrl('experiments/BridgeFoundation01/src/scenes/stage25.html');
  await session.navigate(url);
  await session.evaluate(`new Promise((res, rej) => { const t0 = Date.now(); (function poll(){ if (window.BRIDGE25 && window.BRIDGE25.ready === true && window.__ready === true) return res(true); if (window.__initError) return rej(new Error(window.__initError)); if (Date.now() - t0 > 90000) return rej(new Error('ready timeout: ' + (window.__initError || 'no error'))); setTimeout(poll, 250); })(); })`);
  log('stage25.html ready');

  const scenes = await session.evaluate(`window.BRIDGEPARAMS25.model.SCENE_IDS`);
  for (const sid of scenes) {
    const info = await session.evaluate(`(() => { window.BRIDGE25.setScene('${sid}'); return window.BRIDGE25.getInfo(); })()`);
    const probe0 = await session.evaluate(`window.BRIDGE25.probe()`);
    addCheck('load', sid, 'Three.js 场景加载与网格构建', 'setScene + probe', 'meshCount=components 且非背景像素比例>0.01 且 glError=0', { components: info.components, meshCount: probe0.meshCount, nonBackgroundRatio: +probe0.nonBackgroundRatio.toFixed(4), glError: probe0.glError }, probe0.meshCount === info.components && probe0.nonBackgroundRatio > 0.01 && probe0.glError === 0, 'renders/stage25/views/');
    await session.shot(path.join(outDir, `${sid}_standard_overview.png`));

    /* 分层显隐：隐藏最多的层后可见网格下降；恢复 */
    const hideTest = await session.evaluate(`(() => {
      const info = window.BRIDGE25.getInfo();
      const l = info.layers.slice().sort((a,b)=>b.count-a.count)[0];
      const before = window.BRIDGE25.probe().visibleMeshes;
      window.BRIDGE25.setLayer(l.layer, false);
      const hidden = window.BRIDGE25.probe().visibleMeshes;
      window.BRIDGE25.restoreAll();
      const restored = window.BRIDGE25.probe().visibleMeshes;
      return { layer: l.layer, count: l.count, before, hidden, restored };
    })()`);
    addCheck('layer_visibility', sid, '分层显隐与恢复', 'setLayer(largest layer,false) → restoreAll', 'hidden = before - count, restored = before', hideTest, hideTest.hidden === hideTest.before - hideTest.count && hideTest.restored === hideTest.before, 'probe().visibleMeshes');

    /* 拆解因子：0.5 时存在移动网格，1 时更大 */
    const expTest = await session.evaluate(`(() => {
      window.BRIDGE25.setExplode(0.5); const p5 = window.BRIDGE25.probe();
      window.BRIDGE25.setExplode(1); const p1 = window.BRIDGE25.probe();
      window.BRIDGE25.setExplode(0); const p0 = window.BRIDGE25.probe();
      return { moved05: p5.movedMeshes, moved1: p1.movedMeshes, moved0: p0.movedMeshes, total: p0.meshCount };
    })()`);
    addCheck('explode', sid, '拆解因子驱动构件位移', 'setExplode(0/0.5/1)', 'movedMeshes(0)=0, moved(0.5)>0, moved(1)>=moved(0.5)', expTest, expTest.moved0 === 0 && expTest.moved05 > 0 && expTest.moved1 >= expTest.moved05, 'probe().movedMeshes');

    if (info.has_assembly) {
      const asmTest = await session.evaluate(`(() => {
        const a0 = window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: 0, mode: 'sequence' });
        const p0 = window.BRIDGE25.meshPositions(); const pr0 = window.BRIDGE25.probe().movedMeshes;
        const a5 = window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: 0.5, mode: 'sequence' });
        const p5 = window.BRIDGE25.meshPositions(); const pr5 = window.BRIDGE25.probe().movedMeshes;
        const a1 = window.BRIDGE25.setAssemblyState({ direction: 'assemble', progress: 1, mode: 'sequence' });
        const p1 = window.BRIDGE25.meshPositions(); const pr1 = window.BRIDGE25.probe().movedMeshes;
        const d = window.BRIDGE25.setAssemblyState({ direction: 'disassemble', progress: 0.25, mode: 'sequence' });
        const pd = window.BRIDGE25.meshPositions();
        let diff = 0; for (const id of Object.keys(p5)) { const a = p5[id], b = pd[id]; if (Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]) > 1e-6) diff++; }
        window.BRIDGE25.setScene('${sid}');
        return { a0: a0.assembly.state, a5: a5.assembly.state, a1: a1.assembly.state, d: d.assembly.state, moved0: pr0, moved5: pr5, moved1: pr1, diff_dis25_vs_as50: diff };
      })()`);
      addCheck('assembly_demo', sid, '装配/拆解演示（构件真实位移）', 'setAssemblyState 0/0.5/1 与 disassemble 0.25 比较 meshPositions', 'p=0 存在离位(moved>0；桥梁主体构件应离位，静态环境占位可保持原位)，p=1 全部归位(moved=0)，0.5 中间态，disassemble(0.25) 与 assemble(0.5) 有节点不同', asmTest, asmTest.moved0 > 0 && asmTest.moved1 === 0 && asmTest.a0.state_label === 'separated' && asmTest.a1.state_label === 'assembled' && asmTest.diff_dis25_vs_as50 > 0, 'meshPositions() 与 assembly_state');
      await session.evaluate(`window.BRIDGE25.setExplode(0)`);
    }

    if (info.has_construction || info.has_animation) {
      const sources = [];
      if (info.has_construction) sources.push('construction');
      if (info.has_animation) sources.push('animation');
      for (const src of sources) {
        const tl = await session.evaluate(`(() => {
          window.BRIDGE25.setTimelineSource('${src}');
          const i = window.BRIDGE25.setTime(0); const p0 = window.BRIDGE25.probe();
          const d = i.timeline.duration; const tm = Math.round(d * 0.5 * 100) / 100;
          const i2 = window.BRIDGE25.setTime(tm); const p2 = window.BRIDGE25.probe();
          const i3 = window.BRIDGE25.setTime(d); const p3 = window.BRIDGE25.probe();
          return { d, tm, moved0: p0.movedMeshes, movedMid: p2.movedMeshes, movedEnd: p3.movedMeshes, timeline: i2.timeline };
        })()`);
        addCheck('timeline_motion', sid, `时间轴对象运动（${src}）`, 'setTime(0/中点/末)', '动画：初态 movedMeshes=0、中点>0、末态=0；施工：初态 movedMeshes>0（初始安装位）、中点>0、末态=0（全部归位）', tl, timelineMotionPass(tl, src), 'probe().movedMeshes');
        if (sid === 'ANIM' && src === 'animation' || sid === 'CMP' && src === 'animation') {
          const ctl = await session.evaluate(`(() => {
            window.BRIDGE25.setTimelineSource('animation');
            window.BRIDGE25.setTime(6.5);
            const on = window.BRIDGE25.probe();
            const infoOn = window.BRIDGE25.getInfo().timeline;
            window.BRIDGE25.setObjectMotion(false); const offObj = window.BRIDGE25.probe();
            window.BRIDGE25.setObjectMotion(true);
            window.BRIDGE25.setCameraMotion(false); const infoCamOff = window.BRIDGE25.getInfo().timeline;
            window.BRIDGE25.setCameraMotion(true);
            window.BRIDGE25.play(); const s1 = window.BRIDGE25.advance(2.0);
            const tAfter = s1.timeline.time; window.BRIDGE25.pause(); const tPaused = window.BRIDGE25.getInfo().timeline.playing;
            window.BRIDGE25.resume(); window.BRIDGE25.advance(1.0); const tResumed = window.BRIDGE25.getInfo().timeline.time;
            window.BRIDGE25.replay(); const tReplay = window.BRIDGE25.getInfo().timeline.time;
            const pc = window.BRIDGE25.getInfo().timeline.playCount;
            window.BRIDGE25.pause();
            return { movedOn: on.movedMeshes, movedObjectOff: offObj.movedMeshes, cameraOn: infoOn.camera_override_defined, cameraOffTrack: infoCamOff.camera_override_defined, tAfter, tPaused, tResumed, tReplay, playCount: pc };
          })()`);
          addCheck('motion_channels', sid, '镜头运动与物体运动分别控制', 'setObjectMotion(false)/setCameraMotion(false)/播放控制', '物体关闭→movedMeshes=0；镜头关闭→camera_override_defined=false；play→advance 推进时间；pause/resume/replay 状态正确', ctl, ctl.movedOn > 0 && ctl.movedObjectOff === 0 && ctl.tAfter > 1.5 && ctl.tPaused === false && ctl.tResumed > ctl.tAfter && ctl.tReplay === 0 && ctl.playCount >= 1, 'probe() 与 getInfo().timeline');
          await session.evaluate(`window.BRIDGE25.setTime(6.5)`);
          await session.shot(path.join(outDir, `${sid}_${src}_t6.5.png`));
          await session.evaluate(`window.BRIDGE25.setTime(0)`);
        }
      }
    }

    /* 变体切换与恢复 */
    const varTest = await session.evaluate(`(() => {
      const w = window.BRIDGE25.setVariant('wide'); const probe = window.BRIDGE25.probe();
      const back = window.BRIDGE25.setVariant('standard');
      return { wideComponents: w.components, wideVariant: w.variant, wideVisible: probe.visibleMeshes, backVariant: back.variant, backComponents: back.components };
    })()`);
    addCheck('variant', sid, '变体切换（standard/wide）', 'setVariant wide → standard', 'wide 可加载 visible=components，恢复 standard', varTest, varTest.wideVariant === 'wide' && varTest.wideVisible === varTest.wideComponents && varTest.backVariant === 'standard', 'getInfo()');

    report.scenes.push({ scene: sid, hash: info.hash, hash_full: info.hash_full, components: info.components, relations: info.relations, layers: info.layers.length, has_assembly: info.has_assembly, has_construction: info.has_construction, has_animation: info.has_animation });
    log(`scene ${sid}: components=${info.components} layers=${info.layers.length} probeNonBg=${probe0.nonBackgroundRatio.toFixed(4)}`);
  }
  report.page_errors = session.pageErrors.slice();
  addCheck('page_errors', '*', '无页面异常', 'Runtime.exceptionThrown / console.error', '0 条', session.pageErrors, session.pageErrors.length === 0, 'CDP events');
} catch (err) {
  fatal = String(err && err.stack || err);
  log('FATAL', fatal);
} finally {
  await session.close();
}
report.fatal = fatal;
report.finished_at = new Date().toISOString();
report.total_checks = report.checks.length;
report.passed = report.checks.filter(c => c.passed).length;
report.failed = report.checks.filter(c => !c.passed).length;
report.ok = !fatal && report.failed === 0;
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage25_browser_qa_report.json'), JSON.stringify(report, null, 2));
log(`STAGE25_BROWSER_QA checks=${report.total_checks} pass=${report.passed} fail=${report.failed} ok=${report.ok}`);
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage25_browser_qa.log'), logLines.join('\n') + '\n');
process.exit(report.ok ? 0 : 1);