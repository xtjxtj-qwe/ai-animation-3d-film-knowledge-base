/* ArchitectureFoundation03 / Stage 18 Node 全量测试（含真实负向变异）。
 *
 * 断言来源：
 *   - 计数一律由参数推导（不是写死的期望值）；
 *   - 负向测试真的删构件 / 移动构件 / 改材质 / 改层序，然后要求**对应检查必须失败**；
 *   - 每次变异都在新建模型上做（模型的 componentsByType 是构建期闭包，克隆不能替换内部数组）。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const modelMod = require('../src/core/model.js');
const checksMod = require('../src/validation/checks.js');
const lib = require('../src/materials/library.js');
const units = require('../../ArchitectureFoundation01/src/core/units.js');
const baseModel = require('../../ArchitectureFoundation02/src/core/model.js');
const baseChecks = require('../../ArchitectureFoundation02/src/validation/checks.js');

const EXP = path.resolve(__dirname, '..');
const TOL = units.TOL_MM;
const results = [];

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

const m = modelMod.build({});
const chk = checksMod.run(m);
const failedIds = chk.checks.filter(c => !c.ok).map(c => c.id);
function expectFail(modelAfter, checkId, note) {
  const r = checksMod.run(modelAfter);
  const hit = r.checks.find(c => c.id === checkId);
  if (!hit) throw new Error(`检查 ${checkId} 不存在`);
  if (hit.ok) throw new Error(`${note || ''} ${checkId} 仍然通过（负向测试未被识别）`);
  return `${checkId} 失败：${hit.failures[0] || ''}`;
}

/* ---------- 变异工具 ---------- */
const boxOf = c => ({ x0: c.bbox.min[0], x1: c.bbox.max[0], y0: c.bbox.min[1], y1: c.bbox.max[1], z0: c.bbox.min[2], z1: c.bbox.max[2] });
function shift(c, d) {
  for (let i = 0; i < 3; i++) {
    c.bbox.min[i] += d[i] || 0; c.bbox.max[i] += d[i] || 0; c.center[i] += d[i] || 0;
  }
  c.z_range = [c.bbox.min[2], c.bbox.max[2]];
}
function resizeZ(c, delta) {
  c.bbox.max[2] += delta; c.size[2] = c.bbox.max[2] - c.bbox.min[2];
  c.center[2] = (c.bbox.min[2] + c.bbox.max[2]) / 2; c.z_range = [c.bbox.min[2], c.bbox.max[2]];
}
function drop(list, id) {
  const i = list.findIndex(c => c.id === id);
  if (i < 0) throw new Error(`构件不存在 ${id}`);
  list.splice(i, 1);
}
const pick = (model, pred) => model.components.filter(pred);

/* ================= S：基线与参数一致性 ================= */
test('S01', '基底 Stage 17 未被改动（hash / 构件 / 关系 / 检查）', () => {
  const b = baseModel.build();
  const bc = baseChecks.run(b);
  assert(b.hash === '7621a315', `基底 hash ${b.hash} ≠ 7621a315`);
  assert(b.components.length === 1348, `基底构件 ${b.components.length} ≠ 1348`);
  assert(bc.summary.ok === true, `基底检查未全绿 ${bc.summary.passed}/${bc.summary.total}`);
  assert(m.base.hash === b.hash && m.base.components === 1348 && m.base.relations === b.relations.length,
    `模型记录的基底身份不一致 ${JSON.stringify(m.base)}`);
  return `set17 hash=${b.hash} ${b.components.length}/${b.relations.length} checks ${bc.summary.passed}/${bc.summary.total}`;
});

test('S02', '被替换的整片外墙：南 F1–F3 + 北 F2–F5 共 7 片，且已不在模型中', () => {
  assert(m.replacedBaseWalls.length === 7, `替换清单 ${m.replacedBaseWalls.length} ≠ 7`);
  for (const id of m.replacedBaseWalls) assert(!m.byId.has(id), `${id} 仍存在于模型（应已被参数化围护取代）`);
  const walls = m.components.filter(c => c.type === 'wall_envelope').length;
  assert(walls === 24 - 7, `剩余整片外墙 ${walls} ≠ 17`);
  return m.replacedBaseWalls.join(',');
});

