// Stage 24 负向测试：逐项真实破坏模型单点，确认 48 项检查器都能识别并返回 FAIL。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage24/model24.js');
const Checks = require('../src/validation/stage24_checks.js');

const clone = m => JSON.parse(JSON.stringify(m));
const pick = (m, pred) => m.components.filter(pred);
const first = (m, pred) => m.components.find(pred);
function shift(m, comp, d) {
  comp.bbox.min = comp.bbox.min.map((v, i) => v + d[i]);
  comp.bbox.max = comp.bbox.max.map((v, i) => v + d[i]);
  comp.center = comp.center.map((v, i) => v + d[i]);
  if (comp.z_range) comp.z_range = [comp.bbox.min[2], comp.bbox.max[2]];
  if (comp.connection_points) for (const k of ['start', 'end', 'center']) if (comp.connection_points[k]) comp.connection_points[k] = comp.connection_points[k].map((v, i) => v + d[i]);
  if (comp.endpoints) { comp.endpoints.start = comp.endpoints.start.map((v, i) => v + d[i]); comp.endpoints.end = comp.endpoints.end.map((v, i) => v + d[i]); }
  if (comp.attrs) {
    if (comp.attrs.anchor_point_mm) comp.attrs.anchor_point_mm = comp.attrs.anchor_point_mm.map((v, i) => v + d[i]);
    if (comp.attrs.saddle_point_mm) comp.attrs.saddle_point_mm = comp.attrs.saddle_point_mm.map((v, i) => v + d[i]);
  }
}

