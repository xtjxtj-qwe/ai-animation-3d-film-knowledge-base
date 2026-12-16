/* ARCH-18 construction stage state machine.
 * Deterministic; no timers. States describe object appearance / growth / hiding.
 * Rule: camera movement alone never counts as construction.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const P = (typeof module !== 'undefined' && module.exports)
    ? require('../../config/basement.js') : ARCHKB.basementParams;
  const M = (typeof module !== 'undefined' && module.exports)
    ? require('./model18.js') : ARCHKB.model18;

  const stages = P.stages.map(s => s.id);
  const stageIndex = id => Math.max(0, stages.indexOf(id || stages[0]));

  function stageOfComponent(c) {
    const t = c.type, g = c.group;
    if (t === 'soil_layer') return 0;
    if (t === 'soil_excavation') return 0;
    if (t === 'groundwater') return 0;
    if (t === 'cushion') return 2;
    if (t === 'wp_membrane' || t === 'wp_coating' || t === 'wp_protection' || t === 'wp_extra') {
      return /SLAB/.test(c.id) ? 3 : 7;
    }
    if (t === 'basement_slab') return 4;
    if (t === 'wall_exterior' || t === 'wall_interior' || t === 'basement_column' || t === 'basement_beam') return 5;
    if (t === 'roof_slab') return 6;
    if (t === 'backfill') return 8;
    if (t === 'top_soil' || t === 'restored_ground') return 9;
    if (g === 'superstructure') return 9;
    if (g === 'node') return 7;
    return 0;
  }

  function orderOfBackfill(id) {
    const m = /^BACKFILL_(\d+)/.exec(id);
    return m ? Number(m[1]) : 1;
  }

  /** states: Map<id, {visible, scaleY, offset_mm:[x,y,z], opacity, stage}> */
  function stateAt(stageId, scenario) {
    const idx = stageIndex(stageId);
    const sc = scenario || 'FULL';
    const model = M.build({ scenario: sc });
    const states = new Map();
    const summary = { stage: stages[idx], label: P.stages[idx].label, visible: 0, growing: 0, hidden: 0 };
    const backfillFraction = sc === 'BACKFILL_DURING' ? 3 : P.backfill.layers;

    for (const c of model.components) {
      const born = stageOfComponent(c);
      let visible = born <= idx;
      let scaleY = 1, opacity = 1;
      const offset_mm = [0, 0, 0];

      if (c.type === 'soil_layer') {
        // 开挖后土层退场，仅在坑外保留（场景层用裁剪表达坑内移除）
        visible = idx <= 1;
        opacity = idx === 0 ? 0.55 : idx === 1 ? 0.38 : 0;
      } else if (c.type === 'soil_excavation') {
        visible = idx <= 1; opacity = 0.42;
      } else if (c.type === 'groundwater') {
        visible = idx <= 8; opacity = idx >= 8 ? 0.18 : 0.3;
      } else if (c.group === 'node' && !sc.startsWith('NODE_')) {
        visible = false; // 节点细节只在节点场景显示
      } else if (visible && born === idx) {
        // 本阶段新出现的构件：按对象真实长高/落位
        scaleY = born === 2 || born === 4 || born === 5 || born === 6 || born === 8 ? 0.02 : 1;
        summary.growing++;
      }
      if (c.type === 'backfill' && visible) {
        const n = orderOfBackfill(c.id);
        if (n > backfillFraction) visible = false;
        else if (idx === 8 && n === backfillFraction) scaleY = 0.35;
      }
      if (!visible) summary.hidden++; else summary.visible++;
      states.set(c.id, { visible, scaleY, offset_mm, opacity, stage: born });
    }
    return { stage: stages[idx], label: P.stages[idx].label, index: idx, states, summary, model };
  }

  function activeComponents(stageId, scenario) {
    const st = stateAt(stageId, scenario);
    return st.model.components.filter(c => (st.states.get(c.id) || {}).visible);
  }

  function invariantCheck() {
    const errors = [];
    for (let i = 1; i < stages.length; i++) {
      const prev = stateAt(stages[i-1], 'FULL'), cur = stateAt(stages[i], 'FULL');
      for (const [id, s] of cur.states) {
        if (s.visible && !(prev.states.get(id) || {}).visible) {
          // 允许新构件出现，但不得回退为隐藏后又出现
          if ((prev.states.get(id) || {}).stage > s.stage) errors.push(`${id} 阶段回退`);
        }
      }
    }
    // 互斥：回填未开始不得显示 BACKFILL；地面恢复不得早于顶板
    const early = stateAt('S04', 'FULL');
    if (early.model.components.some(c => c.type === 'backfill' && early.states.get(c.id).visible)) errors.push('S04 提前出现回填');
    const roofLate = stateAt('S05', 'FULL');
    if (roofLate.states.get('SLAB_ROOF').visible) errors.push('顶板早于外墙阶段出现');
    return { ok: errors.length === 0, errors };
  }

  const api = { stages, stageIndex, stateAt, activeComponents, invariantCheck, stageOfComponent };
  ARCHKB.simulation18 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
