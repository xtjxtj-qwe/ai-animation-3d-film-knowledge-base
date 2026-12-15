// ArchitectureFoundation01 / Node test suite (A01-A04 + drawings + runtime).
// Run: node tests/run_node_tests.js   (exit code 1 on any failure)
'use strict';
const fs = require('fs');
const path = require('path');

const EXP = path.resolve(__dirname, '..');
global.ARCHKB = {};
require('../src/core/units.js');
require('../src/core/grid.js');
require('../src/core/params.js');
require('../src/components/members.js');
require('../src/core/model.js');
require('../src/validation/geometry.js');
require('../src/validation/checks.js');
require('../src/validation/grading.js');
require('../src/drawings/builders.js');
require('../src/drawings/svg.js');
require('../src/drawings/drawing_checks.js');
require('../src/runtime/assembly.js');
require('../src/runtime/views.js');

const cfgDefault = require('../config/building_default.js');
const variants = require('../config/variants.js');
const K = global.ARCHKB;

const tests = [];
const logs = [];
function t(id, name, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { pass: false, detail: 'EXCEPTION ' + (e && e.stack || e) }; }
  tests.push({ id, name, pass: !!r.pass, detail: r.detail || '' });
  logs.push(`${r.pass ? 'PASS' : 'FAIL'} ${id} ${name} :: ${r.detail || ''}`);
}
function eq(a, b, tol = 1e-6) { return Math.abs(a - b) <= tol; }
function deepFreeze(o) { return JSON.parse(JSON.stringify(o)); }

/* ---------------------------------------------------------------- base model - */
const model = K.model.build(deepFreeze(cfgDefault));
const checks = K.checks.run(model);
const drawings = K.drawingChecks.run(model);
const grade = K.grading.grade({ modelChecks: checks, drawingChecks: drawings, browser: { summary: { ok: true, passed: 1, total: 1 } } });

/* ------------------------------------------------------- T01 parameter schema - */
t('T01-DEFAULT-VALID', '默认参数通过校验且无警告', () => {
  const v = K.params.validate(cfgDefault);
  return { pass: v.ok && v.errors.length === 0, detail: `errors ${v.errors.length} warnings ${v.warnings.map(w => w.code).join(',') || 'none'}` };
});

t('T02-REJECT-BAD-PARAMS', '非法参数被拒绝并给出确定错误码', () => {
  const cases = [
    ['E_BAY_TOO_SMALL', c => { c.grid.x_spans_mm = [6000, 900, 6000, 6000]; }],
    ['E_STOREY_TOO_LOW', c => { c.stories.heights_mm = [3900, 1500, 3600]; }],
    ['E_CLEAR_HEIGHT', c => { c.stories.heights_mm = [2400, 3900, 3600]; c.structure.beam.depth_mm = 1200; }],
    ['E_BEAM_WIDER_THAN_COLUMN', c => { c.structure.beam.width_mm = 600; }],
    ['E_SYSTEM_NOT_IMPLEMENTED', c => { c.structure.system = 'shear_wall_frame'; }],
    ['E_OPENINGS_NOT_IMPLEMENTED', c => { c.envelope.has_openings = true; }],
    ['E_PROGRAM_COVERAGE', c => { c.program[0].bays.pop(); }],
    ['E_PAD_TOO_SMALL', c => { c.structure.foundation.pad_width_mm = 600; }]
  ];
  const got = [];
  const bad = [];
  for (const [code, mutate] of cases) {
    const c = deepFreeze(cfgDefault);
    mutate(c);
    const v = K.params.validate(c);
    const codes = v.errors.map(e => e.code);
    got.push(codes.join('|') || 'NONE');
    if (!codes.includes(code)) bad.push(`${code}->${codes.join('|') || 'NONE'}`);
  }
  return { pass: bad.length === 0, detail: bad.length ? bad.join('; ') : `${cases.length} 个非法参数全部被拒绝（${got.join(' / ')}）` };
});

/* ---------------------------------------------------------------- T03 model --- */
t('T03-MODEL-CHECKS', '默认建筑模型检查（含四边支承）全通过', () => ({
  pass: checks.summary.ok,
  detail: `${checks.summary.passed}/${checks.summary.total}；分组 ` + Object.keys(checks.summary.byGroup).map(g => `${g}${checks.summary.byGroup[g].passed}/${checks.summary.byGroup[g].total}`).join(' ')
}));

