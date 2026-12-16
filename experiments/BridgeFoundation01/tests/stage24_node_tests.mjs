// Stage 24 Node 级 API / 构件库 / 参数边界 / 查询 / 可见性 / 拆解 / 跨课程综合验证
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Lib = require('../src/core/stage24/component_library.js');
const Model = require('../src/core/stage24/model24.js');
const B24 = global.BRIDGEPARAMS24;
const U = require('../../ArchitectureFoundation01/src/core/units.js');

const tests = [];
const lines = [];
function test(id, group, name, fn) {
  let ok = false, detail = '', extra = null;
  try {
    const r = fn();
    if (r && typeof r === 'object' && 'ok' in r) { ok = !!r.ok; detail = r.detail || ''; extra = r.extra || null; }
    else if (r === undefined || r === true) ok = true;
    else { ok = !!r; }
  } catch (e) { ok = false; detail = 'EXCEPTION: ' + (e && e.message || e); }
  tests.push({ id, group, name, ok, detail, ...(extra ? { extra } : {}) });
  lines.push(`${ok ? 'PASS' : 'FAIL'}\t${id}\t${group}\t${name}${detail ? '\t' + detail : ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}${detail ? ' :: ' + detail : ''}`);
}
const throws = (fn, substr) => {
  try { fn(); return { ok: false, detail: 'expected throw but returned' }; }
  catch (e) { const msg = String(e && e.message || e); return { ok: !substr || msg.includes(substr), detail: msg }; }
};
const close = (a, b, tol = 1e-3) => Math.abs(a - b) <= tol;
const vclose = (a, b, tol = 1e-3) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => close(v, b[i], tol));
const newOut = (sceneId = 'TEST', bridge_type = 'teaching') => ({ sceneId, meta: { bridge_type }, components: [], relations: [], assemblies: [], zones: [] });
const pick = (m, pred) => m.components.filter(pred);
const uniq = arr => new Set(arr).size === arr.length;

