/* Stage19-FIX 专项负向测试。
 * 每项 FIX 的负向变异必须被对应结构检查捕获；证明系统识别错误，而非只检查移动。
 * 输出 validation/fix_test_results.json，不修改既有 36 项 Node 测试。 */
const fs = require('fs');
const path = require('path');
const modelMod = require('../src/core/model.js');
const checksMod = require('../src/validation/checks.js');
const OUT = path.join(__dirname, '..', 'validation');
fs.mkdirSync(OUT, { recursive: true });

const base = modelMod.build({ layout: 'C' }); // 旋转建筑所在的布局
const results = [];
function test(id, name, fn) {
  let pass = false, detail = '';
  try { detail = fn() || ''; pass = true; }
  catch (err) { detail = 'FAIL: ' + (err && err.message); }
  results.push({ id, name, pass, detail: String(detail) });
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + name + (detail ? ' — ' + detail : ''));
}
function assert(c, m) { if (!c) throw new Error(m); }
const failedIds = v => v.checks.filter(c => !c.ok).map(c => c.id);
function expectFail(model, checkId, label) {
  const v = checksMod.run(model);
  assert(!v.ok, label + '：检查竟全部通过');
  assert(failedIds(v).includes(checkId), `${label}：期望 ${checkId} 失败，实际 ${failedIds(v).join(',') || '无'}`);
  return `${checkId} 检出；失败项 ${failedIds(v).join(',')}`;
}
function cloneOf(m) {
  const copy = Object.assign({}, m, {
    components: m.components.map(c => Object.assign({}, c, {
      bbox: { min: c.bbox.min.slice(), max: c.bbox.max.slice() },
      size: c.size.slice(), center: c.center.slice(), attrs: Object.assign({}, c.attrs)
    })),
    construction: JSON.parse(JSON.stringify(m.construction)),
    params04: JSON.parse(JSON.stringify(m.params04)),
    kinematics: JSON.parse(JSON.stringify(m.kinematics)),
    relations: m.relations.slice(),
    buildingSpecs: m.buildingSpecs.map(x => Object.assign({}, x))
  });
  copy.byId = new Map(copy.components.map(c => [c.id, c]));
  copy.relationsOf = kind => copy.relations.filter(r => r.kind === kind);
  return copy;
}
const componentsOfType = (m, t) => m.components.filter(c => c.type === t);

/* ---------- FIX-01 建筑完整旋转 ---------- */
test('FX01-N1', '负向：仅旋转外围墙，内部结构保持原方向 → PG10 失败', () => {
  const m = cloneOf(base);
  /* 把 BLD-EAST 内部柱/梁/板/基础挪回未旋转的旧轴网（保留外墙/屋面旋转） */
  const spec = m.params04.buildings['BLD-EAST'];
  const W = spec.x_spans[spec.x_spans.length - 1], D = spec.y_spans[spec.y_spans.length - 1];
  for (const c of m.components) {
    if (c.attrs.building !== 'BLD-EAST') continue;
    if (['column', 'beam', 'slab', 'foundation'].indexOf(c.type) < 0) continue;
    if (!c.attrs.local_center) continue;
    const lc = c.attrs.local_center;
    const dx = (136000 + lc[0]) - c.center[0], dy = (48000 + lc[1]) - c.center[1];
    c.bbox.min[0] += dx; c.bbox.max[0] += dx; c.bbox.min[1] += dy; c.bbox.max[1] += dy;
    c.center[0] += dx; c.center[1] += dy;
  }
  return expectFail(m, 'PG10', '只转外墙');
});
test('FX01-N2', '负向：仅旋转屋面，柱梁板未旋转 → PG10 失败', () => {
  const m = cloneOf(base);
  /* 屋面已随 xf 变换（旋转正确）；把柱梁板全部移回原始轴网，制造"只转屋面"错误 */
  const spec = m.params04.buildings['BLD-EAST'];
  for (const c of m.components) {
    if (c.attrs.building !== 'BLD-EAST') continue;
    if (['column', 'beam', 'slab', 'foundation'].indexOf(c.type) < 0 || !c.attrs.local_center) continue;
    const lc = c.attrs.local_center;
    const dx = (136000 + lc[0]) - c.center[0], dy = (48000 + lc[1]) - c.center[1];
    c.bbox.min[0] += dx; c.bbox.max[0] += dx; c.bbox.min[1] += dy; c.bbox.max[1] += dy;
    c.center[0] += dx; c.center[1] += dy;
  }
  return expectFail(m, 'PG10', '只转屋面');
});
test('FX01-N3', '负向：旋转后柱超出 footprint → PG10 失败', () => {
  const m = cloneOf(base);
  const col = m.components.find(c => c.attrs.building === 'BLD-EAST' && c.type === 'column');
  col.center[0] += 30000; col.bbox.min[0] += 30000; col.bbox.max[0] += 30000;
  return expectFail(m, 'PG10', '柱越出 footprint');
});
test('FX01-N4', '负向：旋转后梁柱关系失效（world_center 不一致） → PG10 失败', () => {
  const m = cloneOf(base);
  const col = m.components.find(c => c.attrs.building === 'BLD-EAST' && c.type === 'column' && c.attrs.world_center);
  col.attrs.world_center = [col.center[0] + 5000, col.center[1] + 5000];
  return expectFail(m, 'PG10', '梁柱变换不一致');
});
test('FX01-N5', '负向：buildingSpecs 仍用未旋转旧范围 → PG10 失败', () => {
  const m = cloneOf(base);
  const bs = m.buildingSpecs.find(b => b.key === 'BLD-EAST');
  const spec = m.params04.buildings['BLD-EAST'];
  bs.x1 = bs.x0 + spec.x_spans[spec.x_spans.length - 1];
  bs.y1 = bs.y0 + spec.y_spans[spec.y_spans.length - 1];
  return expectFail(m, 'PG10', 'buildingSpecs 旧范围');
});