const cases = [
  /* U01~U12 (CS) */
  { target: 'U01', scene: 'CS', desc: 'meta.truthfulness_level 越级改为 ENGINEERING_VALIDATED', fn: m => { m.meta.truthfulness_level = 'ENGINEERING_VALIDATED'; } },
  { target: 'U02', scene: 'CS', desc: '复制首个构件制造重复 ID', fn: m => { m.components.push(JSON.parse(JSON.stringify(m.components[0]))); } },
  { target: 'U03', scene: 'CS', desc: '首个构件 bbox.max[0] 偏离 100mm', fn: m => { m.components[0].bbox.max[0] += 100; } },
  { target: 'U04', scene: 'CS', desc: '首个构件 group 改为非法 cable_system', fn: m => { m.components[0].group = 'cable_system'; } },
  { target: 'U05', scene: 'CS', desc: 'zone.truthfulness_note 写入“承载力验算通过”', fn: m => { m.zones[0].truthfulness_note = '承载力验算通过'; } },
  { target: 'U06', scene: 'CS', desc: '删除首个构件 connection_points 字段', fn: m => { delete m.components[0].connection_points; } },
  { target: 'U07', scene: 'CS', desc: '新增非结构构件 barrier 支承桥面的 support 关系', fn: m => { const a = first(m, c => c.type === 'barrier'), d = first(m, c => c.type === 'box_girder_section'); m.relations.push({ id: 'REL-999', type: 'support', from: a.id, to: d.id, contact: 'surface', tolerance_mm: 0.5, note: 'neg' }); } },
  { target: 'U08', scene: 'CS', desc: 'layout.units 改为 m', fn: m => { m.layout.units = 'm'; } },
  { target: 'U09', scene: 'CS', desc: '从 decomposition_order 删除首个使用图层', fn: m => { const l = Object.keys(Model.hierarchy(clone(m)).byLayer)[0]; m.zones[0].decomposition_order = m.zones[0].decomposition_order.filter(x => x !== l); } },
  { target: 'U10', scene: 'CS', desc: 'meta.sceneId 改为非法 XX（与 sceneId 不一致）', fn: m => { m.meta.sceneId = 'XX'; } },
  { target: 'U11', scene: 'CS', desc: '删除桥面横梁全部关系使其成为孤立结构构件', fn: m => { const cb = first(m, c => c.type === 'cross_beam'); m.relations = m.relations.filter(r => r.from !== cb.id && r.to !== cb.id); } },
  { target: 'U12', scene: 'CS', desc: 'zone.course 改为 BRDG-99', fn: m => { m.zones[0].course = 'BRDG-99'; } },
  /* CS01~CS10 */
  { target: 'CS01', scene: 'CS', desc: '移除全部 stay_cable 构件', fn: m => { m.components = m.components.filter(c => c.type !== 'stay_cable'); } },
  { target: 'CS02', scene: 'CS', desc: 'zone.tower_top_z_mm 增加 1000mm', fn: m => { m.zones[0].tower_top_z_mm += 1000; } },
  { target: 'CS03', scene: 'CS', desc: '移除一根 stay_cable 构件', fn: m => { const i = m.components.findIndex(c => c.type === 'stay_cable'); m.components.splice(i, 1); } },
  { target: 'CS04', scene: 'CS', desc: '首根 la 索起点 X 偏 300mm', fn: m => { const cb = first(m, c => c.type === 'stay_cable'); cb.endpoints.start[0] += 300; cb.connection_points.start[0] += 300; } },
  { target: 'CS05', scene: 'CS', desc: '全部 la 索 tower_anchor_fraction 强制为 0.5（扇形展开消失）', fn: m => { for (const cb of pick(m, c => c.type === 'stay_cable')) cb.attrs.tower_anchor_fraction = 0.5; } },
  { target: 'CS06', scene: 'CS', desc: 'zone.cable_plane_y_mm 偏 500mm', fn: m => { m.zones[0].cable_plane_y_mm += 500; } },
  { target: 'CS07', scene: 'CS', desc: '首根索塔柱 bbox 横向侵入桥面宽度', fn: m => { const col = first(m, c => c.type === 'tower_column' && !c.attrs.single_plane_cable_support); col.bbox.min[1] = -1000; col.bbox.max[1] = 1000; } },
  { target: 'CS08', scene: 'CS', desc: '删除首根塔柱→承台的 tower_foundation 支承关系', fn: m => { const asm = m.assemblies.find(a => a.kind === 'tower_assembly'); const col = asm.columns[0]; m.relations = m.relations.filter(r => !(r.type === 'support' && r.from === col && r.contact === 'tower_foundation')); } },
  { target: 'CS09', scene: 'CS', desc: 'params.cables_per_side 改为非法值 1', fn: m => { m.params.cables_per_side = 1; } },
  { target: 'CS10', scene: 'CS', desc: 'zone.total_stay_cables 虚增 5', fn: m => { m.zones[0].total_stay_cables += 5; } },
  /* SB01~SB10 */
  { target: 'SB01', scene: 'SB', desc: '移除全部 cable_saddle 鞍座构件', fn: m => { m.components = m.components.filter(c => c.type !== 'cable_saddle'); } },
  { target: 'SB02', scene: 'SB', desc: '主跨第 3 段主缆起点 X 偏 500mm（分段断缝）', fn: m => { const segs = pick(m, c => c.type === 'main_cable_segment' && c.attrs.span_role === 'main_span' && c.attrs.plane_index === 0).sort((a, b) => a.attrs.segment_index - b.attrs.segment_index); segs[2].endpoints.start[0] += 500; segs[2].connection_points.start[0] += 500; } },
  { target: 'SB03', scene: 'SB', desc: 'zone.sag_mm 虚增 1000mm', fn: m => { m.zones[0].sag_mm += 1000; } },
  { target: 'SB04', scene: 'SB', desc: 'zone.hanger_spacing_mm 虚增 50mm', fn: m => { m.zones[0].hanger_spacing_mm += 50; } },
  { target: 'SB05', scene: 'SB', desc: '首根吊索上端 Z 偏 500mm（脱离主缆曲线）', fn: m => { const h = first(m, c => c.type === 'hanger'); h.endpoints.start[2] += 500; h.connection_points.start[2] += 500; } },
  { target: 'SB06', scene: 'SB', desc: '删除鞍座→塔顶横梁 tower_beam 支承关系', fn: m => { const sids = new Set(pick(m, c => c.type === 'cable_saddle').map(c => c.id)); m.relations = m.relations.filter(r => !(r.type === 'support' && r.contact === 'tower_beam' && sids.has(r.from))); } },
  { target: 'SB07', scene: 'SB', desc: '首个锚碇 anchor_point_mm Z 偏 100mm', fn: m => { first(m, c => c.type === 'anchorage').attrs.anchor_point_mm[2] += 100; } },
  { target: 'SB08', scene: 'SB', desc: '首根吊索下端 X 移出加劲梁平面（下端悬空）', fn: m => { const h = first(m, c => c.type === 'hanger'); const girder = first(m, c => c.type === 'stiffening_girder'); const dx = girder.bbox.min[0] - 1000 - h.endpoints.end[0]; h.endpoints.end[0] += dx; h.connection_points.end[0] += dx; } },
  { target: 'SB09', scene: 'SB', desc: '删除加劲梁→吊索全部 hanger 支承关系', fn: m => { m.relations = m.relations.filter(r => !(r.type === 'support' && r.contact === 'hanger')); } },
  { target: 'SB10', scene: 'SB', desc: 'zone.span_layout 改为 single_span（与三跨矛盾）', fn: m => { m.zones[0].span_layout = 'single_span'; } },
  /* SUB01~SUB08 */
  { target: 'SUB01', scene: 'SUB', desc: '移除全部 wing_wall 翼墙构件', fn: m => { m.components = m.components.filter(c => c.type !== 'wing_wall'); } },
  { target: 'SUB02', scene: 'SUB', desc: '删除首个桥台 台帽→台身 support 关系', fn: m => { const ai = m.zones[0].abutment_info[0]; m.relations = m.relations.filter(r => !(r.type === 'support' && r.from === ai.cap_id && r.to === ai.body_id)); } },
  { target: 'SUB03', scene: 'SUB', desc: '首个支座整体上移 200mm（与梁底/台帽脱开）', fn: m => { shift(m, first(m, c => c.type === 'bearing_elastomeric'), [0, 0, 200]); } },
  { target: 'SUB04', scene: 'SUB', desc: '首根桩水平偏位 500mm（超出承台/间距错误）', fn: m => { shift(m, first(m, c => c.type === 'pile'), [500, 0, 0]); } },
  { target: 'SUB05', scene: 'SUB', desc: '首根墩柱横向偏位 6000mm（超出盖梁/承台）', fn: m => { shift(m, first(m, c => c.type === 'pier_column'), [0, 6000, 0]); } },
  { target: 'SUB06', scene: 'SUB', desc: '首个引道 X 向偏移 500mm（与背墙脱开）', fn: m => { const ai = m.zones[0].abutment_info[0]; shift(m, m.components.find(c => c.id === ai.approach_id), [-500, 0, 0]); } },
  { target: 'SUB07', scene: 'SUB', desc: '首个地层占位改为 structural（违反非结构边界）', fn: m => { const g = first(m, c => c.type === 'ground_stratum'); g.category = 'structural'; g.attrs.structural = true; } },
  { target: 'SUB08', scene: 'SUB', desc: '首个支座 attrs.decompose_offset_mm 破坏为非数组', fn: m => { first(m, c => c.type === 'bearing_elastomeric').attrs.decompose_offset_mm = 'bad'; } },
  /* LIB01~LIB08 */
  { target: 'LIB01', scene: 'LIB', desc: '移除全部 diaphragm 横隔板构件（目录缺项/索引失效）', fn: m => { m.components = m.components.filter(c => c.type !== 'diaphragm'); } },
  { target: 'LIB02', scene: 'LIB', desc: 'A 形索塔斜柱端点 Y 拉平（丧失倾斜）', fn: m => { const asm = m.zones[0].covered_assemblies.find(a => a.tower_shape === 'a'); const col = m.components.find(c => c.id === asm.parts.find(id => (m.components.find(x => x.id === id) || {}).type === 'tower_column')); col.endpoints.start[1] = col.endpoints.end[1]; } },
  { target: 'LIB03', scene: 'LIB', desc: '首个构件 connection_points.start 移出包围盒 1e6mm', fn: m => { m.components[0].connection_points.start = [1e6, 0, 0]; } },
  { target: 'LIB04', scene: 'LIB', desc: '首个 oriented_segment 的 obb_basis.u 改为非单位 [1,1,1]', fn: m => { const c = first(m, c => c.geometry_kind === 'oriented_segment'); c.obb_basis.u = [1, 1, 1]; } },
  { target: 'LIB05', scene: 'LIB', desc: '首个构件 attrs.library_ref 改为 other', fn: m => { m.components[0].attrs.library_ref = 'other'; } },
  { target: 'LIB06', scene: 'LIB', desc: '首个构件 attrs.decompose_offset_mm 改为 [1,2,3]（与图层拆解向量不一致）', fn: m => { m.components[0].attrs.decompose_offset_mm = [1, 2, 3]; } },
  { target: 'LIB07', scene: 'LIB', desc: 'meta.tolerance_mm 改为 5（破坏统一容差兼容）', fn: m => { m.meta.tolerance_mm = 5; } },
  { target: 'LIB08', scene: 'LIB', desc: '首个构件 system 改为 other（系统绑定冲突）', fn: m => { m.components[0].system = 'other'; } }
];

