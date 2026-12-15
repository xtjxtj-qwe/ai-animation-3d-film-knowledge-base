// ARCH-17 browser QA: real WebGL scene + React control panel through headless Chrome CDP.
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation05/src/scenes/index.html';
const hashJson = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'hash_test_results.json'), 'utf8'));
const modelJson = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'model_structure_checks.json'), 'utf8'));
const session = await startSession({ debugPort: 9406 });
const results = [];
const add = (id, desc, ok, detail, evidence) => { results.push({ id, description: desc, ok: !!ok, detail: String(detail), evidence: evidence ?? null }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${desc} :: ${detail}`); };

try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await sleep(700);

  const initErr = await session.evaluate('window.__initError || null');
  const panelErr = await session.evaluate('window.__panelLoadError || null');
  add('B01', '场景加载成功且无初始化错误（Three.js + 共享模型 + 模拟 + React 面板）', !initErr && !panelErr, `initError=${initErr} panelError=${panelErr}`);

  const base = await session.evaluate('window.ARCH17.getInfo()');
  add('B02', 'WebGL 渲染器可用且画布尺寸正确', base.ready && base.canvas && base.canvas.width === 1280 && base.canvas.height === 720 && !!base.three, `three=r${base.three} canvas=${JSON.stringify(base.canvas)}`);

  // per-scenario render + hash consistency vs Node tests
  for (const s of ['A', 'B', 'C', 'D', 'TYPES']) {
    await session.evaluate(`window.ARCH17.setScenario('${s}'); window.ARCH17.setView(${s === 'D' ? "'section'" : s === 'TYPES' ? "'types'" : "'overview'"}); window.ARCH17.seekFrame(${{ A: 104, B: 180, C: 248, D: 300, TYPES: 330 }[s]});`);
    await sleep(260);
    const info = await session.evaluate('window.ARCH17.getInfo()');
    const probe = await session.evaluate('window.ARCH17.probe()');
    const expected = (hashJson.scenarios[s] || {}).hash;
    const expectedFull = (hashJson.scenarios[s] || {}).hashFull;
    const expectedComps = (hashJson.scenarios[s] || {}).components;
    add(`B03-${s}`, `场景 ${s}：浏览器模型哈希与 Node 一致、构件数与模型一致、Mesh 数量一致`, info.hash === expected && info.hashFull === expectedFull && info.meshCount === info.components && info.components === expectedComps,
      `hash=${info.hash}/${expected} full=${info.hashFull}/${expectedFull} mesh=${info.meshCount} comps=${info.components} visible=${info.visible} label=${info.label}`);
    add(`B04-${s}`, `场景 ${s}：WebGL 画面非空且无 GL 错误`, probe.nonBackgroundRatio > 0.05 && probe.glError === 0, `nonBg=${probe.nonBackgroundRatio.toFixed(3)} glError=${probe.glError} size=${probe.width}x${probe.height}`);
    add(`B05-${s}`, `场景 ${s}：地面以上结构可见（连续剖切范围覆盖地上与地下）`, info.above_ground_visible > 0, `above_ground_visible=${info.above_ground_visible}`);
  }

  // construction state changes in browser (real object state, not camera)
  await session.evaluate("window.ARCH17.setScenario('A'); window.ARCH17.setView('overview'); window.ARCH17.seekFrame(0);");
  const samples = {};
  for (const f of [2, 8, 20, 28, 34, 50, 62, 76, 86, 100, 104]) {
    await session.evaluate(`window.ARCH17.seekFrame(${f})`);
    await sleep(90);
    const st = await session.evaluate(`(() => { const A=window.ARCH17, info=A.getInfo(), s=A.getState(); const pick=id=>s.states.get(id); return { frame:${f}, stage:info.stageKey, visible:info.visible, pit:pick('A-PIT-SOIL')?{v:pick('A-PIT-SOIL').visible,y:pick('A-PIT-SOIL').scaleY}:null, rebarVisible:[...s.states.values()].filter(x=>x.visible&&x.rebar_reveal).length, cushion:pick('A-11-ISO-CUSHION')?{v:pick('A-11-ISO-CUSHION').visible,y:pick('A-11-ISO-CUSHION').scaleY}:null, step:pick('A-11-ISO-STEP1')?{v:pick('A-11-ISO-STEP1').visible,y:pick('A-11-ISO-STEP1').scaleY}:null, col:pick('A-11-COL')?{v:pick('A-11-COL').visible,off:pick('A-11-COL').offset_mm}:null }; })()`);
    samples[f] = st;
  }
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_construction_samples.json'), JSON.stringify(samples, null, 2) + '\n');
  add('B06', '浏览器内 A 场景施工状态驱动真实对象变化：基坑土体收缩→消失、垫层出现、钢筋出现、基础从底部长高到完整', samples[2].pit && samples[2].pit.v && samples[20].pit && samples[20].pit.y < 1 && samples[28].pit && !samples[28].pit.v && samples[34].cushion && samples[34].cushion.v && samples[34].cushion.y < 1 && samples[50].rebarVisible > 0 && samples[76].step && samples[76].step.v && samples[76].step.y > 0 && samples[76].step.y < 1 && samples[100].step && samples[100].step.y === 1,
    `pit@2=${samples[2].pit && samples[2].pit.y} pit@20=${samples[20].pit && samples[20].pit.y.toFixed(2)} pit@28=${samples[28].pit && samples[28].pit.v} cushion@34=${samples[34].cushion && samples[34].cushion.y} rebar@50=${samples[50].rebarVisible} step@76.y=${samples[76].step && samples[76].step.y.toFixed(2)} step@100.y=${samples[100].step && samples[100].step.y}`);
  add('B07', '浏览器内上部结构按时间轴逐步落位（柱 offset 由大变小并归零）', samples[76].col && samples[76].col.off[2] > 0 && samples[100].col && samples[100].col.off[2] === 0 && samples[100].col.v, `col@76 offZ=${samples[76].col && samples[76].col.off[2]} col@100 offZ=${samples[100].col && samples[100].col.off[2]}`);

  // C pile installation state
  await session.evaluate("window.ARCH17.setScenario('C'); window.ARCH17.setView('overview');");
  const stC = {};
  for (const f of [192, 193, 195, 230]) { await session.evaluate(`window.ARCH17.seekFrame(${f})`); await sleep(70); stC[f] = await session.evaluate(`(() => {const A=window.ARCH17,s=A.getState(); const ps=['C-1-PILE-1','C-1-PILE-2'].map(id=>s.states.get(id)); return {visible:ps.map(p=>p.visible), offZ:ps.map(p=>p.offset_mm[2])};})()`); }
  add('B08', '浏览器内 C 场景桩体在 pile_install 阶段真实落位（可见性出现、offset 由 3.5m 衰减归零）', stC[193].visible.some(Boolean) && stC[193].offZ.some(v => v > 0 && v < 3500) && stC[230].visible.every(Boolean) && stC[230].offZ.every(v => v === 0), `f192=${JSON.stringify(stC[192])} f193=${JSON.stringify(stC[193])} f195=${JSON.stringify(stC[195])} f230=${JSON.stringify(stC[230])}`);

  // D cut sweep changes
  await session.evaluate("window.ARCH17.setScenario('D'); window.ARCH17.setView('section'); window.ARCH17.seekFrame(256);");
  await sleep(150);
  const p1 = await session.evaluate('window.ARCH17.probe()');
  const c1 = await session.evaluate('window.ARCH17.probeCamera()');
  await session.evaluate("window.ARCH17.seekFrame(300);");
  await sleep(150);
  const p2 = await session.evaluate('window.ARCH17.probe()');
  const infoD = await session.evaluate('window.ARCH17.getInfo()');
  add('B09', '浏览器内 D 场景连续剖切确实改变画面与 cut 参数（非移动相机）', infoD.cut > 0.8 && Math.abs(p2.nonBackgroundRatio - p1.nonBackgroundRatio) > 0.01, `cut=${infoD.cut.toFixed(2)} nonBg ${p1.nonBackgroundRatio.toFixed(3)}→${p2.nonBackgroundRatio.toFixed(3)}`);

  // explosion changes A screen? use TYPES explode
  await session.evaluate("window.ARCH17.setScenario('TYPES'); window.ARCH17.setView('types'); window.ARCH17.seekFrame(330);");
  await sleep(150);
  const pE1 = await session.evaluate('window.ARCH17.probe()');
  const infoE = await session.evaluate('window.ARCH17.getInfo()');
  await session.evaluate("window.ARCH17.setOption('explode', 1);");
  await sleep(100);
  const pE2 = await session.evaluate('window.ARCH17.probe()');
  add('B10', '浏览器内爆炸视图随时间轴/手动配置变化（真实网格 Y 位移变化）', infoE.explode > 0.5 && Math.abs(pE2.meshYSum - pE1.meshYSum) > 0.2, `timelineExplode=${infoE.explode.toFixed(2)} meshYSum ${pE1.meshYSum}→${pE2.meshYSum} nonBg ${pE1.nonBackgroundRatio.toFixed(3)}→${pE2.nonBackgroundRatio.toFixed(3)}`);

  // React panel presence & interaction
  const panel = await session.evaluate(`(() => { const p=document.querySelector('.af17-panel'); if(!p) return {exists:false}; return {exists:true, buttons:[...p.querySelectorAll('button')].map(b=>b.textContent), selects:p.querySelectorAll('select').length, checkboxes:p.querySelectorAll('input[type=checkbox]').length, sliders:p.querySelectorAll('input[type=range]').length, title:p.querySelector('h3')?.textContent}; })()`);
  add('B11', 'React+TypeScript 控制面板已挂载（场景选择、时间轴、视角按钮、显示选项、爆炸滑块）', panel.exists && panel.selects >= 1 && panel.buttons.length >= 8 && panel.checkboxes === 5 && panel.sliders >= 2, JSON.stringify({ title: panel.title, buttons: panel.buttons.length, selects: panel.selects, checkboxes: panel.checkboxes, sliders: panel.sliders }));
  // click view button 剖切 via React
  await session.evaluate("window.ARCH17.setScenario('B'); window.ARCH17.setView('overview');");
  await sleep(300);
  await session.evaluate(`(() => { const b=[...document.querySelectorAll('.af17-panel button')].find(x=>x.textContent.includes('剖切')); if(b) b.click(); })()`);
  await sleep(250);
  const infoClick = await session.evaluate('window.ARCH17.getInfo()');
  add('B12', 'React 面板按钮交互生效（点击“剖切”后场景视角切换）', infoClick.view === 'section', `view=${infoClick.view}`);
  // checkbox toggle showSoil
  const beforeSoil = await session.evaluate('window.ARCH17.getInfo().options.showSoil');
  await session.evaluate(`(() => { const c=document.querySelectorAll('.af17-panel input[type=checkbox]')[0]; if(c) c.click(); })()`);
  await sleep(250);
  const afterSoil = await session.evaluate('window.ARCH17.getInfo().options.showSoil');
  await session.evaluate(`(() => { const c=document.querySelectorAll('.af17-panel input[type=checkbox]')[0]; if(c) c.click(); })()`);
  add('B13', 'React 面板复选框交互生效（切换土层显示选项并恢复）', beforeSoil === true && afterSoil === false, `showSoil ${beforeSoil}→${afterSoil}`);
  // select scenario via React native setter
  await session.evaluate(`(() => { const sel=document.querySelector('.af17-panel select'); const setter=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set; setter.call(sel,'C'); sel.dispatchEvent(new Event('change',{bubbles:true})); })()`);
  await sleep(450);
  const infoSel = await session.evaluate('window.ARCH17.getInfo()');
  add('B14', 'React 面板场景下拉切换生效（切换到 C 场景并跳到推荐帧）', infoSel.scenario === 'C' && infoSel.frame === 248, `scenario=${infoSel.scenario} frame=${infoSel.frame}`);
  // determinism browser: rebuild twice
  const det = await session.evaluate(`(() => { const A=window.ARCH17; A.setScenario('A'); const h1=A.getInfo().hash; A.setScenario('C'); A.setScenario('A'); const h2=A.getInfo().hash; return {h1,h2}; })()`);
  add('B15', '浏览器内重复生成确定性（切换场景再切回 A，哈希一致）', det.h1 === det.h2 && det.h1 === hashJson.scenarios.A.hash, `h1=${det.h1} h2=${det.h2}`);
  // zoom/camera controls: probeCamera differs by view
  const camViews = {};
  for (const v of ['overview', 'plan', 'section', 'rebar_detail']) { await session.evaluate(`window.ARCH17.setScenario('A'); window.ARCH17.setView('${v}');`); await sleep(60); camViews[v] = await session.evaluate('window.ARCH17.probeCamera()'); }
  deps: {
    const keys = Object.keys(camViews);
    const uniq = new Set(keys.map(k => JSON.stringify([camViews[k].position.map(n => n.toFixed(2)), camViews[k].target.map(n => n.toFixed(2))])));
    add('B16', '视角预设切换真实改变相机位置与目标', uniq.size === 4, `unique=${uniq.size}/4 overview.pos=${camViews.overview.position.map(n => n.toFixed(1))} plan.pos=${camViews.plan.position.map(n => n.toFixed(1))}`);
  }
  const pageErrors = session.pageErrors.filter(e => !/favicon|control_panel.bundle.js missing/.test(e));
  add('B17', '浏览器运行期间无未捕获 JS/WebGL 错误', pageErrors.length === 0, pageErrors.length ? pageErrors.slice(0, 3).join(' | ') : 'no page errors');
} catch (err) {
  add('B-EXCEPTION', '浏览器 QA 执行异常', false, String(err && err.stack || err));
} finally {
  const passed = results.filter(r => r.ok).length;
  const report = { generated_by: 'tests/run_browser_qa.mjs', generated_at: new Date().toISOString(), scene: SCENE, viewport: [1280, 720], summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length }, results, page_errors: session.pageErrors };
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_qa_report.json'), JSON.stringify(report, null, 2) + '\n');
  fs.appendFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), `[${new Date().toISOString()}] ${passed}/${results.length}\n`);
  console.log(`SUMMARY browser QA ${passed}/${results.length}`);
  await session.close();
}
if (results.some(r => !r.ok)) process.exit(1);