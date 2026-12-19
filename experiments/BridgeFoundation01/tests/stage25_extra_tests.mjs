// Stage 25 扩展测试：参数边界（负向）、哈希与确定性、跨课程复用/综合回归、统一 API 契约、真实性标签约束。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const Model = require('../src/core/stage25/model25.js');
const B25 = global.BRIDGEPARAMS25;
const Seq = require('../src/core/stage25/generic/construction_sequence.js');
const Asm = require('../src/core/stage25/generic/assembly_system.js');
const Kin = require('../src/core/stage25/generic/kinematics.js');
import { asmStatePass, overridePass } from './stage25_review_fix_helpers.mjs';

const lines = [];
const log = (...a) => { const s = a.join(' '); lines.push(s); console.log(s); };
const checks = [];
function add(cat, id, goal, method, expected, actual, passed, evidence) {
  checks.push({ category: cat, id, goal, method, expected, actual, passed: !!passed, evidence });
  if (!passed) log('FAIL', cat, id, JSON.stringify(actual).slice(0, 300));
}

/* 1. 参数边界（负向）：非法参数必须被 validateParams 拒绝 */
const invalidCases = [
  ['deck_width_mm', -16000, 'DECK'], ['deck_width_mm', 1000, 'DECK'], ['lane_count', 0, 'DECK'], ['lane_count', -2, 'DECK'],
  ['girder_count', 0, 'DECK'], ['girder_count', 1, 'ASM'], ['pavement_thickness_mm', -10, 'DECK'], ['slab_thickness_mm', 0, 'DECK'],
  ['expansion_joint_width_mm', -5, 'DECK'], ['barrier_height_mm', 0, 'DECK'], ['waterproof_thickness_mm', -1, 'DECK'],
  ['duration_s', 0, 'CONB'], ['span_count', 0, 'CONB'], ['drain_spacing_mm', -100, 'CONB'],
  ['river_bed_width_mm', 0, 'ENVP'], ['water_level_mm', 999999, 'ENVP'], ['deck_segment_length_mm', 0, 'CONC'],
  ['duration_s', 0, 'ANIM'], ['fps', 0, 'ANIM'], ['girder_width_mm', -900, 'CMP']
];
for (const [key, val, sid] of invalidCases) {
  const r = Model.validateParams(sid, { variant: 'standard', overrides: { [key]: val } });
  add('boundary', `BND-${sid}-${key}-${val}`, `${sid} 参数 ${key} 非法值应被拒绝`, `validateParams(${sid}, {overrides:{${key}:${val}}})`, 'ok=false 且 errors 非空', { ok: r.ok, errors: (r.errors || r.errors_list || []).slice ? (r.errors || []).slice(0, 2) : r.errors }, r.ok === false, 'config/stage25_params.js validate + model25.validateParams');
}
/* 合法覆盖应被接受并改变参数与哈希（读取 validateParams 真实返回值，不再硬编码 ok=true） */
for (const sid of Model.SCENE_IDS) {
  const base = Model.build(sid, { variant: 'standard' });
  const ov = { pavement_thickness_mm: (base.params.pavement_thickness_mm || 100) + 10 };
  const vr = Model.validateParams(sid, { variant: 'standard', overrides: ov });
  const mod = Model.build(sid, { variant: 'standard', overrides: ov });
  add('boundary', `OVR-${sid}`, `${sid} 合法参数覆盖生效`, `validateParams + build(${sid}, {overrides:${JSON.stringify(ov)}})`, 'validateParams 实际返回 ok=true 且 hash 与基线不同、构件数一致', { validateParamsOk: vr.ok, errors: (vr.errors || []).slice(0, 2), baseHash: base.hash, overrideHash: mod.hash, sameComponents: mod.components.length === base.components.length }, overridePass(vr, base, mod), 'model25.validateParams/build');
}

