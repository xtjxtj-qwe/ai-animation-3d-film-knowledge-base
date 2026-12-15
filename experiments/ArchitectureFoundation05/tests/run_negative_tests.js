'use strict';
// ARCH-17 negative tests: each case mutates a real generated model (or temp config) and asserts the target check fails.
const { EXP_DIR, P, M, C, cloneModel, mutate, syncBox, shift, removeRel, writeJson, runOnly } = require('./helpers.js');
const path = require('node:path');
const fs = require('node:fs');

const cases = [];
const add = (id, targetCheck, scenario, desc, fn) => cases.push({ id, targetCheck, scenario, desc, fn });

add('NEG-01', 'OV4', 'A', '删除柱—基础关系（缺失连接）', m => { removeRel(m, 'column_on_foundation', r => r.from === 'A-11-COL'); });
add('NEG-02', 'OV5', 'A', '构件越级声明 validated=true', m => { m.byId.get('A-11-ISO-STEP1').attrs.validated = true; });
add('NEG-03', 'SH2', 'A', '删除独立基础上阶（缺失构件）', m => { m.components = m.components.filter(c => c.id !== 'A-11-ISO-STEP2'); m.byId.delete('A-11-ISO-STEP2'); });
add('NEG-04', 'SH3', 'TYPES', '墙体移出条形基础范围', m => { shift(m.byId.get('T-STR-WALL'), 400, 0, 0); });
add('NEG-05', 'SH4', 'TYPES', '联合基础少一根柱的连接关系', m => { removeRel(m, 'column_on_foundation', r => r.to === 'T-COM-COM-FOOTING'); });
add('NEG-06', 'SH5', 'B', '剪力墙越出筏板边界', m => { shift(m.byId.get('B-WALL-S1-1'), 3000, 0, 0); });
add('NEG-07', 'SH6', 'TYPES', '向箱形基础空腔填入实体（实心块冒充箱体）', m => {
  const base = m.byId.get('T-BOX-BOX-BASE'), v = m.spaces.find(s => s.kind === 'box_void');
  const filler = JSON.parse(JSON.stringify(base));
  filler.id = 'T-BOX-FILLER'; filler.bbox = { min: [v.x0, v.y0, v.z0], max: [v.x1, v.y1, v.z1] }; syncBox(filler); filler.group = 'structure';
  m.components.push(filler); m.byId.set(filler.id, filler);
});
add('NEG-08', 'SH7', 'A', '删除一根基础梁（缺失构件）', m => { m.components = m.components.filter(c => c.id !== 'A-FB-X-11'); });
add('NEG-09', 'SH8', 'TYPES', '删除条形基础整组（类型缺失）', m => { m.components = m.components.filter(c => !c.id.startsWith('T-STR-')); });
add('NEG-10', 'DP1', 'C', '桩型写成未分类值', m => { m.byId.get('C-1-PILE-1').attrs.pile_type = 'unknown'; });
add('NEG-11', 'DP2', 'C', '桩长参数与几何长度不一致', m => { m.byId.get('C-1-PILE-1').attrs.length_mm += 100; });
add('NEG-12', 'DP3', 'C', '相邻桩距缩小到 2.4d（小于 3d）', m => { shift(m.byId.get('C-1-PILE-1'), 600, 0, 0); });
add('NEG-13', 'DP4', 'C', '桩顶下移造成与承台脱开（嵌入 < 50mm）', m => {
  const p = m.byId.get('C-1-PILE-1'); p.bbox.min[2] -= 200; p.bbox.max[2] -= 200; syncBox(p); p.attrs.top_z -= 200; p.attrs.bottom_z -= 200;
});
add('NEG-14', 'DP5', 'C', '删除一根桩的承台归属关系', m => { removeRel(m, 'pile_in_cap', r => r.from === 'C-1-PILE-1'); });
add('NEG-15', 'DP6', 'C', '桩长缩短后桩端未进入持力层', m => {
  const p = m.byId.get('C-1-PILE-1'); p.bbox.min[2] = -5000; syncBox(p); p.attrs.bottom_z = -5000; p.attrs.length_mm = 3100;
});
add('NEG-16', 'DP7', 'C', '删除承台上的柱—承台关系', m => { removeRel(m, 'column_on_foundation', r => r.to === 'C-1-CAP'); });
add('NEG-17', 'SG1', 'D', '删除坑底以下土层形成地层缺口', m => { m.components = m.components.filter(c => c.id !== 'D-SOIL-bearing_sand-BELOW'); });
add('NEG-18', 'SG2', 'C', '地下水位标高被篡改', m => { m.components.find(c => c.type === 'groundwater').attrs.level_mm = -2500; });
add('NEG-19', 'SG3', 'D', '基坑对象范围越出配置边界', m => { shift(m.byId.get('D-PIT-SOIL'), -500, 0, 0); });
add('NEG-20', 'SG4', 'A', '删除垫层—持力层关系', m => { removeRel(m, 'cushion_on_soil', r => r.from === 'A-11-ISO-CUSHION'); });
add('NEG-21', 'SG5', 'C', '删除桩穿越风化岩层的全部关系', m => { removeRel(m, 'pile_penetrates_layer', r => r.to === 'weathered_rock'); });
add('NEG-22', 'SG6', 'C', '土层丢失 visual_only 声明', m => { m.byId.get('C-SOIL-fill').attrs.visual_only = false; });
add('NEG-23', 'RB1', 'A', '垫层厚度/顶面位置被改错', m => { const c = m.byId.get('A-11-ISO-CUSHION'); c.bbox.max[2] -= 50; syncBox(c); });
add('NEG-24', 'RB2', 'A', '底筋外伸超出保护层', m => { const r = m.byId.get('A-11-ISO-RB-bottom-X-1'); r.bbox.max[0] += 200; syncBox(r); });
add('NEG-25', 'RB3', 'A', '柱插筋未关联上部柱', m => { m.byId.get('A-11-ISO-DOWEL-1').attrs.host_column = null; });
add('NEG-26', 'RB4', 'A', '模板移入混凝土实体内部（穿插）', m => {
  const host = m.byId.get('A-11-ISO-STEP1'), f = m.byId.get('A-11-ISO-FW-W');
  f.bbox.min[0] = host.center[0] - 50; f.bbox.max[0] = host.center[0] + 50; f.bbox.min[1] = host.center[1] - 50; f.bbox.max[1] = host.center[1] + 50; syncBox(f);
});
add('NEG-27', 'RB5', 'TYPES', '删除筏板钢筋示意', m => {
  const raft = m.byId.get('T-RAF-RAFT');
  m.components = m.components.filter(c => !(c.type === 'rebar' && c.attrs.host === raft.id));
});
add('NEG-28', 'RB6', 'A', '钢筋名义直径偏离假设参数表', m => { m.byId.get('A-11-ISO-RB-bottom-X-1').attrs.bar_diameter_nominal_mm = 99; });
add('NEG-29', 'CS3', 'A', '错误施工依赖：钢筋依赖混凝土（倒序）', m => {
  const orig = P.construction.dependencies.shallow.map(x => x.slice());
  const e = P.construction.dependencies.shallow.find(x => x[0] === 'rebar'); e[1] = ['concrete'];
  try { m._cfgMutation = true; } finally { /* restore happens after check in runner */ }
  m._restore = () => { P.construction.dependencies.shallow = orig; };
});
add('NEG-30', 'CS4', 'A', '基坑土体类型被改错导致无法呈现开挖收缩', m => { m.byId.get('A-PIT-SOIL').type = 'slab'; });
add('NEG-31', 'CS6', 'A', '上部结构开始时间早于基础混凝土', m => {
  const ch = P.timeline.chapters[0], orig = ch.super_start; ch.super_start = 10; m._restore = () => { ch.super_start = orig; };
});
add('NEG-32', 'SS1', 'A', '柱与独立基础错位 100mm', m => { shift(m.byId.get('A-11-COL'), 100, 0, 0); });
add('NEG-33', 'SS2', 'B', '墙体脱离筏板顶面', m => { shift(m.byId.get('B-WALL-S1-1'), 0, 0, 200); });
add('NEG-34', 'SS3', 'C', '删除某承台全部桩—承台关系', m => { removeRel(m, 'pile_in_cap', r => r.to === 'C-1-CAP'); });
add('NEG-35', 'SS4', 'A', '删除独立基础下阶的垫层支承关系', m => { removeRel(m, 'foundation_on_cushion', r => r.from === 'A-11-ISO-STEP1'); });
add('NEG-36', 'SS5', 'D', '土体侵入独立基础范围（穿插）', m => { const c = m.byId.get('D-SOIL-bearing_sand-BELOW'); c.bbox.max[2] = -6000; syncBox(c); });
add('NEG-37', 'SS6', 'A', '移除全部地面以上结构（无连续剖切范围）', m => {
  for (const c of m.components) if (c.bbox.max[2] > 0) { c.bbox.max[2] = -100; syncBox(c); }
});
add('NEG-38', 'PG3', 'A', '删除一根柱（柱网—基础布置缺失）', m => { m.components = m.components.filter(c => c.id !== 'A-11-COL'); m.byId.delete('A-11-COL'); });

