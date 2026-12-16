// ARCH-19 浏览器 QA 与场景截图/统一对比视图截图
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Model = require('../src/core/model19.js');
const Config = require('../config/floor_system.js');
const rel = 'experiments/ArchitectureFoundation07/src/scenes/index.html';
const out = { stage: 'ARCH-19', generated_at: new Date().toISOString(), scenes: {}, checks: [], screenshots: [], ok: false };
const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) out.ok = false; }
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const s = await startSession();
try {
  await s.navigate(s.sceneUrl(rel)); await s.waitReady();
  await sleep(500);
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
    const m = Model.build(id, 'standard');
    const w = Model.build(id, 'wide');
    const info = await s.evaluate(`(()=>{window.ARCH19.setScene('${id}');window.ARCH19.setVariant('standard');window.ARCH19.setProgress(1);window.ARCH19.setView('overview');return window.ARCH19.getInfo();})()`);
    await sleep(250);
    const probe = await s.evaluate(`window.ARCH19.probe()`);
    const shot = path.join(EXP_DIR, 'renders', 'views', `${id}_${m.name ? id : id}_overview.png`.replace('_A_', '_').replace('_B_', '_').replace('_C_', '_').replace('_D_', '_').replace('_E_', '_').replace('_F_', '_'));
    // 规范文件名直接 A_overview.png 等
    const file = path.join(EXP_DIR, 'renders', 'views', `${id}_overview.png`);
    await s.shot(file);
    out.scenes[id] = { name: m.meta ? m.meta.scene_name || '' : '', standard: { components: m.components.length, relations: m.relations.length, openings: m.openings.length, hash: m.hash }, wide: { components: w.components.length, relations: w.relations.length, openings: w.openings.length, hash: w.hash }, browserInfo: info, probe };
    out.screenshots.push({ scene: id, file: path.relative(EXP_DIR, file).replace(/\\/g, '/'), sha256: sha(file) });
    // 浏览器实际得到的构件与关系数必须与 Node 模型一致
    const infoW = await s.evaluate(`(()=>{window.ARCH19.setVariant('wide');window.ARCH19.setProgress(1);return window.ARCH19.getInfo();})()`);
    check(`SCENE ${id} standard comps=${m.components.length} rels=${m.relations.length}`, info.components === m.components.length && info.relations === m.relations.length && info.openings === m.openings.length && info.hash === m.hash, JSON.stringify(info));
    check(`SCENE ${id} wide comps=${w.components.length} rels=${w.relations.length}`, infoW.components === w.components.length && infoW.relations === w.relations.length && infoW.hash === w.hash, JSON.stringify(infoW));
    check(`SCENE ${id} WebGL nonBackgroundRatio=${probe.nonBackgroundRatio.toFixed(3)}`, probe.nonBackgroundRatio > 0.035 && probe.glError === 0, JSON.stringify(probe));
  }
  // 视角切换检查（top/front/side/section/compare 均有有效画面）
  for (const view of ['top', 'front', 'side', 'section', 'compare']) {
    await s.evaluate(`(()=>{window.ARCH19.setScene('C');window.ARCH19.setVariant('standard');window.ARCH19.setProgress(1);window.ARCH19.setView('${view}');return true;})()`);
    await sleep(180);
    const pr = await s.evaluate('window.ARCH19.probe()');
    check(`VIEW C/${view} nonBackgroundRatio=${pr.nonBackgroundRatio.toFixed(3)}`, pr.nonBackgroundRatio > 0.02, JSON.stringify(pr));
  }
  // 交互面板实际切换场景/变体（通过真实 DOM select 触发 React onChange）
  await s.evaluate(`(()=>{const sel=document.querySelectorAll('#panel select');if(!sel.length)return false;const set=(el,v)=>{const d=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value');d.set.call(el,v);el.dispatchEvent(new Event('change',{bubbles:true}));};set(sel[0],'E');set(sel[1],'wide');return true;})()`);
  await sleep(450);
  const panelInfo = await s.evaluate('window.ARCH19.getInfo()');
  const eWide = Model.build('E', 'wide');
  check('Panel React select switches to E/wide', panelInfo.sceneId === 'E' && panelInfo.variant === 'wide' && panelInfo.components === eWide.components.length && panelInfo.hash === eWide.hash, JSON.stringify(panelInfo));
  // 装配进度检查（A/C/E）
  for (const sid of ['A', 'C', 'E']) {
    const m = Model.build(sid, 'standard');
    const seen = [];
    for (const t of [0, 0.3, 0.6, 1]) {
      const inf = await s.evaluate(`(()=>{window.ARCH19.setScene('${sid}');window.ARCH19.setVariant('standard');window.ARCH19.setProgress(${t});window.ARCH19.setView('overview');return window.ARCH19.getInfo();})()`);
      await sleep(80); seen.push(inf.visible);
    }
    check(`PROGRESS ${sid} visible 0→${seen[seen.length - 1]}/${m.components.length}`, seen[0] === 0 && seen[seen.length - 1] === m.components.length && seen[1] < seen[2] && seen[2] <= m.components.length, JSON.stringify(seen));
  }
  // 统一对比视图
  await s.navigate(s.sceneUrl('experiments/ArchitectureFoundation07/src/scenes/compare.html'));
  const t0 = Date.now(); let ready = false;
  while (Date.now() - t0 < 20000) { ready = await s.evaluate('window.__compareReady === true').catch(() => false); if (ready) break; await sleep(200); }
  const cards = await s.evaluate(`(()=>{return [...document.querySelectorAll('.card')].map(c=>({scene:c.getAttribute('data-scene'), polylines:c.querySelectorAll('polygon').length, text:c.querySelector('small')?.textContent||''}));})()`);
  await sleep(300);
  const compareFile = path.join(EXP_DIR, 'renders', 'views', 'compare_view.png');
  await s.shot(compareFile);
  out.screenshots.push({ scene: 'comparison', file: path.relative(EXP_DIR, compareFile).replace(/\\/g, '/'), sha256: sha(compareFile) });
  check('COMPARE view six independent cards', ready && cards.length === 6 && cards.every(c => c.polylines > 0), JSON.stringify(cards.map(c => `${c.scene}:${c.polylines}`)));
  check('NO PAGE ERRORS', s.pageErrors.length === 0, s.pageErrors.slice(0, 3).join(' | '));
  out.checks = results;
  const passed = results.filter(r => r.ok).length;
  out.passed = passed; out.total = results.length; out.ok = passed === results.length;
  fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'browser_qa_report.json'), JSON.stringify(out, null, 2) + '\n');
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'scene_screenshots.json'), JSON.stringify({ stage: 'ARCH-19', generated_at: out.generated_at, screenshots: out.screenshots }, null, 2) + '\n');
  fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
  fs.appendFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), `[${new Date().toISOString()}] BROWSER QA ${passed}/${results.length} ok=${out.ok} screenshots=${out.screenshots.length}\n`);
  for (const r of results) if (!r.ok) fs.appendFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), `FAIL ${r.name} ${r.detail}\n`);
  console.log(`BROWSER QA ${passed}/${results.length} ok=${out.ok} screenshots=${out.screenshots.length}`);
  if (!out.ok) process.exitCode = 1;
} finally { await s.close(); }