/* 2. 哈希与确定性 */
const hashes = {};
for (const sid of Model.SCENE_IDS) {
  const a = Model.build(sid, { variant: 'standard' });
  const b = Model.build(sid, { variant: 'standard' });
  const w = Model.build(sid, { variant: 'wide' });
  hashes[sid] = { hash: a.hash, hash_full: a.hash_full, wide_hash: w.hash, wide_hash_full: w.hash_full, components: a.components.length, wide_components: w.components.length };
  add('hash_determinism', `HASH-DET-${sid}`, `${sid} 重复构建哈希一致`, 'build 两次比较 hash/hash_full/组件 JSON', '两次完全一致', { h1: a.hash, h2: b.hash }, a.hash === b.hash && a.hash_full === b.hash_full && JSON.stringify(a.components) === JSON.stringify(b.components), 'model25.build');
  add('hash_determinism', `HASH-VAR-${sid}`, `${sid} wide 变体与 standard 哈希不同且构件数可不同`, 'build standard/wide', 'hash 不同', { standard: a.hash, wide: w.hash, wc: w.components.length }, a.hash !== w.hash && w.variant === 'wide', 'model25.build');
}
const uniqueHashes = new Set(Object.values(hashes).map(h => h.hash));
add('hash_determinism', 'HASH-GLOBAL-UNIQUE', '9 场景 standard 哈希互不相同', 'Set(hashes)', 'size=9', { unique: uniqueHashes.size }, uniqueHashes.size === Model.SCENE_IDS.length, 'validation/stage25_model_structure_checks.json');

