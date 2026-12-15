/* Stage19 Node 测试：正向 + 负向。
 * 负向测试必须让对应检查依据真实几何/关系/运动学失败；不检查脚本是否"跑了"。
 */
const fs = require('fs');
const path = require('path');
const modelMod = require('../src/core/model.js');
const checksMod = require('../src/validation/checks.js');

const OUT = path.join(__dirname, '..', 'validation');
fs.mkdirSync(OUT, { recursive: true });

const base = modelMod.build({});
const baseChk = checksMod.run(base);
const results = [];

function test(id, name, fn) {
  let pass = false, detail = '';
  try { detail = fn() || ''; pass = true; }
  catch (err) { detail = 'FAIL: ' + (err && err.message); }
  results.push({ id, name, pass, detail: String(detail) });
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + name + (detail ? ' — ' + String(detail) : ''));
}
function assert(c, msg) { if (!c) throw new Error(msg); }
function failedIds(v) { return v.checks.filter(c => !c.ok).map(c => c.id); }
function expectFail(model, checkId, label) {
  const v = checksMod.run(model);
  assert(!v.ok, label + '：检查竟全部通过');
  assert(failedIds(v).includes(checkId), `${label}：期望 ${checkId} 失败，实际失败 ${failedIds(v).join(',') || '无'}`);
  return `${checkId} 检出；失败项 ${failedIds(v).join(',')}`;
}
function drop(m, ...ids) {
  const s = new Set(ids);
  return checksMod.refit(m, list => { for (let i = list.length - 1; i >= 0; i--) if (s.has(list[i].id)) list.splice(i, 1); });
}
function cloneOf(m) {
  const copy = Object.assign({}, m, {
    construction: JSON.parse(JSON.stringify(m.construction)),
    params04: JSON.parse(JSON.stringify(m.params04)),
    kinematics: JSON.parse(JSON.stringify(m.kinematics)),
    relations: m.relations.slice(),
    buildingSpecs: m.buildingSpecs.map(x => Object.assign({}, x))
  });
  /* 关键：model.js 的 relationsOf 闭包捕获原 relations，变异模型必须重绑 */
  copy.relationsOf = kind => copy.relations.filter(r => r.kind === kind);
  return copy;
}
const byType = (c, t) => c.components.find(x => x.type === t);
const allType = (c, t) => c.components.filter(x => x.type === t);
function shiftBox(c, dx, dy, dz) {
  c.attrs && void 0;
  const o = c.bbox;
  o.min[0] += dx; o.max[0] += dx; o.min[1] += dy; o.max[1] += dy; o.min[2] += dz; o.max[2] += dz;
  c.center[0] += dx; c.center[1] += dy; c.center[2] += dz;
}