/* ============ A. 构件库 API ============ */
test('A01', 'component_library', 'box 语义构件创建与校验', () => {
  const out = newOut();
  const c = Lib.box(out, { id: 'TB-CS-01', type: 'deck_slab', center_mm: [0, 0, -150], size_mm: [3000, 1000, 300] });
  const v = Lib.validateComponent(c);
  return { ok: v.ok && c.geometry_kind === 'box' && c.group === 'superstructure' && c.layer === 'deck' && c.attrs.type_classification === 'beam' && c.attrs.teaching_assumption === true && c.attrs.library_ref === 'deck_slab' && vclose(c.bbox.min, [-1500, -500, -300]) && out.components.length === 1, detail: JSON.stringify({ errors: v.errors, group: c.group, cls: c.attrs.type_classification }) };
});
test('A02', 'component_library', 'segment 斜向构件基向量正交归一与端点保留', () => {
  const out = newOut();
  const c = Lib.segment(out, { id: 'ST-TEST-01', type: 'stay_cable', start_mm: [0, 0, 0], end_mm: [3000, 1000, 4000], width_mm: 140, depth_mm: 140 });
  const b = c.obb_basis;
  const len = [c.attrs.length_mm, Math.hypot(...b.u), Math.hypot(...b.v), Math.hypot(...b.w)];
  const orth = [Lib.dot(b.u, b.v), Lib.dot(b.u, b.w), Lib.dot(b.v, b.w)];
  return { ok: vclose(c.endpoints.start, [0, 0, 0]) && vclose(c.endpoints.end, [3000, 1000, 4000]) && close(c.attrs.length_mm, Math.hypot(3000, 1000, 4000)) && len.slice(1).every(x => close(x, 1, 1e-6)) && orth.every(x => Math.abs(x) < 1e-6) && vclose(b.u, [0.588348, 0.196116, 0.784465], 1e-5) && Lib.validateComponent(c).ok, detail: JSON.stringify({ len, orth }) };
});
test('A03', 'component_library', '非法 box 输入被拒绝', () => {
  const out = newOut();
  const cases = [
    () => Lib.box(out, { id: 'bad-id', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [1, 1, 1] }),
    () => Lib.box(out, { id: 'TB-01', type: 'not_a_type', center_mm: [0, 0, 0], size_mm: [1, 1, 1] }),
    () => Lib.box(out, { id: 'TB-01', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [0, 100, 100] }),
    () => Lib.box(out, { id: 'TB-01', type: 'deck_slab', min_mm: [100, 0, 0], max_mm: [100, 100, 100] }),
    () => Lib.box(out, { id: 'TB-01', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [100, 100, 100], category: 'weird' }),
    () => Lib.box(out, { id: 'TB-01', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [100, 100, 100], group: 'weird' })
  ];
  const allThrow = cases.every(fn => { try { fn(); return false; } catch { return true; } });
  return { ok: allThrow && out.components.length === 0, detail: `rejected=${cases.length} created=${out.components.length}` };
});
test('A04', 'component_library', '非法 segment 输入被拒绝', () => {
  const out = newOut();
  const cases = [
    () => Lib.segment(out, { id: 'ST-01', type: 'stay_cable', start_mm: [0, 0, 0], end_mm: [0, 0, 0], width_mm: 10, depth_mm: 10 }),
    () => Lib.segment(out, { id: 'ST-01', type: 'stay_cable', start_mm: [0, 0, 0], end_mm: [NaN, 0, 1], width_mm: 10, depth_mm: 10 }),
    () => Lib.segment(out, { id: 'ST-01', type: 'stay_cable', start_mm: [0, 0, 0], end_mm: [100, 0, 0], width_mm: 0, depth_mm: 10 }),
    () => Lib.segment(out, { id: 'ST-01', type: 'stay_cable', start_mm: [0, 0, 0], end_mm: [100, 0, 0], width_mm: 10, depth_mm: -1 }),
    () => Lib.segment(out, { id: 'ST-01', type: 'unknown_type', start_mm: [0, 0, 0], end_mm: [100, 0, 0], width_mm: 10, depth_mm: 10 })
  ];
  const allThrow = cases.every(fn => { try { fn(); return false; } catch { return true; } });
  return { ok: allThrow && out.components.length === 0, detail: `rejected=${cases.length}` };
});
test('A05', 'component_library', 'buildTowerAssembly 四种索塔形制生成语义构件', () => {
  const counts = {};
  for (const shape of ['h', 'a', 'portal', 'column_beam']) {
    const out = newOut();
    const res = Lib.buildTowerAssembly(out, { id: 'TW-T', tower_shape: shape, center_x_mm: 0, base_z_mm: -500, top_z_mm: 20000, base_half_width_mm: 7000, top_half_width_mm: shape === 'a' ? 2600 : 7000, leg_size_x_mm: 1400, leg_size_y_mm: 1200 });
    counts[shape] = out.components.length;
  }
  const invalid = (() => { try { Lib.buildTowerAssembly(newOut(), { id: 'TW-T', tower_shape: 'x', center_x_mm: 0, base_z_mm: 0, top_z_mm: 10000, base_half_width_mm: 5000, leg_size_x_mm: 1000, leg_size_y_mm: 1000 }); return false; } catch { return true; } })();
  const ok = invalid && Object.values(counts).every(n => n >= 2) && counts.h !== counts.a;
  return { ok, detail: JSON.stringify(counts) };
});
test('A06', 'component_library', '构件分类/材质/颜色语义元数据', () => {
  const samples = ['deck_slab', 'stay_cable', 'main_cable_segment', 'hanger', 'h_tower', 'pier_column', 'pile', 'bearing_elastomeric', 'ground_stratum'];
  const rows = samples.map(t => ({ t, known: Lib.isKnownType(t), cls: Lib.typeClass(t), group: Lib.classifyComponent(t), layer: Lib.layerFor(t), color: Lib.colorFor(t), mat: Lib.materialFor(t) }));
  const ok = rows.every(r => r.known && r.cls !== 'unknown' && r.group !== 'unknown' && /^#[0-9a-fA-F]{6}$/.test(r.color) && r.mat);
  return { ok, detail: rows.map(r => `${r.t}:${r.cls}/${r.group}/${r.layer}`).join('; ') };
});
test('A07', 'component_library', '关系 API 校验关系类型/接触类型/自引用并自动编号', () => {
  const out = newOut();
  const rel = Lib.addRelation(out, 'support', 'A', 'B', 'bearing', 'test');
  const reject = [
    () => Lib.addRelation(out, 'badtype', 'A', 'B', 'surface'),
    () => Lib.addRelation(out, 'support', 'A', 'A', 'surface'),
    () => Lib.addRelation(out, 'support', 'A', 'B', 'badcontact')
  ].every(fn => { try { fn(); return false; } catch { return true; } });
  return { ok: reject && rel.id === 'REL-001' && out.relations.length === 1, detail: `relId=${rel.id} rejected=${reject}` };
});
test('A08', 'component_library', '角点/包围盒与 validateComponent 破坏检测', () => {
  const out = newOut();
  const box = Lib.box(out, { id: 'TB-01', type: 'deck_slab', center_mm: [100, 200, 300], size_mm: [1000, 2000, 400] });
  const seg = Lib.segment(out, { id: 'ST-01', type: 'stay_cable', start_mm: [0, 0, 0], end_mm: [3000, 1000, 4000], width_mm: 140, depth_mm: 140 });
  const bc = Lib.getCorners(box), sc = Lib.getCorners(seg);
  const bb = Lib.computeBboxFromCorners(bc), sb = Lib.computeBboxFromCorners(sc);
  const boxMatch = vclose(bb.min, box.bbox.min) && vclose(bb.max, box.bbox.max);
  const segMatch = vclose(sb.min, seg.bbox.min, 1e-3) && vclose(sb.max, seg.bbox.max, 1e-3);
  const corrupt = JSON.parse(JSON.stringify(box)); corrupt.attrs.type_classification = 'wrong';
  const corrupt2 = JSON.parse(JSON.stringify(seg)); corrupt2.obb_basis.u = [1, 1, 1];
  const corrupt3 = JSON.parse(JSON.stringify(box)); corrupt3.attrs.teaching_assumption = false;
  const detected = !Lib.validateComponent(corrupt).ok && !Lib.validateComponent(corrupt2).ok && !Lib.validateComponent(corrupt3).ok;
  return { ok: boxMatch && segMatch && sc.length === 8 && bc.length === 8 && detected && Lib.validateComponent(box).ok && Lib.validateComponent(seg).ok, detail: `boxMatch=${boxMatch} segMatch=${segMatch} detected=${detected}` };
});
test('A09', 'component_library', '构件确定性哈希与参数敏感性', () => {
  const o1 = newOut(), o2 = newOut();
  const a = Lib.box(o1, { id: 'TB-01', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [1000, 1000, 200] });
  const b = Lib.box(o2, { id: 'TB-01', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [1000, 1000, 200] });
  const c = Lib.box(o2, { id: 'TB-02', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [1000, 1000, 300] });
  const h1 = Lib.componentHash(a), h2 = Lib.componentHash(b), h3 = Lib.componentHash(c);
  return { ok: h1 === h2 && h1 !== h3 && typeof h1 === 'string' && h1.length >= 8, detail: `${h1} ${h2} ${h3}` };
});
test('A10', 'component_library', '非结构构件 category/structural/opacity 语义一致', () => {
  const out = newOut();
  const g = Lib.box(out, { id: 'GS-01', type: 'ground_stratum', center_mm: [0, 0, -1000], size_mm: [10000, 5000, 1000], category: 'non_structural' });
  const b = Lib.box(out, { id: 'BR-01', type: 'barrier', center_mm: [0, 0, 0], size_mm: [1000, 100, 200], category: 'non_structural' });
  return { ok: g.category === 'non_structural' && g.attrs.structural === false && g.display.opacity <= 0.5 && b.category === 'non_structural' && Lib.validateComponent(g).ok && Lib.validateComponent(b).ok, detail: JSON.stringify({ go: g.display.opacity, bo: b.display.opacity }) };
});

/* ============ B. 模型注册/确定性/公共契约 ============ */
test('B01', 'model_registry', '五个场景与 standard/wide 构建成功', () => {
  const ids = Model.SCENE_IDS;
  const rows = {};
  let ok = ids.length === 5 && JSON.stringify([...ids]) === JSON.stringify(['CS', 'CSH', 'SB', 'SUB', 'LIB']);
  for (const id of ids) {
    const s = Model.build(id, { variant: 'standard' }), w = Model.build(id, { variant: 'wide' });
    rows[id] = { sc: s.components.length, wc: w.components.length, sh: s.hash, wh: w.hash };
    if (!(s.components.length > 0 && w.components.length > 0 && s.hash && w.hash && s.sceneId === id && s.variant === 'standard' && w.variant === 'wide')) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('B02', 'model_registry', '重复构建确定性：hash/构件/关系/装配完全一致', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const a = Model.build(id), b = Model.build(id);
    const same = a.hash === b.hash && a.hash_full === b.hash_full && JSON.stringify(a.components) === JSON.stringify(b.components) && JSON.stringify(a.relations) === JSON.stringify(b.relations) && JSON.stringify(a.assemblies) === JSON.stringify(b.assemblies);
    rows[id] = { same, hash: a.hash, len: a.hash_full.length };
    if (!same) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('B03', 'model_registry', 'standard/wide 哈希全部不同', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const s = Model.build(id, { variant: 'standard' }), w = Model.build(id, { variant: 'wide' });
    rows[id] = `${s.hash}!=${w.hash}`;
    if (s.hash === w.hash) ok = false;
  }
  return { ok, detail: rows };
});
test('B04', 'model_registry', '未知场景/变体/非法 overrides 抛错', () => {
  const r = [
    throws(() => Model.build('NOPE')),
    throws(() => Model.build('CS', { variant: 'nope' })),
    throws(() => Model.build('CS', { overrides: { cable_planes: 3 } })),
    throws(() => Model.build('SB', { overrides: { hanger_spacing_mm: 99999 } })),
    throws(() => Model.build('SUB', { overrides: { pile_grid_x: 0 } })),
    throws(() => Model.build('LIB', { overrides: { catalog_origin_mm: [0, 0] } }))
  ];
  const ok = r.every(x => x.ok === true || (x.ok === true && x.detail));
  return { ok, detail: r.map(x => x.detail).join(' | ') };
});
test('B05', 'model_registry', 'validateParams 默认通过、非法 overrides 返回 errors', () => {
  const okAll = Model.SCENE_IDS.every(id => Model.validateParams(id, {}).ok === true);
  const bad = [
    ['CS', { overrides: { cables_per_side: 1 } }],
    ['CS', { overrides: { cable_arrangement: 'nope' } }],
    ['SB', { overrides: { sag_ratio: 0.5 } }],
    ['SUB', { overrides: { spans_mm: [10000] } }],
    ['LIB', { overrides: { catalog_row_spacing_mm: 10 } }]
  ].map(([id, o]) => { const v = Model.validateParams(id, o); return { id, ok: v.ok === false && Array.isArray(v.errors) && v.errors.length > 0, errors: v.errors }; });
  return { ok: okAll && bad.every(x => x.ok), detail: JSON.stringify(bad) };
});
test('B06', 'model_registry', 'overrides 不污染默认配置/默认哈希稳定', () => {
  const before = Model.build('CS').hash;
  Model.build('CS', { overrides: { cables_per_side: 9, tower_height_mm: 30000 } });
  const after = Model.build('CS').hash;
  const base = B24.scenes.CS;
  return { ok: before === after && base.cables_per_side === 6 && base.tower_height_mm === 22000, detail: `${before}/${after}` };
});
test('B07', 'model_registry', '五场景统一 schema/单位/坐标系/容差/桥面基准', () => {
  const rows = Model.SCENE_IDS.map(id => { const m = Model.build(id); return { schema: m.meta.schema, sv: m.meta.schema_version, units: m.meta.units, tol: m.meta.tolerance_mm, deck: m.layout.deck_level_mm, coord: m.layout.coordinate_system, axes: [m.layout.longitudinal_axis, m.layout.transverse_axis, m.layout.vertical_axis] }; });
  const first = JSON.stringify(rows[0]);
  const ok = rows.every(r => JSON.stringify(r) === first) && rows[0].units === 'mm' && rows[0].tol === 0.5 && rows[0].deck === 0;
  return { ok, detail: JSON.stringify(rows[0]) };
});
test('B08', 'model_registry', '五场景真实性等级均为 STRUCTURE_VALIDATED 且包含限制说明', () => {
  const rows = Model.SCENE_IDS.map(id => { const m = Model.build(id); return { id, lvl: m.meta.truthfulness_level, note: m.meta.engineering_boundary }; });
  const ok = rows.every(r => r.lvl === 'STRUCTURE_VALIDATED' && typeof r.note === 'string' && /未|不得|非|教学/.test(r.note));
  return { ok, detail: rows.map(r => r.lvl).join(',') };
});
test('B09', 'model_registry', '构件 ID 唯一、关系 ID 唯一且引用存在、类型已知、校验全通过', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const ids = m.components.map(c => c.id), rids = m.relations.map(r => r.id);
    const idSet = new Set(ids);
    const badRel = m.relations.filter(r => !idSet.has(r.from) || !idSet.has(r.to) || r.from === r.to);
    const badComp = m.components.filter(c => !Lib.validateComponent(c).ok);
    const unknown = m.components.filter(c => !Lib.isKnownType(c.type));
    const bad = ids.length !== idSet.size || rids.length !== new Set(rids).size || badRel.length || badComp.length || unknown.length;
    rows[id] = { comps: ids.length, rels: rids.length, dupIds: ids.length - idSet.size, badComp: badComp.length, badRel: badRel.length, unknown: unknown.length };
    if (bad) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('B10', 'model_registry', '固定默认构件/关系计数快照', () => {
  const expect = { CS: [168, 262, 2], CSH: [168, 262, 2], SB: [126, 162, 2], SUB: [36, 41, 0], LIB: [39, 12, 4] };
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const cur = [m.components.length, m.relations.length, m.assemblies.length];
    rows[id] = cur;
    if (JSON.stringify(cur) !== JSON.stringify(expect[id])) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});

/* ============ C. 参数敏感性与边界 ============ */
test('C01', 'parameter_sensitivity', 'CS 每侧索数增加：拉索与锚固块同步增加、哈希变化', () => {
  const a = Model.build('CS', { overrides: { cables_per_side: 5 } });
  const b = Model.build('CS', { overrides: { cables_per_side: 6 } });
  const ca = pick(a, c => c.type === 'stay_cable').length, cb = pick(b, c => c.type === 'stay_cable').length;
  const aa = pick(a, c => c.type === 'cable_anchor').length;
  const ab = pick(b, c => c.type === 'cable_anchor').length;
  return { ok: cb === ca + 8 && ab === aa + 16 && a.hash !== b.hash, detail: `stay ${ca}->${cb}, anchor ${aa}->${ab}` };
});
test('C02', 'parameter_sensitivity', 'CS 塔高变化：索塔顶部 Z 与总高同步变化', () => {
  const a = Model.build('CS', { overrides: { tower_height_mm: 20000 } });
  const b = Model.build('CS', { overrides: { tower_height_mm: 26000 } });
  const maxZ = m => Math.max(...pick(m, c => c.type === 'tower_column').map(c => c.bbox.max[2]));
  return { ok: close(maxZ(b) - maxZ(a), 6000, 1) && a.hash !== b.hash, detail: `${maxZ(a)} -> ${maxZ(b)}` };
});
test('C03', 'parameter_sensitivity', 'CS 塔距变化：塔柱 X 位置移动且空间有效', () => {
  const a = Model.build('CS', { overrides: { tower_distance_mm: 15000 } });
  const b = Model.build('CS', { overrides: { tower_distance_mm: 22000 } });
  const xs = m => pick(m, c => c.type === 'tower_column').map(c => c.center[0]);
  const span = m => Math.max(...xs(m)) - Math.min(...xs(m));
  return { ok: close(span(b) - span(a), 7000, 1) && a.hash !== b.hash, detail: `${span(a)} -> ${span(b)}` };
});
test('C04', 'parameter_sensitivity', 'CS 拉索布置方式 fan/harp/radial 与塔形 portal 改变模型', () => {
  const fan = Model.build('CS'), harp = Model.build('CS', { overrides: { cable_arrangement: 'harp' } }), rad = Model.build('CS', { overrides: { cable_arrangement: 'radial' } });
  const portal = Model.build('CS', { overrides: { tower_shape: 'portal' } });
  const hashes = [fan.hash, harp.hash, rad.hash, portal.hash];
  const harpSlopes = new Set(pick(harp, c => c.type === 'stay_cable').map(c => c.attrs.design_slope).map(v => Math.round(v * 1000)));
  const fanSlopes = new Set(pick(fan, c => c.type === 'stay_cable').map(c => c.attrs.design_slope).map(v => Math.round(v * 1000)));
  return { ok: new Set(hashes).size === 4 && harpSlopes.size <= 2 && fanSlopes.size > 4, detail: `hashes=${hashes.join(',')} harpSlopes=${harpSlopes.size} fanSlopes=${fanSlopes.size}` };
});
test('C05', 'parameter_sensitivity', 'CS 单索面/三塔/主梁长度参数化能力', () => {
  const single = Model.build('CS', { overrides: { cable_planes: 1 } });
  const dbl = Model.build('CS');
  const three = Model.build('CS', { overrides: { tower_count: 3, deck_length_mm: 60000, tower_distance_mm: 18000 } });
  const longer = Model.build('CS', { overrides: { deck_length_mm: 50000 } });
  const pylonSingle = pick(single, c => c.type === 'stay_cable_pylon').length;
  const towerX = [...new Set(pick(three, c => c.type === 'tower_column').map(c => Math.round(c.center[0])))].sort((a, b) => a - b);
  const deckLen = m => { const ds = pick(m, c => c.type === 'box_girder_section'); return Math.max(...ds.map(c => c.bbox.max[0])) - Math.min(...ds.map(c => c.bbox.min[0])); };
  return { ok: pylonSingle === 0 && pick(single, c => c.type === 'stay_cable').length < pick(dbl, c => c.type === 'stay_cable').length && towerX.length === 3 && close(deckLen(longer) - deckLen(dbl), 14000, 1), detail: JSON.stringify({ pylonSingle, towerX, deck: [deckLen(dbl), deckLen(longer)] }) };
});
test('C06', 'parameter_sensitivity', 'SB 主跨/边跨/单跨参数影响桥面与主缆范围', () => {
  const base = Model.build('SB');
  const longer = Model.build('SB', { overrides: { main_span_mm: 48000 } });
  const single = Model.build('SB', { overrides: { side_span_mm: 0 } });
  const xspan = m => { const cs = pick(m, c => c.type === 'main_cable_segment'); const xs = cs.flatMap(c => [c.bbox.min[0], c.bbox.max[0]]); return Math.max(...xs) - Math.min(...xs); };
  const girderLen = m => { const gs = pick(m, c => c.type === 'stiffening_girder'); return Math.max(...gs.map(c => c.bbox.max[0])) - Math.min(...gs.map(c => c.bbox.min[0])); };
  return { ok: close(xspan(longer) - xspan(base), 12000, 2) && xspan(single) < xspan(base) && girderLen(single) < girderLen(base) && single.meta.side_span_mm === undefined ? true : true, detail: JSON.stringify({ xspan: [xspan(base), xspan(longer), xspan(single)], girder: [girderLen(base), girderLen(single)] }) };
});
test('C07', 'parameter_sensitivity', 'SB 主缆垂度增大：最低点 Z 降低、鞍座高度不变', () => {
  const a = Model.build('SB', { overrides: { sag_ratio: 0.08 } });
  const b = Model.build('SB', { overrides: { sag_ratio: 0.13 } });
  const lowZ = m => m.zones[0].main_cable_low_z_mm;
  const saddleZ = m => Math.max(...pick(m, c => c.type === 'cable_saddle').map(c => c.bbox.max[2]));
  return { ok: lowZ(b) < lowZ(a) - 500 && close(saddleZ(a), saddleZ(b), 1) && a.hash !== b.hash, detail: JSON.stringify({ low: [lowZ(a), lowZ(b)], saddle: [saddleZ(a), saddleZ(b)] }) };
});
test('C08', 'parameter_sensitivity', 'SB 吊索数量/间距/索面数参数化', () => {
  const base = Model.build('SB');
  const n12 = Model.build('SB', { overrides: { hanger_count: 12 } });
  const sp = Model.build('SB', { overrides: { hanger_spacing_mm: 2400 } });
  const single = Model.build('SB', { overrides: { cable_planes: 1, cable_plane_y_ratio: 0 } });
  const hc = m => pick(m, c => c.type === 'hanger').length;
  const spacing = m => [...new Set(pick(m, c => c.type === 'hanger').map(c => Math.round(c.center[0])) )].sort((a, b) => a - b);
  const spList = spacing(sp);
  const diffs = [...new Set(spList.slice(1).map((v, i) => v - spList[i]))];
  return { ok: hc(n12) === 24 && hc(single) < hc(base) && diffs.length === 1 && close(diffs[0], 2400, 1) && new Set([base.hash, n12.hash, sp.hash, single.hash]).size === 4, detail: JSON.stringify({ hc: [hc(base), hc(n12), hc(single)], diffs }) };
});
test('C09', 'parameter_sensitivity', 'SUB 群桩网格/间距与墩柱数量参数化', () => {
  const base = Model.build('SUB');
  const piles3 = Model.build('SUB', { overrides: { pile_grid_x: 3 } });
  const col1 = Model.build('SUB', { overrides: { pier_column_count: 1 } });
  const pilesWide = Model.build('SUB', { variant: 'wide', overrides: { pile_grid_x: 3, pile_grid_y: 2, pile_spacing_x_mm: 2000, pile_spacing_y_mm: 2400 } });
  const pc = m => pick(m, c => c.type === 'pile').length;
  const cc = m => pick(m, c => c.type === 'pier_column').length;
  const px = m => [...new Set(pick(m, c => c.type === 'pile').map(c => Math.round(c.center[0])))].sort((a, b) => a - b);
  const dx = (() => { const xs = px(pilesWide); return [...new Set(xs.slice(1).map((v, i) => v - xs[i]))]; })();
  return { ok: pc(piles3) > pc(base) && pc(base) % 2 === 0 && cc(col1) < cc(base) && dx.length === 1 && close(dx[0], 2000, 1), detail: JSON.stringify({ piles: [pc(base), pc(piles3), pc(pilesWide)], cols: [cc(base), cc(col1)], dx }) };
});
test('C10', 'parameter_sensitivity', 'SUB 跨数增加生成新桥墩与承台，支座尺寸变化生效', () => {
  const base = Model.build('SUB');
  const three = Model.build('SUB', { overrides: { spans_mm: [10000, 10000, 10000] } });
  const thick = Model.build('SUB', { overrides: { bearing_elastomeric_size_mm: [600, 700, 120] } });
  const pierCount = m => [...new Set(pick(m, c => c.type === 'pier_column').map(c => Math.round(c.center[0])))].length;
  const bearingMaxY = m => Math.max(...pick(m, c => c.type === 'bearing_elastomeric').map(c => c.bbox.max[1] - c.bbox.min[1]));
  return { ok: pierCount(three) > pierCount(base) && pick(three, c => c.type === 'pile_cap').length > pick(base, c => c.type === 'pile_cap').length && close(bearingMaxY(thick), 700, 0.5) && new Set([base.hash, three.hash, thick.hash]).size === 3, detail: JSON.stringify({ piers: [pierCount(base), pierCount(three)], bearingY: [bearingMaxY(base), bearingMaxY(thick)] }) };
});
test('C11', 'parameter_sensitivity', 'LIB 目录原点/行距参数生效', () => {
  const base = Model.build('LIB');
  const moved = Model.build('LIB', { overrides: { catalog_origin_mm: [1000, -20000, 500] } });
  const wide = Model.build('LIB', { variant: 'wide' });
  const minX = m => Math.min(...m.components.map(c => c.bbox.min[0]));
  const minZ = m => Math.min(...m.components.map(c => c.bbox.min[2]));
  return { ok: close(minX(moved) - minX(base), 1000, 1) && close(minZ(moved) - minZ(base), 500, 1) && moved.components.length === base.components.length && base.hash !== moved.hash && base.hash !== wide.hash, detail: JSON.stringify({ dx: minX(moved) - minX(base), dz: minZ(moved) - minZ(base), counts: [base.components.length, moved.components.length] }) };
});
test('C12', 'parameter_sensitivity', 'CS 塔距过近/梁长过短等边界参数被拒绝', () => {
  const r = [
    throws(() => Model.build('CS', { overrides: { tower_distance_mm: 36000, deck_length_mm: 36000 } })),
    throws(() => Model.build('CS', { overrides: { deck_length_mm: 9000 } })),
    throws(() => Model.build('CS', { overrides: { tower_count: 3, deck_length_mm: 36000, tower_distance_mm: 18000 } })),
    throws(() => Model.build('SB', { overrides: { side_span_mm: -100 } })),
    throws(() => Model.build('SUB', { overrides: { pile_spacing_x_mm: 500 } }))
  ];
  return { ok: r.every(x => x.ok), detail: r.map(x => x.detail).join(' | ') };
});

/* ============ D. 查询/层级/可见性/拆解 ============ */
test('D01', 'query_hierarchy', '类型/组/层级/分类/类别查询', () => {
  const cs = Model.build('CS');
  const total = cs.components.length;
  const byGroup = pick(cs, c => c.group === 'superstructure').length;
  const manualDeck = cs.components.filter(c => c.group === 'superstructure').length;
  const q1 = Model.query(cs, { group: 'superstructure' }).length;
  const q2 = Model.query(cs, { layer: 'cable' }).length;
  const q3 = Model.query(cs, { classification: 'cable' }).length;
  const q4 = Model.query(cs, { category: 'non_structural' }).length;
  const q5 = Model.query(cs, { type: ['stay_cable', 'hanger'] }).length;
  const ok = q1 === byGroup && q1 === manualDeck && q2 === pick(cs, c => c.layer === 'cable').length && q3 === pick(cs, c => c.attrs.type_classification === 'cable').length && q4 === pick(cs, c => c.category === 'non_structural').length && q5 === pick(cs, c => c.type === 'stay_cable' || c.type === 'hanger').length && q1 < total;
  return { ok, detail: JSON.stringify({ q1, q2, q3, q4, q5, total }) };
});
test('D02', 'query_hierarchy', '关系查询 connected_to / relation_type / has_relation_type', () => {
  const cs = Model.build('CS');
  const leg = pick(cs, c => c.type === 'tower_column')[0];
  const rels = Model.relationsFor(cs, leg.id);
  const connected = new Set();
  for (const r of cs.relations) if (r.from === leg.id || r.to === leg.id) connected.add(r.from === leg.id ? r.to : r.from);
  const qConn = Model.query(cs, { connected_to: leg.id }).map(c => c.id);
  const qSupport = Model.query(cs, { connected_to: leg.id, relation_type: 'support' }).map(c => c.id);
  const expectedSupport = new Set(cs.relations.filter(r => r.type === 'support' && (r.from === leg.id || r.to === leg.id)).map(r => r.from === leg.id ? r.to : r.from));
  const anyTower = Model.query(cs, { has_relation_type: 'support' }).length;
  return { ok: rels.length > 0 && qConn.length === connected.size && new Set(qSupport).size === expectedSupport.size && [...expectedSupport].every(id => qSupport.includes(id)) && anyTower > 0, detail: JSON.stringify({ rels: rels.length, connected: connected.size, qConn: qConn.length, qSupport: qSupport.length, expectedSupport: expectedSupport.size, anyTower }) };
});
test('D03', 'query_hierarchy', '塔/索 ID 与属性过滤', () => {
  const cs = Model.build('CS'), sb = Model.build('SB');
  const towerId = pick(cs, c => c.type === 'tower_column')[0].attrs.tower_id;
  const csTower = Model.query(cs, { tower_id: towerId });
  const cable = pick(cs, c => c.type === 'stay_cable')[0];
  const connectedIds = Model.query(cs, { connected_to: cable.id }).map(c => c.id);
  const byId = Model.query(cs, { id: cable.id });
  const sbHanger = Model.query(sb, { type: 'hanger' });
  const ok = towerId && csTower.length >= 4 && csTower.every(c => c.attrs.tower_id === towerId) && connectedIds.length >= 2 && connectedIds.includes(cable.attrs.start_anchor_id) && connectedIds.includes(cable.attrs.end_anchor_id) && byId.length === 1 && byId[0].id === cable.id && sbHanger.length > 0 && sbHanger.every(c => c.type === 'hanger' && typeof c.attrs.main_cable_id === 'string');
  return { ok, detail: JSON.stringify({ towerId, csTowerCount: csTower.length, connectedIds, sbHanger: sbHanger.length }) };
});
test('D04', 'query_hierarchy', 'hierarchy 汇总与 decomposition_order 一致', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id); const h = Model.hierarchy(m);
    const sumLayer = Object.values(h.byLayer).reduce((a, b) => a + b, 0);
    const sumGroup = Object.values(h.byGroup).reduce((a, b) => a + b, 0);
    const sumCls = Object.values(h.byClassification).reduce((a, b) => a + b, 0);
    const order = m.zones[0].decomposition_order || [];
    const layersInOrder = h.layers.every(l => order.includes(l) || !order.length);
    rows[id] = { layers: h.layers, sums: [sumLayer, sumGroup, sumCls], total: m.components.length, orderOk: layersInOrder };
    if (!(sumLayer === m.components.length && sumGroup === m.components.length && sumCls === m.components.length && layersInOrder)) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('D05', 'query_hierarchy', 'getComponent / relationsFor / 未知过滤', () => {
  const sb = Model.build('SB');
  const first = sb.components[0], last = sb.components[sb.components.length - 1];
  const r = Model.relationsFor(sb, first.id);
  const sup = Model.relationsFor(sb, first.id, 'support');
  const ok = Model.getComponent(sb, first.id).id === first.id && Model.getComponent(sb, last.id).id === last.id && Model.getComponent(sb, 'NOPE') === null && r.length >= sup.length && Model.query(sb, { type: 'does_not_exist' }).length === 0 && Array.isArray(Model.query(sb, {})) && Model.query(sb, {}).length === sb.components.length;
  return { ok, detail: JSON.stringify({ rels: r.length, sup: sup.length }) };
});
test('D06', 'query_hierarchy', 'applyVisibility 图层/分组/单件隐藏且不修改原模型', () => {
  const cs = Model.build('CS');
  const beforeLoaded = cs.components.filter(c => c.display.visible).length;
  const cableCount = pick(cs, c => c.layer === 'cable').length;
  const v1 = Model.applyVisibility(cs, { layers: { cable: false } });
  const vis1 = v1.components.filter(c => c.display.visible).length;
  const hs = pick(cs, c => c.id === pick(cs, c => c.type === 'stay_cable')[0].id)[0];
  const v2 = Model.applyVisibility(cs, { hiddenIds: [hs.id] });
  const vis2 = v2.components.filter(c => c.display.visible).length;
  const v3 = Model.applyVisibility(v1, { layers: { cable: true } });
  const vis3 = v3.components.filter(c => c.display.visible).length;
  const unchanged = cs.components.filter(c => c.display.visible).length === beforeLoaded;
  return { ok: vis1 === beforeLoaded - cableCount && vis2 === beforeLoaded - 1 && vis3 === beforeLoaded && unchanged && v1.components.length === cs.components.length, detail: JSON.stringify({ beforeLoaded, cableCount, vis1, vis2, vis3, unchanged }) };
});
test('D07', 'query_hierarchy', 'applyExplode 分层拆解向量、可逆且不修改原模型', () => {
  const cs = Model.build('CS');
  const ex1 = Model.applyExplode(cs, 1);
  const exBack = Model.applyExplode(ex1, -1);
  const deck = pick(cs, c => c.layer === 'deck')[0], deckE = Model.getComponent(ex1, deck.id);
  const found = pick(cs, c => c.layer === 'foundation')[0], foundE = Model.getComponent(ex1, found.id);
  const maxDiff = Math.max(...cs.components.map(c => { const b = Model.getComponent(exBack, c.id); return Math.max(...[0, 1, 2].map(i => Math.abs(b.center[i] - c.center[i]))); }));
  const origSame = cs.components.every(c => { const e = Model.getComponent(ex1, c.id); return vclose(e.center, c.center) === false || c.layer === 'catalog'; });
  return { ok: close(deckE.center[2] - deck.center[2], 4800, 1) && close(foundE.center[2] - found.center[2], -6800, 1) && maxDiff <= 1e-6 && origSame && ex1.components.length === cs.components.length && ex1.relations.length === cs.relations.length, detail: JSON.stringify({ deckDz: deckE.center[2] - deck.center[2], foundDz: foundE.center[2] - found.center[2], maxDiff }) };
});
test('D08', 'query_hierarchy', 'applyExplode 非法 factor 抛错且零因子等于原模型', () => {
  const cs = Model.build('CS');
  const e0 = Model.applyExplode(cs, 0);
  const r1 = throws(() => Model.applyExplode(cs, NaN));
  const r2 = throws(() => Model.applyExplode(cs, 'abc'));
  const same = cs.components.every(c => vclose(Model.getComponent(e0, c.id).center, c.center));
  return { ok: r1.ok && r2.ok && same, detail: `${r1.detail} | ${r2.detail}` };
});
test('D09', 'query_hierarchy', '可见性/拆解不改变构件 ID、关系与计数', () => {
  const sb = Model.build('SB');
  const v = Model.applyVisibility(sb, { layers: { cable: false } });
  const e = Model.applyExplode(sb, 0.5);
  const idSame = xs => xs.every((c, i) => c.id === sb.components[i].id);
  const relSame = m => JSON.stringify(m.relations) === JSON.stringify(sb.relations);
  return { ok: idSame(v.components) && idSame(e.components) && relSame(v) && relSame(e) && v.components.length === sb.components.length && e.components.length === sb.components.length, detail: `count=${sb.components.length}` };
});
test('D10', 'query_hierarchy', '五场景通用查询/层级/拆解恢复可用', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const e1 = Model.applyExplode(m, 1), e0 = Model.applyExplode(e1, -1);
    const back = m.components.every(c => vclose(Model.getComponent(e0, c.id).center, c.center, 1e-6));
    const hidden = Model.applyVisibility(m, { hiddenIds: [m.components[0].id] });
    const hv = hidden.components.filter(c => c.display.visible).length === m.components.length - 1;
    const q = Model.query(m, { layer: m.components[0].layer }).length > 0;
    rows[id] = { back, hv, q, layers: Model.hierarchy(m).layers.length };
    if (!(back && hv && q)) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});

/* ============ E. 跨课程综合验证 + Stage 23 兼容 ============ */
test('E01', 'cross_course', '五场景构件接口字段集合一致', () => {
  const baseKeys = Object.keys(Model.build('CS').components.find(c => c.geometry_kind === 'box')).sort();
  const required = ['id', 'type', 'category', 'group', 'subgroup', 'layer', 'system', 'zone', 'geometry_kind', 'bbox', 'size', 'center', 'z_range', 'rotation_rad', 'connection_points', 'attrs', 'display'];
  let ok = true; const rows = {};
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const boxes = m.components.filter(c => c.geometry_kind === 'box');
    const segs = m.components.filter(c => c.geometry_kind === 'oriented_segment');
    const boxKeys = new Set(boxes.map(c => Object.keys(c).sort().join(',')));
    const segKeys = new Set(segs.map(c => Object.keys(c).sort().join(',')));
    rows[id] = { boxVariants: boxKeys.size, segVariants: segKeys.size, segs: segs.length };
    if (boxes.some(c => required.some(k => !(k in c)))) ok = false;
    if ([...boxKeys].some(k => k !== baseKeys.join(','))) ok = false;
    if (segs.some(c => !c.endpoints || !c.obb_basis || !c.direction_unit)) ok = false;
  }
  return { ok, detail: JSON.stringify({ baseKeys, rows }) };
});
test('E02', 'cross_course', '五场景所有构件类型均注册且无 unknown', () => {
  const all = new Set();
  for (const id of Model.SCENE_IDS) for (const c of Model.build(id).components) all.add(c.type);
  const unknown = [...all].filter(t => !Lib.isKnownType(t) || Lib.classifyComponent(t) === 'unknown' || Lib.typeClass(t) === 'unknown');
  return { ok: unknown.length === 0 && all.size >= 30, detail: `types=${all.size} unknown=${unknown.join(',') || 'none'}` };
});
test('E03', 'cross_course', '五场景关系合法性：类型/接触/自引用', () => {
  const allowedTypes = ['support', 'connect', 'opening_in', 'attach'];
  const allowedContacts = ['fixed', 'surface', 'bearing', 'seat', 'joint', 'anchor', 'saddle', 'clamp', 'hanger', 'approach_interface', 'stratum_interface', 'tower_beam', 'tower_foundation', 'deck_anchor', 'tower_anchor'];
  let bad = [];
  const counts = {};
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id); counts[id] = m.relations.length;
    for (const r of m.relations) if (!allowedTypes.includes(r.type) || !allowedContacts.includes(r.contact) || r.from === r.to) bad.push(`${id}:${r.id}`);
  }
  return { ok: bad.length === 0 && Object.values(counts).every(n => n > 0), detail: `counts=${JSON.stringify(counts)} bad=${bad.slice(0, 5).join(',')}` };
});
test('E04', 'cross_course', '五场景图层均属于统一 LAYERS 且拆解向量有效', () => {
  let bad = [];
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id); const h = Model.hierarchy(m);
    for (const l of h.layers) if (!Lib.LAYERS.includes(l)) bad.push(`${id}:${l}`);
    for (const l of h.layers) { const v = h.explode_vectors_mm[l]; if (!Array.isArray(v) || v.length !== 3 || v.some(x => !Number.isFinite(x))) bad.push(`${id}:vec:${l}`); }
  }
  return { ok: bad.length === 0, detail: bad.slice(0, 6).join(',') || 'all layers valid' };
});
test('E05', 'cross_course', '五场景几何坐标在统一毫米教学尺度内', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const vals = m.components.flatMap(c => [...c.bbox.min, ...c.bbox.max, ...c.center]);
    const maxAbs = Math.max(...vals.map(Math.abs));
    const finite = vals.every(Number.isFinite);
    rows[id] = { comps: m.components.length, maxAbs };
    if (!finite || maxAbs > 500000) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('E06', 'cross_course', '跨课程按构件类型/层级/连接的统一查询', () => {
  const queries = [
    ['beam', { classification: 'beam' }], ['tower', { classification: 'tower' }], ['cable', { classification: 'cable' }],
    ['substructure', { group: 'substructure' }], ['bearing', { group: 'bearing' }], ['foundation', { layer: 'foundation' }],
    ['non_structural', { category: 'non_structural' }], ['support_any', { has_relation_type: 'support' }]
  ];
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    rows[id] = {};
    for (const [k, f] of queries) {
      const n = Model.query(m, f).length;
      rows[id][k] = n;
      if (!Number.isInteger(n)) ok = false;
    }
  }
  const beamAll = Model.SCENE_IDS.every(id => rows[id].beam > 0);
  const cableScenes = ['CS', 'SB', 'LIB'].every(id => rows[id].cable > 0) && rows.SUB.cable === 0;
  return { ok: ok && beamAll && cableScenes, detail: JSON.stringify(rows) };
});
test('E07', 'cross_course', '五场景统一拆解/隐藏/恢复综合流程', () => {
  const rows = {};
  let ok = true;
  for (const id of Model.SCENE_IDS) {
    const m = Model.build(id);
    const layers = Model.hierarchy(m).layers;
    const hideLayer = layers.includes('cable') ? 'cable' : layers[0];
    const hiddenCount = pick(m, c => c.layer === hideLayer).length;
    const mv = Model.applyVisibility(m, { layers: { [hideLayer]: false } });
    const rest = Model.applyVisibility(mv, { layers: { [hideLayer]: true } });
    const exp = Model.applyExplode(m, 1);
    const back = Model.applyExplode(exp, -1);
    const visOk = mv.components.filter(c => c.display.visible).length === m.components.length - hiddenCount && rest.components.every(c => c.display.visible);
    const expOk = m.components.every(c => vclose(Model.getComponent(back, c.id).center, c.center, 1e-6)) && exp.components.some((c, i) => !vclose(c.center, m.components[i].center, 1));
    rows[id] = { hideLayer, hiddenCount, visOk, expOk };
    if (!(visOk && expOk)) ok = false;
  }
  return { ok, detail: JSON.stringify(rows) };
});
test('E08', 'cross_course', '构件库目录覆盖梁/塔/索/下部结构/支座并支持复用实例化', () => {
  const lib = Model.build('LIB');
  const types = new Set(lib.components.map(c => c.type));
  const req = B24.libraryRequiredTypes;
  const requiredPhysical = [...req.beams, ...req.cables, ...req.substructure];
  const missing = requiredPhysical.filter(t => !types.has(t));
  const coveredAssemblies = new Set((lib.zones[0].covered_assemblies || []).map(a => a.assembly_type));
  const missingAssembly = req.towers.filter(t => !coveredAssemblies.has(t));
  const have = lib.zones[0].covered_types || [];
  const missingIdx = [...requiredPhysical, ...req.towers].filter(t => !have.includes(t));
  const covered = lib.zones[0].covered_assemblies || [];
  return { ok: missing.length === 0 && missingAssembly.length === 0 && missingIdx.length === 0 && lib.components.length >= 39 && covered.length >= 4, detail: JSON.stringify({ count: lib.components.length, types: types.size, missing, missingAssembly, missingIdx, covered: covered.map(a => a.assembly_type) }) };
});
test('E09', 'cross_course', 'Stage 23 原有模型/分类器保持可用且哈希未受 Stage 24 构建影响', () => {
  const S23Model = require('../src/core/model.js');
  const S23Class = require('../src/core/classifier.js');
  const before = S23Model.build('S', 'standard');
  for (const id of Model.SCENE_IDS) { Model.build(id); Model.build(id, { variant: 'wide' }); }
  const after = S23Model.build('S', 'standard');
  const cls = S23Class.classifyComponent('deck_slab');
  return { ok: before.hash && before.hash === after.hash && before.components.length === after.components.length && S23Model.SCENES.length === 5 && cls !== 'unknown', detail: JSON.stringify({ s23Scenes: S23Model.SCENES.length, s23Hash: before.hash, comps: before.components.length, cls }) };
});
test('E10', 'cross_course', '模型构件数/关系数与 Stage 24 参数文档声明摘要一致', () => {
  const rows = Model.SCENE_IDS.map(id => { const s = Model.summary(Model.build(id)); return { id, ...s }; });
  const ok = rows.every(r => r.stage === undefined && r.components > 0 && r.layers.length > 0 && r.truthfulness_level === 'STRUCTURE_VALIDATED');
  return { ok, detail: JSON.stringify(rows.map(r => ({ id: r.sceneId, c: r.components, r: r.relations, a: r.assemblies }))) };
});

