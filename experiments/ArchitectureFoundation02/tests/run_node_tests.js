/* ArchitectureFoundation02 / Node 全量测试（含负向变异）。
 *
 * 原则：断言来自参数推导与几何重算，不写死“应该有多少个构件”。
 * 负向测试会真的删构件 / 错位 / 改标高 / 改角色，然后要求对应检查必须报错。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const modelMod = require('../src/core/model.js');
const checksMod = require('../src/validation/checks.js');
const slabSupport = require('../../ArchitectureFoundation01/src/validation/slab_support.js');
const geo = require('../../ArchitectureFoundation01/src/validation/geometry.js');
const units = require('../../ArchitectureFoundation01/src/core/units.js');
const systems = require('../src/systems/samples.js');

const EXP = path.resolve(__dirname, '..');
const results = [];
const TOL = units.TOL_MM;

function test(id, name, fn) {
  const t0 = Date.now();
  try {
    const detail = fn();
    results.push({ id, name, pass: true, detail: detail || '', ms: Date.now() - t0 });
    console.log(`PASS ${id} ${name} :: ${detail || ''}`);
  } catch (e) {
    results.push({ id, name, pass: false, detail: e.message, ms: Date.now() - t0 });
    console.log(`FAIL ${id} ${name} :: ${e.message}`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

const m = modelMod.build();

/* 变异测试：模型的方法（componentsByType）是构建期闭包，克隆对象无法替换其内部数组，
 * 因此每个变异都在“新建的模型”上就地修改——这样才能真的验证检查逻辑。 */
function mutated(fn) {
  const mm = modelMod.build();
  fn(mm);
  return mm;
}
function dropComponent(mm, id) {
  const i = mm.components.findIndex(c => c.id === id);
  if (i < 0) throw new Error(`构件不存在 ${id}`);
  mm.components.splice(i, 1);
  mm.byId.delete(id);
  for (let k = mm.relations.length - 1; k >= 0; k--) if (mm.relations[k].from === id || mm.relations[k].to === id) mm.relations.splice(k, 1);
}
function dropRelation(mm, id) {
  const i = mm.relations.findIndex(r => r.id === id);
  if (i < 0) throw new Error(`关系不存在 ${id}`);
  mm.relations.splice(i, 1);
}
const shift = (c, d) => {
  c.center[0] += d[0] || 0; c.center[1] += d[1] || 0; c.center[2] += d[2] || 0;
  c.bbox.min[0] += d[0] || 0; c.bbox.max[0] += d[0] || 0;
  c.bbox.min[1] += d[1] || 0; c.bbox.max[1] += d[1] || 0;
  c.bbox.min[2] += d[2] || 0; c.bbox.max[2] += d[2] || 0;
  c.z_range[0] += d[2] || 0; c.z_range[1] += d[2] || 0;
};
const checkById = (res, id) => res.checks.find(c => c.id === id);
function mustFail(model, id, label) {
  const r = checksMod.run(model);
  const c = checkById(r, id);
  assert(c, `检查 ${id} 不存在`);
  assert(!c.pass, `变异未被检出：${label}（${id} 仍通过）`);
  return `${id} 检出：${c.detail.slice(0, 70)}`;
}

/* ---------------- 基础建模 ---------------- */
test('T01-BUILD', '默认模型可构建、构件与关系非空', () => {
  assert(m.components.length > 400, '构件过少');
  assert(m.relations.length > 400, '关系过少');
  assert(m.hash && m.hash.length === 8, 'hash 异常');
  return `${m.components.length} 构件 / ${m.relations.length} 关系 / hash ${m.hash}`;
});

test('T02-CHECKS-ALL', '全部结构检查通过', () => {
  const r = checksMod.run(m);
  const bad = r.checks.filter(c => !c.pass);
  assert(bad.length === 0, `${bad.length} 项失败：${bad.map(c => c.id).join(',')}`);
  return `${r.summary.passed}/${r.summary.total}（A/B/C/D/E/F/G 七组）`;
});