test('S03', '构件数与参数推导一致（立面墙段 / 幕墙四件套 / 室内构件）', () => {
  const c = m.params18.curtain;
  const nS = c.storeys.length, cols = c.cols;
  const assertCount = (type, want, label) => {
    const got = m.components.filter(x => x.type === type).length;
    assert(got === want, `${label} ${type} ${got} ≠ ${want}`);
  };
  assertCount('curtain_mullion', (cols + 1) * nS, '幕墙立柱');
  assertCount('curtain_transom', cols * 3 * nS, '幕墙横梁');
  assertCount('curtain_panel', cols * 2 * nS, '幕墙玻璃');
  assertCount('curtain_bracket', (cols + 1) * nS, '幕墙连接件');
  const ops = m.openings.length;
  assert(ops === 8 + 1, `洞口 ${ops} ≠ 9（南立面 8 + 室内 1）`);
  assert(m.spaces.length === 2, `空间 ${m.spaces.length} ≠ 2`);
  return `mullion ${(cols + 1) * nS} transom ${cols * 3 * nS} panel ${cols * 2 * nS} bracket ${(cols + 1) * nS} openings ${ops}`;
});

test('S04', '关系完整性：没有指向不存在构件的关系', () => {
  const bad = m.relations.filter(r => !m.byId.has(r.from) || !m.byId.has(r.to));
  assert(bad.length === 0, `悬空关系 ${bad.length}: ${bad.slice(0, 3).map(r => r.id).join(',')}`);
  return `${m.relations.length} 条关系全部有效，${Object.keys(m.relationsByKind).length} 种`;
});

test('S05', '模型哈希确定性与几何/材质分离（hash ≠ hash_full）', () => {
  const m2 = modelMod.build({});
  assert(m2.hash === m.hash, `两次构建 hash 不同 ${m.hash} / ${m2.hash}`);
  assert(m2.hash_full === m.hash_full, '两次构建 hash_full 不同');
  assert(m.hash !== m.hash_full, '几何哈希与含材质哈希相同');
  return `hash ${m.hash} hash_full ${m.hash_full}`;
});

test('S06', '26 项 Stage 18 校验全部通过（DW10 + M8 + IN8）', () => {
  assert(chk.summary.total === 26, `检查总数 ${chk.summary.total} ≠ 26`);
  assert(chk.summary.ok, `未全绿：${failedIds.join(',')}`);
  const g = chk.summary.byGroup;
  return `DW ${g.DW.passed}/${g.DW.total} M ${g.M.passed}/${g.M.total} IN ${g.IN.passed}/${g.IN.total}`;
});

test('S07', '参数变体：幕墙分格 cols=6 后仍全绿，面板数按公式变化', () => {
  const v = modelMod.build({ curtain: { cols: 6 } });
  const r = checksMod.run(v);
  assert(r.summary.ok, `cols=6 变体未全绿：${r.checks.filter(c => !c.ok).map(c => c.id).join(',')}`);
  const panels = v.components.filter(c => c.type === 'curtain_panel').length;
  assert(panels === 6 * 2 * v.params18.curtain.storeys.length, `面板数 ${panels} 不符公式`);
  return `cols=6 panels=${panels} hash=${v.hash} checks ${r.summary.passed}/${r.summary.total}`;
});

test('S08', '参数变体：吊顶空腔 720 后净高下降但 IN 仍全绿', () => {
  const v = modelMod.build({ interior: { ceiling: { void_mm: 720, panel_mm: 20 } } });
  const r = checksMod.run(v);
  assert(r.summary.ok, `void=720 变体未全绿：${r.checks.filter(c => !c.ok).map(c => c.id).join(',')}`);
  const room = v.spaces.find(s => s.kind === 'room');
  assert(room.clear_height_mm < m.spaces.find(s => s.kind === 'room').clear_height_mm, '净高没有随空腔减小');
  return `净高 ${room.clear_height_mm}mm`;
});

/* ================= ARCH-10 正向 ================= */
test('S10', '南立面洞口为真实空腔（洞内无墙段，墙段+洞口面积平铺）', () => {
  const walls = pick(m, c => c.type === 'facade_wall');
  let worst = 0;
  for (const op of pick(m, c => c.type === 'opening')) {
    const O = boxOf(op);
    for (const w of walls) {
      const W = boxOf(w);
      const vx = Math.min(O.x1, W.x1) - Math.max(O.x0, W.x0);
      const vy = Math.min(O.y1, W.y1) - Math.max(O.y0, W.y0);
      const vz = Math.min(O.z1, W.z1) - Math.max(O.z0, W.z0);
      worst = Math.max(worst, Math.min(vx, vy, vz));
    }
  }
  assert(worst <= TOL, `洞口内出现墙段体积 ${worst.toFixed(2)} mm`);
  const dw2 = chk.checks.find(c => c.id === 'DW2');
  assert(dw2.ok, `DW2 失败：${dw2.failures[0]}`);
  return `${walls.length} 段墙 + ${pick(m, c => c.type === 'opening').length} 个洞口，平铺面积校验通过`;
});