/* ---------- FIX-02 吊装安装几何 ---------- */
const liftOf = (m, objectId) => m.kinematics.find(k => k.kind === 'lift' && k.object_id === objectId);
test('FX02-N1', '负向：柱终点降低一个构件高度 → CS5 失败', () => {
  const m = cloneOf(base);
  const k = liftOf(m, 'BLD-MAIN-F1-COL-1A');
  const h = k.expected_component_bbox.max[2] - k.expected_component_bbox.min[2];
  k.installation_target[2] -= h; k.to[2] -= h;
  return expectFail(m, 'CS5', '柱终点偏低');
});
test('FX02-N2', '负向：梁终点偏移一个轴跨 → CS5 失败', () => {
  const m = cloneOf(base);
  const k = liftOf(m, 'BLD-MAIN-F1-BM-1A-2A');
  k.installation_target[0] += 7200; k.to[0] += 7200;
  return expectFail(m, 'CS5', '梁终点跨轴');
});
test('FX02-N3', '负向：梁终点降到地面以下 → CS5 失败', () => {
  const m = cloneOf(base);
  const k = liftOf(m, 'BLD-MAIN-F1-BM-1A-2A');
  k.installation_target[2] = -500; k.to[2] = -500;
  return expectFail(m, 'CS5', '梁终点地下');
});
test('FX02-N4', '负向：目标构件 ID 错误 → CS5 失败', () => {
  const m = cloneOf(base);
  const k = liftOf(m, 'BLD-MAIN-F1-COL-1A');
  k.object_id = 'NOT-EXIST'; k.object = 'NOT-EXIST';
  return expectFail(m, 'CS5', '目标ID错误');
});
test('FX02-N5', '负向：目标位置与实际 bbox 不一致 → CS5 失败', () => {
  const m = cloneOf(base);
  const k = liftOf(m, 'BLD-MAIN-F1-COL-1A');
  k.expected_component_bbox.min[0] += 500; // 篡改目标 bbox
  return expectFail(m, 'CS5', 'bbox不一致');
});
test('FX02-P1', '正向：柱底与基础顶吻合、梁端与柱支承吻合 → CS9 通过', () => {
  const v = checksMod.run(base);
  assert(!failedIds(v).includes('CS9'), 'CS9 竟失败：' + v.checks.filter(c => c.id === 'CS9').map(c => c.failures).join('|'));
  const colLift = liftOf(base, 'BLD-MAIN-F1-COL-1A');
  const beamLift = liftOf(base, 'BLD-MAIN-F1-BM-1A-2A');
  return `柱底 gap=${colLift.support_check.gap_mm}mm 梁端 gap=${beamLift.support_check.ends.map(e => e.planar_gap_mm).join('/')}mm`;
});

