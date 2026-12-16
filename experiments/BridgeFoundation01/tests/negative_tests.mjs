import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = require('../src/core/model.js');
const C = require('../src/validation/checks.js');
const clone = m => JSON.parse(JSON.stringify(m));
const comp = (m, id) => m.components.find(c => c.id === id);
const removeComp = (m, id) => { m.components = m.components.filter(c => c.id !== id); m.relations = m.relations.filter(r => r.from !== id && r.to !== id); };
const shiftComp = (m, id, dx, dy, dz) => { const c = comp(m, id); c.bbox.min[0] += dx; c.bbox.max[0] += dx; c.bbox.min[1] += dy; c.bbox.max[1] += dy; c.bbox.min[2] += dz; c.bbox.max[2] += dz; c.center[0] += dx; c.center[1] += dy; c.center[2] += dz; c.z_range = [c.bbox.min[2], c.bbox.max[2]]; };
const cases = [];
const addCase = (id, desc, scene, expected, mutate, overrides) => cases.push({ id, desc, scene, expected, mutate, overrides: overrides || {} });

addCase('NEG-01', 'S 缺少一个支座', 'S', ['BEAM02', 'S02'], m => removeComp(m, 'BEARING-ELASTOMERIC-ABUT-L-01'));
addCase('NEG-02', 'S T梁腹板错位（竖向脱离支座与翼缘）', 'S', ['BEAM02', 'S04'], m => shiftComp(m, 'GIRDER-T-WEB-01', 0, 0, 500));
addCase('NEG-03', 'S 支座悬空（与桥台顶脱离）', 'S', ['BEAM02'], m => shiftComp(m, 'BEARING-ELASTOMERIC-ABUT-L-01', 0, 0, 500));
addCase('NEG-04', 'S 桥面板长度不足/桥面断开', 'S', ['BEAM01'], m => { const d = comp(m, 'DECK-SLAB-RC-01'); d.bbox.max[0] -= 2000; d.size[0] = d.bbox.max[0] - d.bbox.min[0]; d.center[0] = (d.bbox.min[0] + d.bbox.max[0]) / 2; });
addCase('NEG-05', 'C 缺少桥墩及其盖梁/基础', 'C', ['C03', 'LAYOUT06', 'BEAM02'], m => { removeComp(m, 'PIER-CAP-CENTER-01'); removeComp(m, 'PIER-COLUMN-CENTER-01'); removeComp(m, 'FOUNDATION-PILE-CAP-CENTER-01'); });
addCase('NEG-06', 'C 连续底板在中墩处断开', 'C', ['C02'], m => { const b = comp(m, 'BOX-GIRDER-BOTTOM-01'); b.bbox.max[0] = 18700; b.size[0] = b.bbox.max[0] - b.bbox.min[0]; b.center[0] = (b.bbox.min[0] + b.bbox.max[0]) / 2; });
addCase('NEG-07', 'C 箱梁腹板与顶底板脱开', 'C', ['C04'], m => shiftComp(m, 'BOX-GIRDER-WEB-01', 0, 0, 500));
addCase('NEG-08', 'C 桥墩墩身偏离中墩站点', 'C', ['LAYOUT06', 'C03'], m => shiftComp(m, 'PIER-COLUMN-CENTER-01', 1500, 0, 0));
addCase('NEG-09', 'H 空心板 void 孔洞越出单元 bbox', 'H', ['H02'], m => { const o = m.openings[0]; o.min[1] += 5000; o.max[1] += 5000; });
addCase('NEG-10', 'H 缺少一道湿接缝', 'H', ['H01'], m => removeComp(m, 'WET-JOINT-TRANS-01'));
addCase('NEG-11', 'H 非结构护栏被错误用作支承', 'H', ['BEAM05', 'LAYOUT05'], m => { m.relations.push({ id: 'REL-NEG-01', type: 'support', from: 'DECK-SLAB-RC-HOLLOW-01', to: 'BARRIER-LEFT-01', contact: 'surface', tolerance_mm: 0.5, note: 'negative' }); });
addCase('NEG-12', 'H 空心板截面族被错误标记为 T', 'H', ['H04'], m => { comp(m, 'HOLLOW-SLAB-UNIT-01').attrs.section_family = 'T'; });
addCase('NEG-13', 'A 拱脚脱离桥台（删除 springing 支承）', 'A', ['ARCH04'], m => { const s = 'ARCH-RIB-1-SEG-01'; m.relations = m.relations.filter(r => !(r.type === 'support' && r.from === s && r.contact === 'springing')); });
addCase('NEG-14', 'A 拱轴线样本扭曲偏离圆弧方程', 'A', ['ARCH01'], m => { m.params.arch_geometry.sample_points_rel[3][1] += 350; });
addCase('NEG-15', 'A 实腹填充穿入桥面板', 'A', ['AS02'], m => shiftComp(m, 'SPANDREL-FILL-01', 0, 0, 300));
addCase('NEG-16', 'P 缺乏横向联系', 'P', ['P02'], m => removeComp(m, 'TRANSVERSE-BRACE-01'));
addCase('NEG-17', 'P 拱上立柱未支承桥面板', 'P', ['P01'], m => { m.relations = m.relations.filter(r => !(r.type === 'support' && r.from === 'DECK-SLAB-RC-ARCH-01' && r.to === 'SPANDREL-COLUMN-R1-01')); });
addCase('NEG-18', 'P 腹拱脱离拱上立柱', 'P', ['P03'], m => { const first = m.components.find(c => c.type === 'spandrel_arch_segment').id; m.relations = m.relations.filter(r => !(r.type === 'support' && r.from === first && r.contact === 'springing')); });
addCase('NEG-19', 'S 桥面板与结构支承关系全部断开', 'S', ['BEAM03'], m => { m.relations = m.relations.filter(r => !(r.type === 'support' && r.from === 'DECK-SLAB-RC-01')); });
addCase('NEG-20', 'S 构件 ID 重复', 'S', ['OV02'], m => { comp(m, 'ABUTMENT-CONCRETE-RIGHT-02').id = 'ABUTMENT-CONCRETE-LEFT-01'; });
addCase('NEG-21', 'S structural 属性与 category 矛盾', 'S', ['OV04'], m => { comp(m, 'DECK-SLAB-RC-01').attrs.structural = false; });
addCase('NEG-22', 'P 拱段方向错误（改为普通 box 且旋转丢失）', 'P', ['OV03', 'ARCH03'], m => { const s = m.components.find(c => c.type === 'arch_rib_segment'); s.geometry_kind = 'box'; s.rotation_rad = [0, 0, 0]; });

