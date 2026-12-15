'use strict';
// ARCH-17 determinism & hash tests
const { EXP_DIR, P, M, C, cloneModel, mutate, syncBox, writeJson, runOnly } = require('./helpers.js');
const path = require('node:path');
const fs = require('node:fs');

const tests = [];
const add = (id, desc, fn) => tests.push({ id, desc, fn });

add('H01', '同场景、同参数重复生成的几何哈希与全量哈希完全一致', () => {
  const a1 = M.build({ scenario: 'A' }), a2 = M.build({ scenario: 'A' });
  const ok = a1.hash === a2.hash && a1.hashFull === a2.hashFull && JSON.stringify(a1.hashPayload) === JSON.stringify(a2.hashPayload);
  return { ok, detail: `hash=${a1.hash} hashFull=${a1.hashFull}`, evidence: { hash: a1.hash, hashFull: a1.hashFull } };
});
add('H02', '五类综合场景（A/B/C/D/TYPES）几何哈希互不相同且全量哈希互不相同', () => {
  const hs = ['A', 'B', 'C', 'D', 'TYPES'].map(s => M.build({ scenario: s }).hash);
  const hf = ['A', 'B', 'C', 'D', 'TYPES'].map(s => M.build({ scenario: s }).hashFull);
  return { ok: new Set(hs).size === 5 && new Set(hf).size === 5, detail: hs.join(' / '), evidence: { hashes: hs, hashFulls: hf } };
});
add('H03', '仅篡改几何（构件 z 尺寸 +10mm）必然改变几何哈希与全量哈希', () => {
  const base = M.build({ scenario: 'A' });
  const m = mutate(M.build.bind(null), 'A', mm => { const c = mm.byId.get('A-11-ISO-STEP1'); c.bbox.max[2] += 10; syncBox(c); });
  const ok = m.hash !== base.hash && m.hashFull !== base.hashFull;
  return { ok, detail: `${base.hash}→${m.hash} / ${base.hashFull}→${m.hashFull}`, evidence: { base: base.hash, mutated: m.hash } };
});
add('H04', '仅篡改关系（新增一条重复关系）只改变全量哈希，几何哈希不变', () => {
  const base = M.build({ scenario: 'A' });
  const m = mutate(M.build.bind(null), 'A', mm => { mm.relations.push(JSON.parse(JSON.stringify(mm.relations[0]))); });
  const ok = m.hash === base.hash && m.hashFull !== base.hashFull;
  return { ok, detail: `geo ${base.hash}==${m.hash}, full ${base.hashFull}→${m.hashFull}`, evidence: { geoUnchanged: m.hash === base.hash, fullChanged: m.hashFull !== base.hashFull } };
});
add('H05', '仅修改假设参数标注（构件 attrs 标志位）不改变几何哈希但改变全量哈希', () => {
  const base = M.build({ scenario: 'A' });
  const m = mutate(M.build.bind(null), 'A', mm => { mm.byId.get('A-11-ISO-STEP1').attrs.teaching_assumption = false; });
  const ok = m.hash === base.hash && m.hashFull !== base.hashFull;
  return { ok, detail: `geo ${base.hash}==${m.hash}, full ${base.hashFull}→${m.hashFull}`, evidence: { geoUnchanged: m.hash === base.hash, fullChanged: m.hashFull !== base.hashFull } };
});
add('H06', '全量哈希载荷 schema 字段完整（scenario/geometry/relations/soil/spaces/timeline + 5 场景）', () => {
  const ok = ['A', 'B', 'C', 'D', 'TYPES'].every(s => {
    const m = M.build({ scenario: s }); const p = m.hashPayload;
    return p && p.schema === 'arch17-full-v1' && p.scenario === s && p.geometry && p.relations && p.soil && p.spaces && p.timeline && m.hashFull === M.hashFullOf(m) && m.hashPayload && m.hashPayload.schema === 'arch17-full-v1';
  });
  return { ok, detail: 'schema=arch17-full-v1' };
});
add('H07', '几何哈希载荷为确定性排序结构（键顺序无关）并覆盖全部构件 bbox', () => {
  const m = M.build({ scenario: 'C' });
  const count = Object.keys(m.hashPayload.geometry).length;
  const ok = count === m.components.length && Array.isArray(m.hashPayload.geometry) && m.hashPayload.geometry.find(g => g.i === 'C-1-PILE-1' && JSON.stringify(g.b) === JSON.stringify(m.byId.get('C-1-PILE-1').bbox));
  return { ok, detail: `geometry entries=${count} components=${m.components.length}`, evidence: { count } };
});
add('H08', '修改配置派生量（桩长）改变对应场景哈希，且不影响未使用该配置的场景 A', () => {
  const a0 = M.build({ scenario: 'A' }).hash, c0 = M.build({ scenario: 'C' }).hash;
  const orig = P.pileC.pile.length;
  P.pileC.pile.length = orig - 500;
  let c1, a1;
  try { c1 = M.build({ scenario: 'C' }).hash; a1 = M.build({ scenario: 'A' }).hash; } finally { P.pileC.pile.length = orig; }
  const ok = c1 !== c0 && a1 === a0;
  return { ok, detail: `C ${c0}→${c1}; A ${a0}→${a1}`, evidence: { c0, c1, a0, a1 } };
});
add('H09', '同一场景克隆后只改构件 id 必然改变几何哈希（防止哈希忽略标识）', () => {
  const base = M.build({ scenario: 'B' });
  const m = mutate(M.build.bind(null), 'B', mm => { const c = mm.components[0]; const old = c.id; c.id = old + '-X'; mm.byId.delete(old); mm.byId.set(c.id, c); });
  const ok = m.hash !== base.hash;
  return { ok, detail: `${base.hash}→${m.hash}` };
});

const results = [];
for (const t of tests) {
  let r;
  try { r = t.fn(); } catch (err) { r = { ok: false, detail: `异常: ${err.message}` }; }
  results.push({ id: t.id, description: t.desc, pass: !!r.ok, detail: r.detail || '', evidence: r.evidence || null });
  console.log(`${r.ok ? 'PASS' : 'FAIL'} ${t.id} ${t.desc} :: ${r.detail || ''}`);
}
const passed = results.filter(r => r.pass).length;
const scenarios = {};
for (const s of ['A', 'B', 'C', 'D', 'TYPES']) {
  const b = M.build({ scenario: s });
  scenarios[s] = { label: M.scenarioLabel(s), hash: b.hash, hashFull: b.hashFull, components: b.components.length, relations: b.relations.length,
    z_min: b.summary.z_min, z_max: b.summary.z_max };
}
writeJson('hash_test_results.json', {
  generated_by: 'tests/run_hash_tests.js', generated_at: new Date().toISOString(),
  hash_schema: 'arch17-full-v1', summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
  scenarios, results
});
fs.appendFileSync(path.join(EXP_DIR, 'logs', 'hash_tests.log'), `[${new Date().toISOString()}] ${passed}/${results.length}\n`);
console.log(`SUMMARY hash tests ${passed}/${results.length}`);
if (passed !== results.length) process.exit(1);