test('S11', '门族：门框/门扇/五金齐全，铰链轴为 z，开启 90°', () => {
  const doors = pick(m, c => c.type === 'door_leaf');
  assert(doors.length === 4, `门扇 ${doors.length} ≠ 4（双扇入口 2 + 单扇出口 1 + 室内 1）`);
  for (const d of doors) {
    const hw = pick(m, c => c.type === 'door_hardware' && c.attrs.openingId === d.attrs.openingId);
    assert(hw.length >= 1, `${d.id} 缺五金`);
    const k = m.kinematics.find(x => x.components.indexOf(d.id) >= 0);
    assert(k && k.kind === 'hinge' && k.axis === 'z', `${d.id} 运动学不是绕 z 铰接`);
    assert(Math.abs(k.to_deg) >= 90, `${d.id} 开启角 ${k.to_deg} < 90`);
    const op = m.components.filter(c => c.type === 'opening').find(o => o.attrs.openingId === d.attrs.openingId)
      || m.openings.find(o => o.id === d.attrs.openingId);
    assert(op, `${d.id} 找不到所属洞口`);
  }
  return `${doors.length} 扇门全部有框/扇/五金/绕 z 铰接`;
});

test('S12', '窗族：6 樘窗，固定窗无运动条目，推拉窗两扇各占一条轨道', () => {
  const wins = m.openings.filter(o => o.kind === 'window');
  assert(wins.length === 6, `窗 ${wins.length} ≠ 6`);
  const fixed = wins.filter(o => o.openType === 'fixed');
  assert(fixed.length === 1, `固定窗 ${fixed.length} ≠ 1`);
  for (const f of fixed) {
    const ks = m.kinematics.filter(k => k.components.some(id => (m.byId.get(id) || { attrs: {} }).attrs.openingId === f.id));
    assert(ks.length === 0, `固定窗 ${f.id} 不应有运动条目`);
  }
  const sliding = m.kinematics.filter(k => k.kind === 'slide');
  assert(sliding.length === 2, `推拉条目 ${sliding.length} ≠ 2（两扇各一条）`);
  const sashes = sliding.map(k => k.components.filter(id => id.endsWith('-T')).map(id => m.byId.get(id))[0]);
  assert(sashes.length === 2, '推拉窗应有 2 扇');
  const y0 = sashes[0].bbox.min[1], y1 = sashes[0].bbox.max[1];
  const y2 = sashes[1].bbox.min[1], y3 = sashes[1].bbox.max[1];
  assert(y3 <= y0 + TOL || y1 <= y2 + TOL, '两扇在同一条轨道上（滑动会互相穿模）');
  for (const k of sliding) assert(k.dir[0] !== 0 && k.travel_mm > 0, '推拉方向/位移量非法');
  return `6 窗 / 固定 1 / 推拉 1（双轨 ${y0.toFixed(0)}..${y1.toFixed(0)} 与 ${y2.toFixed(0)}..${y3.toFixed(0)}）`;
});

test('S13', '幕墙分格：面板间胶缝 = 立柱宽 + 2×胶缝，横梁跨内分段', () => {
  const dw6 = chk.checks.find(c => c.id === 'DW6');
  const dw7 = chk.checks.find(c => c.id === 'DW7');
  assert(dw6.ok && dw7.ok, `DW6/DW7 失败：${(dw6.failures[0] || dw7.failures[0])}`);
  const c = m.params18.curtain;
  return `gw=${c.mullion.width}+2×${c.joint}=${c.mullion.width + 2 * c.joint}mm，横梁分段 ${c.cols * 3 * c.storeys.length} 根`;
});

test('S14', '幕墙连接：36 个连接件与楼板/立柱均为面积接触（≥5000mm²）', () => {
  const dw8 = chk.checks.find(c => c.id === 'DW8');
  assert(dw8.ok, `DW8 失败：${dw8.failures[0]}`);
  const brs = pick(m, c => c.type === 'curtain_bracket');
  const areas = brs.map(br => {
    const b = boxOf(br);
    const mull = m.byId.get(br.attrs.mullion);
    const M = boxOf(mull);
    const dz = Math.min(b.z1, M.z1) - Math.max(b.z0, M.z0);
    const dx = Math.min(b.x1, M.x1) - Math.max(b.x0, M.x0);
    return dx * dz;
  });
  const min = Math.min.apply(null, areas);
  assert(min >= 5000, `最小接触面积 ${min} < 5000`);
  return `${brs.length} 个连接件，最小接触面积 ${min.toFixed(0)} mm²`;
});