t('T04-COUNTS', '构件数量与参数公式一致', () => {
  const c = model.counts;
  const expect = `FND20 COL60 BMX48 BMY45 SLB36 WAL12`;
  const got = `FND${c.foundation} COL${c.column} BMX${c.beam_x} BMY${c.beam_y} SLB${c.slab} WAL${c.wall}`;
  return { pass: got === expect, detail: got };
});

t('T05-NO-OVERLAP', '221 个构件两两无体积重叠', () => {
  const r = checks.checks.find(x => x.id === 'B5-NO-VOLUME-OVERLAP');
  return { pass: r.pass, detail: r.detail };
});

t('T06-RELATIONS', '全部支承/定位关系（含四边支承 144 条）真实面接触', () => {
  const c1 = checks.checks.find(x => x.id === 'C1-RELATIONS-RESOLVED');
  const c2 = checks.checks.find(x => x.id === 'C2-RELATIONS-CONTACT');
  return { pass: c1.pass && c2.pass, detail: `${c1.detail}｜${c2.detail}` };
});

/* ------------------------------------------------------------ T07 parametric -- */
t('T07-VARIANTS', '两个参数变体均可构建并通过全部检查', () => {
  const rows = [];
  let ok = true;
  for (const [name, cfg] of [['wide', variants.variant_wide], ['tall', variants.variant_tall]]) {
    const m = K.model.build(cfg);
    const r = K.checks.run(m);
    if (!r.summary.ok) ok = false;
    rows.push(`${name}: ${m.components.length} 构件 ${m.grid.width_mm}×${m.grid.depth_mm}×${m.params.total_height_mm} checks ${r.summary.passed}/${r.summary.total}`);
  }
  return { pass: ok, detail: rows.join('；') };
});

t('T08-NO-HARDCODED-DIMS', '改动参数会传播到所有构件（无写死尺寸）', () => {
  const c = deepFreeze(cfgDefault);
  c.structure.column.width_mm = 600;
  c.structure.column.depth_mm = 600;
  const m2 = K.model.build(c);
  const col1 = model.componentsByType('column')[0];
  const col2 = m2.componentsByType('column')[0];
  const bm1 = model.componentsByType('beam_x')[0];
  const bm2 = m2.componentsByType('beam_x')[0];
  const allCols = m2.componentsByType('column').every(x => eq(x.size[0], 600) && eq(x.size[1], 600));
  const beamShortened = eq(bm1.size[0] - bm2.size[0], 100); // clear span shrinks by column growth
  const slabSame = eq(model.componentsByType('slab')[0].size[0], m2.componentsByType('slab')[0].size[0]);
  const wallMoved = !eq(model.componentsByType('wall')[0].center[1], m2.componentsByType('wall')[0].center[1]);
  return {
    pass: allCols && beamShortened && slabSame && wallMoved && !eq(col1.size[0], col2.size[0]),
    detail: `柱 500→${col2.size[0]}；梁净跨 ${bm1.size[0]}→${bm2.size[0]}（-${bm1.size[0] - bm2.size[0]}）；板跨不变=${slabSame}；外墙带随柱外移=${wallMoved}`
  };
});

t('T09-STOREY-CHANGE', '改变层数/层高会重建楼层链与竖向构件', () => {
  const c = deepFreeze(cfgDefault);
  c.stories.heights_mm = [4200, 4200, 4200, 3600];
  c.stories.names = ['F1', 'F2', 'F3', 'F4'];
  c.stories.slabs_at = ['F2', 'F3', 'F4', 'ROOF'];
  c.program = variants.tileProgram(c.grid.x_spans_mm.length, c.grid.y_spans_mm.length, c.stories.names);
  const m = K.model.build(c);
  const r = K.checks.run(m);
  const cols = m.componentsByType('column');
  const heights = Array.from(new Set(cols.map(x => x.story)));
  return {
    pass: r.summary.ok && eq(m.params.total_height_mm, 16200) && heights.length === 4,
    detail: `总高 ${m.params.total_height_mm} mm；柱层 ${heights.length}；构件 ${m.components.length}；checks ${r.summary.passed}/${r.summary.total}`
  };
});

/* ---------------------------------------------------------- T10 determinism --- */
t('T10-DETERMINISM-MODEL', '同一参数两次构建逐位一致', () => {
  const a = K.model.build(deepFreeze(cfgDefault));
  const b = K.model.build(deepFreeze(cfgDefault));
  return { pass: a.hash === b.hash, detail: `hash ${a.hash} / ${b.hash}` };
});