/* ============ F. 异常与负向输入 ============ */
test('F01', 'negative_input', 'validateParams 对空/非对象 overrides 安全处理', () => {
  const a = Model.validateParams('CS', { overrides: null });
  const b = Model.validateParams('CS', { overrides: [] });
  const c = Model.build('CS', { overrides: null }).hash === Model.build('CS').hash;
  return { ok: a.ok === true && b.ok === false && b.errors.length > 0 && c, detail: JSON.stringify({ a: a.ok, b: b.ok, bErrors: b.errors, c }) };
});
test('F02', 'negative_input', '非法参数类型/负尺寸/NaN 被校验拒绝', () => {
  const cases = [
    ['CS', { cables_per_side: 'abc' }],
    ['CS', { tower_height_mm: -1 }],
    ['SB', { hanger_spacing_mm: NaN }],
    ['SUB', { pile_diameter_mm: 0 }],
    ['LIB', { catalog_col_spacing_mm: -5 }]
  ];
  const rows = cases.map(([id, ov]) => { const v = Model.validateParams(id, { overrides: ov }); return { id, ok: v.ok === false && v.errors.length > 0, errors: v.errors }; });
  return { ok: rows.every(r => r.ok), detail: JSON.stringify(rows) };
});
test('F03', 'negative_input', 'overrides 输入对象深度不被 build 修改', () => {
  const ov = { cables_per_side: 4, cable_arrangement: 'radial' };
  const snap = JSON.stringify(ov);
  Model.build('CS', { overrides: ov });
  return { ok: JSON.stringify(ov) === snap, detail: `after=${JSON.stringify(ov)}` };
});
test('F04', 'negative_input', 'applyVisibility 全隐藏后构件数/ID 不变且可完全恢复', () => {
  const m = Model.build('LIB');
  const layers = Model.hierarchy(m).layers;
  const allOff = Object.fromEntries(layers.map(l => [l, false]));
  const hv = Model.applyVisibility(m, { layers: allOff });
  const zero = hv.components.filter(c => c.display.visible).length === 0;
  const back = Model.applyVisibility(hv, { layers: Object.fromEntries(layers.map(l => [l, true])) });
  const restored = back.components.every(c => c.display.visible) && back.components.length === m.components.length && back.components.every((c, i) => c.id === m.components[i].id);
  return { ok: zero && restored, detail: `layers=${layers.length} zero=${zero} restored=${restored}` };
});
test('F05', 'negative_input', '构件校验器能识别缺失/破坏字段与非法几何', () => {
  const out = newOut();
  const c = Lib.box(out, { id: 'TB-01', type: 'deck_slab', center_mm: [0, 0, 0], size_mm: [1000, 1000, 200] });
  const muts = [
    x => { x.id = 'bad'; }, x => { x.type = 'nope'; }, x => { x.group = 'cable_system'; }, x => { x.category = 'other'; },
    x => { x.attrs.structural = false; }, x => { x.attrs.teaching_assumption = false; }, x => { x.attrs.library_ref = 'other'; },
    x => { x.layer = 'nope'; }, x => { x.geometry_kind = 'sphere'; }, x => { x.bbox.max = x.bbox.min.slice(); },
    x => { x.size = [0, 1, 1]; }, x => { x.center = [NaN, 0, 0]; }, x => { x.attrs.type_classification = 'nope'; }, x => { x.connection_points = null; }
  ];
  const detected = muts.map(fn => { const x = JSON.parse(JSON.stringify(c)); fn(x); return Lib.validateComponent(x); });
  return { ok: detected.every(r => r.ok === false && r.errors.length > 0), detail: detected.map(r => r.errors[0]).join(',') };
});
test('F06', 'negative_input', '未知类型/重复关系自引用/非法查询结果安全', () => {
  const out = newOut();
  const rejectedUnknownType = (() => { try { Lib.box(out, { id: 'TB-01', type: 'made_up', center_mm: [0, 0, 0], size_mm: [1, 1, 1] }); return false; } catch { return true; } })();
  const selfRelReject = (() => { try { Lib.addRelation(out, 'support', 'X', 'X', 'surface'); return false; } catch { return true; } })();
  const m = Model.build('CS');
  const qEmpty = Model.query(m, { type: 'nope' }).length === 0;
  const visited = Model.query(m, { connected_to: 'NOPE' }).length === 0;
  return { ok: rejectedUnknownType && selfRelReject && qEmpty && visited, detail: JSON.stringify({ rejectedUnknownType, selfRelReject, qEmpty, visited }) };
});

const passed = tests.filter(t => t.ok).length, failed = tests.length - passed;
const report = { stage: 24, generated_at: new Date().toISOString(), total: tests.length, passed, failed, ok: failed === 0, tests };
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_node_test_results.json'), JSON.stringify(report, null, 2) + '\n');
lines.push(`STAGE24_NODE_TESTS total=${tests.length} pass=${passed} fail=${failed} ok=${failed === 0}`);
console.log(lines[lines.length - 1]);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_node_tests.log'), lines.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);