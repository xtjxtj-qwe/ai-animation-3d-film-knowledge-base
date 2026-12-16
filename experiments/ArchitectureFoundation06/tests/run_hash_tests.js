'use strict';
/* ARCH-18 确定性与哈希敏感性测试。
 * 约定：几何 hash 绑定 id/type/bbox；全量 hash 额外绑定 attrs/关系/土层/时间轴。
 */
const {
  P, M, SCENARIOS, mutate, shift, writeJson, writeLog
} = require('./helpers.js');

const tests = [];
const add = (id, desc, fn) => tests.push({ id, desc, fn });

add('H01', '同参重复生成：几何 hash、全量 hash 与载荷完全一致', () => {
  const a = M.build({ scenario: 'FULL' });
  const b = M.build({ scenario: 'FULL' });
  const ok = a.hash === b.hash && a.hashFull === b.hashFull &&
    JSON.stringify(a.hashPayload) === JSON.stringify(b.hashPayload);
  return { ok, detail: `hash=${a.hash}/${b.hash} full=${a.hashFull}/${b.hashFull}`,
    evidence: { hash: a.hash, hashFull: a.hashFull } };
});

add('H02', '10 个场景几何 hash 与全量 hash 互不相同', () => {
  const hs = SCENARIOS.map(s => M.build({ scenario: s }).hash);
  const hf = SCENARIOS.map(s => M.build({ scenario: s }).hashFull);
  return {
    ok: new Set(hs).size === SCENARIOS.length && new Set(hf).size === SCENARIOS.length,
    detail: `${new Set(hs).size}/${SCENARIOS.length} geo, ${new Set(hf).size}/${SCENARIOS.length} full`,
    evidence: Object.fromEntries(SCENARIOS.map((s, i) => [s, { hash: hs[i], hashFull: hf[i] }]))
  };
});

add('H03', '仅几何变化（外墙 +10mm）同时改变几何 hash 与全量 hash', () => {
  const base = M.build({ scenario: 'FULL' });
  const m = mutate(M.build.bind(null), 'FULL', mm => { shift(mm.byId.get('WALL_EXT_1'), 10, 0, 0); });
  const ok = m.hash !== base.hash && m.hashFull !== base.hashFull;
  return { ok, detail: `geo ${base.hash}->${m.hash}; full ${base.hashFull}->${m.hashFull}`,
    evidence: { geoChanged: m.hash !== base.hash, fullChanged: m.hashFull !== base.hashFull } };
});

add('H04', '仅关系变化（新增重复关系）只改变全量 hash，几何 hash 不变', () => {
  const base = M.build({ scenario: 'FULL' });
  const m = mutate(M.build.bind(null), 'FULL', mm => {
    const r = mm.relations[0];
    mm.relations.push(Object.assign({}, r, { id: r.id + '-DUP' }));
  });
  const ok = m.hash === base.hash && m.hashFull !== base.hashFull;
  return { ok, detail: `geo ${base.hash}==${m.hash}; full ${base.hashFull}->${m.hashFull}`,
    evidence: { geoUnchanged: m.hash === base.hash, fullChanged: m.hashFull !== base.hashFull } };
});

add('H05', '仅 attrs 变化（教学标记翻转）只改变全量 hash，几何 hash 不变', () => {
  const base = M.build({ scenario: 'FULL' });
  const m = mutate(M.build.bind(null), 'FULL', mm => {
    const c = mm.components[0];
    c.attrs.teaching_assumption = !(c.attrs.teaching_assumption === true);
  });
  const ok = m.hash === base.hash && m.hashFull !== base.hashFull;
  return { ok, detail: `geo ${base.hash}==${m.hash}; full ${base.hashFull}->${m.hashFull}`,
    evidence: { geoUnchanged: m.hash === base.hash, fullChanged: m.hashFull !== base.hashFull } };
});