t('T11-DETERMINISM-FRAMES', '120 帧状态可重复且装配帧一致', () => {
  const total = model.params.animation.total_frames;
  const hashes = [];
  for (let f = 0; f < total; f++) hashes.push(K.assembly.frameState(model, f).hash);
  const again = K.assembly.frameState(model, 60).hash;
  const first60 = hashes[60];
  const unique = new Set(hashes).size;
  const assembledEqual = hashes[0] === hashes[total - 1];
  return {
    pass: again === first60 && unique > 60 && assembledEqual,
    detail: `唯一帧 ${unique}/${total}；f0==f${total - 1} ${assembledEqual}；重复访问一致 ${again === first60}`
  };
});

t('T12-EXPLODE-GEOMETRY', '分层拆解位移方向与层进量正确', () => {
  const st60 = K.assembly.frameState(model, 60);
  const roof = model.components.filter(c => c.type === 'slab' && c.level === 'ROOF')[0];
  const f2slab = model.components.filter(c => c.type === 'slab' && c.level === 'F2')[0];
  const wall = model.byId.get('WAL-S1-S');
  const fnd = model.componentsByType('foundation')[0];
  const get = id => st60.transforms.find(x => x.id === id).off_mm;
  const roofOff = get(roof.id), f2Off = get(f2slab.id), wallOff = get(wall.id), fndOff = get(fnd.id);
  const ok = eq(roofOff[2], 4500, 1e-6) && eq(f2Off[2], 1500, 1e-6) && eq(fndOff[2], -2400, 1e-6) && wallOff[1] < -2000;
  return {
    pass: ok,
    detail: `ROOF 板 +${roofOff[2]}；F2 板 +${f2Off[2]}；基础 ${fndOff[2]}；S 墙 y${wallOff[1]}`
  };
});

t('T13-REASSEMBLY', '重组帧与初始装配帧位置逐位一致', () => {
  const a = K.assembly.frameState(model, 0).transforms;
  const b = K.assembly.frameState(model, 119).transforms;
  const same = a.every((x, i) => x.id === b[i].id && x.pos_mm.every((v, k) => v === b[i].pos_mm[k]));
  return { pass: same, detail: `221 个构件位置完全一致=${same}` };
});

t('T14-UNIQUE-IDS', '构件 ID 唯一且可反查', () => {
  const ids = new Set(model.components.map(c => c.id));
  const ok = ids.size === model.components.length && model.components.every(c => model.byId.get(c.id) === c);
  return { pass: ok, detail: `${ids.size} 个唯一 ID` };
});

/* ------------------------------------------------------------- T15 drawings --- */
t('T15-DRAWINGS', '平面/立面/剖面 6 项交叉校验全通过', () => ({
  pass: drawings.summary.ok,
  detail: drawings.checks.map(c => `${c.id}:${c.pass ? 'ok' : 'FAIL'}`).join(' ') + ` | ${drawings.summary.passed}/${drawings.summary.total}`
}));

t('T16-SVG-DETERMINISTIC', '同一模型两次导出 SVG 逐字节一致', () => {
  const p1 = K.svg.serialize(K.drawings.plan(model, 'F2'));
  const p2 = K.svg.serialize(K.drawings.plan(model, 'F2'));
  const e1 = K.svg.serialize(K.drawings.elevation(model, 'south'));
  const s1 = K.svg.serialize(K.drawings.section(model, 'B'));
  const cid = (K.svg.serialize(K.drawings.plan(model, 'F1')).match(/data-cid=/g) || []).length;
  return {
    pass: p1 === p2 && p1.length > 5000 && e1.includes('<svg') && s1.includes('<svg') && cid >= 44,
    detail: `plan ${p1.length}B（F1 平面 data-cid ${cid}）、elev ${e1.length}B、sect ${s1.length}B；两次一致 ${p1 === p2}`
  };
});

t('T17-DRAWING-CUTS', '剖面剖切数量与图纸标注数值一致', () => {
  const s = K.drawings.section(model, 'B');
  const cols = s.entities.filter(e => /^COL-/.test(e.component_id || '')).length;
  const dims = s.entities.filter(e => e.kind === 'dim').map(e => e.text);
  const ok = cols === model.grid.n_axes_x * model.storeys.length &&
    dims.includes(String(model.params.total_height_mm)) &&
    dims.includes(String(model.params.structure.slab.thickness_mm)) === false; // slab is callout text, not a dim
  const callout = s.entities.some(e => e.kind === 'text' && /板 h=120/.test(e.text));
  return { pass: ok && callout, detail: `剖到柱 ${cols}；尺寸链 ${dims.join('/')}；板厚标注 ${callout}` };
});

