/* Stage 25 通用模块 GEN-CON-01：多阶段施工/流程序列系统（跨建筑 / 桥梁 / 工业设施可复用）。
 * 数据结构：阶段编号、阶段名称、构件清单、构件初始位置、构件目标位置、开始/结束时间、前置施工条件、
 * 阶段完成状态、构件运动轨迹、阶段切换逻辑。
 * 明确边界：本模块只做“程序化演示（procedural_construction_demonstration）”，
 * 不是“真实施工过程模拟/仿真”，不含工期、资源、工艺安全、临时结构受力或施工规范计算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const U = isNode ? require('../../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const TOL = U.TOL_MM;

  const TRAJECTORY_KINDS = ['linear', 'lift_travel_lower', 'waypoints'];
  const DEFAULT_LABEL = {
    demonstration_kind: 'procedural_construction_demonstration',
    not_real_simulation: true,
    truthfulness_scope: 'KINEMATICS_VALIDATED（仅程序化位姿/时间顺序/轨迹验证）',
    boundary_note: '程序化施工演示：按预定义阶段时间与轨迹移动构件，不代表真实施工过程、工期、工艺可行性或施工安全。'
  };

  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vlerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function vlen(a) { return Math.hypot(a[0], a[1], a[2]); }
  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function ease(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function createSequence(spec) {
    if (!spec || !spec.sequence_id) throw new Error('createSequence 需要 sequence_id');
    if (!Array.isArray(spec.stages) || !spec.stages.length) throw new Error('createSequence 需要 stages');
    const seq = {
      schema: 'generic-construction-sequence-v1',
      sequence_id: spec.sequence_id,
      name: spec.name || spec.sequence_id,
      kind: spec.kind || 'generic',
      demonstration_kind: 'procedural_construction_demonstration',
      not_real_simulation: true,
      truthfulness_scope: 'KINEMATICS_VALIDATED（仅程序化位姿/时间顺序/轨迹验证）',
      boundary_note: spec.boundary_note || DEFAULT_LABEL.boundary_note,
      duration_s: Number(spec.duration_s),
      stages: spec.stages.map((s, i) => {
        const st = Object.assign({}, s, {
          stage_no: s.stage_no != null ? s.stage_no : i + 1,
          status_initial: 'pending',
          preconditions: (s.preconditions || []).slice(),
          components: (s.components || []).slice(),
          initial_positions_mm: copy(s.initial_positions_mm || {}),
          target_positions_mm: copy(s.target_positions_mm || {}),
          component_windows: copy(s.component_windows || {}),
          transition: s.transition || { type: 'time', condition: 't >= start_s' }
        });
        st.trajectory = Object.assign({ kind: 'linear', easing: 'smoothstep' }, s.trajectory || {});
        return st;
      }),
      note: spec.note || ''
    };
    return seq;
  }

  function validateSequence(seq, model) {
    const errors = [];
    if (!seq || !seq.sequence_id) errors.push('sequence_id_missing');
    if (seq.demonstration_kind !== 'procedural_construction_demonstration') errors.push('demonstration_kind_invalid');
    if (seq.not_real_simulation !== true) errors.push('not_real_simulation_flag_missing');
    if (!(seq.duration_s > 0) || !Number.isFinite(seq.duration_s)) errors.push('duration_invalid');
    if (!Array.isArray(seq.stages) || !seq.stages.length) errors.push('stages_empty');
    const comps = new Map((model && model.components ? model.components : []).map(c => [c.id, c]));
    const stageIds = new Set(), compOwner = new Map();
    let prevStart = -Infinity, prevEnd = 0;
    const fieldReq = ['stage_id', 'stage_no', 'name', 'components', 'initial_positions_mm', 'target_positions_mm', 'start_s', 'end_s', 'preconditions', 'status_initial', 'trajectory', 'transition'];
    for (let i = 0; i < seq.stages.length; i++) {
      const s = seq.stages[i];
      for (const f of fieldReq) if (s[f] === undefined || s[f] === null) errors.push(`stage_field_missing:${s.stage_id || i}:${f}`);
      if (!s.stage_id) errors.push('stage_id_missing');
      if (stageIds.has(s.stage_id)) errors.push('stage_id_duplicate:' + s.stage_id);
      stageIds.add(s.stage_id);
      if (s.stage_no !== i + 1) errors.push('stage_no_not_sequential:' + s.stage_id);
      if (!(s.end_s > s.start_s)) errors.push('stage_time_invalid:' + s.stage_id);
      if (s.start_s < -1e-9 || s.end_s > seq.duration_s + 1e-9) errors.push('stage_time_out_of_range:' + s.stage_id);
      if (s.start_s < prevStart - 1e-9) errors.push('stage_start_not_monotonic:' + s.stage_id);
      if (s.start_s < prevEnd - 1e-9 && i > 0) errors.push('stage_time_overlap:' + s.stage_id);
      prevStart = s.start_s; prevEnd = Math.max(prevEnd, s.end_s);
      if (s.status_initial !== 'pending') errors.push('stage_initial_status_invalid:' + s.stage_id);
      if (!TRAJECTORY_KINDS.includes(s.trajectory && s.trajectory.kind)) errors.push('trajectory_kind_invalid:' + s.stage_id);
      if (s.trajectory && s.trajectory.kind === 'lift_travel_lower' && !(Number(s.trajectory.lift_height_mm) > 0)) errors.push('lift_height_invalid:' + s.stage_id);
      if (!s.transition || !['time', 'precondition'].includes(s.transition.type)) errors.push('transition_invalid:' + s.stage_id);
      for (const p of s.preconditions || []) {
        if (!stageIds.has(p)) { errors.push('precondition_not_earlier:' + s.stage_id + '->' + p); continue; }
        const ps = seq.stages.find(x => x.stage_id === p);
        if (ps && ps.stage_no >= s.stage_no) errors.push('precondition_not_earlier:' + s.stage_id + '->' + p);
      }
      const compList = s.components || [];
      for (const cid of compList) {
        if (compOwner.has(cid)) errors.push('component_in_multiple_stages:' + cid);
        compOwner.set(cid, s.stage_id);
        const comp = model ? comps.get(cid) : null;
        if (model && !comp) { errors.push('stage_component_missing:' + cid); continue; }
        const ini = s.initial_positions_mm[cid], tgt = s.target_positions_mm[cid];
        if (!Array.isArray(ini) || ini.length !== 3 || ini.some(v => !Number.isFinite(v))) errors.push('initial_position_invalid:' + cid);
        if (!Array.isArray(tgt) || tgt.length !== 3 || tgt.some(v => !Number.isFinite(v))) errors.push('target_position_invalid:' + cid);
        if (comp && Array.isArray(tgt) && vlen(vsub(tgt, comp.center)) > TOL) errors.push('target_not_model_rest:' + cid);
        const win = (s.component_windows || {})[cid] || [0, 1];
        if (!Array.isArray(win) || win.length !== 2 || !(win[0] >= 0 && win[1] <= 1 && win[1] > win[0])) errors.push('component_window_invalid:' + cid);
        if (s.trajectory && s.trajectory.kind === 'waypoints') {
          const wp = (s.trajectory.component_waypoints_mm || {})[cid];
          if (!Array.isArray(wp) || wp.length < 2) errors.push('waypoints_missing:' + cid);
          else {
            if (Array.isArray(ini) && vlen(vsub(wp[0], ini)) > TOL) errors.push('waypoints_start_mismatch:' + cid);
            if (Array.isArray(tgt) && vlen(vsub(wp[wp.length - 1], tgt)) > TOL) errors.push('waypoints_end_mismatch:' + cid);
          }
        }
      }
      /* 每个构件都必须有 initial/target/window，且 target 与 initial 一致覆盖 */
      for (const cid of Object.keys(s.initial_positions_mm)) if (!compList.includes(cid)) errors.push('initial_position_unknown_component:' + cid);
      for (const cid of Object.keys(s.target_positions_mm)) if (!compList.includes(cid)) errors.push('target_position_unknown_component:' + cid);
      for (const cid of compList) if (!s.initial_positions_mm[cid] || !s.target_positions_mm[cid]) errors.push('position_map_incomplete:' + cid);
    }
    /* 阶段完成状态与切换逻辑自洽：前阶段结束 ≤ 后阶段完成时间 */
    return { ok: errors.length === 0, errors, stats: { stages: seq.stages.length, components: compOwner.size, duration_s: seq.duration_s } };
  }

  function trajectoryPosition(stage, cid, p) {
    const ini = stage.initial_positions_mm[cid], tgt = stage.target_positions_mm[cid];
    const kind = stage.trajectory.kind;
    p = clamp01(p);
    if (kind === 'linear') return vlerp(ini, tgt, ease(p));
    if (kind === 'lift_travel_lower') {
      const lift = Number(stage.trajectory.lift_height_mm || 0);
      const zMax = Math.max(ini[2], tgt[2]) + lift;
      if (p <= 0.25) { const q = ease(p / 0.25); return [ini[0], ini[1], ini[2] + (zMax - ini[2]) * q]; }
      if (p <= 0.65) { const q = ease((p - 0.25) / 0.40); return [ini[0] + (tgt[0] - ini[0]) * q, ini[1] + (tgt[1] - ini[1]) * q, zMax]; }
      if (p <= 0.80) return [tgt[0], tgt[1], zMax];
      const q = ease((p - 0.80) / 0.20); return [tgt[0], tgt[1], zMax + (tgt[2] - zMax) * q];
    }
    if (kind === 'waypoints') {
      const wp = stage.trajectory.component_waypoints_mm[cid];
      const n = wp.length - 1;
      const q = p * n;
      const i = Math.min(n - 1, Math.floor(q));
      return vlerp(wp[i], wp[i + 1], ease(q - i));
    }
    throw new Error('未知轨迹类型: ' + kind);
  }

  function evaluateSequence(seq, t) {
    t = Math.max(0, Math.min(seq.duration_s, Number(t) || 0));
    const stageStatus = {}, componentStates = {}, completed = [];
    let active = null;
    for (const s of seq.stages) {
      let status = 'pending';
      if (t >= s.end_s - 1e-9) status = 'complete';
      else if (t >= s.start_s - 1e-9) status = 'active';
      const progress = clamp01((t - s.start_s) / (s.end_s - s.start_s));
      stageStatus[s.stage_id] = { status, progress: Number(progress.toFixed(6)), start_s: s.start_s, end_s: s.end_s };
      if (status === 'complete') completed.push(s.stage_id);
      if (status === 'active') active = s.stage_id;
      for (const cid of s.components) {
        const win = (s.component_windows || {})[cid] || [0, 1];
        const cp = clamp01((progress - win[0]) / (win[1] - win[0]));
        const pos = cp <= 0 ? s.initial_positions_mm[cid].slice() : (cp >= 1 ? s.target_positions_mm[cid].slice() : trajectoryPosition(s, cid, cp));
        componentStates[cid] = { position_mm: pos, visible: t >= s.start_s - 1e-9, stage_id: s.stage_id, component_progress: Number(cp.toFixed(6)) };
      }
    }
    return { t, duration_s: seq.duration_s, stages: stageStatus, active_stage: active, completed_stage_ids: completed, all_complete: completed.length === seq.stages.length, component_states: componentStates };
  }

  function evaluateStageStatus(seq, t) { return evaluateSequence(seq, t).stages; }

  const api = { TRAJECTORY_KINDS, createSequence, validateSequence, evaluateSequence, evaluateStageStatus, trajectoryPosition };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { construction_sequence: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);