add('H06', '载荷确定性排序：同参载荷逐字节一致，且排列顺序被哈希绑定', () => {
  const a = M.build({ scenario: 'FULL' });
  const b = M.build({ scenario: 'FULL' });
  const stable = JSON.stringify(a.hashPayload) === JSON.stringify(b.hashPayload);
  const permuted = JSON.parse(JSON.stringify(a));
  permuted.components = permuted.components.slice().reverse();
  permuted.relations = permuted.relations.slice().reverse();
  const reorderedHash = M.hashFullOf(permuted);
  const geoCount = a.hashPayload.geometry.length === a.components.length;
  const relCount = a.hashPayload.relations.length === a.relations.length;
  const fields = a.hashPayload && a.hashPayload.schema === 'arch18-full-v1' &&
    a.hashPayload.geometry && a.hashPayload.relations && a.hashPayload.soil &&
    a.hashPayload.groundwater && a.hashPayload.spaces && a.hashPayload.timeline;
  const ok = stable && geoCount && relCount && !!fields && reorderedHash !== a.hashFull;
  return { ok, detail: `stable=${stable} geo=${geoCount} rel=${relCount} fields=${!!fields} orderBound=${reorderedHash !== a.hashFull}`,
    evidence: { stable, geoCount, relCount, reorderedHash, originalHash: a.hashFull } };
});

add('H07', '非法参数拒绝：层数/底板厚/埋深/水位/保护层/回填层数/坑底全部拒绝', () => {
  const bad = [
    ['levels=3', { levels: 3 }],
    ['levels=1.5', { levels: 1.5 }],
    ['slabThickness=100', { slabThickness: 100 }],
    ['embedDepth=0', { embedDepth: 0 }],
    ['groundwaterZ=100', { groundwaterZ: 100 }],
    ['waterproofProtection=10', { waterproofProtection: 10 }],
    ['backfillLayers=1', { backfillLayers: 1 }],
    ['pitBottom=-1000', { pitBottom: -1000 }]
  ];
  const rejected = bad.filter(([, q]) => {
    const r = M.validateParams(q);
    return r.ok === false && Array.isArray(r.errors) && r.errors.length > 0;
  }).map(([tag]) => tag);
  const accepted = bad.filter(([, q]) => M.validateParams(q).ok === true).map(([tag]) => tag);
  const defaultOk = M.validateParams({}).ok === true;
  return { ok: defaultOk && rejected.length === bad.length,
    detail: `default=${defaultOk} rejected=${rejected.length}/${bad.length} accepted=${accepted.join(',') || 'none'}`,
    evidence: { rejected, accepted } };
});

add('H08', '哈希契约：hash/hashFull 与重算一致，格式与场景/载荷绑定正确', () => {
  const rows = SCENARIOS.map(s => {
    const m = M.build({ scenario: s });
    return {
      scenario: s,
      hashOk: m.hash === M.hashGeometryOf(m),
      fullOk: m.hashFull === M.hashFullOf(m),
      schemaOk: m.hashPayload.schema === P.meta.schema && P.meta.schema === 'arch18-full-v1',
      formatOk: /^[0-9a-f]{8}$/.test(m.hash) && /^[0-9a-f]{8}$/.test(m.hashFull),
      bindOk: m.hashPayload.scenario === s
    };
  });
  const ok = rows.every(r => r.hashOk && r.fullOk && r.schemaOk && r.formatOk && r.bindOk);
  return { ok, detail: `${rows.filter(r => r.hashOk && r.fullOk).length}/${SCENARIOS.length} 绑定一致`, evidence: rows };
});

const results = [];
for (const t of tests) {
  let r;
  try { r = t.fn(); } catch (err) { r = { ok: false, detail: '异常: ' + (err && err.message || err) }; }
  results.push({ id: t.id, description: t.desc, pass: r.ok === true, detail: r.detail || '',
    evidence: r.evidence || null, errors: r.ok === true ? [] : [r.detail || '未通过'] });
  console.log(`${r.ok === true ? 'PASS' : 'FAIL'} ${t.id} ${t.desc} :: ${r.detail || ''}`);
}

const scenarios = {};
for (const s of SCENARIOS) {
  const b = M.build({ scenario: s });
  scenarios[s] = {
    label: b.scenarioLabel, hash: b.hash, hashFull: b.hashFull,
    components: b.components.length, relations: b.relations.length,
    summary: b.summary
  };
}
const passed = results.filter(r => r.pass).length;
const payload = {
  generated_by: 'tests/run_hash_tests.js',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-18', hash_schema: P.meta.schema,
  summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
  scenarios, results
};
writeJson('hash_test_results.json', payload);
writeLog('hash_tests.log', `[${new Date().toISOString()}] ${passed}/${results.length} ok=${passed === results.length}`);
console.log(`SUMMARY hash tests ${passed}/${results.length}`);
if (passed !== results.length) process.exit(1);