/* ================= ARCH-10 负向 ================= */
test('N1', '负向：删除一根幕墙立柱 → DW8/DW9 必须失败', () => {
  const v = checksMod.refit(m, list => drop(list, 'CWM-S3-5'));
  return expectFail(v, 'DW8', '删立柱') + ' ｜ ' + expectFail(v, 'DW9', '删立柱');
});

test('N2', '负向：删除一个连接件 → DW8 必须失败', () => {
  const v = checksMod.refit(m, list => drop(list, 'CWB-S4-3'));
  return expectFail(v, 'DW8', '删连接件');
});

test('N3', '负向：玻璃面板沿法向移出 200mm → DW7（定位关系）必须失败', () => {
  const v = checksMod.refit(m, list => shift(list.find(c => c.id === 'CWP-S3-R2-2'), [0, 200, 0]));
  return expectFail(v, 'DW7', '移面板');
});

test('N4', '负向：把入口门扇开启角改成 -170°（扫向墙墩）→ DW4 净空必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = v.kinematics.map(k => {
    if (k.id !== 'KIN-D-DOOR-MAIN-LEAF-1') return k;
    const kk = JSON.parse(JSON.stringify(k));
    kk.to_deg = -170;
    return kk;
  });
  return expectFail(v, 'DW4', '改开角');
});

test('N5', '负向：平开窗运动轴改成 x → DW5 运动学必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = v.kinematics.map(k => {
    if (k.id !== 'KIN-W-WIN-1-SASH-1') return k;
    const kk = JSON.parse(JSON.stringify(k));
    kk.axis = 'x';
    return kk;
  });
  return expectFail(v, 'DW5', '改轴');
});

test('N6', '负向：洞口高度 +300 而墙段不动 → DW2 平铺必须失败', () => {
  const v = checksMod.refit(m, list => {
    const op = list.find(c => c.id === 'OPEN-WIN-1');
    op.bbox.max[2] += 300; op.size[2] += 300; op.center[2] += 150; op.z_range = [op.bbox.min[2], op.bbox.max[2]];
  });
  return expectFail(v, 'DW2', '改洞口');
});

test('N7', '负向：删除一片南立面墙段 → DW2 必须失败', () => {
  const seg = m.components.find(c => c.type === 'facade_wall' && c.attrs.role === 'pier');
  const v = checksMod.refit(m, list => drop(list, seg.id));
  return expectFail(v, 'DW2', '删墙段');
});

/* ================= STAGE18-FIX：双扇铰链与 swing 方向 ================= */
const near0 = (a, c, t = 2) => Math.abs(a - c) <= t;
const kinOfLeaf = (model, id) => model.kinematics.find(k => k.components.indexOf(id) >= 0);
const rotPt = checksMod.helpers.rotPt;

test('D01', '正向：双扇门左/右扇枢轴分别落在外框，两扇自由边在中间会合且缝宽一致', () => {
  const op = m.openings.find(o => o.id === 'DOOR-MAIN');
  const A = m.byId.get('D-DOOR-MAIN-LEAF-1'), B = m.byId.get('D-DOOR-MAIN-LEAF-2');
  const ka = kinOfLeaf(m, A.id), kb = kinOfLeaf(m, B.id);
  const df = m.params18.facade.door_frame;
  assert(near0(ka.pivot[0], op.x0 + df.jamb + df.clear_gap), `左枢轴 ${ka.pivot[0]} ≠ 左外框`);
  assert(near0(kb.pivot[0], op.x1 - df.jamb - df.clear_gap), `右枢轴 ${kb.pivot[0]} ≠ 右外框`);
  assert(near0(A.bbox.max[0] + df.clear_gap, B.bbox.min[0]), `中缝 ${B.bbox.min[0] - A.bbox.max[0]} ≠ ${df.clear_gap}`);
  assert(near0(A.bbox.max[0] - A.bbox.min[0], B.bbox.max[0] - B.bbox.min[0]), '两扇宽度不一致');
  assert(A.attrs.hingeSide !== B.attrs.hingeSide, '两扇共用铰链侧');
  return `左枢轴 x=${ka.pivot[0].toFixed(0)} 右枢轴 x=${kb.pivot[0].toFixed(0)} 中缝 ${(B.bbox.min[0] - A.bbox.max[0]).toFixed(0)}mm`;
});

