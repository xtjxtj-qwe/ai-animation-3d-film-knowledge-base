import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = require('../src/core/model.js');
const C = require('../src/validation/checks.js');
const Layout = require('../src/core/layout.js');
const P = require('../config/bridge_params.js');
const tests = [];
const add = (name, ok, detail) => tests.push({ name, status: ok ? 'PASS' : 'FAIL', detail: detail || '' });
// 1) 五场景 × 两变体：检查全通过，哈希不同，加宽变体桥面更宽
for (const s of M.SCENES) {
  const a = M.build(s, 'standard'), b = M.build(s, 'wide');
  const ra = C.run(a), rb = C.run(b);
  add(`scene ${s} standard checks all PASS`, ra.ok, `${ra.passed}/${ra.applicable} FAIL=${ra.failed} NA=${ra.not_applicable}`);
  add(`scene ${s} wide checks all PASS`, rb.ok, `${rb.passed}/${rb.applicable} FAIL=${rb.failed} NA=${rb.not_applicable}`);
  add(`scene ${s} standard/wide hash differ`, a.hash !== b.hash, `${a.hash} vs ${b.hash}`);
  add(`scene ${s} wide deck wider`, b.params.deck_width_mm > a.params.deck_width_mm, `${a.params.deck_width_mm}->${b.params.deck_width_mm}`);
}
// 2) BRDG-04 拱轴线类型 × 矢跨比参数变体（A/P）
for (const s of ['A', 'P']) {
  for (const axis of ['circle', 'parabola', 'catenary']) {
    for (const rr of [0.12, 0.20, 0.28]) {
      const m = M.build(s, 'standard', { arch_axis: axis, rise_ratio: rr });
      const r = C.run(m);
      const ag = m.params.arch_geometry;
      const okRise = Math.abs(ag.rise_mm - m.params.layout.spans_mm[0] * rr) < 1e-6 && Math.abs(ag.rise_span_ratio - rr) < 1e-9;
      add(`${s} arch ${axis} rise_ratio=${rr} axis/rise consistent`, okRise, `rise=${ag.rise_mm} ratio=${ag.rise_span_ratio}`);
      add(`${s} arch ${axis} rise_ratio=${rr} checks PASS`, r.ok, `${r.passed}/${r.applicable} hash=${m.hash}`);
    }
  }
  const base = M.build(s, 'standard').hash, c1 = M.build(s, 'standard', { arch_axis: 'catenary' }).hash, c2 = M.build(s, 'standard', { rise_ratio: 0.28 }).hash;
  add(`${s} arch axis/rise override changes hash`, base !== c1 && base !== c2 && c1 !== c2, `${base}/${c1}/${c2}`);
}
// 3) BRDG-02 总体布置参数改变后的空间校验
const l1 = Layout.createLayout({ spans_mm: [10000, 12000, 8000], deck_width_mm: 12000, lane_count: 4, abutment_thickness_mm: 1200 });
const l2 = Layout.createLayout({ spans_mm: [10000, 12000, 8000], deck_width_mm: 16000, lane_count: 4, abutment_thickness_mm: 1200 });
add('layout multi-span bridge length 32400', l1.total_bridge_length_mm === 32400, String(l1.total_bridge_length_mm));
add('layout pier stations two at 11200/23200', JSON.stringify(l1.pier_stations_mm) === JSON.stringify([11200, 23200]), JSON.stringify(l1.pier_stations_mm));
add('layout validation passes multi-span', Layout.validateLayout(l1).ok && Layout.validateLayout(l2).ok, JSON.stringify(Layout.validateLayout(l1).errors));
add('layout width parameter changes cross-section total', l1.cross_section_total_mm === 12000 && l2.cross_section_total_mm === 16000 && l2.lane_widths_mm[0] > l1.lane_widths_mm[0], `${l1.lane_widths_mm[0]}->${l2.lane_widths_mm[0]}`);
let threw = false; try { Layout.createLayout({ spans_mm: [], deck_width_mm: 12000 }); } catch { threw = true; }
add('layout invalid empty spans rejected', threw, String(threw));
let threw2 = false; try { Layout.createLayout({ spans_mm: [10000], deck_width_mm: 5000 }); } catch { threw2 = true; }
add('layout too-small width rejected', threw2, String(threw2));
// 4) BRDG-02 审核修正：引道纵坡参数变体（0% 保持哈希，±2%/4% 几何与校验）
const sFlat = M.build('S', 'standard');
const gradeCases = [[2, 120], [-2, -120], [4, 240]];
for (const [g, rise] of gradeCases) {
  const m = M.build('S', 'standard', { approach_grade_pct: g });
  const r = C.run(m);
  const lay = m.params.layout, roads = lay.approach_roads;
  const okGeo = roads.every(a => Math.abs(a.far_top_level_mm - rise) < 1e-6 && Math.abs(a.connection_top_level_mm) < 1e-6 && a.top_surface_ends_mm.length === 2) && Layout.validateLayout(lay).ok;
  const geoComps = m.components.filter(c => c.type === 'approach_road');
  add(`S approach grade ${g >= 0 ? '+' : ''}${g}% geometry/validation`, okGeo, JSON.stringify(roads.map(a => [a.grade_pct, a.far_top_level_mm])));
  add(`S approach grade ${g >= 0 ? '+' : ''}${g}% checks PASS and ramp geometry`, r.ok && geoComps.every(c => c.geometry_kind === 'ramp_slab') && m.hash !== sFlat.hash, `hash=${m.hash} FAIL=${r.failed}`);
}
const mZero = M.build('S', 'standard', { approach_grade_pct: 0 });
add('S explicit 0% grade preserves standard geometry/hash', mZero.hash === sFlat.hash && mZero.components.filter(c => c.type === 'approach_road').every(c => c.geometry_kind === 'box'), `${mZero.hash} vs ${sFlat.hash}`);
const mLR = M.build('S', 'standard', { approach_grade_left_pct: 2, approach_grade_right_pct: -2 });
const rLR = C.run(mLR);
add('S independent left +2% / right -2% variant passes', rLR.ok && mLR.params.layout.approach_grade_left_pct === 2 && mLR.params.layout.approach_grade_right_pct === -2 && mLR.components.filter(c => c.type === 'approach_road').length === 2, `${rLR.passed}/${rLR.applicable} hash=${mLR.hash}`);
let rej = false; try { M.build('S', 'standard', { approach_grade_pct: 4.5 }); } catch { rej = true; }
add('S over-4% approach grade rejected at layout creation', rej, String(rej));
const passed = tests.filter(t => t.status === 'PASS').length, failed = tests.filter(t => t.status === 'FAIL').length;
const out = { generated_by: 'tests/variant_tests.mjs', generated_at: new Date().toISOString(), stage: 23, totals: { tests: tests.length, passed, failed, not_applicable: 0 }, tests, ok: failed === 0 };
fs.writeFileSync(path.join(EXP, 'validation', 'variant_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'variant_tests.log'), `[${new Date().toISOString()}] VARIANT TESTS PASS=${passed}/${tests.length} FAIL=${failed} NA=0\n` + tests.map(t => `${t.status} ${t.name} :: ${t.detail}`).join('\n') + '\n');
console.log(`VARIANT TESTS PASS=${passed}/${tests.length} FAIL=${failed}`);
if (failed) { for (const t of tests.filter(t => t.status === 'FAIL')) console.log('FAIL', t.name, t.detail); process.exitCode = 1; }