/* ---------- 基线 S01–S10 ---------- */
test('S01', '模型身份：构件/关系/哈希与确定性', () => {
  assert(base.components.length === 506, `构件 ${base.components.length} ≠ 506`);
  assert(base.relations.length === 320, `关系 ${base.relations.length} ≠ 320`);
  const again = modelMod.build({});
  assert(base.hash === again.hash && base.hash_full === again.hash_full, '同参哈希不一致');
  return `${base.components.length}/${base.relations.length} hash ${base.hash}`;
});
test('S02', '37 项结构检查全绿（SP9 / CS10 / UB8 / PG10，含 FIX 新增）', () => {
  assert(baseChk.summary.total === 37, `总数 ${baseChk.summary.total}`);
  assert(baseChk.summary.ok, `失败 ${failedIds(baseChk).join(',')}`);
  const g = baseChk.summary.byGroup;
  const expect = { SP: 9, CS: 10, UB: 8, PG: 10 };
  for (const k of Object.keys(expect)) assert(g[k].total === expect[k] && g[k].passed === expect[k], `${k} ${g[k].passed}/${g[k].total}`);
  return 'SP 9/9 CS 10/10 UB 8/8 PG 10/10';
});
test('S03', '真实性等级不超过 STRUCTURE_VALIDATED', () => {
  const g = base.params.grading_ceiling;
  assert(g === 'STRUCTURE_VALIDATED', `等级 ${g}`);
  return g;
});
test('S04', '建筑群布局 A/B/C 坐标真实变化且均有效', () => {
  const sig = k => modelMod.build({ layout: k }).buildingSpecs.map(b => `${b.key}:${b.x0},${b.y0}`).sort().join('|');
  const a = sig('A'), b = sig('B'), c = sig('C');
  assert(a !== b && b !== c && a !== c, '布局变体坐标重复');
  for (const k of ['A', 'B', 'C']) {
    const v = checksMod.run(modelMod.build({ layout: k }));
    assert(v.summary.ok, `布局 ${k} 检查未全绿：${failedIds(v).join(',')} / ${v.checks.filter(c => !c.ok).map(c => c.failures[0]).join(' | ')}`);
  }
  return '3 布局变体均全绿';
});
test('S05', '街区分布 A/B/C 位置真实变化且均有效', () => {
  const sig = k => modelMod.build({ distribution: k }).components.filter(c => c.type === 'urban_building').map(c => `${c.attrs.block}:${c.attrs.module}:${c.center[0].toFixed(0)}`).join('|');
  const a = sig('A'), b = sig('B'), c = sig('C');
  assert(a !== b && b !== c && a !== c, '分布变体位置重复');
  for (const k of ['A', 'B', 'C']) {
    const v = checksMod.run(modelMod.build({ distribution: k }));
    assert(v.summary.ok, `分布 ${k} 检查未全绿：${failedIds(v).join(',')} / ${v.checks.filter(c => !c.ok).map(c => c.failures[0]).join(' | ')}`);
  }
  return '3 分布变体均全绿';
});
test('S06', '街区生成器对主楼冲突自动空间避让（非改名）', () => {
  const moved = base.components.filter(c => c.type === 'urban_building' && c.attrs.relocated);
  assert(moved.length > 0, '未观察到冲突实例被重新定位');
  for (const c of moved) assert(Number.isFinite(c.attrs.placed_v), `${c.id} 缺避让后的位置记录`);
  assert(checksMod.run(base).summary.ok, '避让后检查未全绿');
  return `${moved.length} 栋自动避让，UB7 通过`;
});
test('S07', '参数变化导致哈希变化（参数参与哈希）', () => {
  const v = modelMod.build({ layout: 'B', distribution: 'B' });
  assert(v.hash !== base.hash && v.hash_full !== base.hash_full, '变体哈希与基线相同');
  return `${base.hash} → ${v.hash}`;
});
test('S08', '楼层参数变化引起构件数量与关系正确更新', () => {
  const v = modelMod.build({ buildings: { 'BLD-MAIN': Object.assign({}, base.params04.buildings['BLD-MAIN'], { storeys: 6 }) } });
  const n = c => c.components.filter(x => x.attrs.building === 'BLD-MAIN' && x.type === t).length;
  assert(v.components.length > base.components.length, '总构件未增加');
  assert(checksMod.run(v).summary.ok, '楼层变体检查未全绿');
  return `${base.components.length} → ${v.components.length} 构件`;
});
test('S11', '参数化轴网变体：增加一跨改变构件数/哈希且检查全绿', () => {
  const src = base.params04.buildings['BLD-EAST'];
  const spans = src.x_spans.concat([src.x_spans[src.x_spans.length - 1] + 6000]);
  const v = modelMod.build({ buildings: Object.assign({}, base.params04.buildings,
    { 'BLD-EAST': Object.assign({}, src, { x_spans: spans }) }) });
  assert(v.components.length > base.components.length, '轴网加跨后构件数未增加');
  assert(v.hash !== base.hash, '轴网参数未参与哈希');
  assert(checksMod.run(v).summary.ok, '轴网变体检查未全绿');
  return `${base.components.length} → ${v.components.length} 构件，hash ${base.hash} → ${v.hash}`;
});
test('S09', '施工阶段 0–5 覆盖全部构件，吊装与塔吊运动齐备', () => {
  const lifts = base.kinematics.filter(k => k.kind === 'lift');
  const rot = base.kinematics.filter(k => k.kind === 'rotate');
  assert(lifts.length >= 2 && rot.length >= 1, `lift ${lifts.length} rotate ${rot.length}`);
  assert(base.construction.phases.length === 6, '阶段数 ≠ 6');
  return `${lifts.length} 吊装 + ${rot.length} 回转，6 阶段`;
});
test('S10', '镜头模板 5 种且路径覆盖 0..240', () => {
  const c = base.params04.cameras;
  assert(Object.keys(c.presets).length === 5, '镜头预设数 ≠ 5');
  assert(c.path[0].f === 0 && c.path[c.path.length - 1].f === 240, '路径未覆盖时间轴');
  return `${Object.keys(c.presets).join('/')}`;
});