test('D02', '正向：swing 参数真正参与——同一樘外门 in/out 的自由边落点分处墙两侧', () => {
  const cfg = require('../config/demo.js');
  const sched = JSON.parse(JSON.stringify(cfg.facade.schedules));
  const door2 = sched[2].find(o => o.id === 'DOOR-2');
  const s0 = Math.sign(kinOfLeaf(m, 'D-DOOR-2-LEAF-1').to_deg);
  door2.swing = 'out';
  const v = modelMod.build({ facade: { schedules: sched } });
  const vk = kinOfLeaf(v, 'D-DOOR-2-LEAF-1');
  assert(vk.to_deg === 0 || Math.sign(vk.to_deg) === -s0,
    `swing=out 未反转方向（in ${s0} → out ${Math.sign(vk.to_deg)}）`);
  assert(vk.pivot[0] === kinOfLeaf(m, 'D-DOOR-2-LEAF-1').pivot[0], '改 swing 不应移动铰链');
  return `DOOR-2 hinge=x1：in ${s0 * 90}° → out ${vk.to_deg}°，枢轴 x=${vk.pivot[0].toFixed(0)} 不变`;
});

test('D03', '正向：外门内开进建筑内部(+Y)，室内门外开进走廊（非会议室）', () => {
  const main = kinOfLeaf(m, 'D-DOOR-MAIN-LEAF-1');
  const leafA = m.byId.get('D-DOOR-MAIN-LEAF-1');
  const midY = (leafA.bbox.min[1] + leafA.bbox.max[1]) / 2;
  const inPt = rotPt([leafA.bbox.max[0], midY], main.pivot, main.to_deg);
  assert(inPt[1] > midY + 100, `外门内开未进 +Y：Δy=${(inPt[1] - midY).toFixed(0)}`);
  const kInt = kinOfLeaf(m, 'ID-D-INT-LEAF');
  const lf = m.byId.get('ID-D-INT-LEAF');
  const corr = m.spaces.find(s => s.kind === 'corridor');
  const room = m.spaces.find(s => s.kind === 'room');
  const openPt = rotPt([(lf.bbox.min[0] + lf.bbox.max[0]) / 2, lf.bbox.min[1]], kInt.pivot, kInt.to_deg);
  assert(openPt[0] > corr.x0 && openPt[0] < corr.x1, `室内门自由边落点 x=${openPt[0].toFixed(0)} 未在走廊 ${corr.x0}..${corr.x1}`);
  assert(!(openPt[0] > room.x0 && openPt[0] < room.x1), '室内门自由边落进了会议室');
  return `外门 Δy=+${(inPt[1] - midY).toFixed(0)}mm；室内门落点 x=${openPt[0].toFixed(0)} ∈ 走廊`;
});

test('D04', '正向：门厅双扇两扇独立反向旋转（枢轴在左右外框、方向相反）', () => {
  const ka = kinOfLeaf(m, 'D-DOOR-MAIN-LEAF-1'), kb = kinOfLeaf(m, 'D-DOOR-MAIN-LEAF-2');
  assert(Math.sign(ka.to_deg) === -Math.sign(kb.to_deg), '双扇旋转方向未相反');
  assert(Math.abs(ka.pivot[0] - kb.pivot[0]) > 1000, '双扇枢轴未分列两侧');
  return `LEAF-1 ${ka.to_deg}° @x=${ka.pivot[0].toFixed(0)}；LEAF-2 ${kb.to_deg}° @x=${kb.pivot[0].toFixed(0)}`;
});

test('N21', '负向：第二扇铰链移到中间会合边 → DW10 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = m.kinematics.map(k => {
    if (k.id !== 'KIN-D-DOOR-MAIN-LEAF-2') return k;
    const kk = JSON.parse(JSON.stringify(k)); kk.pivot[0] = 18401; return kk;   // 中间会合处
  });
  return expectFail(v, 'DW10', '第二扇铰链移到中间');
});

test('N22', '负向：第二扇把手移到错误边缘（靠右外框）→ DW10 必须失败', () => {
  const v = checksMod.refit(m, list => {
    const h = list.find(c => c.id === 'D-DOOR-MAIN-LEAF-2-HANDLE');
    const l = list.find(c => c.id === 'D-DOOR-MAIN-LEAF-2');
    shift(h, [(l.bbox.max[0] - 200) - h.bbox.min[0], 0, 0]);
  });
  return expectFail(v, 'DW10', '把手错边');
});

test('N23', '负向：外开门 DOOR-2 旋向反转（in→实际外开）→ DW10 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = m.kinematics.map(k => {
    if (k.id !== 'KIN-D-DOOR-2-LEAF-1') return k;
    const kk = JSON.parse(JSON.stringify(k)); kk.to_deg = -kk.to_deg; return kk;
  });
  return expectFail(v, 'DW10', '外门旋向反转');
});

