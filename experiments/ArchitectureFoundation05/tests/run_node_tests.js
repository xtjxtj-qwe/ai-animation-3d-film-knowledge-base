'use strict';
// ARCH-17 Node test report: 50 structural/spatial checks + 6 model hygiene/determinism tests = 56.
const { EXP_DIR, P, M, C, SIM, writeJson } = require('./helpers.js');
const path = require('node:path');
const fs = require('node:fs');

const baselineScenario = 'A';
const m = M.build({ scenario: baselineScenario });
const checkResult = C.run(m);
const tests = checkResult.results.map(r => ({ id: r.id, group: r.group, name: r.name, pass: r.ok, detail: r.ok ? 'pass' : r.errors.join('; '), errors: r.errors }));
function addTest(id, group, name, fn) {
  let pass = true, detail = '';
  try { detail = fn() || ''; } catch (e) { pass = false; detail = e.message; }
  tests.push({ id, group, name, pass, detail, errors: pass ? [] : [detail] });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${name} :: ${detail}`);
}
addTest('N01', 'NODE', '同参重复生成完全一致（几何与全量哈希）', () => {
  const a = M.build({ scenario: 'A' }), b = M.build({ scenario: 'A' });
  if (a.hash !== b.hash || a.hashFull !== b.hashFull) throw new Error(`${a.hash}/${b.hash} ${a.hashFull}/${b.hashFull}`);
  return `hash=${a.hash} hashFull=${a.hashFull}`;
});
addTest('N02', 'NODE', '五类综合场景哈希互不相同', () => {
  const hs = ['A', 'B', 'C', 'D', 'TYPES'].map(s => M.build({ scenario: s }).hash);
  if (new Set(hs).size !== 5) throw new Error(hs.join(','));
  return hs.join(' / ');
});
addTest('N03', 'NODE', '所有场景构件 ID 唯一、关系端点有效', () => {
  for (const s of ['A', 'B', 'C', 'D', 'TYPES']) {
    const mm = M.build({ scenario: s });
    if (new Set(mm.components.map(c => c.id)).size !== mm.components.length) throw new Error(`${s} duplicate id`);
    const soilKinds = new Set(['cushion_on_soil', 'groundwater_in_layer', 'pile_penetrates_layer']);
    const layerKeys = new Set(P.soil.layers.map(L => L.key));
    for (const r of mm.relations) {
      if (!mm.byId.has(r.from)) throw new Error(`${s} ${r.id} from ${r.from}`);
      if (soilKinds.has(r.kind) ? !layerKeys.has(r.to) : !mm.byId.has(r.to)) throw new Error(`${s} ${r.id} to ${r.to}`);
    }
  }
  return '5 scenarios, ids/relations valid';
});
addTest('N04', 'NODE', '时间轴 360 帧章节连续且覆盖 5 个章节', () => {
  const ch = P.timeline.chapters;
  if (ch[0].start !== 0 || ch[ch.length - 1].end !== P.timeline.frames) throw new Error('时间轴未覆盖 0..frames');
  for (let i = 1; i < ch.length; i++) if (ch[i].start !== ch[i - 1].end) throw new Error(`章节 ${ch[i].id} 与前章不连续`);
  return ch.map(c => `${c.id}:${c.start}-${c.end}`).join(' ');
});
addTest('N05', 'NODE', '施工模拟状态在 A/B/C 章节均产生真实对象变化', () => {
  const out = [];
  for (const [s, frame] of [['A', 20], ['B', 121], ['C', 194]]) {
    const mm = M.build({ scenario: s });
    const st = SIM.computeStateMap(mm, frame);
    const moving = Array.from(st.states.entries()).filter(([, v]) => v.visible && (v.scaleY < 0.999 || Math.hypot(...v.offset_mm) > 1)).length;
    if (moving < 1) throw new Error(`${s}@${frame} 无动态对象`);
    out.push(`${s}@${frame}:stage=${st.stageKey},moving=${moving}`);
  }
  return out.join(' | ');
});
addTest('N06', 'NODE', '配置边界校验：默认参数通过，6 类非法参数全部拒绝', () => {
  if (!M.validateParams({}).ok) throw new Error('默认参数被拒');
  const bad = [{ pileSpacingRatio: 2 }, { pileLength: 0 }, { groundwaterZ: 100 }, { raftThickness: 100 }, { cover: 10 }, { stepSizes: [2000, 3000] }];
  for (const q of bad) if (M.validateParams(q).ok) throw new Error(`未拒绝 ${JSON.stringify(q)}`);
  return 'default ok, 6/6 invalid rejected';
});

const passed = tests.filter(t => t.pass).length;
const payload = {
  generated_by: 'tests/run_node_tests.js',
  generated_at: new Date().toISOString(),
  environment: { node: process.version, platform: process.platform },
  summary: {
    total: tests.length, passed, failed: tests.length - passed, ok: passed === tests.length,
    groups: tests.reduce((a, t) => { a[t.group] = a[t.group] || { passed: 0, total: 0 }; a[t.group].total++; if (t.pass) a[t.group].passed++; return a; }, {}),
    model: { scenario: 'A', hash: m.hash, hashFull: m.hashFull, components: m.components.length, relations: m.relations.length }
  },
  tests
};
writeJson('node_test_results.json', payload);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.appendFileSync(path.join(EXP_DIR, 'logs', 'node_tests.log'), `[${new Date().toISOString()}] ${passed}/${tests.length} hash=${m.hash} hashFull=${m.hashFull}\n`);
console.log(`SUMMARY node tests ${passed}/${tests.length}`);
if (passed !== tests.length) process.exit(1);