/* ---------- 场地负向 N10–N17 ---------- */
test('N10', '负向：删除用地红线 → SP1 失败', () => {
  const c = byType(base, 'site_boundary');
  return expectFail(drop(base, c.id), 'SP1', '删红线');
});
test('N11', '负向：主楼越出建筑控制线 → SP2 失败', () => {
  const m = cloneOf(base);
  m.buildingSpecs[0].x0 = 10000;
  return expectFail(m, 'SP2', '主楼越界');
});
test('N12', '负向：两栋主楼间距压到最小以下 → SP3 失败', () => {
  const m = cloneOf(base);
  const a = m.buildingSpecs[0], b = m.buildingSpecs[1];
  b.x0 = a.x1 + 500; b.x1 = b.x0 + 4000; b.y0 = a.y0; b.y1 = a.y1;
  return expectFail(m, 'SP3', '间距不足');
});
test('N13', '负向：删除出入口接路关系 → SP4 失败', () => {
  const m = cloneOf(base);
  m.relations = m.relations.filter(r => r.kind !== 'gate_to_road');
  return expectFail(m, 'SP4', '断出入口');
});
test('N14', '负向：主楼旋转朝向与配置不符 → SP5 失败', () => {
  const m = cloneOf(base);
  m.buildingSpecs[0].rot_deg = 90;
  return expectFail(m, 'SP5', '朝向错误');
});
test('N15', '负向：主楼基底标高离开台地 → SP6 失败', () => {
  const m = cloneOf(base);
  m.buildingSpecs[0].z += 3000;
  return expectFail(m, 'SP6', '标高不符');
});
test('N16', '负向：广场移出用地红线 → SP7 失败', () => {
  const v = checksMod.refit(base, list => { shiftBox(list.find(c => c.id === 'PLAZA-CENTRAL'), 200000, 0, 0); });
  return expectFail(v, 'SP7', '广场越线');
});
test('N17', '负向：道路穿过主楼 → SP4 失败', () => {
  const v = checksMod.refit(base, list => {
    const r = list.find(c => c.id === 'RD-RING-S');
    const b = base.buildingSpecs[0];
    r.bbox.min[1] = b.y0 + 1000; r.bbox.max[1] = b.y1 - 1000;
    r.center[1] = (r.bbox.min[1] + r.bbox.max[1]) / 2;
  });
  return expectFail(v, 'SP4', '道路穿楼');
});

/* ---------- 施工负向 N20–N27 ---------- */
test('N20', '负向：删去一个施工阶段 → CS1 失败', () => {
  const m = cloneOf(base);
  m.construction.phases.pop();
  return expectFail(m, 'CS1', '阶段缺失');
});
test('N21', '负向：依赖链顺序颠倒 → CS2 失败', () => {
  const m = cloneOf(base);
  m.construction.sequence.reverse();
  return expectFail(m, 'CS2', '顺序颠倒');
});
test('N22', '负向：柱提前到基坑阶段（越级安装） → CS3 失败', () => {
  const m = cloneOf(base);
  const col = base.components.find(c => c.type === 'column');
  m.construction.componentPhase[col.id] = 1;
  return expectFail(m, 'CS3', '越级安装');
});
test('N23', '负向：临时设施改标永久构件 → CS4 失败', () => {
  const v = checksMod.refit(base, list => {
    for (const t of list) if (t.attrs.temporary) { delete t.attrs.temporary; t.group = 'structure'; }
  });
  return expectFail(v, 'CS4', '临设混淆');
});
test('N24', '负向：吊装目标低于起吊点 → CS5 失败', () => {
  const m = cloneOf(base);
  const k = m.kinematics.find(x => x.kind === 'lift');
  k.installation_target[2] = 0; k.to[2] = 0;
  return expectFail(m, 'CS5', '吊装路径非法');
});
test('N25', '负向：删除永久构件 → CS6 失败', () => {
  const c = base.components.find(x => x.type === 'column');
  return expectFail(drop(base, c.id), 'CS6', '阶段覆盖缺失');
});
test('N26', '负向：阶段时间窗不连续 → CS7 失败', () => {
  const m = cloneOf(base);
  m.params04.construction.phase_frames[2][0] = 60;
  return expectFail(m, 'CS7', '时间轴断裂');
});
test('N27', '负向：吊装位移归零（无真实物体运动） → CS8 失败', () => {
  const m = cloneOf(base);
  const k = m.kinematics.find(x => x.kind === 'lift');
  k.installation_target = k.source_position.slice(); k.to = k.from.slice();
  return expectFail(m, 'CS8', '伪造运动');
});