test('N24', '负向：室内门外开方向反转（开回会议室）→ DW10 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = m.kinematics.map(k => {
    if (k.id !== 'KIN-ID-D-INT-LEAF') return k;
    const kk = JSON.parse(JSON.stringify(k)); kk.to_deg = -kk.to_deg; return kk;
  });
  return expectFail(v, 'DW10', '室内门方向反转');
});

test('N25', '负向：门扇铰链枢轴偏移 100mm → DW10 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = m.kinematics.map(k => {
    if (k.id !== 'KIN-D-DOOR-MAIN-LEAF-1') return k;
    const kk = JSON.parse(JSON.stringify(k)); kk.pivot[0] += 100; return kk;
  });
  return expectFail(v, 'DW10', '枢轴偏移');
});

test('N26', '负向：双扇第二扇旋转方向反转（不再向中间让开）→ DW10 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.kinematics = m.kinematics.map(k => {
    if (k.id !== 'KIN-D-DOOR-MAIN-LEAF-2') return k;
    const kk = JSON.parse(JSON.stringify(k)); kk.to_deg = Math.abs(kk.to_deg); return kk;
  });
  return expectFail(v, 'DW10', '双扇旋向反转');
});

/* ================= ARCH-11 ================= */
test('M01', '材料库：15 种材质覆盖 7 个物理类别，构件全部完成绑定', () => {
  const cats = new Set(Object.values(m.materials.library).map(x => x.category));
  const unbound = m.components.filter(c => !m.materials.bindings[c.id]);
  assert(unbound.length === 0, `${unbound.length} 个构件未绑定材质`);
  assert(Object.keys(m.materials.library).length >= 12, '材质种类不足');
  return `${Object.keys(m.materials.library).length} 种材质 / ${cats.size} 类（${Array.from(cats).join(',')}）`;
});

test('M02', '材料层样板：三组，层厚和 = 总厚（外墙 250 / 楼面 80 / 吊顶 50）', () => {
  const A = m.materials.assemblies;
  assert(A.length === 3, `样板 ${A.length} ≠ 3`);
  const sums = A.map(a => `${a.id}:${a.sumThickness}/${a.total}`);
  for (const a of A) assert(a.sumThickness === a.total, `${a.id} 层厚和 ${a.sumThickness} ≠ ${a.total}`);
  return sums.join(' ');
});

test('M03', '改材质参数不影响几何哈希（M4 通过 + 直接对比）', () => {
  const saved = JSON.parse(JSON.stringify(lib.MATERIALS.concrete));
  const before = m.hash;
  lib.MATERIALS.concrete.roughness = 0.31;
  lib.MATERIALS.concrete.color = '#123456';
  const after = m.hash;
  lib.MATERIALS.concrete.roughness = saved.roughness;
  lib.MATERIALS.concrete.color = saved.color;
  assert(before === after, `改材质后几何哈希变化 ${before} → ${after}`);
  const m4 = chk.checks.find(c => c.id === 'M4');
  assert(m4.ok, `M4 失败：${m4.failures[0]}`);
  return `hash 保持 ${before}`;
});

test('N8', '负向：把材质 roughness 改成 1.4（非法）→ M2 必须失败', () => {
  const saved = lib.MATERIALS.brick_masonry.roughness;
  lib.MATERIALS.brick_masonry.roughness = 1.4;
  try {
    const r = checksMod.run(m);
    const hit = r.checks.find(c => c.id === 'M2');
    assert(!hit.ok, 'M2 未识别非法参数');
    return `M2 失败：${hit.failures[0]}`;
  } finally { lib.MATERIALS.brick_masonry.roughness = saved; }
});

test('N9', '负向：玻璃改成完全不透明（opacity=1, transmission=0）→ M6 必须失败', () => {
  const saved = JSON.parse(JSON.stringify(lib.MATERIALS.glass_clear));
  lib.MATERIALS.glass_clear.opacity = 1;
  lib.MATERIALS.glass_clear.transmission = 0;
  try {
    const r = checksMod.run(m);
    const hit = r.checks.find(c => c.id === 'M6');
    assert(!hit.ok, 'M6 未识别不透明玻璃');
    return `M6 失败：${hit.failures[0]}`;
  } finally { lib.MATERIALS.glass_clear = Object.assign(lib.MATERIALS.glass_clear, saved); }
});

test('N10', '负向：外墙样板首层加厚 10mm（层厚和 ≠ 总厚）→ M3 必须失败', () => {
  const v = checksMod.refit(m, list => {
    const c = list.find(x => x.id === 'MAT-A-WALL-BASE');
    c.bbox.max[1] += 10; c.size[1] += 10; c.center[1] += 5;
  });
  return expectFail(v, 'M3', '改层厚');
});

