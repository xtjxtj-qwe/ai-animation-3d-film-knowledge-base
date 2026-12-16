import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const P = require('../config/bridge_params.js');
const Cl = require('../src/core/classifier.js');
const Layout = require('../src/core/layout.js');
const Axis = require('../src/core/arch_axis.js');
const M = require('../src/core/model.js');
const C = require('../src/validation/checks.js');
const tests = [];
const add = (name, ok, detail) => tests.push({ name, status: ok ? 'PASS' : 'FAIL', detail: detail || '' });
// BRDG-01 六类桥型分类正样本
const pos = {
  beam: { has_girder: true, bearing_supports: ['left', 'right'] },
  arch: { has_arch_rib: true, springing_supports: ['left', 'right'] },
  rigid_frame: { has_girder: true, has_pier: true, has_rigid_pier_joint: true },
  cable_stayed: { has_tower: true, has_stay_cables: true, has_deck_anchor: true },
  suspension: { has_tower: true, has_main_cable: true, has_hangers: true, has_anchorage: true },
  composite: { has_arch_rib: true, springing_supports: ['a', 'b'], combined_systems: ['arch', 'beam'] }
};
for (const [expect, feat] of Object.entries(pos)) {
  const r = Cl.classifyBridge(feat);
  add(`classify positive ${expect}`, r.type === expect, `${r.type} :: ${r.reason}`);
}
// 负向/歧义样本
const negs = {
  'empty input': [{}, 'invalid_no_primary_system'],
  'arch missing springing': [{ has_arch_rib: true }, 'invalid_arch_incomplete'],
  'cable system incomplete': [{ has_tower: true, has_stay_cables: true }, 'invalid_cable_system_incomplete'],
  'beam missing bearing_supports': [{ has_girder: true }, 'invalid_beam_incomplete'],
  'mixed beam+arch without combined declaration': [{ has_girder: true, bearing_supports: ['a', 'b'], has_arch_rib: true, springing_supports: ['a', 'b'] }, 'ambiguous_multiple_systems'],
  'composite only one system declared': [{ combined_systems: ['arch'] }, 'invalid_composite_incomplete'],
  'null input': [null, 'invalid_input']
};
for (const [name, [feat, exp]] of Object.entries(negs)) {
  const r = Cl.classifyBridge(feat);
  add(`classify negative ${name}`, r.type === exp, `${r.type} :: ${r.reason}`);
}
// 构件四分法
add('component parts four-way classification', Cl.classifyComponent('deck_slab') === 'superstructure' && Cl.classifyComponent('abutment') === 'substructure' && Cl.classifyComponent('bearing') === 'bearing' && Cl.classifyComponent('barrier') === 'accessory' && Cl.classifyComponent('nope') === 'unknown', 'four-way');
add('component dictionary covers all model component types', (() => { for (const s of M.SCENES) for (const c of M.build(s, 'standard').components) if (Cl.classifyComponent(c.type) === 'unknown') return false; return true; })(), 'dictionary');
add('config has 14 bridge modules all required', P.bridgeModules.length === 14 && P.bridgeModules.every(m => m[0].startsWith('BRDG-')), String(P.bridgeModules.length));
add('config bridge stages are 23/24/25 only', [...new Set(P.bridgeModules.map(m => m[2]))].sort().join(',') === '23,24,25', [...new Set(P.bridgeModules.map(m => m[2]))].sort().join(','));
add('config has six bridge types', Object.keys(P.bridgeTypes).length === 6, Object.keys(P.bridgeTypes).join(','));
// BRDG-02 layout generator
const l = Layout.createLayout({ spans_mm: [18000, 22000], deck_width_mm: 12000, lane_count: 4 });
add('layout spans sum + 2 abutments = bridge length', l.total_bridge_length_mm === 40000 + 2 * 1200, String(l.total_bridge_length_mm));
add('layout support stations count spans+1', l.support_stations_mm.length === 3 && l.support_stations_mm[1] === 19200, JSON.stringify(l.support_stations_mm));
add('layout cross-section exact deck width', l.cross_section_segments.reduce((a, s) => a + s.width, 0) === 12000, String(l.cross_section_total_mm));
add('layout z ordering deck>soffit>riverbed', l.deck_level_mm > l.deck_soffit_level_mm && l.deck_soffit_level_mm > l.riverbed_level_mm, `${l.deck_level_mm}/${l.deck_soffit_level_mm}/${l.riverbed_level_mm}`);
add('layout approaches at deck level both sides', l.approach_roads.length === 2 && l.approach_roads.every(a => a.top_level_mm === 0), JSON.stringify(l.approach_roads.map(a => a.top_level_mm)));
add('layout validation returns ok', Layout.validateLayout(l).ok, JSON.stringify(Layout.validateLayout(l).errors));
let invalid = false; try { Layout.createLayout({ spans_mm: [-1000], deck_width_mm: 12000 }); } catch { invalid = true; }
add('layout rejects negative span', invalid, String(invalid));
// BRDG-04 arch axis generator
for (const type of ['circle', 'parabola', 'catenary']) {
  const ax = Axis.generateArchAxis({ span_mm: 24000, rise_mm: 4800, type, samples: 17 });
  const p0 = ax.points[0], p1 = ax.points[ax.points.length - 1], crown = ax.crown;
  add(`arch axis ${type} endpoints & crown`, Math.abs(p0[0] + 12000) < 1e-6 && Math.abs(p0[1]) < 1e-6 && Math.abs(p1[0] - 12000) < 1e-6 && Math.abs(p1[1]) < 1e-6 && crown[0] === 0 && Math.abs(crown[1] - 4800) < 1e-6, JSON.stringify([p0, p1, crown]));
  add(`arch axis ${type} arc length > span and < span+2*rise`, ax.length_mm > 24000 && ax.length_mm < 24000 + 2 * 4800, ax.length_mm.toFixed(1));
}
let invalidAxis = false; try { Axis.generateArchAxis({ span_mm: 24000, rise_mm: -1, type: 'parabola' }); } catch { invalidAxis = true; }
add('arch axis rejects negative rise', invalidAxis, String(invalidAxis));
let invalidType = false; try { Axis.generateArchAxis({ span_mm: 24000, rise_mm: 4800, type: 'ellipse' }); } catch { invalidType = true; }
add('arch axis rejects unknown type', invalidType, String(invalidType));
const axLow = Axis.generateArchAxis({ span_mm: 24000, rise_mm: 2400, type: 'parabola', samples: 17 });
const axHigh = Axis.generateArchAxis({ span_mm: 24000, rise_mm: 6720, type: 'parabola', samples: 17 });
add('arch rise parameter changes axis length', axHigh.length_mm > axLow.length_mm, `${axLow.length_mm.toFixed(1)} < ${axHigh.length_mm.toFixed(1)}`);
// 模型/场景与坐标系
add('five independent scene models exist', M.SCENES.length === 5 && new Set(M.SCENES.map(s => M.build(s, 'standard').hash)).size === 5, M.SCENES.join(','));
add('all models declare deck_level_mm and pier_stations', M.SCENES.every(s => { const m = M.build(s, 'standard'); return m.meta.deck_level_mm === 0 && Array.isArray(m.meta.pier_stations) && m.params.layout && m.meta.coordinate_system === 'right-handed-z-up'; }), 'protocol');
add('all standard models pass checks', M.SCENES.every(s => C.run(M.build(s, 'standard')).ok), 'scene checks');
add('continuous and simply supported models structurally distinct', M.build('C', 'standard').meta.structural_system === 'continuous' && M.build('C', 'standard').components.some(c => c.type === 'pier') && M.build('S', 'standard').meta.structural_system === 'simply_supported' && !M.build('S', 'standard').components.some(c => c.type === 'pier'), 'S vs C');
add('six bridge type schematic drawings metadata defined', P.bridgeTypes.beam && P.bridgeTypes.arch && P.bridgeTypes.rigid_frame && P.bridgeTypes.cable_stayed && P.bridgeTypes.suspension && P.bridgeTypes.composite, 'six types');
const passed = tests.filter(t => t.status === 'PASS').length, failed = tests.filter(t => t.status === 'FAIL').length;
const out = { generated_by: 'tests/node_tests.mjs', generated_at: new Date().toISOString(), stage: 23, totals: { tests: tests.length, passed, failed, not_applicable: 0 }, tests, ok: failed === 0 };
fs.writeFileSync(path.join(EXP, 'validation', 'node_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'node_tests.log'), `[${new Date().toISOString()}] NODE TESTS PASS=${passed}/${tests.length} FAIL=${failed} NA=0\n` + tests.map(t => `${t.status} ${t.name} :: ${t.detail}`).join('\n') + '\n');
console.log(`NODE TESTS PASS=${passed}/${tests.length} FAIL=${failed}`);
if (failed) { for (const t of tests.filter(t => t.status === 'FAIL')) console.log('FAIL', t.name, t.detail); process.exitCode = 1; }