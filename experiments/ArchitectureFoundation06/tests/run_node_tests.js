'use strict';
/* ARCH-18 Node 层测试：checks.js 调用结果 + simulation18.stateAt 阶段单调性/互斥 + 场景结构。 */
const {
  P, M, SIM, SCENARIOS, groupOf, runResult, writeJson, writeLog
} = require('./helpers.js');

const baseline = M.build({ scenario: 'FULL' });
const checkResult = runResult(baseline);
const tests = checkResult.results.map(r => ({
  id: r.id, group: groupOf(r.id), name: r.name, pass: r.ok === true,
  detail: r.ok === true ? 'pass' : (r.errors || []).join('; '),
  errors: r.ok === true ? [] : (r.errors || [])
}));

function addTest(id, name, fn) {
  let pass = true, detail = '';
  try { detail = fn() || ''; } catch (e) { pass = false; detail = e.message || String(e); }
  tests.push({ id, group: 'NODE', name, pass, detail, errors: pass ? [] : [detail] });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${name} :: ${detail}`);
}

const STAGES = P.stages.map(s => s.id);
const stageMap = {};
for (const s of STAGES) stageMap[s] = SIM.stateAt(s, 'FULL');
// FIX-01：阶段归属按“阶段完成时刻（progress=1）”判定；stateAt 仅保留阶段起点样本，
// 阶段内构件按进度逐步出现，不得用起点样本判定某构件不属于该阶段。
const stageEnd = {};
for (const s of STAGES) stageEnd[s] = SIM.stateAtProgress(s, 1, 'FULL');

addTest('N01', 'simulation18 阶段列表与 config.stages 完全一致', () => {
  if (SIM.stages.length !== STAGES.length || SIM.stages.some((s, i) => s !== STAGES[i])) {
    throw new Error(`SIM=${SIM.stages.join(',')} CONFIG=${STAGES.join(',')}`);
  }
  return `${SIM.stages.length} stages: ${STAGES.join('→')}`;
});

addTest('N02', 'stateAt 返回完整状态表且覆盖模型全部构件', () => {
  for (const s of STAGES) {
    const st = stageMap[s];
    if (!st || !(st.states instanceof Map)) throw new Error(`${s} states 不是 Map`);
    if (st.stage !== s) throw new Error(`${s} 返回 stage=${st.stage}`);
    for (const c of baseline.components) {
      const v = st.states.get(c.id);
      if (!v) throw new Error(`${s} 缺构件状态 ${c.id}`);
      if (typeof v.visible !== 'boolean') throw new Error(`${s} ${c.id} visible 非法`);
      if (typeof v.scaleY !== 'number' || !isFinite(v.scaleY)) throw new Error(`${s} ${c.id} scaleY 非法`);
      if (!Array.isArray(v.offset_mm) || v.offset_mm.length !== 3) throw new Error(`${s} ${c.id} offset_mm 非法`);
      if (typeof v.opacity !== 'number') throw new Error(`${s} ${c.id} opacity 非法`);
    }
  }
  return `${STAGES.length} 阶段 × ${baseline.components.length} 构件状态字段完整`;
});

addTest('N03', '阶段单调性：结构构件首次出现阶段正确且可见后不回退', () => {
  const expectFirst = [
    ['cushion', 2], ['basement_slab', 4], ['wall_exterior', 5],
    ['roof_slab', 6], ['backfill', 8], ['top_soil', 9], ['restored_ground', 9]
  ];
  const seen = {};
  for (const [type, want] of expectFirst) {
    const comps = baseline.components.filter(c => c.type === type);
    if (!comps.length) throw new Error(`FULL 缺 ${type} 构件`);
    for (const c of comps) {
      let first = -1;
      for (let i = 0; i < STAGES.length; i++) if (stageEnd[STAGES[i]].states.get(c.id).visible) { first = i; break; }
      if (first !== want) throw new Error(`${c.id} 阶段完成时首次可见 S0${first} ≠ S0${want}`);
      seen[type] = (seen[type] || 0) + 1;
    }
  }
  // 主体结构在 S02~S07 之间可见数不得减少
  const structTypes = new Set(['cushion', 'basement_slab', 'wall_exterior', 'wall_interior',
    'basement_column', 'basement_beam', 'roof_slab']);
  let prev = -1;
  for (let i = 2; i <= 7; i++) {
    const n = baseline.components.filter(c => structTypes.has(c.type) &&
      stageMap[STAGES[i]].states.get(c.id).visible).length;
    if (n < prev) throw new Error(`${STAGES[i]} 结构可见数 ${n} < 前阶段 ${prev}`);
    prev = n;
  }
  return `${Object.keys(seen).map(k => `${k}:${seen[k]}`).join(' ')}；S02→S07 结构可见数非递减`;
});

addTest('N04', '阶段互斥：回填/顶板/地面恢复不得提前，且状态机 invariantCheck 通过', () => {
  const inv = SIM.invariantCheck();
  if (!inv.ok) throw new Error(inv.errors.join('; '));
  const at = id => stageMap[id].states;
  const atEnd = id => stageEnd[id].states;
  for (const c of baseline.components.filter(c => c.type === 'backfill')) {
    if (atEnd('S04').get(c.id).visible) throw new Error(`S04 提前出现 ${c.id}`);
    if (atEnd('S07').get(c.id).visible) throw new Error(`S07 提前出现 ${c.id}`);
    if (!atEnd('S09').get(c.id).visible) throw new Error(`S09 缺失 ${c.id}`);
  }
  if (atEnd('S05').get('SLAB_ROOF').visible) throw new Error('顶板早于 S06 出现');
  if (!atEnd('S09').get('GROUND_RESTORE').visible) throw new Error('S09 缺地面恢复构件');
  if (at('S09').get('GROUND_RESTORE').visible) throw new Error('S09 起点即出现地面恢复，缺少阶段内先后');
  return 'invariantCheck ok；回填 S08 起、顶板 S06 起、地面恢复 S09 内 60% 后出现';
});

addTest('N05', '真实对象变化：存在 scaleY 增长构件与可见数增长，offset 字段合法', () => {
  let growing = 0, partial = 0, maxVisible = 0;
  for (const s of STAGES) {
    const st = stageMap[s];
    if (st.summary.growing > 0) growing++;
    for (const v of st.states.values()) {
      if (v.visible && v.scaleY < 0.999) partial++;
      if (v.offset_mm.some(x => !isFinite(x))) throw new Error(`${s} offset_mm 非数值`);
    }
    maxVisible = Math.max(maxVisible, st.summary.visible);
  }
  if (growing === 0) throw new Error('无阶段产生新构件');
  if (partial === 0) throw new Error('无构件发生 scaleY 真实生长');
  if (!(maxVisible > 10)) throw new Error(`最大可见数异常 ${maxVisible}`);
  return `growing 阶段=${growing}/${STAGES.length}，scaleY<1 状态数=${partial}，最大可见=${maxVisible}（本阶段 offset_mm 恒为 [0,0,0]，仅校验字段合法）`;
});

addTest('N06', '节点场景结构：墙底/施工缝/穿墙管套管节点构件与关系齐全', () => {
  const specs = [
    ['NODE_WALL_SLAB', ['SLAB_BASE', 'WALL_EXT_1', 'NODE_WS_EXTRA', 'NODE_WS_PLATE'], ['wp_continuous', 'joint_at']],
    ['NODE_JOINT', ['WALL_EXT_1', 'WALL_EXT_2', 'NODE_JOINT_STRIP', 'NODE_JOINT_BAND'], ['joint_at']],
    ['NODE_PIPE', ['WALL_EXT_1', 'NODE_PIPE_SLEEVE', 'NODE_PIPE_BODY', 'NODE_PIPE_RING'], ['pierces', 'sleeved_by', 'wp_continuous']]
  ];
  for (const [sc, ids, kinds] of specs) {
    const m = M.build({ scenario: sc });
    for (const id of ids) if (!m.byId.has(id)) throw new Error(`${sc} 缺 ${id}`);
    for (const k of kinds) if (!m.relations.some(r => r.kind === k)) throw new Error(`${sc} 缺关系 ${k}`);
  }
  return '3 个节点场景构件/关系齐全';
});

addTest('N07', '10 场景构件 ID 唯一且关系端点均存在', () => {
  for (const s of SCENARIOS) {
    const m = M.build({ scenario: s });
    if (new Set(m.components.map(c => c.id)).size !== m.components.length) throw new Error(`${s} 构件 ID 重复`);
    if (new Set(m.relations.map(r => r.id)).size !== m.relations.length) throw new Error(`${s} 关系 ID 重复`);
    for (const r of m.relations) {
      if (!m.byId.has(r.from)) throw new Error(`${s} ${r.id} from ${r.from} 不存在`);
      if (!m.byId.has(r.to)) throw new Error(`${s} ${r.id} to ${r.to} 不存在`);
    }
  }
  return `${SCENARIOS.length} 场景 ID/关系端点有效`;
});

addTest('N08', '真实性边界：全部构件含教学标记且未越级声明验证', () => {
  for (const s of SCENARIOS) {
    const m = M.build({ scenario: s });
    for (const c of m.components) {
      const a = c.attrs || {};
      if (!(a.teaching_assumption || a.visual_only || a.teaching_only)) {
        throw new Error(`${s} ${c.id} 缺真实性标记`);
      }
      if (a.validated === true || a.engineering_validated === true) {
        throw new Error(`${s} ${c.id} 越级声明工程验证`);
      }
    }
    if (m.meta.grading_ceiling !== 'STRUCTURE_VALIDATED') throw new Error(`${s} 等级上限异常`);
  }
  return `${SCENARIOS.length} 场景真实性标记完整，上限 STRUCTURE_VALIDATED`;
});

const passed = tests.filter(t => t.pass).length;
const payload = {
  generated_by: 'tests/run_node_tests.js',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-18',
  environment: { node: process.version, platform: process.platform },
  summary: {
    total: tests.length, passed, failed: tests.length - passed, ok: passed === tests.length,
    checkjs_calls: checkResult.total,
    groups: tests.reduce((a, t) => {
      a[t.group] = a[t.group] || { passed: 0, total: 0 };
      a[t.group].total++; if (t.pass) a[t.group].passed++;
      return a;
    }, {}),
    model: { scenario: 'FULL', hash: baseline.hash, hashFull: baseline.hashFull,
      components: baseline.components.length, relations: baseline.relations.length }
  },
  tests
};
writeJson('node_test_results.json', payload);
writeLog('node_tests.log', `[${new Date().toISOString()}] ${passed}/${tests.length} hash=${baseline.hash} hashFull=${baseline.hashFull}`);
console.log(`SUMMARY node tests ${passed}/${tests.length}`);
if (passed !== tests.length) process.exit(1);
