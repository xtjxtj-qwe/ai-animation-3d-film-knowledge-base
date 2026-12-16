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
  composite: { has_arch_rib: true, springing_supports: ['a', 'b'], has_girder: true, bearing_supports: ['a', 'b'], combined_systems: ['arch', 'beam'] }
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
// BRDG-01 审核修正：刚构桥必要条件（主梁 + 桥墩 + 刚性连接）缺一不可
const rigidNegs = {
  'rigid missing pier': [{ has_girder: true, has_rigid_pier_joint: true }, 'invalid_rigid_frame_incomplete'],
  'rigid missing girder': [{ has_pier: true, has_rigid_pier_joint: true }, 'invalid_rigid_frame_incomplete'],
  'rigid girder+pier without rigid joint': [{ has_girder: true, has_pier: true }, 'invalid_beam_incomplete'],
  'rigid joint flag only': [{ has_rigid_pier_joint: true }, 'invalid_rigid_frame_incomplete'],
  'pier only without girder': [{ has_pier: true }, 'invalid_rigid_frame_incomplete']
};
for (const [name, [feat, exp]] of Object.entries(rigidNegs)) {
  const r = Cl.classifyBridge(feat);
  add(`classify negative ${name}`, r.type === exp && r.type !== 'rigid_frame', `${r.type} :: ${r.reason}`);
}
// BRDG-01 审核修正：组合体系必须声明两个不同已知体系，且各自主体系基本特征齐全
const archFeat = { has_arch_rib: true, springing_supports: ['a', 'b'] };
const beamFeat = { has_girder: true, bearing_supports: ['a', 'b'] };
const cableStayFeat = { has_tower: true, has_stay_cables: true, has_deck_anchor: true };
const rigidFeat = { has_girder: true, has_pier: true, has_rigid_pier_joint: true };
const compPos = {
  'arch+beam': Object.assign({}, archFeat, beamFeat, { combined_systems: ['arch', 'beam'] }),
  'cable_stayed+beam': Object.assign({}, cableStayFeat, beamFeat, { combined_systems: ['cable_stayed', 'beam'] }),
  'rigid_frame+beam': Object.assign({}, rigidFeat, { bearing_supports: ['a', 'b'], combined_systems: ['rigid_frame', 'beam'] })
};
for (const [name, feat] of Object.entries(compPos)) {
  const r = Cl.classifyBridge(feat);
  add(`classify composite positive ${name}`, r.type === 'composite', `${r.type} :: ${r.reason}`);
}
const compNegs = {
  'composite unknown system': [Object.assign({}, archFeat, { combined_systems: ['arch', 'truss'] }), 'invalid_composite_unknown_system'],
  'composite duplicate member': [Object.assign({}, archFeat, { combined_systems: ['arch', 'arch'] }), 'invalid_composite_duplicate_system'],
  'composite arch+beam missing beam bearings': [Object.assign({}, archFeat, { has_girder: true, combined_systems: ['arch', 'beam'] }), 'invalid_composite_incomplete'],
  'composite arch+beam missing arch springing': [Object.assign({}, beamFeat, { has_arch_rib: true, combined_systems: ['arch', 'beam'] }), 'invalid_composite_incomplete'],
  'composite cable_stayed+beam missing deck anchor': [Object.assign({}, beamFeat, { has_tower: true, has_stay_cables: true, combined_systems: ['cable_stayed', 'beam'] }), 'invalid_composite_incomplete'],
  'composite rigid_frame+beam missing pier': [Object.assign({}, beamFeat, { has_rigid_pier_joint: true, combined_systems: ['rigid_frame', 'beam'] }), 'invalid_composite_incomplete']
};
for (const [name, [feat, exp]] of Object.entries(compNegs)) {
  const r = Cl.classifyBridge(feat);
  add(`classify composite negative ${name}`, r.type === exp && r.type !== 'composite', `${r.type} :: ${r.reason}`);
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

// BRDG-02 审核修正：引道纵坡真实几何表达（+ 远端高于连接端；- 远端低于连接端）
const baseLay = { spans_mm: [18000, 22000], deck_width_mm: 12000, lane_count: 4, approach_length_mm: 6000 };
const flatRoads = l.approach_roads;
add('layout 0% flat keeps legacy road fields only', flatRoads.every(a => !('far_top_level_mm' in a) && !('top_surface_ends_mm' in a) && a.top_level_mm === 0), JSON.stringify(flatRoads.map(a => Object.keys(a))));
const layUp = Layout.createLayout(Object.assign({}, baseLay, { approach_grade_pct: 2 }));
const layDown = Layout.createLayout(Object.assign({}, baseLay, { approach_grade_pct: -2 }));
const layLR = Layout.createLayout(Object.assign({}, baseLay, { approach_grade_left_pct: 2, approach_grade_right_pct: -2 }));
const lay4 = Layout.createLayout(Object.assign({}, baseLay, { approach_grade_pct: 4 }));
const layL = layUp.approach_roads[0], layR = layUp.approach_roads[1];
add('layout +2% far end raised 120mm and connected at deck level', Math.abs(layL.far_top_level_mm - 120) < 1e-6 && Math.abs(layR.far_top_level_mm - 120) < 1e-6 && layL.connection_top_level_mm === 0 && layR.connection_top_level_mm === 0 && Layout.validateLayout(layUp).ok, `${layL.far_top_level_mm}/${layR.far_top_level_mm}`);
add('layout +2% top surface ends follow left/right sign direction', layL.top_surface_ends_mm[0].z === 120 && layL.top_surface_ends_mm[1].z === 0 && layR.top_surface_ends_mm[0].z === 0 && layR.top_surface_ends_mm[1].z === 120, JSON.stringify([layL.top_surface_ends_mm, layR.top_surface_ends_mm]));
add('layout -2% far end lowered 120mm both sides', layDown.approach_roads.every(a => Math.abs(a.far_top_level_mm + 120) < 1e-6 && a.top_surface_ends_mm.some(p => p.z === -120)) && Layout.validateLayout(layDown).ok, JSON.stringify(layDown.approach_roads.map(a => a.far_top_level_mm)));
add('layout independent left +2% / right -2% supported', layLR.approach_roads[0].grade_pct === 2 && layLR.approach_roads[1].grade_pct === -2 && Math.abs(layLR.approach_roads[0].far_top_level_mm - 120) < 1e-6 && Math.abs(layLR.approach_roads[1].far_top_level_mm + 120) < 1e-6 && Layout.validateLayout(layLR).ok, JSON.stringify(layLR.approach_roads.map(a => [a.grade_pct, a.far_top_level_mm])));
add('layout 4% boundary accepted', Math.abs(lay4.approach_roads[0].far_top_level_mm - 240) < 1e-6 && Layout.validateLayout(lay4).ok, String(lay4.approach_roads[0].far_top_level_mm));
let badUp = false; try { Layout.createLayout(Object.assign({}, baseLay, { approach_grade_pct: 4.01 })); } catch { badUp = true; }
let badDown = false; try { Layout.createLayout(Object.assign({}, baseLay, { approach_grade_left_pct: -4.01 })); } catch { badDown = true; }
add('layout rejects grade above 4% limit', badUp && badDown, `${badUp}/${badDown}`);
const badGradeLayout = JSON.parse(JSON.stringify(layUp)); badGradeLayout.approach_grade_left_pct = 5;
add('validateLayout rejects oversize configured grade', !Layout.validateLayout(badGradeLayout).ok && Layout.validateLayout(badGradeLayout).errors.some(e => e.includes('超过教学限值')), JSON.stringify(Layout.validateLayout(badGradeLayout).errors));
const badFar = JSON.parse(JSON.stringify(layUp)); badFar.approach_roads[0].far_top_level_mm += 60;
add('validateLayout detects wrong far endpoint elevation', !Layout.validateLayout(badFar).ok && Layout.validateLayout(badFar).errors.some(e => e.includes('高程差') || e.includes('坡度')), JSON.stringify(Layout.validateLayout(badFar).errors));
const badConn = JSON.parse(JSON.stringify(layUp)); badConn.approach_roads[1].connection_top_level_mm = 150;
add('validateLayout detects connection discontinuity', !Layout.validateLayout(badConn).ok && Layout.validateLayout(badConn).errors.some(e => e.includes('不连续')), JSON.stringify(Layout.validateLayout(badConn).errors));
const badEnds = JSON.parse(JSON.stringify(layDown)); badEnds.approach_roads[0].top_surface_ends_mm[0].z = 0;
add('validateLayout detects top surface endpoint geometry mismatch', !Layout.validateLayout(badEnds).ok && Layout.validateLayout(badEnds).errors.some(e => e.includes('顶面')), JSON.stringify(Layout.validateLayout(badEnds).errors));
const mSlope = M.build('S', 'standard', { approach_grade_pct: 2 });
const lSlope = M.build('S', 'standard', { approach_grade_left_pct: 2, approach_grade_right_pct: -2 });
const rSlope = C.run(mSlope), rLR = C.run(lSlope);
add('sloped approach model generates ramp_slab geometry and passes checks', mSlope.components.filter(c => c.type === 'approach_road').every(c => c.geometry_kind === 'ramp_slab' && Math.abs(c.rotation_rad[1]) > 1e-6) && rSlope.ok && rLR.ok, `${rSlope.passed}/${rSlope.applicable} ${rLR.passed}/${rLR.applicable}`);
add('explicit 0% grade preserves standard S hash', M.build('S', 'standard', { approach_grade_pct: 0 }).hash === M.build('S', 'standard').hash, M.build('S', 'standard').hash);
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