/* -------------------------------------------------------------- T18 grading --- */
t('T18-GRADE', '等级判定为 STRUCTURE_VALIDATED 且未越级', () => {
  const achieved = grade.achieved.join('>');
  const notClaimed = grade.not_claimed.map(x => x.label).join(',');
  const ok = grade.label === 'STRUCTURE_VALIDATED' &&
    notClaimed === 'KINEMATICS_VALIDATED,PHYSICS_VALIDATED,ENGINEERING_VALIDATED';
  return { pass: ok, detail: `label ${grade.label}｜achieved ${achieved}｜未声称 ${notClaimed}` };
});

t('T19-GRADE-DEGRADES', '结构关系失效时等级自动降为 GEOMETRY_VALIDATED', () => {
  // simulate a broken bearing: mutate a copy of check results
  const clone = JSON.parse(JSON.stringify(checks));
  clone.summary.byGroup.C.passed = clone.summary.byGroup.C.total - 1;
  const g = K.grading.grade({ modelChecks: clone, drawingChecks: drawings, browser: { summary: { ok: true, passed: 1, total: 1 } } });
  return { pass: g.label === 'GEOMETRY_VALIDATED', detail: `降级后 label ${g.label}` };
});

t('T20-CAMERA', '四种视图相机位置与裁切由模型派生', () => {
  const v = K.views.buildViews(model, 16 / 9);
  const b = model.bbox;
  const okOverview = v.overview.kind === 'perspective' && v.overview.position[2] > b.max[2];
  const okPlan = v.plan.kind === 'ortho' && v.plan.clip.axis === 'z' && v.plan.clip.at_mm === model.levels[1].elevation_mm + model.params.drawings.plan_cut_above_floor_mm;
  const okSection = v.section.clip.axis === 'y' && v.section.clip.at_mm === model.grid.y.positions[model.grid.axisY('B')];
  const okElev = v.elevation.kind === 'ortho' && v.elevation.position[1] < b.min[1];
  return {
    pass: okOverview && okPlan && okSection && okElev,
    detail: `plan cut ${v.plan.clip.at_mm}；section y ${v.section.clip.at_mm}；elev y ${v.elevation.position[1].toFixed(0)}；overview z ${v.overview.position[2].toFixed(0)}`
  };
});

t('T21-ENVELOPE', '拆解包络覆盖全部位移且相机可容纳', () => {
  const env = K.assembly.explodedEnvelope(model);
  const v = K.views.buildViews(model, 16 / 9);
  const camZ = v.overview.position[2];
  const ok = env.max[2] > model.bbox.max[2] && env.min[2] < model.bbox.min[2] && camZ > env.max[2];
  return { pass: ok, detail: `包络 z ${env.min[2].toFixed(0)}~${env.max[2].toFixed(0)}；相机 z ${camZ.toFixed(0)}` };
});

t('T22-DRAWING-COVERAGE', '图纸可回溯覆盖全部基础/柱/墙', () => {
  const c = drawings.checks.find(x => x.id === 'E5-PROVENANCE');
  return { pass: c.pass, detail: c.detail };
});

/* ------------------------------------------- T23-T29 四边支承完整性（STAGE16-FIX） */
const SS = K.slabSupport;
const EDGES = SS.EDGES;

function withRelations(list) { return Object.assign({}, model, { relations: list }); }
function slabRels(m) { return m.relations.filter(r => r.kind === 'slab_on_beam'); }

t('T23-SLAB-EDGE-COUNT', '每块楼板恰好 4 条边梁关系，且覆盖 4 个不同边界', () => {
  const a = SS.analyze(model);
  const bad = a.slabs.filter(s => s.relations !== 4 || s.edges.filter(e => e.ok).length !== 4 || !s.complete);
  const perEdge = {};
  for (const s of a.slabs) for (const e of s.edges) if (e.ok) perEdge[e.edge] = (perEdge[e.edge] || 0) + 1;
  return {
    pass: bad.length === 0 && a.ok && a.summary.edges_found === a.summary.edges_expected,
    detail: bad.length
      ? bad.slice(0, 4).map(s => `${s.id}:${s.relations}条/${s.edges.filter(e => e.ok).length}边`).join('; ')
      : `${a.summary.slabs} 块板，边梁关系 ${slabRels(model).length} 条 = 4×${a.summary.slabs}；四边界计数 ` + EDGES.map(e => `${e}=${perEdge[e] || 0}`).join(' / ')
  };
});