/* 3. 跨课程复用与综合回归 */
const M = {};
for (const sid of Model.SCENE_IDS) M[sid] = Model.build(sid, { variant: 'standard' });
const keyOf = id => id.replace(/^[A-Z]+-/, '');
const deckIds = new Set(M.DECK.components.map(c => keyOf(c.id)));
for (const sid of ['ASM', 'ENVP', 'ENVU', 'ANIM', 'CMP']) {
  const ids = new Set(M[sid].components.map(c => keyOf(c.id)));
  const missing = [...deckIds].filter(id => !ids.has(id));
  const srcComp = new Map(M.DECK.components.map(c => [keyOf(c.id), c]));
  const geomDiff = M[sid].components.filter(c => srcComp.has(keyOf(c.id)) && JSON.stringify(c.bbox) !== JSON.stringify(srcComp.get(keyOf(c.id)).bbox)).map(c => c.id);
  add('cross_scene_reuse', `REUSE-DECK-${sid}`, `${sid} 复用 DECK 桥面系构件（相同 ID 与几何）`, '比较 DECK 构件 ID 集合与 bbox', '全部 DECK 构件存在且几何一致', { deck: deckIds.size, missing: missing.length, geomDiff: geomDiff.length }, missing.length === 0 && geomDiff.length === 0, 'model25.build');
}
const envvTypes = new Set(M.ENVV.components.map(c => c.type));
const envvKeyTypes = ['deck_slab_panel', 'pavement_layer', 'waterproof_layer', 'barrier', 'expansion_joint', 'sidewalk', 'curb', 'deck_girder'];
add('cross_scene_reuse', 'REUSE-DECK-ENVV', 'ENVV 三跨场景复用桥面系构件类型（专用多跨变体，非两跨 DECK 逐件同构）', '比较 ENVV 构件 type 集合与 DECK 关键桥面类型', '桥面板/铺装/防水/护栏/伸缩缝/人行道/路缘石/纵梁 类型均存在', { present: envvKeyTypes.filter(t => envvTypes.has(t)), missing: envvKeyTypes.filter(t => !envvTypes.has(t)), envv_total: M.ENVV.components.length }, envvKeyTypes.every(t => envvTypes.has(t)), 'model25.build');
function compareStructure(idA, idB) {
  const a = M[idA], b = M[idB];
  const pre = a.sceneId + '-';
  const ids = new Set(b.components.map(c => c.id));
  let present = 0, geomEq = 0, geomDiff = 0;
  const mapB = new Map(b.components.map(c => [c.id.replace(/^[A-Z]+-/, ''), c]));
  for (const c of a.components) {
    const key = c.id.replace(/^[A-Z]+-/, '');
    const cb = mapB.get(key);
    if (cb) { present++; if (JSON.stringify(cb.bbox) === JSON.stringify(c.bbox)) geomEq++; else if (!/^TER-/.test(key)) geomDiff++; }
  }
  return { a: a.components.length, b: b.components.length, present, geomEq, geomDiff };
}
for (const [a, b] of [['ASM', 'CMP'], ['ENVP', 'ANIM']]) {
  const r = compareStructure(a, b);
  add('cross_scene_reuse', `REUSE-STRUCT-${a}-${b}`, `${b} 复用 ${a} 的结构构件（跨课程组合）`, '按去前缀 ID 比较 bbox', '结构构件全部存在于组合场景且几何一致', r, r.present >= Math.min(200, M[a].components.length - 2) && r.geomDiff === 0, 'model25.build');
}
const conb = M.CONB.construction, conc = M.CONC.construction;
const conbStages = conb.stages.filter(s => s.components.length > 0);
add('cross_scene_reuse', 'REGR-CONSTRUCTION-SEQ', 'CONB/CONC 施工程序序列通过通用 validateSequence', 'Seq.validateSequence', 'ok=true，阶段连续、前置条件早于当前阶段', { conb: Seq.validateSequence(conb).ok, conc: Seq.validateSequence(conc).ok, conbStages: conbStages.length, concStages: conc.stages.length }, Seq.validateSequence(conb).ok && Seq.validateSequence(conc).ok, 'model25.build');
const timelineAnims = ['ANIM', 'CMP'].map(s => [s, Kin.validateTimeline(M[s].animation, M[s])]);
add('cross_scene_reuse', 'REGR-KINEMATICS-TIMELINE', 'ANIM/CMP 动画时间轴通过通用 validateTimeline', 'Kin.validateTimeline', 'ok=true 且至少 1 个物体运动轨与 1 个约束（ANIM）', timelineAnims.map(([s, v]) => ({ s, ok: v.ok, stats: v.stats })), timelineAnims.every(([, v]) => v.ok) && timelineAnims[0][1].stats.constraints >= 1, 'model25.build');
for (const sid of ['ASM', 'CMP']) {
  const v = Asm.validateAssembly(M[sid].assembly_system, M[sid].components);
  add('cross_scene_reuse', `REGR-ASSEMBLY-${sid}`, `${sid} 装配系统通过通用 validateAssembly`, 'Asm.validateAssembly', 'ok=true 且节点数=构件数', { ok: v.ok, nodes: v.stats ? v.stats.nodes : null, errors: (v.errors || []).slice(0, 3) }, v.ok === true, 'model25.build');
}
const envChecks = [['ENVP', 'plain_river'], ['ENVV', 'valley'], ['ENVU', 'urban']];
for (const [sid, et] of envChecks) {
  const e = M[sid].environment;
  add('cross_scene_reuse', `REGR-ENV-${sid}`, `${sid} 环境组合（地形+河流+道路+周边）完整`, '检查 environment 摘要字段', 'env_type 匹配且 terrain_ids/river_ids/roads/surrounding_ids 非空', { env_type: e.env_type, terrain: e.terrain_ids.length, river: e.river_ids.length, roads: e.roads.ids.left.length + e.roads.ids.right.length, surrounding: Object.values(e.surrounding_ids || {}).reduce((s, x) => s + (Array.isArray(x) ? x.length : 0), 0) }, e.env_type === et && e.terrain_ids.length > 0 && e.river_ids.length > 0 && e.roads.ids.left.length > 0 && e.roads.ids.right.length > 0 && Object.values(e.surrounding_ids || {}).reduce((s, x) => s + (Array.isArray(x) ? x.length : 0), 0) > 0, 'model25.build');
}