/* ---------- FIX-03 逐层施工 ---------- */
test('FX03-N1', '负向：梁先于柱安装（rank 倒置） → CS10 失败', () => {
  const m = cloneOf(base);
  const steps = m.construction.p3_steps;
  const same = steps.filter(s => s.building === 'BLD-MAIN' && s.storey === 1);
  const col = same.find(s => s.rank === 1), bm = same.find(s => s.rank === 2);
  const tmp = col.frame_start; col.frame_start = bm.frame_start; bm.frame_start = tmp;
  return expectFail(m, 'CS10', '梁先于柱');
});
test('FX03-N2', '负向：楼板先于梁安装 → CS10 失败', () => {
  const m = cloneOf(base);
  const same = m.construction.p3_steps.filter(s => s.building === 'BLD-MAIN' && s.storey === 1);
  const bm = same.find(s => s.rank === 2), sl = same.find(s => s.rank === 4);
  const tmp = bm.frame_start; bm.frame_start = sl.frame_start; sl.frame_start = tmp;
  return expectFail(m, 'CS10', '板先于梁');
});
test('FX03-N3', '负向：上层柱早于下层结构完成 → CS10 失败', () => {
  const m = cloneOf(base);
  const up = m.construction.p3_steps.find(s => s.building === 'BLD-MAIN' && s.storey === 2 && s.rank === 1);
  up.frame_start = 84; // 提前到首层开始
  return expectFail(m, 'CS10', '上层柱越级');
});
test('FX03-N4', '负向：删除中间施工步骤 → CS10 失败', () => {
  const m = cloneOf(base);
  const target = m.construction.p3_steps[5];
  m.construction.p3_steps = m.construction.p3_steps.filter(s => s.id !== target.id);
  return expectFail(m, 'CS10', '删中间步骤');
});
test('FX03-N5', '负向：构件安装时间早于前置步骤 → CS10 失败', () => {
  const m = cloneOf(base);
  const step = m.construction.p3_steps.find(s => s.building === 'BLD-MAIN' && s.storey === 1 && s.rank === 2);
  step.frame_start = 0; // 早于 P3 窗口
  return expectFail(m, 'CS10', '时间早于前置');
});

/* ---------- FIX-04 坡道几何 ---------- */
function rampSurfaceOf(m) { return m.components.find(c => c.id === 'SITE-RAMP').attrs.surface; }
test('FX04-N1', '负向：坡道反向（终点标高低于起点） → SP9 失败', () => {
  const m = cloneOf(base);
  const sf = rampSurfaceOf(m);
  sf.start = [151500, 65200, 600]; sf.end = [151500, 72400, 0];
  sf.rise_mm = -600;
  sf.vertices[0][2] = 600; sf.vertices[1][2] = 600; sf.vertices[2][2] = 0; sf.vertices[3][2] = 0;
  return expectFail(m, 'SP9', '坡道反向');
});
test('FX04-N2', '负向：终点标高错误（未接高台地） → SP9 失败', () => {
  const m = cloneOf(base);
  const sf = rampSurfaceOf(m);
  sf.end = [151500, 72400, 300]; sf.vertices[2][2] = 300; sf.vertices[3][2] = 300;
  return expectFail(m, 'SP9', '终点标高错');
});
test('FX04-N3', '负向：坡面长度错误（顶点与配置不符） → SP9 失败', () => {
  const m = cloneOf(base);
  const sf = rampSurfaceOf(m);
  sf.vertices[2][1] = 65200 + 100; // 缩短水平投影，顶点不再对应 end
  return expectFail(m, 'SP9', '坡面长度错');
});
test('FX04-N4', '负向：坡道与台地脱开（起点标高错） → SP9 失败', () => {
  const m = cloneOf(base);
  const sf = rampSurfaceOf(m);
  sf.start = [151500, 65200, 200]; sf.vertices[0][2] = 200; sf.vertices[1][2] = 200;
  return expectFail(m, 'SP9', '坡道脱开');
});
test('FX04-N5', '负向：坡面被水平盒替代（顶点无高差） → SP9 失败', () => {
  const m = cloneOf(base);
  const sf = rampSurfaceOf(m);
  for (const v of sf.vertices) v[2] = 0;
  return expectFail(m, 'SP9', '水平盒替代');
});

/* ---------- FIX-06 相机关键帧 ---------- */
test('FX06-N1', '负向：f160 缺 pos/target（旧问题） → PG9 失败', () => {
  const m = cloneOf(base);
  const p = m.params04.cameras.path.find(x => x.f === 160);
  delete p.pos; delete p.target; p.dir = [0.4, -0.6, 0.8];
  return expectFail(m, 'PG9', 'f160 缺坐标');
});

const passed = results.filter(r => r.pass).length;
const summary = { total: results.length, passed, failed: results.length - passed, ok: passed === results.length };
fs.writeFileSync(path.join(OUT, 'fix_test_results.json'), JSON.stringify({ summary, results }, null, 2));
console.log('SUMMARY', JSON.stringify(summary));
process.exit(summary.ok ? 0 : 1);
