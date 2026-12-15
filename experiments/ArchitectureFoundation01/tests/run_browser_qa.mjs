// ArchitectureFoundation01 / browser QA (A04 runtime evidence).
// Run: node tests/run_browser_qa.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { startSession, EXP_DIR, W, H } from './browser_harness.mjs';

const require = createRequire(import.meta.url);
global.ARCHKB = {};
require('../src/core/units.js');
require('../src/core/grid.js');
require('../src/core/params.js');
require('../src/components/members.js');
require('../src/core/model.js');
require('../src/validation/geometry.js');
require('../src/validation/checks.js');
require('../src/validation/grading.js');
require('../src/drawings/builders.js');
require('../src/drawings/svg.js');
require('../src/drawings/drawing_checks.js');
require('../src/runtime/assembly.js');
require('../src/runtime/views.js');

const cfg = require('../config/building_default.js');
const model = ARCHKB.model.build(cfg);
const nodeChecks = ARCHKB.checks.run(model);
const nodeDrawings = ARCHKB.drawingChecks.run(model);

const SCENE = 'experiments/ArchitectureFoundation01/src/scenes/building_scene.html';
const results = [];
const log = [];
const T = async (id, name, fn) => {
  let r;
  try { r = await fn(); } catch (e) { r = { pass: false, detail: 'EXCEPTION ' + (e && e.message || e) }; }
  results.push({ id, name, pass: !!r.pass, detail: r.detail || '' });
  log.push(`${r.pass ? 'PASS' : 'FAIL'} ${id} ${name} :: ${r.detail || ''}`);
};

const s = await startSession({ debugPort: 9346 });
await s.navigate(s.sceneUrl(SCENE, 'frame=0&view=overview'));
await s.waitReady(150000);

const probe = () => s.evaluate('window.__scene.probe()');
const seek = f => s.evaluate(`window.seekFrame(${f})`);
const setView = v => s.evaluate(`window.setView(${JSON.stringify(v)})`);

await T('B1-READY', '场景初始化成功、无页面错误', async () => {
  const p = await probe();
  return {
    pass: !!p && !!p.model_hash && s.pageErrors.length === 0,
    detail: `meshes ${p.meshes}；model_hash ${p.model_hash}；page errors ${s.pageErrors.length}；gl ${p.gl}`
  };
});

await T('B2-MODEL-PARITY', '浏览器模型与 Node 模型一致', async () => {
  const p = await probe();
  const sameHash = p.model_hash === model.hash;
  const sameCounts = p.meshes === model.components.length && p.relations === model.relations.length;
  const sameChecks = p.checks.total === nodeChecks.summary.total && p.checks.passed === nodeChecks.summary.passed;
  const sameDrawings = p.drawings.total === nodeDrawings.summary.total && p.drawings.passed === nodeDrawings.summary.passed;
  return {
    pass: sameHash && sameCounts && sameChecks && sameDrawings,
    detail: `hash ${p.model_hash}${sameHash ? '=' : '≠'}${model.hash}；构件 ${p.meshes}/${model.components.length}；关系 ${p.relations}/${model.relations.length}；checks ${p.checks.passed}/${p.checks.total}；drawings ${p.drawings.passed}/${p.drawings.total}`
  };
});

await T('B3-VIEWS', '四种视图可切换且相机/裁切正确', async () => {
  const rows = [
    ['overview', 'perspective', 0],
    ['plan', 'ortho', 1],
    ['elevation', 'ortho', 0],
    ['section', 'ortho', 1]
  ];
  let ok = true;
  const out = [];
  for (const [name, type, planes] of rows) {
    const p = await setView(name);
    if (p.camera.type !== type || p.clip.planes !== planes) ok = false;
    out.push(`${name}:${p.camera.type}/clip${p.clip.planes}`);
  }
  return { pass: ok, detail: out.join(' ') };
});

const FRAMES = [0, 12, 30, 52, 60, 72, 90, 108, 119];
await T('B4-FRAME-PARITY', 'Node 与浏览器逐帧位置哈希一致', async () => {
  const rows = [];
  let ok = true;
  await setView('overview');
  for (const f of FRAMES) {
    const b = await seek(f);
    const n = ARCHKB.assembly.frameState(model, f);
    if (b.hash !== n.hash) ok = false;
    rows.push(`f${f}:${b.hash}`);
  }
  return { pass: ok, detail: `${FRAMES.length} 帧一致：${rows.slice(0, 4).join(' ')} … ${rows[rows.length - 1]}` };
});