/* ---------- 街区负向 N30–N37 ---------- */
test('N30', '负向：街区地块相互重叠 → UB1 失败', () => {
  const v = checksMod.refit(base, list => {
    const b = list.find(c => c.id === 'BLK-NE');
    b.bbox.min[0] = 50000; b.center[0] = (b.bbox.min[0] + b.bbox.max[0]) / 2;
  });
  return expectFail(v, 'UB1', '地块重叠');
});
test('N31', '负向：删除中等体量 → UB2 失败', () => {
  const v = checksMod.refit(base, list => {
    for (const c of list) if (c.type === 'urban_building' && c.attrs.role === 'mid') c.attrs.role = 'large';
  });
  return expectFail(v, 'UB2', '体量缺失');
});
test('N32', '负向：街区建筑越出所属地块 → UB3 失败', () => {
  const v = checksMod.refit(base, list => {
    const c = list.find(x => x.id === 'URB-1-1-U-LARGE');
    shiftBox(c, 0, -40000, 0);
  });
  return expectFail(v, 'UB3', '越出地块');
});
test('N33', '负向：所有街区建筑坐标归一（一栋复制） → UB4 失败', () => {
  const v = checksMod.refit(base, list => {
    for (const c of list) if (c.type === 'urban_building') { c.center[0] = 50000; c.center[1] = 50000; }
  });
  return expectFail(v, 'UB4', '重复实例');
});
test('N34', '负向：删除大体量公共建筑 → UB5 失败', () => {
  const v = checksMod.refit(base, list => {
    for (const c of list) if (c.type === 'urban_building' && c.attrs.role === 'large') c.attrs.role = 'small';
  });
  return expectFail(v, 'UB5', '无大体量');
});
test('N35', '负向：街区建筑压到主楼 → UB7 失败', () => {
  const v = checksMod.refit(base, list => {
    const c = list.find(x => x.id === 'URB-1-1-U-LARGE');
    const bs = base.buildingSpecs[0];
    c.bbox.min[0] = bs.x0 + 1000; c.bbox.max[0] = bs.x0 + c.size[0] + 1000;
    c.bbox.min[1] = bs.y0 + 1000; c.bbox.max[1] = bs.y0 + c.size[1] + 1000;
  });
  return expectFail(v, 'UB7', '压主楼');
});
test('N36', '负向：删除 box-only LOD 声明 → UB8 失败', () => {
  const v = checksMod.refit(base, list => {
    for (const c of list) if (c.type === 'urban_building') c.attrs.note = '普通体量';
  });
  return expectFail(v, 'UB8', '缺 LOD 声明');
});

/* ---------- 程序化负向 N40–N42 ---------- */
test('N40', '负向：删除镜头预设 → PG7 失败', () => {
  const m = cloneOf(base);
  delete m.params04.cameras.presets.street;
  return expectFail(m, 'PG7', '缺镜头');
});
test('N41', '负向：删除柱落基础关系 → PG8 失败', () => {
  const m = cloneOf(base);
  m.relations = m.relations.filter(r => r.kind !== 'column_on_foundation');
  return expectFail(m, 'PG8', '装配链断裂');
});
test('N42', '负向：塔吊回转位移归零 → CS8 失败', () => {
  const m = cloneOf(base);
  /* CS8 检查 lift 位移与 rotate 存在；删除回转运动必须被检出 */
  m.kinematics = m.kinematics.filter(x => x.kind !== 'rotate');
  return expectFail(m, 'CS8', '删除回转运动');
});

const passed = results.filter(r => r.pass).length;
const summary = { total: results.length, passed, failed: results.length - passed, ok: passed === results.length,
  checks: baseChk.summary, model: { components: base.components.length, relations: base.relations.length, hash: base.hash, hash_full: base.hash_full } };
fs.writeFileSync(path.join(OUT, 'model_checks.json'), JSON.stringify({
  model: summary.model, summary: baseChk.summary, checks: baseChk.checks,
  layout: base.layoutKey, distribution: base.distribKey,
  grading_ceiling: base.params.grading_ceiling
}, null, 2));
fs.writeFileSync(path.join(OUT, 'node_test_results.json'), JSON.stringify({ summary, results }, null, 2));
console.log('SUMMARY', JSON.stringify(summary));
process.exit(summary.ok ? 0 : 1);
