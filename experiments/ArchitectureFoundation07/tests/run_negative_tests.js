import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = (await import('../src/core/model19.js')).default;
const C = (await import('../src/validation/checks.js')).default;
const clone = x => JSON.parse(JSON.stringify(x));
const cases = [
  ['NEG-01', 'A 删除楼板', 'A', 'A01', m => { m.components = m.components.filter(c => c.id !== 'A_SLAB'); }],
  ['NEG-02', 'A 把楼板抬高 50mm 造成梁板标高错位', 'A', 'A02', m => { const s = m.components.find(c => c.id === 'A_SLAB'); s.bbox.min[2] += 50; s.bbox.max[2] += 50; }],
  ['NEG-03', 'A 删除板—主梁支承关系', 'A', 'A03', m => { m.relations = m.relations.filter(r => !(r.kind === 'support' && r.from === 'A_SLAB' && r.to === 'A_MAIN_BEAM_1')); }],
  ['NEG-04', 'A 把洞口移到楼板外', 'A', 'A05', m => { const o = m.openings[0]; o.min[0] = -500; o.max[0] = 500; }],
  ['NEG-05', 'B 删除单向板北侧支承边梁', 'B', 'B02', m => { m.components = m.components.filter(c => c.id !== 'B_OW_3_1_BEAM_N'); }],
  ['NEG-06', 'B 改板长宽但保留原参数标签（几何不一致）', 'B', 'B03', m => { const s = m.components.find(c => c.id === 'B_TW_1_2_SLAB'); s.bbox.max[0] += 500; }],
  ['NEG-07', 'B 篡改双向板模型标签', 'B', 'B04', m => { m.components.find(c => c.id === 'B_TW_1_2_SLAB').attrs.expected_class = 'one_way'; }],
  ['NEG-08', 'C 删除一根井字肋梁', 'C', 'C02', m => { m.components = m.components.filter(c => c.id !== 'C_WAFFLE_RIB_Y_1'); }],
  ['NEG-09', 'C 把肋梁下移 40mm 脱离面板', 'C', 'C03', m => { const r = m.components.find(c => c.id === 'C_DENSE_RIB_Y_1'); r.bbox.max[2] -= 40; }],
  ['NEG-10', 'C 删除肋梁—边界梁支承关系', 'C', 'C04', m => { m.relations = m.relations.filter(r => !(r.kind === 'support' && r.from === 'C_ONE_WAY_RIB_Y_1' && r.to === 'C_ONE_WAY_BORDER_S')); }],
  ['NEG-11', 'D 删除一根柱（局部加厚板区）', 'D', 'D02', m => { m.components = m.components.filter(c => c.id !== 'D_DROP_COL_1'); }],
  ['NEG-12', 'D 把局部加厚板顶面下移 30mm', 'D', 'D03', m => { const d = m.components.find(c => c.type === 'drop_panel'); d.bbox.max[2] -= 30; }],
  ['NEG-13', 'E 删除一颗栓钉', 'E', 'E01', m => { m.components = m.components.filter(c => c.id !== 'E_STUD_1'); }],
  ['NEG-14', 'E 把混凝土叠合层下移 20mm', 'E', 'E03', m => { const c = m.components.find(c => c.id === 'E_CONCRETE'); c.bbox.min[2] -= 20; c.bbox.max[2] -= 20; }],
  ['NEG-15', 'E 把一颗栓钉移出钢梁顶', 'E', 'E04', m => { const s = m.components.find(c => c.id === 'E_STUD_2'); s.bbox.min[2] -= 10; s.bbox.max[2] -= 10; }],
  ['NEG-16', 'F 把一块空心板抬高 20mm 脱离支承梁', 'F', 'F02', m => { const s = m.components.find(c => c.id === 'F_HOLLOW_SLAB_1'); s.bbox.min[2] += 20; s.bbox.max[2] += 20; }],
  ['NEG-17', 'F 删除一个空心板孔洞 void', 'F', 'F03', m => { m.openings = m.openings.filter((o, i) => !(o.type === 'void' && i === 0)); }],
  ['NEG-18', 'F 让两块空心板碰撞（板缝为负）', 'F', 'F04', m => { const s = m.components.find(c => c.id === 'F_HOLLOW_SLAB_2'); s.bbox.min[1] -= 30; }],
  ['NEG-19', 'F 把叠合层抬高 25mm 脱离预制底板', 'F', 'F05', m => { const t = m.components.find(c => c.id === 'F_COMP_TOPPING'); t.bbox.min[2] += 25; t.bbox.max[2] += 25; }],
  ['NEG-20', 'F 删除叠合板支承梁—柱支承关系', 'F', 'F06', m => { m.relations = m.relations.filter(r => !(r.kind === 'support' && r.from === 'F_COMP_BEAM_W' && r.to === 'F_COMP_COL_1')); }]
];
const results = [];
for (const [id, desc, scene, expectFail, mutate] of cases) {
  const m = clone(M.build(scene, 'standard'));
  mutate(m);
  const r = C.run(m);
  const failedIds = r.results.filter(x => x.status === 'FAIL').map(x => x.id);
  const caught = !r.ok && failedIds.includes(expectFail);
  const target = r.results.find(x => x.id === expectFail);
  results.push({ id, desc, scene, expect_fail: expectFail, caught, expected_error: target ? target.error : '', all_failed: failedIds, ok: r.ok, passed: r.passed, failed: r.failed, not_applicable: r.not_applicable });
  console.log(`${caught ? 'PASS' : 'FAIL'} ${id} ${desc} -> ${expectFail} ${target ? target.error : '(not failed)'}`);
}
const passed = results.filter(r => r.caught).length;
const out = { generated_by: 'tests/run_negative_tests.js', generated_at: new Date().toISOString(), stage: 'ARCH-19', ok: passed === results.length, total: results.length, passed, failed: results.length - passed, results };
fs.writeFileSync(path.join(EXP, 'validation', 'negative_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'negative_tests.log'), `[${new Date().toISOString()}] Negative tests caught ${passed}/${results.length} ok=${out.ok}\n`);
console.log(`NEGATIVE TESTS ${passed}/${results.length} ok=${out.ok}`);
process.exit(out.ok ? 0 : 1);