await T('B5-DETERMINISM', '同帧重复与乱序访问结果一致', async () => {
  await setView('overview');
  const first = (await seek(60)).hash;
  const again = (await seek(60)).hash;
  await seek(110); await seek(3); await seek(77); await seek(41);
  const after = (await seek(60)).hash;
  return { pass: first === again && first === after, detail: `f60 ${first} / 重复 ${again} / 乱序后 ${after}` };
});

await T('B6-EXPLODE', '拆解曲线与关系线显隐正确', async () => {
  await setView('overview');
  const f0 = await seek(0);
  const p0 = await probe();
  const f30 = await seek(30);
  const midVisible = (await probe()).relations_visible;
  const f60 = await seek(60);
  const p60 = await probe();
  const f110 = await seek(110);
  const f119 = await seek(119);
  const ok = f0.explode === 0 && Math.abs(f30.explode - 0.5) < 0.08 && f60.explode === 1 &&
    f110.explode === 0 && f119.explode === 0 && p0.relations_visible === false && midVisible === true;
  return {
    pass: ok && p60.relations_visible === true,
    detail: `explode f0=${f0.explode} f30=${f30.explode} f60=${f60.explode} f110=${f110.explode} f119=${f119.explode}；关系线 f0=${p0.relations_visible} f30=${midVisible} f60=${p60.relations_visible}`
  };
});

await T('B7-REASSEMBLY', '重组后与原装配状态逐位一致', async () => {
  await setView('overview');
  const a = (await seek(0)).hash;
  await seek(60);
  const mid = (await seek(60)).hash;
  const b = (await seek(119)).hash;
  return { pass: a === b && a !== mid, detail: `f0=${a} f119=${b} f60=${mid}` };
});

await T('B8-VIEW-INDEPENDENT', '切换视图不改变构件位置', async () => {
  let ok = true;
  const rows = [];
  let base = null;
  for (const v of ['overview', 'plan', 'elevation', 'section']) {
    await setView(v);
    const h = (await seek(72)).hash;
    if (base === null) base = h; else if (h !== base) ok = false;
    rows.push(`${v}:${h}`);
  }
  return { pass: ok, detail: rows.join(' ') };
});

const shots = [];
await T('B9-RENDER', '四种视图均产生有效画面（非空白且彼此不同）', async () => {
  const dir = path.join(EXP_DIR, 'tests', '_qa_shots');
  fs.mkdirSync(dir, { recursive: true });
  const names = [];
  for (const v of ['overview', 'plan', 'elevation', 'section']) {
    await setView(v);
    await seek(60);
    const f = path.join(dir, `qa_${v}.png`);
    await s.shot(f);
    const buf = fs.readFileSync(f);
    shots.push({ view: v, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16) });
    names.push(`${v}:${buf.length}B`);
  }
  const uniq = new Set(shots.map(x => x.sha256)).size;
  const bigEnough = shots.every(x => x.bytes > 22000);
  const p = await probe();
  return {
    pass: uniq === 4 && bigEnough && p.render.triangles > 1000,
    detail: `${names.join(' ')}；唯一画面 ${uniq}/4；triangles ${p.render.triangles}；draw calls ${p.render.calls}`
  };
});

await T('B10-GRADE', '浏览器内计算的等级与检查一致', async () => {
  const p = await probe();
  return {
    pass: p.grade === 'STRUCTURE_VALIDATED' && p.checks.failed === 0,
    detail: `grade ${p.grade}；checks ${p.checks.passed}/${p.checks.total}；drawings ${p.drawings.passed}/${p.drawings.total}`
  };
});

const passed = results.filter(r => r.pass).length;
const summary = { total: results.length, passed, failed: results.length - passed, ok: passed === results.length };
const pFinal = await probe();
const out = {
  suite: 'ArchitectureFoundation01 browser QA',
  generated_by: 'tests/run_browser_qa.mjs',
  environment: { node: process.version, viewport: [W, H], chrome: 'headless new + swiftshader', gl: pFinal.gl },
  model: { hash: model.hash, components: model.components.length, relations: model.relations.length },
  frames_checked: FRAMES,
  shots,
  checks: results,
  summary,
  page_errors: s.pageErrors
};
fs.writeFileSync(path.join(EXP_DIR, 'tests', 'browser_test_results.json'), JSON.stringify(out, null, 2));
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'browser_qa.log'), log.join('\n') + `\n\nSUMMARY ${passed}/${results.length}\n`);
console.log(log.join('\n'));
console.log(`\nSUMMARY ${passed}/${results.length}`);
if (s.pageErrors.length) fs.writeFileSync(path.join(EXP_DIR, 'logs', 'scene_page_errors.log'), s.pageErrors.join('\n\n'));
await s.close();
if (!summary.ok) process.exitCode = 1;