addCase('NEG-23', 'S +2% 坡度模型引道远端标高错误（与计算坡度不一致）', 'S', ['LAYOUT01', 'LAYOUT04'], m => { m.params.layout.approach_roads[0].far_top_level_mm += 60; }, { approach_grade_pct: 2 });
addCase('NEG-24', 'S +2% 坡度模型引道连接端与桥面不连续', 'S', ['LAYOUT01', 'LAYOUT04'], m => { m.params.layout.approach_roads[1].connection_top_level_mm = 150; }, { approach_grade_pct: 2 });
addCase('NEG-25', 'S +2% 坡度模型坡面几何丢失（退化为平坡 box）', 'S', ['LAYOUT04', 'OV03'], m => { const r = comp(m, 'APPROACH-ROAD-LEFT'); r.geometry_kind = 'box'; r.rotation_rad = [0, 0, 0]; }, { approach_grade_pct: 2 });
addCase('NEG-26', 'S 左 +2% / 右 -2% 模型左侧坡向反转', 'S', ['LAYOUT04'], m => { const r = comp(m, 'APPROACH-ROAD-LEFT'); r.rotation_rad[1] = -r.rotation_rad[1]; }, { approach_grade_left_pct: 2, approach_grade_right_pct: -2 });
addCase('NEG-27', 'S +2% 坡度模型配置被篡改为超过 4% 上限', 'S', ['LAYOUT01'], m => { m.params.layout.approach_grade_left_pct = 5; }, { approach_grade_pct: 2 });

const results = [];
let detectedCount = 0;
for (const c of cases) {
  const base = clone(M.build(c.scene, 'standard', c.overrides));
  c.mutate(base);
  const r = C.run(base);
  const failures = r.results.filter(x => x.status === 'FAIL');
  const failedIds = failures.map(x => x.id);
  const detected = c.expected.some(id => failedIds.includes(id));
  if (detected) detectedCount++;
  results.push({ id: c.id, desc: c.desc, scene: c.scene, expected_check_ids: c.expected, failed_check_ids: failedIds, detected, status: detected ? 'PASS' : 'FAIL', failed_details: failures.slice(0, 4).map(x => ({ id: x.id, error: x.error })) });
}
const out = { generated_by: 'tests/negative_tests.mjs', generated_at: new Date().toISOString(), stage: 23, totals: { tests: results.length, passed: detectedCount, failed: results.length - detectedCount, not_applicable: 0 }, note: '负向测试必须真实触发预期检查 FAIL；仅当错误被检测到时记为 PASS。', results, ok: detectedCount === results.length };
fs.writeFileSync(path.join(EXP, 'validation', 'negative_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'negative_tests.log'), `[${new Date().toISOString()}] NEGATIVE TESTS PASS=${detectedCount}/${results.length} FAIL=${results.length - detectedCount} NA=0\n` + results.map(r => `${r.status} ${r.id} ${r.desc} :: failed=[${r.failed_check_ids.join(',')}] expected=[${r.expected_check_ids.join(',')}]`).join('\n') + '\n');
console.log(`NEGATIVE TESTS PASS=${detectedCount}/${results.length} FAIL=${results.length - detectedCount}`);
if (detectedCount !== results.length) { for (const r of results.filter(x => !x.detected)) console.log('FAIL', r.id, r.desc, r.failed_check_ids); process.exitCode = 1; }