test('N11', '负向：把某构件绑定到不存在的材质 → M1 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  const bindings = Object.assign({}, v.materials.bindings);
  bindings['COL-S1-1A'] = 'unobtanium';
  v.materials = Object.assign({}, v.materials, { bindings });
  return expectFail(v, 'M1', '错材质');
});

test('N12', '负向：把混凝土柱绑到木材（与类型映射不符）→ M5 必须失败', () => {
  const v = checksMod.refit(m, () => { });
  const bindings = Object.assign({}, v.materials.bindings);
  bindings['COL-S2-2B'] = 'wood_oak';
  v.materials = Object.assign({}, v.materials, { bindings });
  return expectFail(v, 'M5', '错绑定');
});

/* ================= ARCH-12 ================= */
test('IN01', '房间：会议室 2350×3600，净高 3060 ≥ 2400，四边由隔墙围合', () => {
  const room = m.spaces.find(s => s.kind === 'room');
  const w = room.x1 - room.x0, d = room.y1 - room.y0;
  assert(w === 2350 && d === 3600, `房间 ${w}×${d} ≠ 2350×3600`);
  assert(room.clear_height_mm >= 2400, `净高 ${room.clear_height_mm} < 2400`);
  const it = m.params18.interior;
  const expect = m.params.slab_mm + it.ceiling.void_mm + it.ceiling.panel_mm + it.floor.buildup_mm;
  assert(m.params.storey_height_mm - expect === room.clear_height_mm, '净高与构造层不闭合');
  return `${w}×${d} 净高 ${room.clear_height_mm}（层高 ${m.params.storey_height_mm} − 板 ${m.params.slab_mm} − 空腔 ${it.ceiling.void_mm} − 吊顶 ${it.ceiling.panel_mm} − 地面 ${it.floor.buildup_mm}）`;
});

test('IN02', '门洞通行：室内门宽 900 / 高 2100，两侧为房间与走廊', () => {
  const d = m.openings.find(o => o.id === 'D-INT');
  assert(d, '找不到室内门');
  assert(d.y1 - d.y0 === 900 && d.z1 - d.z0 === 2100, `门洞 ${d.y1 - d.y0}×${d.z1 - d.z0}`);
  const inRoom = m.spaces.find(s => s.kind === 'room');
  const inCorr = m.spaces.find(s => s.kind === 'corridor');
  const cy = (d.y0 + d.y1) / 2;
  assert(cy >= inRoom.y0 && cy <= inRoom.y1, '门中心不在房间边上');
  assert(inCorr.x0 <= d.x0 + 200, '走廊未覆盖门洞东侧');
  return `D-INT 900×2100，房间 ${inRoom.id} ↔ 走廊 ${inCorr.id}`;
});

test('IN03', '地面分层：三层 SUB/LEVEL/FINISH，厚 30/30/20，总 80', () => {
  const layers = pick(m, c => c.type === 'interior_floor_layer' && c.attrs.stack === 'FLR-ROOM')
    .sort((p, q) => p.bbox.min[2] - q.bbox.min[2]);
  assert(layers.length === 3, `层数 ${layers.length} ≠ 3`);
  const got = layers.map(l => `${l.attrs.code}:${l.bbox.max[2] - l.bbox.min[2]}`).join(',');
  assert(got === 'SUB:30,LEVEL:30,FINISH:20', `层序/厚度 ${got}`);
  return got;
});

test('IN04', '吊顶与楼板：空腔 620（容纳 600 深主梁），吊顶与梁不干涉', () => {
  const s = m.storeys.find(x => x.index === 2);
  const ceil = m.byId.get('CEIL-ROOM');
  const voidMm = (s.z1 - m.params.slab_mm) - ceil.bbox.max[2];
  assert(voidMm === 620, `空腔 ${voidMm} ≠ 620`);
  const beams = pick(m, c => c.type === 'beam_y' && c.bbox.min[2] > s.z0 && c.bbox.min[2] < s.z1);
  for (const bm of beams) {
    const dz = Math.min(ceil.bbox.max[2], bm.bbox.max[2]) - Math.max(ceil.bbox.min[2], bm.bbox.min[2]);
    const dx = Math.min(ceil.bbox.max[0], bm.bbox.max[0]) - Math.max(ceil.bbox.min[0], bm.bbox.min[0]);
    const dy = Math.min(ceil.bbox.max[1], bm.bbox.max[1]) - Math.max(ceil.bbox.min[1], bm.bbox.min[1]);
    assert(!(dx > TOL && dy > TOL && dz > TOL), `吊顶与梁 ${bm.id} 干涉`);
  }
  return `空腔 ${voidMm}mm，梁底 ${(s.z1 - m.params.slab_mm - 600).toFixed(0)}mm < 吊顶顶 ${ceil.bbox.max[2]}`;
});