t('T24-SLAB-EDGE-TARGETS', '四条关系分别指向该边界应有的梁，且真实面接触、梁顶=板底、沿边有搭接', () => {
  const bad = [];
  for (const slab of model.componentsByType('slab')) {
    const bay = model.grid.bay(slab.bay);
    for (const edge of EDGES) {
      const wantId = SS.expectedBeamId(slab.level, bay, edge);
      const rel = model.relations.find(r => r.from === slab.id && r.to === wantId);
      const beam = model.byId.get(wantId);
      if (!rel) { bad.push(`${slab.id}:缺 ${edge}→${wantId}`); continue; }
      if (!beam) { bad.push(`${rel.id}:目标不存在`); continue; }
      const wantType = (edge === 'Y_MIN' || edge === 'Y_MAX') ? 'beam_x' : 'beam_y';
      if (beam.type !== wantType) bad.push(`${rel.id}:类型 ${beam.type}≠${wantType}`);
      if (beam.level !== slab.level) bad.push(`${rel.id}:层不同`);
      const c = K.geometry.contact(slab, beam, rel.tolerance_mm);
      if (!c || c.axis !== 'z' || !(c.area_mm2 > 0)) bad.push(`${rel.id}:接触异常`);
      if (!K.units.isClose(beam.z_range[1], slab.z_range[0])) bad.push(`${rel.id}:梁顶≠板底`);
      // no relation may point at a beam that is not on one of the four boundaries
      const extra = model.relations.filter(r => r.from === slab.id && r.kind === 'slab_on_beam')
        .filter(r => !EDGES.some(e => r.to === SS.expectedBeamId(slab.level, bay, e)));
      if (extra.length) bad.push(`${slab.id}:存在非边界梁关系 ${extra.map(r => r.to).join(',')}`);
    }
  }
  return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 5).join('; ') : `${slabRels(model).length} 条关系逐条命中"该板该边界应有的梁"，接触轴 z、面积>0、梁顶=板底` };
});

t('T25-SLAB-EDGE-MUTATION-1', '删除任意一条边界关系，检查必须失败（144 次逐条变异）', () => {
  const rels = slabRels(model);
  const missed = [];
  for (const r of rels) {
    const m2 = withRelations(model.relations.filter(x => x !== r));
    const v = SS.validate(m2);
    if (v.pass) missed.push(r.id);
  }
  return { pass: missed.length === 0, detail: `${rels.length} 条逐条删除，未被检出 ${missed.length} 条${missed.length ? '：' + missed.slice(0, 3).join(',') : ''}` };
});

t('T26-SLAB-EDGE-MUTATION-2', '同一块楼板删除两条不同边界关系，检查必须失败（36 板 × 6 组合）', () => {
  const missed = [];
  let cases = 0;
  for (const slab of model.componentsByType('slab')) {
    const rs = model.relations.filter(r => r.from === slab.id && r.kind === 'slab_on_beam');
    for (let i = 0; i < rs.length; i++) {
      for (let j = i + 1; j < rs.length; j++) {
        cases++;
        const drop = new Set([rs[i], rs[j]]);
        const v = SS.validate(withRelations(model.relations.filter(x => !drop.has(x))));
        if (v.pass) missed.push(`${slab.id}:${rs[i].edge}+${rs[j].edge}`);
      }
    }
  }
  return { pass: missed.length === 0, detail: `${cases} 组双删，全部被检出为失败${missed.length ? '；漏检 ' + missed.slice(0, 3).join(' ') : ''}` };
});

t('T27-SLAB-EDGE-VARIANTS', '默认建筑与两个参数变体均满足四边支承，关系数=4×板数（不写死 404）', () => {
  const rows = [];
  let ok = true;
  for (const [name, cfg] of [['default', cfgDefault], ['wide', variants.variant_wide], ['tall', variants.variant_tall]]) {
    const m = name === 'default' ? model : K.model.build(cfg);
    const v = SS.validate(m);
    const c1 = K.checks.run(m).checks.find(c => c.id === 'C1-RELATIONS-RESOLVED');
    const slabN = m.counts.slab;
    const countOk = m.relations.length ===
      m.grid.n_axes_x * m.grid.n_axes_y + 2 * (m.counts.beam_x + m.counts.beam_y) + 4 * slabN +
      m.storeys.length * (2 * m.grid.n_axes_x + 2 * m.grid.n_axes_y);
    if (!v.pass || !countOk || !c1.pass) ok = false;
    rows.push(`${name}: 板${slabN} 边梁${slabRels(m).length} 总关系${m.relations.length} 公式${countOk ? 'ok' : 'MISMATCH'} 检查${v.pass ? 'PASS' : 'FAIL'}`);
  }
  return { pass: ok, detail: rows.join('；') };
});