test('T03-COMPONENT-FORMULA', '构件数量=参数推导值（不写死）', () => {
  const g = m.grid, p = m.params;
  const nAxes = g.n_axes_x * g.n_axes_y;
  const slabLevels = p.levels.filter(l => l.has_slab).length;
  const expect = {
    foundation: nAxes,
    column: nAxes * p.storeys.length,
    beam_x: g.n_axes_y * g.nx * slabLevels,
    beam_y: g.n_axes_x * g.ny * slabLevels,
    beam_secondary: p.bays.secondary.length * slabLevels,
    slab: (g.bays.length - 1) * (slabLevels - 1) + g.bays.length,
    stair_step: p.storeys.length * p.derived.treads_per_flight * 2,
    stair_landing: p.storeys.length * 2,
    lift_door: p.storeys.length * 2
  };
  for (const k of Object.keys(expect)) assert(m.counts[k] === expect[k], `${k} ${m.counts[k]} ≠ ${expect[k]}`);
  return Object.keys(expect).map(k => `${k}=${expect[k]}`).join(' ');
});

test('T04-SLAB-LAYOUT', '楼板按分格扣除核心筒，屋面满铺', () => {
  const p = m.params, g = m.grid;
  for (const lv of m.levels) {
    if (!lv.has_slab) continue;
    const slabs = m.componentsByType('slab').filter(s => s.level === lv.name);
    const want = lv.kind === 'roof' ? g.bays.length : g.bays.length - 1;
    assert(slabs.length === want, `${lv.name} 板数 ${slabs.length} ≠ ${want}`);
    if (lv.kind !== 'roof') assert(!slabs.some(s => s.bay === p.core.bay), `${lv.name} 核心筒分格不应铺板`);
  }
  return `${p.derived.slab_levels.length} 个有板层，核心筒分格仅在屋面铺板`;
});

test('T05-RELATION-FORMULA', '关系数量=构件数量推导值', () => {
  const p = m.params, g = m.grid;
  const slabLevels = p.levels.filter(l => l.has_slab).length;
  const nAxes = g.n_axes_x * g.n_axes_y;
  const rel = m.relationsByKind;
  assert(rel.foundation_supports_column === nAxes, '基础柱关系数不符');
  assert(rel.column_continues_through_slab === nAxes * (p.storeys.length - 1), '柱连续关系数不符');
  assert(rel.beam_end_on_column === (g.n_axes_y * g.nx + g.n_axes_x * g.ny) * slabLevels * 2, '梁端柱关系数不符');
  assert(rel.beam_end_on_beam === p.bays.secondary.length * slabLevels * 2, '次梁端关系数不符');
  assert(rel.slab_on_beam === m.counts.slab * 4, '板四边关系数不符');
  assert(rel.slab_on_secondary === p.bays.secondary.length * slabLevels, '板-次梁关系数不符');
  return `关系合计 ${m.relations.length}，板四边 ${rel.slab_on_beam} 条`;
});

test('T06-HASH-STABILITY', '同参数重建哈希一致，参数变化则变化', () => {
  const a = modelMod.build(), b = modelMod.build();
  assert(a.hash === b.hash, `重建哈希不一致 ${a.hash} vs ${b.hash}`);
  const taller = modelMod.build({ storeys: 7 });
  assert(taller.hash !== a.hash, '层数变化后哈希未变');
  const wider = modelMod.build({ grid: { y_spans_mm: [6000, 6000, 6000] } });
  assert(wider.hash !== a.hash, '轴网变化后哈希未变');
  return `默认 ${a.hash} / 7 层 ${taller.hash} / 变轴网 ${wider.hash}`;
});

test('T07-DETERMINISTIC-ORDER', '构件与关系生成顺序确定（可复现）', () => {
  const a = modelMod.build(), b = modelMod.build();
  const sa = a.components.map(c => c.id).join('|');
  const sb = b.components.map(c => c.id).join('|');
  assert(sa === sb, '构件顺序不稳定');
  const ra = a.relations.map(r => r.id).join('|'), rb = b.relations.map(r => r.id).join('|');
  assert(ra === rb, '关系顺序不稳定');
  return `${a.components.length} 构件 / ${a.relations.length} 关系顺序稳定`;
});

/* ---------------- 板与梁柱 ---------------- */
test('T08-SLAB-FOUR-EDGE', '复用 Stage 16 校验器：每板四边都有真实边梁', () => {
  const v = slabSupport.validate(m);
  assert(v.pass, v.detail);
  return v.detail;
});