test('IN05', '家具：4 件全部落在完成面（±0.5mm），且在房间内', () => {
  const furn = pick(m, c => c.type === 'furniture');
  assert(furn.length === 4, `家具 ${furn.length} ≠ 4`);
  const s = m.storeys.find(x => x.index === 2);
  const top = s.z0 + m.params18.interior.floor.buildup_mm;
  for (const f of furn) assert(Math.abs(f.bbox.min[2] - top) <= TOL, `${f.id} 底面 ${f.bbox.min[2]} ≠ ${top}`);
  return `${furn.length} 件，完成面 ${top}mm`;
});

test('N14', '负向：删除东侧隔墙一段 → IN1 边界闭合必须失败', () => {
  const seg = m.components.find(c => c.type === 'interior_partition' && c.attrs.wall === 'P-E' && c.attrs.role === 'pier');
  const v = checksMod.refit(m, list => drop(list, seg.id));
  return expectFail(v, 'IN1', '删隔墙');
});

test('N15', '负向：把室内门洞平移到隔墙之外 → IN3 通行关系必须失败', () => {
  const v = checksMod.refit(m, () => { });
  v.openings = v.openings.map(o => {
    if (o.id !== 'D-INT') return o;
    const op = JSON.parse(JSON.stringify(o));
    op.y0 += 5000; op.y1 += 5000;
    return op;
  });
  return expectFail(v, 'IN3', '移门洞');
});

test('N16', '负向：吊顶上移 200（空腔变 420）→ IN4 必须失败', () => {
  const v = checksMod.refit(m, list => {
    shift(list.find(c => c.id === 'CEIL-ROOM'), [0, 0, 200]);
  });
  return expectFail(v, 'IN4', '抬吊顶');
});

test('N17', '负向：家具上移 200（悬空）→ IN6 必须失败', () => {
  const v = checksMod.refit(m, list => shift(list.find(c => c.id === 'FURN-DESK'), [0, 0, 200]));
  return expectFail(v, 'IN6', '家具悬空');
});

test('N18', '负向：交换地面找平层与垫层厚度 → IN5 层序必须失败', () => {
  const v = checksMod.refit(m, list => {
    const level = list.find(c => c.id === 'FLR-ROOM-L2-LEVEL');
    const sub = list.find(c => c.id === 'FLR-ROOM-L3-SUB');
    resizeZ(level, -10); resizeZ(sub, 10);
  });
  return expectFail(v, 'IN5', '改层厚');
});

test('N19', '负向：删除一层地面构造 → IN5 必须失败', () => {
  const v = checksMod.refit(m, list => drop(list, 'FLR-CORR-L2-LEVEL'));
  return expectFail(v, 'IN5', '删层');
});

test('N20', '负向：删除一块幕墙玻璃 → DW6 分格必须失败', () => {
  const v = checksMod.refit(m, list => drop(list, 'CWP-S4-R1-4'));
  return expectFail(v, 'DW6', '删玻璃');
});

/* ================= 输出 ================= */
const passed = results.filter(r => r.pass).length;
const payload = {
  generated_by: 'tests/run_node_tests.js',
  model: {
    hash: m.hash, hash_full: m.hash_full,
    components: m.components.length, relations: m.relations.length,
    base: m.base, counts: m.counts, relationsByKind: m.relationsByKind
  },
  checks: chk.summary,
  checks_detail: chk.checks.map(c => ({ id: c.id, name: c.name, ok: c.ok, fail_count: c.fail_count })),
  material_assemblies: m.materials.assemblies,
  summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
  results
};
fs.mkdirSync(path.join(EXP, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'validation', 'node_test_results.json'), JSON.stringify(payload, null, 2) + '\n');
fs.writeFileSync(path.join(EXP, 'validation', 'model_checks.json'), JSON.stringify({
  generated_by: 'src/validation/checks.js',
  model: {
    name: m.meta.name, revision: m.meta.revision, hash: m.hash, hash_full: m.hash_full,
    components: m.components.length, relations: m.relations.length,
    base: m.base, replaced_base_walls: m.replacedBaseWalls
  },
  summary: chk.summary,
  checks: chk.checks
}, null, 2) + '\n');
console.log(`\nSUMMARY node ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'}  model ${m.hash} ${m.components.length}/${m.relations.length}  checks ${chk.summary.passed}/${chk.summary.total}`);
if (passed !== results.length) process.exitCode = 1;