/* STAGE19-FINAL-FIX / FIX-08 全量哈希专项测试。
 * 直接调用生产函数 model.hashFullOf / hashGeometryOf，不复刻算法。
 * 输出 validation/hash_test_results.json，不改动既有 Node 37 / FIX 22 口径。 */
const fs = require('fs');
const path = require('path');
const modelMod = require('../src/core/model.js');
const OUT = path.join(__dirname, '..', 'validation');
fs.mkdirSync(OUT, { recursive: true });

const base = modelMod.build({});
const results = [];
function test(id, name, fn) {
  let pass = false, detail = '';
  try { detail = fn() || ''; pass = true; }
  catch (err) { detail = 'FAIL: ' + (err && err.message); }
  results.push({ id, name, pass, detail: String(detail) });
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + name + (detail ? ' — ' + detail : ''));
}
function assert(c, m) { if (!c) throw new Error(m); }
function cloneOf(m) {
  const copy = Object.assign({}, m, {
    components: m.components.map(c => Object.assign({}, c, {
      bbox: { min: c.bbox.min.slice(), max: c.bbox.max.slice() },
      size: c.size.slice(), center: c.center.slice(), attrs: Object.assign({}, c.attrs)
    })),
    construction: JSON.parse(JSON.stringify(m.construction)),
    params: JSON.parse(JSON.stringify(m.params)),
    params04: JSON.parse(JSON.stringify(m.params04)),
    kinematics: JSON.parse(JSON.stringify(m.kinematics))
  });
  return copy;
}
const full = m => modelMod.hashFullOf(m);
const geo = m => modelMod.hashGeometryOf(m);
const baselineFull = base.hash_full, baselineGeo = base.hash;

test('H01', '相同参数重复构建确定性；键顺序无关；几何变更同时改变双哈希', () => {
  const again = modelMod.build({});
  assert(again.hash === baselineGeo && again.hash_full === baselineFull, '重复构建哈希不一致');
  /* 对象键顺序倒置不应影响确定性序列化 */
  const p = modelMod.fullHashPayload(base);
  const rev = { timeline: p.timeline, cameras: p.cameras, kinematics: p.kinematics,
    construction: p.construction, distribution_identity: p.distribution_identity,
    layout_identity: p.layout_identity, geometry: p.geometry, schema: p.schema };
  const units = require('../../ArchitectureFoundation01/src/core/units.js');
  assert(units.hashOf(rev) === baselineFull, '键顺序改变导致 full hash 漂移');
  /* 几何参数变更：加一跨轴网 → geometry 与 full 均变化 */
  const src = base.params04.buildings['BLD-MAIN'];
  const xspans = src.x_spans.concat([src.x_spans[src.x_spans.length - 1] + 7200]);
  const v = modelMod.build({ buildings: Object.assign({}, base.params04.buildings,
    { 'BLD-MAIN': Object.assign({}, src, { x_spans: xspans }) }) });
  assert(v.hash !== baselineGeo, '几何变更未改变 geometry hash');
  assert(v.hash_full !== baselineFull, '几何变更未改变 full hash');
  return `geo=${baselineGeo} full=${baselineFull} 确定性/键顺序/几何敏感性均通过`;
});

test('H02', '负向：P3 步骤顺序篡改 → full hash 变化，geometry hash 不变', () => {
  const m = cloneOf(base);
  const s = m.construction.p3_steps;
  assert(s.length > 2, 'P3 步骤不足');
  m.construction.p3_steps = [s[1], s[0]].concat(s.slice(2));
  assert(full(m) !== baselineFull, '步骤顺序篡改未被 full hash 捕获');
  assert(geo(m) === baselineGeo, '非几何篡改错误改变 geometry hash');
  return '步骤 P3-01/P3-02 对调 → full 变化、geo 不变';
});

test('H03', '负向：构件 install_step 映射篡改 → full hash 变化，geometry hash 不变', () => {
  const m = cloneOf(base);
  const ids = Object.keys(m.construction.componentInstallStep);
  const id = ids.find(x => m.construction.componentInstallStep[x] === 'P3-01');
  assert(id, '找不到 P3-01 构件');
  m.construction.componentInstallStep[id] = 'P3-36';
  assert(full(m) !== baselineFull, 'install_step 篡改未被 full hash 捕获');
  assert(geo(m) === baselineGeo, '非几何篡改错误改变 geometry hash');
  return `${id} P3-01→P3-36 → full 变化、geo 不变`;
});

test('H04', '负向：安装帧区间篡改 → full hash 变化，geometry hash 不变', () => {
  const m = cloneOf(base);
  m.construction.p3_steps[0].frame_start += 3;
  m.construction.p3_steps[0].frame_end += 5;
  assert(full(m) !== baselineFull, '安装帧区间篡改未被 full hash 捕获');
  assert(geo(m) === baselineGeo, '非几何篡改错误改变 geometry hash');
  return 'P3-01 [84,86]→[87,91] → full 变化、geo 不变';
});

test('H05', '负向：相机关键帧篡改 → full hash 变化，geometry hash 不变', () => {
  const m = cloneOf(base);
  const kf = m.params.cameras.path.find(k => k.f === 160);
  assert(kf, '缺 f160 关键帧');
  kf.pos = [kf.pos[0] + 10, kf.pos[1], kf.pos[2]];
  assert(full(m) !== baselineFull, '相机关键帧篡改未被 full hash 捕获');
  assert(geo(m) === baselineGeo, '非几何篡改错误改变 geometry hash');
  return `f160 pos x ${kf.pos[0] - 10}→${kf.pos[0]} → full 变化、geo 不变`;
});

const passed = results.filter(r => r.pass).length;
const summary = { total: results.length, passed, failed: results.length - passed, ok: passed === results.length,
  geometry_hash: baselineGeo, full_hash: baselineFull, schema: 'stage19-full-v2' };
fs.writeFileSync(path.join(OUT, 'hash_test_results.json'), JSON.stringify({ summary, results }, null, 2));
console.log('SUMMARY', JSON.stringify(summary));
process.exitCode = summary.ok ? 0 : 1;