test('T09-BEAM-SUPPORT-GEOMETRY', '主梁两端几何上真的落在柱面（独立重算）', () => {
  const cols = m.componentsByType('column');
  let n = 0;
  for (const b of m.components.filter(c => c.type === 'beam_x' || c.type === 'beam_y')) {
    const axis = b.type === 'beam_x' ? 'x' : 'y';
    const touching = cols.filter(c => {
      const ct = geo.contact(b, c, TOL);
      return ct && ct.axis === axis && ct.area_mm2 > 0 && Math.abs(ct.gap_mm) <= TOL && units.isClose(c.z_range[1], b.z_range[1], TOL);
    });
    assert(touching.length >= 2, `${b.id} 只找到 ${touching.length} 个柱端支承`);
    n++;
  }
  return `${n} 根主梁独立复核通过`;
});

test('T10-COLUMN-CHAIN-GEOMETRY', '柱链从基础到屋面连续（独立重算，不依赖关系表）', () => {
  const cols = m.componentsByType('column');
  const chains = new Map();
  for (const c of cols) {
    if (!chains.has(c.axes)) chains.set(c.axes, []);
    chains.get(c.axes).push(c);
  }
  assert(chains.size === m.grid.n_axes_x * m.grid.n_axes_y, `柱链数 ${chains.size} 不符`);
  for (const [axes, segs] of chains) {
    segs.sort((a, b) => a.z_range[0] - b.z_range[0]);
    assert(segs.length === m.params.storeys.length, `${axes} 段数不符`);
    assert(units.isClose(segs[0].z_range[0], 0, TOL), `${axes} 首段未落到基础顶`);
    for (let i = 0; i + 1 < segs.length; i++) {
      assert(units.isClose(segs[i].z_range[1] + m.params.slab_mm, segs[i + 1].z_range[0], TOL), `${axes} 第 ${i + 1} 段断开`);
      assert(units.isClose(segs[i].center[0], segs[i + 1].center[0], TOL), `${axes} 平面错位`);
    }
    const roofBottom = m.params.storeys.length * m.params.storey_height_mm - m.params.slab_mm;
    assert(units.isClose(segs[segs.length - 1].z_range[1], roofBottom, TOL), `${axes} 末段未到屋面梁底`);
  }
  return `${chains.size} 条柱链 × ${m.params.storeys.length} 段连续`;
});

