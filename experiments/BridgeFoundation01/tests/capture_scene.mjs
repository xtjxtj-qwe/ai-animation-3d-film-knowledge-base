// BRIDGE-FOUNDATION-01 浏览器 QA 与场景截图/统一对比视图截图
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Model = require('../src/core/model.js');
const rel = 'experiments/BridgeFoundation01/src/scenes/index.html';
const out = { stage: 23, generated_at: new Date().toISOString(), scenes: {}, checks: [], screenshots: [], ok: false };
const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) out.ok = false; }
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const s = await startSession();
try {
  await s.navigate(s.sceneUrl(rel)); await s.waitReady(); await sleep(500);
  for (const id of Model.SCENES) {
    const m = Model.build(id, 'standard'), w = Model.build(id, 'wide');
    const info = await s.evaluate(`(()=>{window.BRIDGE.setScene('${id}');window.BRIDGE.setVariant('standard');window.BRIDGE.setProgress(1);window.BRIDGE.setView('overview');return window.BRIDGE.getInfo();})()`);
    await sleep(260);
    const probe = await s.evaluate('window.BRIDGE.probe()');
    const file = path.join(EXP_DIR, 'renders', 'views', `${id}_overview.png`);
    await s.shot(file);
    out.scenes[id] = { name: Model.SCENE_NAMES[id], standard: { components: m.components.length, relations: m.relations.length, openings: m.openings.length, hash: m.hash }, wide: { components: w.components.length, relations: w.relations.length, openings: w.openings.length, hash: w.hash }, browserInfo: info, probe };
    out.screenshots.push({ scene: id, file: path.relative(EXP_DIR, file).replace(/\\/g, '/'), sha256: sha(file) });
    const infoW = await s.evaluate(`(()=>{window.BRIDGE.setVariant('wide');window.BRIDGE.setProgress(1);return window.BRIDGE.getInfo();})()`);
    check(`SCENE ${id} standard comps=${m.components.length} rels=${m.relations.length}`, info.components === m.components.length && info.relations === m.relations.length && info.openings === m.openings.length && info.hash === m.hash, JSON.stringify(info));
    check(`SCENE ${id} wide comps=${w.components.length} rels=${w.relations.length}`, infoW.components === w.components.length && infoW.relations === w.relations.length && infoW.hash === w.hash, JSON.stringify(infoW));
    check(`SCENE ${id} WebGL nonBackgroundRatio=${probe.nonBackgroundRatio.toFixed(3)}`, probe.nonBackgroundRatio > 0.035 && probe.glError === 0, JSON.stringify(probe));
  }
  for (const view of ['top', 'front', 'side', 'section', 'compare']) {
    await s.evaluate(`(()=>{window.BRIDGE.setScene('A');window.BRIDGE.setVariant('standard');window.BRIDGE.setProgress(1);window.BRIDGE.setView('${view}');return true;})()`);
    await sleep(180);
    const pr = await s.evaluate('window.BRIDGE.probe()');
    check(`VIEW A/${view} nonBackgroundRatio=${pr.nonBackgroundRatio.toFixed(3)}`, pr.nonBackgroundRatio > 0.02, JSON.stringify(pr));
  }
  await s.evaluate(`(()=>{const sel=document.querySelectorAll('#panel select');if(!sel.length)return false;const set=(el,v)=>{const d=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value');d.set.call(el,v);el.dispatchEvent(new Event('change',{bubbles:true}));};set(sel[0],'P');set(sel[1],'wide');return true;})()`);
  await sleep(500);
  const panelInfo = await s.evaluate('window.BRIDGE.getInfo()');
  const pWide = Model.build('P', 'wide');
  check('Panel select switches to P/wide', panelInfo.sceneId === 'P' && panelInfo.variant === 'wide' && panelInfo.components === pWide.components.length && panelInfo.hash === pWide.hash, JSON.stringify(panelInfo));
  for (const sid of Model.SCENES) {
    const m = Model.build(sid, 'standard');
    const seen = [];
    for (const t of [0, 0.3, 0.6, 1]) {
      const inf = await s.evaluate(`(()=>{window.BRIDGE.setScene('${sid}');window.BRIDGE.setVariant('standard');window.BRIDGE.setProgress(${t});window.BRIDGE.setView('overview');return window.BRIDGE.getInfo();})()`);
      await sleep(70); seen.push(inf.visible);
    }
    check(`PROGRESS ${sid} visible 0→${seen[seen.length - 1]}/${m.components.length}`, seen[0] === 0 && seen[seen.length - 1] === m.components.length && seen[1] < seen[2] && seen[2] <= m.components.length, JSON.stringify(seen));
  }
  await s.navigate(s.sceneUrl('experiments/BridgeFoundation01/src/scenes/compare.html'));
  const t0 = Date.now(); let ready = false;
  while (Date.now() - t0 < 20000) { ready = await s.evaluate('window.__compareReady === true').catch(() => false); if (ready) break; await sleep(200); }
  const cards = await s.evaluate(`(()=>{return [...document.querySelectorAll('.card')].map(c=>({scene:c.getAttribute('data-scene'), polylines:c.querySelectorAll('polygon').length, text:c.querySelector('small')?.textContent||''}));})()`);
  await sleep(300);
  const compareFile = path.join(EXP_DIR, 'renders', 'views', 'compare_view.png');
  await s.shot(compareFile);
  out.screenshots.push({ scene: 'comparison', file: path.relative(EXP_DIR, compareFile).replace(/\\/g, '/'), sha256: sha(compareFile) });
  check('COMPARE view five independent cards', ready && cards.length === 5 && cards.every(c => c.polylines > 0), JSON.stringify(cards.map(c => `${c.scene}:${c.polylines}`)));
  check('NO PAGE ERRORS', s.pageErrors.length === 0, s.pageErrors.slice(0, 3).join(' | '));
  out.checks = results;
  const passed = results.filter(r => r.ok).length;
  out.passed = passed; out.total = results.length; out.ok = passed === results.length;
  fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_qa_report.json'), JSON.stringify(out, null, 2) + '\n');
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'scene_screenshots.json'), JSON.stringify({ stage: 23, generated_at: out.generated_at, screenshots: out.screenshots }, null, 2) + '\n');
  fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
  fs.appendFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), `[${new Date().toISOString()}] BROWSER QA ${passed}/${results.length} ok=${out.ok} screenshots=${out.screenshots.length}\n`);
  for (const r of results) if (!r.ok) fs.appendFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), `FAIL ${r.name} ${r.detail}\n`);
  console.log(`BROWSER QA ${passed}/${results.length} ok=${out.ok} screenshots=${out.screenshots.length}`);
  if (!out.ok) process.exitCode = 1;
} finally { await s.close(); }