const results = [];
for (const c of cases) {
  let mut;
  try {
    mut = mutate(M.build.bind(null), c.scenario, c.fn);
    const r = runOnly(mut, c.targetCheck);
    const pass = r.ok === false && r.errors.length > 0;
    results.push({ id: c.id, target_check: c.targetCheck, scenario: c.scenario, description: c.desc,
      pass, detected: !r.ok, errors: r.errors, check_name: r.name });
    console.log(`${pass ? 'PASS' : 'FAIL'} ${c.id} ${c.targetCheck} ${c.desc} :: ${r.ok ? 'NOT DETECTED' : r.errors.slice(0, 2).join(' | ')}`);
  } catch (err) {
    results.push({ id: c.id, target_check: c.targetCheck, scenario: c.scenario, description: c.desc, pass: false, detected: false, errors: [`异常: ${err.message}`], check_name: '' });
    console.log(`FAIL ${c.id} ${c.targetCheck} :: 异常 ${err.message}`);
  } finally {
    if (mut && typeof mut._restore === 'function') { try { mut._restore(); } catch (_) {} }
  }
}
const passed = results.filter(r => r.pass).length;
writeJson('negative_test_results.json', {
  generated_by: 'tests/run_negative_tests.js', generated_at: new Date().toISOString(),
  summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
  results
});
fs.appendFileSync(path.join(EXP_DIR, 'logs', 'negative_tests.log'), `[${new Date().toISOString()}] ${passed}/${results.length}\n`);
console.log(`SUMMARY negative tests ${passed}/${results.length}`);
if (passed !== results.length) process.exit(1);