test('T11-WALL-CHAIN-GEOMETRY', '剪力墙与筒壁上下连续（独立重算）', () => {
  const walls = m.components.filter(c => (c.type === 'wall_shear' || c.type === 'wall_core') && !/-L$/.test(c.id));
  const groups = new Map();
  for (const w of walls) {
    const key = w.type === 'wall_shear' ? `SW:${w.wall_tag}` : `CORE:${w.id.replace(/-S\d+-/, '-S*-')}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(w);
  }
  for (const [key, segs] of groups) {
    segs.sort((a, b) => a.z_range[0] - b.z_range[0]);
    assert(segs.length === m.params.storeys.length, `${key} 段数 ${segs.length} 不符`);
    for (let i = 0; i + 1 < segs.length; i++) {
      assert(units.isClose(segs[i].z_range[1] + m.params.slab_mm, segs[i + 1].z_range[0], TOL), `${key} 竖向断开`);
      assert(units.isClose(segs[i].center[0], segs[i + 1].center[0], TOL) && units.isClose(segs[i].center[1], segs[i + 1].center[1], TOL), `${key} 平面错位`);
    }
  }
  return `${groups.size} 组墙链（含门洞两侧与过梁处理）`;
});

/* ---------------- 竖向连续性 ---------------- */
test('T12-LEVELS-AND-HEIGHT', '六个有板层（5 层楼板 + 屋面）与总高一致', () => {
  const p = m.params;
  const slabLevels = p.levels.filter(l => l.has_slab);
  assert(slabLevels.length === 6, `有板层 ${slabLevels.length} ≠ 6`);
  assert(slabLevels[slabLevels.length - 1].name === 'RF', '顶层应为屋面');
  assert(units.isClose(m.bbox.max[2], p.storeys.length * p.storey_height_mm, TOL), '模型顶标高不符');
  assert(units.isClose(m.bbox.min[2], -p.foundation.depth, TOL), '基础底标高不符');
  return `${slabLevels.map(l => l.name).join('/')}，总高 ${p.storeys.length * p.storey_height_mm} mm`;
});

test('T13-SLAB-BEAM-LEVEL', '板顶=楼层标高、板底=梁顶（逐板重算）', () => {
  for (const s of m.componentsByType('slab')) {
    const lv = m.levels.find(l => l.name === s.level);
    assert(units.isClose(s.z_range[1], lv.z, TOL), `${s.id} 板顶不符`);
    const beams = m.relations.filter(r => r.kind === 'slab_on_beam' && r.from === s.id).map(r => m.byId.get(r.to));
    assert(beams.length === 4, `${s.id} 边梁不足 4`);
    for (const b of beams) assert(units.isClose(b.z_range[1], s.z_range[0], TOL), `${s.id} 与 ${b.id} 标高不匹配`);
  }
  return `${m.counts.slab} 块板逐块核对`;
});

test('T14-NO-INTERPENETRATION', '构件两两无体积穿插', () => {
  const cs = m.components;
  let worst = 0, pair = '';
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const v = geo.pair(cs[i], cs[j]).overlap_volume_mm3;
    if (v > worst) { worst = v; pair = `${cs[i].id}×${cs[j].id}`; }
  }
  assert(worst <= 1000, `最大穿插 ${pair} ${Math.round(worst / 1000)}k mm³`);
  return `${cs.length} 构件两两比对，最大穿插 ${Math.round(worst)} mm³`;
});

/* ---------------- 楼梯 ---------------- */
test('T15-STAIR-RISERS', '每层 26 级、逐级 150（独立重算）', () => {
  const p = m.params;
  const riser = p.stair.riser;
  for (const s of p.storeys) {
    const tops = [];
    for (let k = 1; k <= p.derived.treads_per_flight; k++) tops.push(m.byId.get(`STAIR-${s.index}-A-${k}`).z_range[1]);
    tops.push(m.byId.get(`STAIR-${s.index}-MID`).z_range[1]);
    for (let k = 1; k <= p.derived.treads_per_flight; k++) tops.push(m.byId.get(`STAIR-${s.index}-B-${k}`).z_range[1]);
    tops.push(s.z1);
    let prev = s.z0;
    for (const t of tops) { assert(units.isClose(t - prev, riser, TOL), `S${s.index} 踢面 ${(t - prev).toFixed(1)}`); prev = t; }
    const distinct = new Set(tops.map(t => Math.round(t))).size;
    assert(distinct === p.derived.risers_per_storey, `S${s.index} 级数 ${distinct}`);
  }
  return `${p.derived.risers_per_storey} 级/层 × ${p.storeys.length} 层`;
});

test('T16-STAIR-TREADS', '踏步 280 连续、不越出楼梯井', () => {
  const p = m.params;
  const well = p.stair.well;
  for (const s of p.storeys) {
    for (const f of ['A', 'B']) {
      const steps = [];
      for (let k = 1; k <= p.derived.treads_per_flight; k++) steps.push(m.byId.get(`STAIR-${s.index}-${f}-${k}`));
      steps.sort((a, b) => a.center[0] - b.center[0]);
      for (const st of steps) {
        assert(units.isClose(st.size[0], p.stair.tread, TOL), `${st.id} 踏步深 ${st.size[0]}`);
        assert(st.bbox.min[0] >= well.x0 - TOL && st.bbox.max[0] <= well.x1 + TOL, `${st.id} 越出楼梯井`);
        assert(st.bbox.min[1] >= well.y0 - TOL && st.bbox.max[1] <= well.y1 + TOL, `${st.id} 越出楼梯井`);
      }
      for (let i = 0; i + 1 < steps.length; i++) {
        const gap = steps[i + 1].bbox.min[0] - steps[i].bbox.max[0];
        assert(units.isClose(gap, 0, TOL), `${steps[i].id}→${steps[i + 1].id} 不连续 ${gap}`);
      }
    }
  }
  return `${p.derived.treads_per_flight} 级/跑 × 2 跑 × ${p.storeys.length} 层`;
});

test('T17-STAIR-LANDINGS', '楼层平台/中间平台标高与支承关系正确', () => {
  const p = m.params;
  for (const s of p.storeys) {
    const low = m.byId.get(`STAIR-${s.index}-LOW`);
    const mid = m.byId.get(`STAIR-${s.index}-MID`);
    assert(units.isClose(low.z_range[1], s.z0, TOL), `${low.id} 顶标高不符`);
    assert(units.isClose(mid.z_range[1], s.z0 + p.derived.mid_landing_z_mm, TOL), `${mid.id} 顶标高不符`);
    const wall = m.byId.get(`CORE-W-S${s.index}-E-1`);
    const ct = geo.contact(mid, wall, TOL);
    assert(ct && ct.axis === 'x' && ct.area_mm2 > 0, `${mid.id} 未真正搭在筒壁上`);
  }
  return `${p.storeys.length} 层平台标高与搭接通过`;
});

/* ---------------- 电梯 ---------------- */
test('T18-LIFT-CAR', '轿厢在井道净空内、四侧留净距、不跨层', () => {
  const p = m.params, car = m.byId.get('LIFT-CAR');
  const v = p.lift.void, cl = p.lift.car.clearance;
  assert(car.bbox.min[0] >= v.x0 + cl - TOL && car.bbox.max[0] <= v.x1 - cl + TOL, 'x 向净距不足');
  assert(car.bbox.min[1] >= v.y0 + cl - TOL && car.bbox.max[1] <= v.y1 - cl + TOL, 'y 向净距不足');
  const storey = p.storeys.find(s => car.z_range[0] >= s.z0 - TOL && car.z_range[1] <= s.z1 + TOL);
  assert(storey, '轿厢跨层');
  return `轿厢 ${car.size.map(x => Math.round(x)).join('×')} 停靠 ${car.level}，净距 ≥ ${cl} mm`;
});

test('T19-LIFT-DOORS', '每层两扇层门位于门洞内、门底=楼层', () => {
  const p = m.params;
  const doors = m.componentsByType('lift_door');
  assert(doors.length === p.storeys.length * 2, `层门 ${doors.length} 扇`);
  for (const d of doors) {
    const sIdx = parseInt(d.id.match(/-S(\d+)-/)[1], 10);
    const z0 = p.storeys[sIdx - 1].z0;
    assert(units.isClose(d.z_range[0], z0, TOL), `${d.id} 门底不符`);
    assert(d.bbox.min[1] >= p.lift.door.from - TOL && d.bbox.max[1] <= p.lift.door.to + TOL, `${d.id} 越出门洞`);
  }
  return `${doors.length} 扇层门位置正确`;
});

test('T20-SHAFT-CONTINUITY', '井道壁逐层连续', () => {
  const walls = m.componentsByType('lift_shaft_wall').filter(w => !/-L$/.test(w.id));
  const groups = new Map();
  for (const w of walls) {
    const k = w.id.replace(/-S\d+-/, '-S*-');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(w);
  }
  for (const [k, segs] of groups) {
    segs.sort((a, b) => a.z_range[0] - b.z_range[0]);
    assert(segs.length === m.params.storeys.length, `${k} 段数不符`);
    for (let i = 0; i + 1 < segs.length; i++) {
      assert(units.isClose(segs[i].z_range[1] + m.params.slab_mm, segs[i + 1].z_range[0], TOL), `${k} 断开`);
    }
  }
  return `${groups.size} 组井道壁连续`;
});

/* ---------------- 体系与冲突 ---------------- */
test('T21-NO-BEAM-IN-CORE', '核心筒净空无梁穿越', () => {
  const p = m.params;
  const bad = m.components.filter(c => c.type.indexOf('beam') === 0).filter(b =>
    b.bbox.max[0] > p.core.x0 && b.bbox.min[0] < p.core.x1 &&
    b.bbox.max[1] > p.core.y0 && b.bbox.min[1] < p.core.y1);
  assert(bad.length === 0, `穿筒梁：${bad.map(b => b.id).join(',')}`);
  return `${m.counts.beam_x + m.counts.beam_y + m.counts.beam_secondary} 根梁均在筒外`;
});

test('T22-SYSTEM-TAGGING', '体系标记与结构/非结构角色自洽，身份不靠厚度', () => {
  const shear = m.componentsByType('wall_shear'), core = m.componentsByType('wall_core');
  const part = m.componentsByType('wall_partition'), env = m.componentsByType('wall_envelope');
  for (const w of shear.concat(core)) assert(w.role === 'structural', `${w.id} 结构墙角色错误`);
  for (const w of part.concat(env)) assert(w.role === 'non_structural', `${w.id} 非结构墙角色错误`);
  const minThk = arr => Math.min(...arr.map(w => Math.min(w.size[0], w.size[1])));
  assert(minThk(shear.concat(core)) > Math.max(...part.map(w => Math.min(w.size[0], w.size[1]))), '结构墙未明显厚于隔墙');
  return `结构墙最薄 ${minThk(shear.concat(core))} > 隔墙最厚 ${Math.max(...part.map(w => Math.min(w.size[0], w.size[1])))}`;
});

test('T23-SAMPLE-SYSTEMS', '六种结构体系样本自检通过且互不相同', () => {
  const hashes = new Set();
  const lines = [];
  for (const c of systems.list()) {
    const v = systems.validate(c.id);
    assert(v.ok, `${v.id}: ${v.errors.slice(0, 2).join('; ')}`);
    hashes.add(v.hash);
    lines.push(`${v.id}=${v.components}`);
  }
  assert(hashes.size === systems.list().length, '样本哈希重复');
  return lines.join(' ');
});

/* ---------------- 负向变异（必须被检出） ---------------- */
test('T24-MUTATE-DELETE-COLUMN-SEGMENT', '删除某层一段柱 → 竖向连续性检查必须失败', () => {
  const mm = mutated(x => dropComponent(x, 'COL-S3-2B'));
  return mustFail(mm, 'D1-COLUMN-CONTINUITY', '删柱段');
});

test('T25-MUTATE-OFFSET-WALL', '把一段筒壁错开 100 mm → 墙体连续性检查必须失败', () => {
  const mm = mutated(x => shift(x.byId.get('CORE-W-S3-W'), [100, 0, 0]));
  return mustFail(mm, 'D2-WALL-CONTINUITY', '错位筒壁');
});

test('T26-MUTATE-BEAM-ELEVATION', '把一根主梁抬高 80 mm → 梁柱/板梁标高检查必须失败', () => {
  const mm = mutated(x => shift(x.byId.get('BMX-F3-B-2'), [0, 0, 80]));
  const failed = checksMod.run(mm).checks.filter(c => !c.pass).map(c => c.id);
  assert(failed.length > 0, '改梁标高未被检出');
  return `检出 ${failed.join(',')}`;
});

test('T27-MUTATE-SLAB-ELEVATION', '把一块板抬 100 mm → 板标高检查必须失败', () => {
  const mm = mutated(x => shift(x.byId.get('SLB-F4-A1'), [0, 0, 100]));
  return mustFail(mm, 'C2-SLAB-LEVEL-MATCH', '改板标高');
});

test('T28-MUTATE-DROP-SLAB-EDGE', '删除任意一条板边支承关系 → 四边支承检查必须失败', () => {
  const victims = m.relations.filter(r => r.kind === 'slab_on_beam').map(r => r.id);
  let caught = 0;
  for (const id of victims) {
    const mm = mutated(x => dropRelation(x, id));
    const r = checkById(checksMod.run(mm), 'C1-SLAB-EDGE-SUPPORT');
    if (!r.pass) caught++;
  }
  assert(caught === victims.length, `只检出 ${caught}/${victims.length}`);
  return `逐条删除 ${victims.length} 条边关系，全部检出`;
});

test('T29-MUTATE-DROP-STAIR-STEP', '删除任一级踏步 → 楼梯级数/连续性检查必须失败', () => {
  const mm = mutated(x => dropComponent(x, 'STAIR-4-B-7'));
  return mustFail(mm, 'E1-STAIR-RISERS', '删踏步');
});

test('T30-MUTATE-CAR-OUTSIDE', '把轿厢移出井道 → 轿厢检查必须失败', () => {
  const mm = mutated(x => shift(x.byId.get('LIFT-CAR'), [0, 600, 0]));
  return mustFail(mm, 'E4-LIFT-CAR-IN-SHAFT', '轿厢越界');
});

test('T31-MUTATE-PARTITION-AS-STRUCTURE', '把隔墙标成结构墙 → 体系标记检查必须失败', () => {
  const mm = mutated(x => { x.byId.get('WAL-PART-S2-1').role = 'structural'; });
  return mustFail(mm, 'G1-SYSTEM-TAGGING', '隔墙当结构');
});

test('T32-MUTATE-WRONG-SLAB-EDGE-TARGET', '把板边关系指向错误梁 → 四边支承检查必须失败', () => {
  const target = m.relations.find(r => r.kind === 'slab_on_beam' && r.edge === 'Y_MIN');
  const mm = mutated(x => { x.relations.find(r => r.id === target.id).to = 'BMX-F4-A-2'; });
  return mustFail(mm, 'C1-SLAB-EDGE-SUPPORT', '关系指向错误梁');
});

test('T33-NEGATIVE-CONTROL-LEGACY', '回退“每板两条边梁”的旧实现 → 四边支承必须失败', () => {
  const mm = mutated(x => {
    for (let i = x.relations.length - 1; i >= 0; i--) {
      const r = x.relations[i];
      if (r.kind === 'slab_on_beam' && (r.edge === 'Y_MAX' || r.edge === 'X_MAX')) x.relations.splice(i, 1);
    }
  });
  return mustFail(mm, 'C1-SLAB-EDGE-SUPPORT', '旧的两边支承实现');
});

/* ---------------- 参数变体 ---------------- */
test('T34-VARIANTS', '层数变体（3 / 8 层）检查全通过且数量随参数变化', () => {
  const out = [];
  for (const n of [3, 8]) {
    const vm = modelMod.build({ storeys: n });
    const r = checksMod.run(vm);
    const bad = r.checks.filter(c => !c.pass);
    assert(bad.length === 0, `${n} 层失败：${bad.map(c => c.id).join(',')}`);
    const colsExpected = vm.grid.n_axes_x * vm.grid.n_axes_y * n;
    assert(vm.counts.column === colsExpected, `${n} 层柱数不符`);
    assert(vm.relationsByKind.slab_on_beam === vm.counts.slab * 4, `${n} 层板边关系不符`);
    out.push(`${n}层:${vm.components.length}构件/${vm.relations.length}关系/${vm.hash}`);
  }
  return out.join(' ');
});

test('T35-VARIANT-HASH-DISTINCT', '变体与默认模型哈希互不相同（模型身份可区分）', () => {
  const h = [m.hash, modelMod.build({ storeys: 3 }).hash, modelMod.build({ storeys: 8 }).hash];
  assert(new Set(h).size === 3, `哈希重复 ${h.join(',')}`);
  return h.join(' / ');
});

/* ---------------- 输出 ---------------- */
const summary = {
  total: results.length,
  passed: results.filter(r => r.pass).length,
  failed: results.filter(r => !r.pass).length
};
const checks = checksMod.run(m);

const payload = {
  suite: 'ArchitectureFoundation02 node tests',
  generated_by: 'tests/run_node_tests.js',
  environment: { node: process.version, platform: process.platform },
  model: {
    name: m.meta.name, revision: m.meta.revision, hash: m.hash,
    components: m.components.length, relations: m.relations.length,
    counts: m.counts, system_counts: m.systemCounts,
    relations_by_kind: m.relationsByKind, bbox_mm: m.bbox,
    storeys: m.params.storeys.length, slab_levels: m.params.derived.slab_levels
  },
  checks: { summary: checks.summary, items: checks.checks },
  variants: [3, 8].map(n => {
    const vm = modelMod.build({ storeys: n });
    const r = checksMod.run(vm);
    return { storeys: n, hash: vm.hash, components: vm.components.length, relations: vm.relations.length, checks: `${r.summary.passed}/${r.summary.total}` };
  }),
  systems: systems.list().map(s => systems.validate(s.id)),
  tests: results,
  summary
};

fs.mkdirSync(path.join(EXP, 'tests'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'tests', 'node_test_results.json'), JSON.stringify(payload, null, 2) + '\n');

fs.mkdirSync(path.join(EXP, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'validation', 'model_checks.json'), JSON.stringify({
  generated_by: 'src/validation/checks.js',
  model: { name: m.meta.name, revision: m.meta.revision, hash: m.hash, components: m.components.length, relations: m.relations.length },
  summary: checks.summary,
  checks: checks.checks
}, null, 2) + '\n');

console.log(`\nSUMMARY ${summary.passed}/${summary.total} passed, ${summary.failed} failed`);
console.log(`MODEL hash=${m.hash} components=${m.components.length} relations=${m.relations.length}`);
console.log(`CHECKS ${checks.summary.passed}/${checks.summary.total}`);
if (summary.failed > 0) process.exitCode = 1;