t('T28-SLAB-EDGE-IDS', '边梁关系 ID 唯一、稳定、可从板号与边界追溯', () => {
  const all = model.relations.map(r => r.id);
  const dup = all.filter((id, i) => all.indexOf(id) !== i);
  const rebuilt = K.model.build(deepFreeze(cfgDefault)).relations.map(r => r.id).sort();
  const stable = JSON.stringify(all.slice().sort()) === JSON.stringify(rebuilt);
  const bad = [];
  for (const slab of model.componentsByType('slab')) {
    const rs = model.relations.filter(r => r.from === slab.id && r.kind === 'slab_on_beam');
    const suffixes = rs.map(r => {
      const m = /^REL-SLB-(.+)-([A-Z]+_[A-Z]+)$/.exec(r.id);
      if (!m) { bad.push(r.id); return null; }
      return m[2];
    }).filter(Boolean);
    const want = `REL-SLB-${slab.level}-${slab.bay}`;
    if (!rs.every(r => r.id.startsWith(want + '-'))) bad.push(slab.id + ':前缀不符');
    if (new Set(suffixes).size !== 4) bad.push(slab.id + ':边界后缀重复 ' + suffixes.join(','));
  }
  return {
    pass: dup.length === 0 && stable && bad.length === 0,
    detail: `${all.length} 条关系 ID；重复 ${dup.length}；重建后一致 ${stable}；可追溯异常 ${bad.length}${bad.length ? '（' + bad.slice(0, 3).join(',') + '）' : ''}`
  };
});

t('T29-SLAB-EDGE-LEGACY-GUARD', '负向对照：回退到"每板 2 条"旧缺陷时 C7 必须失败（证明能识别历史问题）', () => {
  const keep = new Set();
  for (const slab of model.componentsByType('slab')) {
    const bay = model.grid.bay(slab.bay);
    keep.add(`REL-SLB-${slab.level}-${slab.bay}-Y_MIN`);
    keep.add(`REL-SLB-${slab.level}-${slab.bay}-X_MIN`);
  }
  const legacy = withRelations(model.relations.filter(r => r.kind !== 'slab_on_beam' || keep.has(r.id)));
  const v = SS.validate(legacy);
  const c7 = K.checks.run(legacy).checks.find(c => c.id === 'C7-SLAB-EDGE-SUPPORT');
  return {
    pass: !v.pass && !c7.pass && legacy.relations.length === model.relations.length - 72,
    detail: `旧缺陷模型 ${legacy.relations.length} 条关系（边梁 72）；C7 ${c7.pass ? 'PASS(错误)' : 'FAIL(正确)'}；缺失 ${v.analysis ? v.analysis.summary.edges_expected - v.analysis.summary.edges_found : '?'} 条边`
  };
});

/* -------------------------------------------------------------------- write --- */
const passed = tests.filter(x => x.pass).length;
const summary = { total: tests.length, passed, failed: tests.length - passed, ok: passed === tests.length };
const out = {
  suite: 'ArchitectureFoundation01 node tests',
  generated_by: 'tests/run_node_tests.js',
  environment: { node: process.version, platform: process.platform },
  model: {
    name: model.meta.name, hash: model.hash,
    components: model.components.length, relations: model.relations.length,
    counts: model.counts, bbox_mm: model.bbox, total_height_mm: model.params.total_height_mm
  },
  checks: { model: checks.summary, drawings: drawings.summary, grade: grade.label },
  variants: [variants.variant_wide.meta.name, variants.variant_tall.meta.name],
  tests,
  summary
};
fs.writeFileSync(path.join(EXP, 'tests', 'node_test_results.json'), JSON.stringify(out, null, 2));
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'logs', 'node_tests.log'), logs.join('\n') + `\n\nSUMMARY ${passed}/${tests.length}\n`);

fs.mkdirSync(path.join(EXP, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'validation', 'model_checks.json'), JSON.stringify({
  model_hash: model.hash, checks: checks.checks, summary: checks.summary, totals: model.totals
}, null, 2));

console.log(logs.join('\n'));
console.log(`\nSUMMARY ${passed}/${tests.length}`);
if (!summary.ok) process.exitCode = 1;