const baseModels = {};
const baseChecks = {};
for (const id of Model.SCENE_IDS) {
  baseModels[id] = Model.build(id);
  baseChecks[id] = Checks.run(baseModels[id]);
}
const results = [];
const lines = [];
for (const tc of cases) {
  const base = baseChecks[tc.scene];
  const baseRes = base.results.find(r => r.id === tc.target);
  const baselineOk = baseRes && baseRes.status === 'PASS';
  let mutated = null, res = null, error = null;
  try {
    mutated = clone(baseModels[tc.scene]);
    tc.fn(mutated);
    res = Checks.run(mutated);
  } catch (e) { error = String(e && e.message || e); }
  const tr = res && res.results.find(r => r.id === tc.target);
  const failedIds = res ? res.results.filter(r => r.status === 'FAIL').map(r => r.id) : [];
  const detected = !!tr && tr.status === 'FAIL';
  const ok = baselineOk && detected && !error;
  results.push({ target: tc.target, scene: tc.scene, description: tc.desc, baseline_status: baseRes ? baseRes.status : 'MISSING', mutated_status: tr ? tr.status : 'ERROR', detail: tr ? tr.detail : (error || ''), all_failed_ids: failedIds, detected, ok });
  lines.push(`${ok ? 'PASS' : 'FAIL'}\t${tc.target}\t${tc.scene}\t${tr ? tr.status : 'ERROR'}\t${tc.desc}\t${tr ? tr.detail : error || ''}`);
  console.log(`${ok ? 'PASS' : 'FAIL'} ${tc.target} [${tc.scene}] base=${baseRes ? baseRes.status : '??'} mutated=${tr ? tr.status : 'ERR'} :: ${tr ? tr.detail : error}`);
}
const passed = results.filter(r => r.ok).length, failed = results.length - passed;
const report = {
  stage: 24,
  generated_at: new Date().toISOString(),
  description: '负向测试：逐项真实破坏模型单点，确认检查器返回 FAIL（不是只验证正常模型）；每项基于该场景 standard 基线模型克隆。',
  total: results.length,
  detected: results.filter(r => r.detected).length,
  passed,
  failed,
  ok: failed === 0 && results.every(r => r.detected),
  results
};
fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_negative_test_results.json'), JSON.stringify(report, null, 2) + '\n');
lines.push(`STAGE24_NEGATIVE_TESTS total=${results.length} detected=${report.detected} pass=${passed} fail=${failed} ok=${report.ok}`);
console.log(lines[lines.length - 1]);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_negative_tests.log'), lines.join('\n') + '\n');
process.exit(report.ok ? 0 : 1);