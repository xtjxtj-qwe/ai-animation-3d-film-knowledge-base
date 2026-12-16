// Stage 24 Three.js 浏览器 QA、场景截图与模型同步检查
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';
const require = createRequire(import.meta.url);
const Model = require('../src/core/stage24/model24.js');
const rel = 'experiments/BridgeFoundation01/src/scenes/stage24.html';
const outDir = path.join(EXP_DIR, 'renders', 'stage24', 'views');
fs.mkdirSync(outDir, { recursive: true });
const report = { stage: 24, generated_at: new Date().toISOString(), ok: false, checks: [], scenes: {}, overrides: {}, screenshots: [], pageErrors: [] };
const logs = [];
function log(s) { logs.push(s); console.log(s); }
function check(name, ok, detail) { report.checks.push({ name, ok: !!ok, detail: detail || '' }); if (!ok) report.ok = false; log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + String(detail).slice(0, 300) : ''}`); }
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function wait24(s, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const ok = await s.evaluate('!!(window.BRIDGE24 && window.BRIDGE24.ready === true && window.__ready === true)').catch(() => false);
    if (ok) return true;
    const err = await s.evaluate('window.__initError || null').catch(() => null);
    if (err) throw new Error('scene init failed: ' + err);
    await sleep(300);
  }
  throw new Error('stage24 scene ready timeout; pageErrors=' + s.pageErrors.slice(0, 5).join(' | '));
}
async function shot(s, file, meta) {
  await sleep(220);
  await s.shot(file);
  const stat = fs.statSync(file);
  const entry = { ...meta, file: path.relative(EXP_DIR, file).replace(/\\/g, '/'), bytes: stat.size, sha256: sha(file) };
  report.screenshots.push(entry);
  check(`截图 ${meta.scene}/${meta.variant}/${meta.view} 非空`, stat.size > 12000, `bytes=${stat.size}`);
  return entry;
}

const s = await startSession();
try {
  await s.navigate(s.sceneUrl(rel));
  await wait24(s);
  await sleep(500);

  // 1) 五个场景 standard / wide 与 Node 模型逐项对齐 + WebGL 探针 + 截图
  for (const id of Model.SCENE_IDS) {
    for (const variant of ['standard', 'wide']) {
      const m = Model.build(id, { variant });
      const info = await s.evaluate(`(()=>{window.BRIDGE24.setScene('${id}');window.BRIDGE24.setVariant('${variant}');window.BRIDGE24.setView('overview');return window.BRIDGE24.getInfo();})()`);
      await sleep(220);
      const probe = await s.evaluate('window.BRIDGE24.probe()');
      check(`SCENE ${id}/${variant} 模型同步 comps=${m.components.length} rels=${m.relations.length}`, info.sceneId === id && info.variant === variant && info.components === m.components.length && info.relations === m.relations.length && info.assemblies === m.assemblies.length && info.hash === m.hash, JSON.stringify({ info: { c: info.components, r: info.relations, hash: info.hash }, node: { c: m.components.length, r: m.relations.length, hash: m.hash } }));
      const minRatio = id === 'LIB' ? 0.02 : 0.03;
      check(`SCENE ${id}/${variant} WebGL 非背景比=${probe.nonBackgroundRatio.toFixed(3)}`, probe.glError === 0 && probe.nonBackgroundRatio > minRatio && probe.visibleMeshes === m.components.length, JSON.stringify(probe));
      report.scenes[`${id}_${variant}`] = { components: m.components.length, relations: m.relations.length, assemblies: m.assemblies.length, hash: m.hash, info, probe };
      const file = path.join(outDir, `${id}_${variant}_overview.png`);
      if (variant === 'standard' || id === 'CS' || id === 'SB') await shot(s, file, { scene: id, variant, view: 'overview' });
    }
  }

  // 2) 视图切换（CS standard）
  for (const view of ['top', 'front', 'side']) {
    await s.evaluate(`(()=>{window.BRIDGE24.setScene('CS');window.BRIDGE24.setVariant('standard');window.BRIDGE24.setView('${view}');return true;})()`);
    await sleep(200);
    const pr = await s.evaluate('window.BRIDGE24.probe()');
    check(`VIEW CS/${view} 非背景比=${pr.nonBackgroundRatio.toFixed(3)}`, pr.glError === 0 && pr.nonBackgroundRatio > 0.02, JSON.stringify(pr));
    await shot(s, path.join(outDir, `CS_standard_${view}.png`), { scene: 'CS', variant: 'standard', view });
  }

  // 3) 参数覆盖与 Node 模型 hash 一致
  const overrideCases = [
    { id: 'CS', variant: 'standard', overrides: { cable_planes: 1, cables_per_side: 4, cable_arrangement: 'radial' }, key: 'CS_single_radial' },
    { id: 'CS', variant: 'standard', overrides: { tower_count: 3, deck_length_mm: 60000, tower_distance_mm: 18000, cable_arrangement: 'harp' }, key: 'CS_three_towers_harp' },
    { id: 'SB', variant: 'standard', overrides: { side_span_mm: 0 }, key: 'SB_single_span' },
    { id: 'SB', variant: 'standard', overrides: { hanger_count: 12, sag_ratio: 0.15 }, key: 'SB_explicit_hanger' },
    { id: 'SUB', variant: 'wide', overrides: { pile_grid_x: 3, pile_grid_y: 2, pile_spacing_x_mm: 2000, pile_spacing_y_mm: 2400 }, key: 'SUB_wide_piles' }
  ];
  for (const oc of overrideCases) {
    const m = Model.build(oc.id, { variant: oc.variant, overrides: oc.overrides });
    const info = await s.evaluate(`(()=>{window.BRIDGE24.setScene('${oc.id}');window.BRIDGE24.setVariant('${oc.variant}');window.BRIDGE24.setOverrides(${JSON.stringify(oc.overrides)});window.BRIDGE24.setView('overview');return window.BRIDGE24.getInfo();})()`);
    await sleep(180);
    check(`OVERRIDE ${oc.key} hash/计数同步`, info.hash === m.hash && info.components === m.components.length && info.relations === m.relations.length, JSON.stringify({ browserHash: info.hash, nodeHash: m.hash, bc: info.components, nc: m.components.length }));
    report.overrides[oc.key] = { nodeHash: m.hash, components: m.components.length, relations: m.relations.length, info, overrides: oc.overrides };
    await shot(s, path.join(outDir, `${oc.key}_overview.png`), { scene: oc.id, variant: oc.variant, view: 'overview', override: oc.key });
  }

  // 4) query / 单件隐藏 / 图层隐藏与恢复 / 拆解
  await s.evaluate(`(()=>{window.BRIDGE24.setScene('CS');window.BRIDGE24.setVariant('standard');window.BRIDGE24.setOverrides({});window.BRIDGE24.setView('overview');window.BRIDGE24.restoreAll();return true;})()`);
  await sleep(200);
  const cs = Model.build('CS');
  const stayIds = Model.query(cs, { type: 'stay_cable' }).map(c => c.id);
  const qIds = await s.evaluate(`window.BRIDGE24.query({type:'stay_cable'})`);
  check('QUERY stay_cable 数量同步', Array.isArray(qIds) && qIds.length === stayIds.length && qIds[0] === stayIds[0], `browser=${qIds.length} node=${stayIds.length}`);
  const beforeHide = await s.evaluate('window.BRIDGE24.getInfo().visible');
  const afterHide = await s.evaluate(`(()=>{window.BRIDGE24.setHidden(${JSON.stringify(stayIds[0])}, true);return window.BRIDGE24.getInfo().visible;})()`);
  check('单件隐藏 visible-1', afterHide === beforeHide - 1, `${beforeHide} -> ${afterHide}`);
  const afterRestore = await s.evaluate('(()=>{window.BRIDGE24.restoreAll();return window.BRIDGE24.getInfo().visible;})()');
  check('restoreAll 恢复全部可见', afterRestore === beforeHide, `${afterRestore} vs ${beforeHide}`);
  const layerInfoBefore = await s.evaluate('window.BRIDGE24.getInfo()');
  const cableLayer = layerInfoBefore.layers.find(l => l.layer === 'cable');
  const afterLayerHide = await s.evaluate(`(()=>{window.BRIDGE24.setLayer('cable', false);return window.BRIDGE24.getInfo();})()`);
  check('图层隐藏 cable visible 减少', afterLayerHide.visible === beforeHide - cableLayer.count && afterLayerHide.hiddenLayers.includes('cable'), `${beforeHide} -> ${afterLayerHide.visible}, layerCount=${cableLayer.count}`);
  const afterLayerRestore = await s.evaluate(`(()=>{window.BRIDGE24.setLayer('cable', true);return window.BRIDGE24.getInfo();})()`);
  check('图层恢复 cable visible 还原', afterLayerRestore.visible === beforeHide && !afterLayerRestore.hiddenLayers.includes('cable'), `${afterLayerRestore.visible} vs ${beforeHide}`);
  const ex1 = await s.evaluate(`(()=>{window.BRIDGE24.setExplode(1);return window.BRIDGE24.getInfo();})()`);
  const ex0 = await s.evaluate(`(()=>{window.BRIDGE24.setExplode(0);return window.BRIDGE24.getInfo();})()`);
  check('拆解/恢复保持构件数与可见性', ex1.explode === 1 && ex0.explode === 0 && ex1.visible === beforeHide && ex0.visible === beforeHide, JSON.stringify({ e1: ex1.explode, e0: ex0.explode }));
  await s.evaluate('window.BRIDGE24.setExplode(1)'); await sleep(180);
  await shot(s, path.join(outDir, 'CS_standard_exploded.png'), { scene: 'CS', variant: 'standard', view: 'overview', mode: 'exploded' });
  await s.evaluate('window.BRIDGE24.setExplode(0)');

  // 5) 面板交互
  await s.evaluate(`(()=>{const sel=document.querySelectorAll('#panel select');const set=(el,v)=>{const d=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value');d.set.call(el,v);el.dispatchEvent(new Event('change',{bubbles:true}));};if(sel.length<2)return false;set(sel[0],'SB');set(sel[1],'wide');return true;})()`);
  await sleep(500);
  const panelInfo = await s.evaluate('window.BRIDGE24.getInfo()');
  const sbWide = Model.build('SB', { variant: 'wide' });
  check('面板选择切换到 SB/wide', panelInfo.sceneId === 'SB' && panelInfo.variant === 'wide' && panelInfo.hash === sbWide.hash && panelInfo.components === sbWide.components.length, JSON.stringify({ info: { s: panelInfo.sceneId, v: panelInfo.variant, h: panelInfo.hash, c: panelInfo.components }, node: { h: sbWide.hash, c: sbWide.components.length } }));

  await sleep(150);
  check('无页面异常', s.pageErrors.length === 0, s.pageErrors.slice(0, 5).join(' | '));
  report.pageErrors = s.pageErrors.slice();
} catch (err) {
  report.error = String(err && err.stack || err);
  log('ERROR ' + report.error);
  check('浏览器 QA 未抛异常', false, report.error);
} finally {
  await s.close();
}

report.ok = !report.error && report.checks.length > 0 && report.checks.every(c => c.ok);
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_browser_qa_report.json'), JSON.stringify(report, null, 2) + '\n');
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_scene_screenshots.json'), JSON.stringify({ stage: 24, generated_at: new Date().toISOString(), count: report.screenshots.length, screenshots: report.screenshots }, null, 2) + '\n');
const passed = report.checks.filter(c => c.ok).length, failed = report.checks.length - passed;
log(`STAGE24_BROWSER_QA checks=${report.checks.length} pass=${passed} fail=${failed} screenshots=${report.screenshots.length} ok=${report.ok}`);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_browser_qa.log'), logs.join('\n') + '\n');
process.exit(report.ok && failed === 0 ? 0 : 1);