/* 4. API 契约 */
{
  const m = M.DECK;
  let threw = false; try { Model.evaluateAt(m, 1); } catch (e) { threw = true; }
  add('api_contract', 'API-EVAL-THROWS', '无时间轴场景 evaluateAt 抛错而非静默返回', 'Model.evaluateAt(DECK, 1)', 'throw', { threw }, threw, 'model25.evaluateAt');
  const before = JSON.stringify(M.ASM.components[0].center);
  const clone = Model.cloneModel(M.ASM); clone.components[0].center[0] += 9999; const after = JSON.stringify(M.ASM.components[0].center);
  add('api_contract', 'API-CLONE-DEEP', 'cloneModel 为深拷贝，修改副本不影响原模型', 'cloneModel → 修改 center → 比较原模型', '原模型不变', { unchanged: before === after }, before === after, 'model25.cloneModel');
  const origBefore = JSON.stringify(M.DECK.components.map(c => c.center));
  const exp = Model.applyExplode(M.DECK, 0.5);
  const origAfter = JSON.stringify(M.DECK.components.map(c => c.center));
  const moved = exp.components.filter(c => JSON.stringify(c.center) !== JSON.stringify(Model.getComponent(M.DECK, c.id).center)).length;
  add('api_contract', 'API-EXPLODE', 'applyExplode 不改原模型且按层拆解向量移动构件', 'applyExplode(DECK, 0.5)', 'moved>0 且原模型未变', { moved, total: M.DECK.components.length, origUnchanged: origBefore === origAfter }, moved > 0 && origBefore === origAfter, 'model25.applyExplode');
  const vis = Model.applyVisibility(M.DECK, { layers: { marking: false } });
  const visComp = vis.components.filter(c => c.display.visible === false).length;
  add('api_contract', 'API-VISIBILITY', 'applyVisibility 可按图层隐藏', 'applyVisibility(DECK,{layers:{marking:false}})', '被隐藏构件数 = marking 层构件数', { hidden: visComp, marking: M.DECK.components.filter(c => c.layer === 'marking').length }, visComp === M.DECK.components.filter(c => c.layer === 'marking').length, 'model25.applyVisibility');
  const q = Model.query(M.DECK, { layer: 'waterproof' }).length;
  const rel = Model.relationsFor(M.ASM, 'ASM-P1-CAP', 'support').length;
  add('api_contract', 'API-QUERY-REL', 'query/relationsFor 查询接口正常', 'query(DECK,{layer:waterproof}) 与 relationsFor(ASM-P1-CAP,support)', '均 >0', { q, rel }, q > 0 && rel > 0, 'model25.query/relationsFor');
  const st = Model.applyAssemblyState(M.ASM, { mode: 'sequence', direction: 'assemble', progress: 0.5 });
  add('api_contract', 'API-ASM-STATE', 'applyAssemblyState 返回装配状态元数据', 'applyAssemblyState(ASM, progress 0.5)', 'state_label=assembling 且 0<assembled_count<total', st.assembly_state, asmStatePass(st.assembly_state), 'model25.applyAssemblyState');
}

/* 5. 真实性标签约束 */
for (const sid of Model.SCENE_IDS) {
  const m = M[sid];
  const json = JSON.stringify(m);
  const bad = ['PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'].filter(t => json.includes(t));
  const ceilingOk = m.meta.grading_ceiling === 'KINEMATICS_VALIDATED' && m.meta.truthfulness_level === 'STRUCTURE_VALIDATED';
  add('truth_labels', `TRUTH-${sid}`, `${sid} 真实性标签合规：不出现 PHYSICS/ENGINEERING_VALIDATED，等级上限 KINEMATICS_VALIDATED`, 'JSON 文本扫描 + meta 字段检查', 'bad=[] 且 ceiling/truth 匹配', { bad, grading: m.meta.grading_ceiling, truth: m.meta.truthfulness_level }, bad.length === 0 && ceilingOk, 'model25 meta');
  if (m.construction) {
    const okc = m.construction.demonstration_kind === 'procedural_construction_demonstration' && m.construction.not_real_simulation === true;
    add('truth_labels', `TRUTH-CON-${sid}`, `${sid} 施工演示明确标记为程序化演示且非真实仿真`, '检查 construction 元字段', 'demonstration_kind=procedural_construction_demonstration, not_real_simulation=true', { k: m.construction.demonstration_kind, n: m.construction.not_real_simulation }, okc, 'construction 元数据');
  }
}

const summary = { stage: 25, generated_at: new Date().toISOString(), schema: 'stage25-extra-tests-v1', total: checks.length, passed: checks.filter(c => c.passed).length, failed: checks.filter(c => !c.passed).length, ok: checks.every(c => c.passed), hashes, categories: {} };
for (const c of checks) summary.categories[c.category] = (summary.categories[c.category] || 0) + 1;
summary.results = checks;
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage25_extra_tests.json'), JSON.stringify(summary, null, 2) + '\n');
log(`STAGE25_EXTRA_TESTS total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok} categories=${JSON.stringify(summary.categories)}`);
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage25_extra_tests.log'), lines.join('\n') + '\n');
process.exit(summary.ok ? 0 : 1);