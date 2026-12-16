// Stage 24 确定性哈希/快照/敏感性/操作不变性测试
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage24/model24.js');
const Tests = [];
const lines = [];
function test(id, name, fn) {
  let ok = false, detail = '';
  try { const r = fn(); ok = !!r.ok; detail = r.detail || ''; } catch (e) { ok = false; detail = 'EXCEPTION: ' + (e.message || e); }
  Tests.push({ id, name, ok, detail });
  lines.push(`${ok ? 'PASS' : 'FAIL'}\t${id}\t${name}\t${detail}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name} :: ${detail}`);
}
const expected = {
  'CS/standard': ['7dfc3804', 'e5a12916'], 'CS/wide': ['a7191fa4', '5eb8ee02'],
  'CSH/standard': ['a224820d', 'b5bc30f3'], 'CSH/wide': ['096f3015', '65e79457'],
  'SB/standard': ['d9fa9381', '0bc8d395'], 'SB/wide': ['1101ee0f', 'cfc140f3'],
  'SUB/standard': ['18eaed87', '7d9edbf5'], 'SUB/wide': ['3320c10e', '7c647eea'],
  'LIB/standard': ['a796dad9', 'c78f20c3'], 'LIB/wide': ['d99efe7b', '958c162d']
};

test('H01', '基线哈希快照（五场景 × standard/wide）', () => {
  const rows = {}; let ok = true;
  for (const id of Model.SCENE_IDS) for (const v of ['standard', 'wide']) {
    const m = Model.build(id, { variant: v });
    const exp = expected[`${id}/${v}`];
    rows[`${id}/${v}`] = [m.hash, m.hash_full];
    if (m.hash !== exp[0] || m.hash_full !== exp[1]) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('H02', '重复构建三次完全确定（hash/JSON 全等）', () => {
  let ok = true; const rows = {};
  for (const id of Model.SCENE_IDS) for (const v of ['standard', 'wide']) {
    const a = Model.build(id, { variant: v }), b = Model.build(id, { variant: v }), c = Model.build(id, { variant: v });
    const same = a.hash === b.hash && b.hash === c.hash && a.hash_full === c.hash_full && JSON.stringify(a.components) === JSON.stringify(c.components) && JSON.stringify(a.relations) === JSON.stringify(c.relations);
    rows[`${id}/${v}`] = same;
    if (!same) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('H03', '十个默认场景/变体哈希互不相同', () => {
  const hashes = [];
  for (const id of Model.SCENE_IDS) for (const v of ['standard', 'wide']) hashes.push(Model.build(id, { variant: v }).hash);
  return { ok: new Set(hashes).size === 10, detail: hashes.join(',') };
});
test('H04', '哈希格式与 short/full 区分', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const fmt = /^[0-9a-f]{8}$/.test(m.hash) && /^[0-9a-f]{8}$/.test(m.hash_full) && m.hash !== m.hash_full;
    rows[id] = [m.hash, m.hash_full];
    if (!fmt) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('H05', '参数覆盖敏感性、可重复且与基线不同', () => {
  const cases = [
    ['CS', { cables_per_side: 7 }], ['CS', { cable_arrangement: 'harp' }], ['CS', { cable_planes: 1 }],
    ['SB', { sag_ratio: 0.15 }], ['SB', { side_span_mm: 0 }], ['SB', { hanger_count: 12 }],
    ['SUB', { pile_grid_x: 3 }], ['SUB', { pier_column_count: 1 }], ['LIB', { catalog_origin_mm: [1000, -20000, 0] }]
  ];
  const rows = []; let ok = true; const seen = new Set();
  for (const [id, ov] of cases) {
    const base = Model.build(id).hash;
    const a = Model.build(id, { overrides: ov }), b = Model.build(id, { overrides: ov });
    const changed = a.hash !== base, repeat = a.hash === b.hash && a.hash_full === b.hash_full;
    rows.push({ id, ov, base, hash: a.hash, changed, repeat });
    if (!(changed && repeat && !seen.has(a.hash))) ok = false;
    seen.add(a.hash);
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('H06', '查询/层级/可见性/拆解操作不改变模型哈希且重建一致', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const h0 = m.hash, f0 = m.hash_full;
    Model.query(m, { type: 'stay_cable' });
    Model.query(m, { connected_to: m.components[0].id });
    Model.hierarchy(m);
    Model.applyVisibility(m, { layers: { cable: false } });
    Model.applyExplode(m, 1);
    const h1 = m.hash;
    const rebuilt = Model.build(id);
    rows[id] = { sameInstance: h0 === h1, sameRebuild: h0 === rebuilt.hash && f0 === rebuilt.hash_full };
    if (!(h0 === h1 && h0 === rebuilt.hash && f0 === rebuilt.hash_full)) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('H07', 'overrides 键顺序与重复构建无关', () => {
  const a = Model.build('CS', { overrides: { cables_per_side: 5, cable_arrangement: 'harp' } });
  const b = Model.build('CS', { overrides: { cable_arrangement: 'harp', cables_per_side: 5 } });
  return { ok: a.hash === b.hash && a.hash_full === b.hash_full && a.components.length === b.components.length && JSON.stringify(a.params) === JSON.stringify(b.params), detail: `${a.hash}/${b.hash}` };
});
test('H08', 'Stage 23 模型哈希不受 Stage 24 构建影响', () => {
  const S23 = require('../src/core/model.js');
  const before = S23.build('S', 'standard');
  for (const id of Model.SCENE_IDS) for (const v of ['standard', 'wide']) Model.build(id, { variant: v });
  const after = S23.build('S', 'standard');
  return { ok: before.hash === after.hash && before.components.length === after.components.length, detail: `s23=${before.hash} comps=${before.components.length}` };
});

const passed = Tests.filter(t => t.ok).length, failed = Tests.length - passed;
const report = { stage: 24, generated_at: new Date().toISOString(), total: Tests.length, passed, failed, ok: failed === 0, expected_baseline_hashes: expected, tests: Tests };
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_hash_test_results.json'), JSON.stringify(report, null, 2) + '\n');
lines.push(`STAGE24_HASH_TESTS total=${Tests.length} pass=${passed} fail=${failed} ok=${failed === 0}`);
console.log(lines[lines.length - 1]);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_hash_tests.log'), lines.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);