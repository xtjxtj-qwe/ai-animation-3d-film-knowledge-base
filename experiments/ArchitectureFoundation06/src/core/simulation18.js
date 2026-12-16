/* ARCH-18 construction state machine.
 * Deterministic; no timers. States describe real object appearance / growth / hiding.
 * Rule: camera movement alone never counts as construction. stateAt(stage) preserves
 * the legacy stage-start sample; stateAtProgress(stage, 0..1, scenario) is authoritative.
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
  const LEGACY_PROGRESS = 0.02;
  const clamp01 = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  const windowAt = (p, a, b) => clamp01((p - a) / (b - a));
  const grow = w => (w <= 0 ? 0 : Math.max(0.02, w));

  function stageOfComponent(c) {
    const t = c.type, id = c.id, g = c.group;
    if (t === 'soil_layer' || t === 'soil_excavation' || t === 'groundwater') return 0;
    if (t === 'cushion') return 2;
    if (g === 'waterproof') return /_SLAB/.test(id) ? 3 : 7;
    if (t === 'basement_slab') return 4;
    if (t === 'wall_exterior' || t === 'wall_interior' || t === 'basement_column' || t === 'basement_beam') return 5;
    if (t === 'roof_slab') return 6;
    if (t === 'backfill') return 8;
    if (t === 'top_soil' || t === 'restored_ground' || g === 'superstructure') return 9;
    if (id === 'NODE_WS_PLATE') return 4;
    if (/^NODE_PIPE_(SLEEVE|BODY|RING)$/.test(id)) return 5;
    if (g === 'node') return 7;
    return 0;
  }

  function orderOfBackfill(id) {
    const m = /^BACKFILL_(\d+)/.exec(id);
    return m ? Number(m[1]) : 1;
  }
  function backfillLayerCount(model) {
    const nums = new Set();
    for (const c of model.components) {
      const m = /^BACKFILL_(\d+)/.exec(c.id);
      if (m) nums.add(Number(m[1]));
    }
    return nums.size || P.backfill.layers;
  }
  function excavationFraction(stageIdx, localProgress) {
    if (stageIdx < 0) return 0;
    if (stageIdx === 0) return clamp01(localProgress);
    return 1;
  }
  function waterproofWindow(c, p) {
    const id = c.id;
    if (/_SLAB/.test(id)) {
      if (/_LEVEL/.test(id)) return windowAt(p, 0, 0.35);
      if (/_PROT/.test(id)) return windowAt(p, c.system === 'wp_A' ? 0.45 : 0.55, 0.95);
      return windowAt(p, c.system === 'wp_A' ? 0 : 0.1, c.system === 'wp_A' ? 0.55 : 0.65);
    }
    if (/_WALL/.test(id)) {
      if (/_LEVEL/.test(id)) return windowAt(p, 0, 0.35);
      if (/_PROT/.test(id)) return windowAt(p, 0.5, 0.9);
      return windowAt(p, 0.1, 0.6);
    }
    if (/_ROOF/.test(id)) {
      if (/_LEVEL/.test(id)) return windowAt(p, 0.4, 0.68);
      if (/_PROT/.test(id)) return windowAt(p, 0.76, 1);
      return windowAt(p, 0.58, 0.86);
    }
    if (/^NODE_PIPE_WP_WALL$/.test(id)) return windowAt(p, 0.15, 0.7);
    if (/^NODE_PIPE_WP_ROOT_/.test(id)) return windowAt(p, 0.62, 1);
    if (/^NODE_WS_EXTRA$/.test(id)) return windowAt(p, 0.4, 0.8);
    return windowAt(p, 0, 1);
  }

  /** 阶段内连续进度状态。
   * 返回 { stage, label, index, progress, states: Map<id,state>, summary, model }。
   * state: { visible, scaleY, offset_mm, opacity, bottomAnchor, stage, progress }。
   */
  function stateAtProgress(stageId, progress, scenario) {
    const idx = stageIndex(stageId);
    const p = clamp01(progress);
    const sc = scenario || 'FULL';
    const model = M.build({ scenario: sc });
    const states = new Map();
    const summary = { stage: stages[idx], label: P.stages[idx].label, progress: p,
      visible: 0, growing: 0, hidden: 0, excavation: 0, backfill: 0 };
    const bfLayers = backfillLayerCount(model);
    const excavation = excavationFraction(idx, p);
    const pitTop = 0, pitBottom = P.pit.bottom;

    for (const c of model.components) {
      const born = stageOfComponent(c);
      const local = idx > born ? 1 : idx === born ? p : 0;
      let visible = local > 0;
      let scaleY = 1, opacity = 1, bottomAnchor = true;
      const offset_mm = [0, 0, 0];

      if (c.type === 'soil_layer') {
        if (c.attrs && c.attrs.region === 'pit_removable') {
          const cutZ = pitTop + (pitBottom - pitTop) * excavation;
          const span = c.bbox.max[2] - c.bbox.min[2];
          const remain = clamp01((Math.min(c.bbox.max[2], cutZ) - c.bbox.min[2]) / span);
          scaleY = remain;
          visible = remain > 0.001;
          opacity = 0.26 + 0.10 * remain;
          summary.excavation = Math.max(summary.excavation, excavation);
        } else {
          visible = true;
          opacity = idx === 0 ? 0.46 : 0.34;
        }
      } else if (c.type === 'soil_excavation') {
        visible = excavation > 0.001;
        scaleY = excavation;
        opacity = 0.30 + 0.28 * excavation;
        summary.excavation = excavation;
      } else if (c.type === 'groundwater') {
        visible = idx <= 8;
        opacity = idx >= 8 ? 0.12 + 0.08 * (1 - p) : 0.24;
      } else if (c.group === 'waterproof') {
        const w = waterproofWindow(c, local);
        visible = w > 0;
        scaleY = grow(w);
        opacity = 0.42 + 0.58 * w;
      } else if (c.type === 'cushion' || c.type === 'basement_slab' ||
        c.type === 'wall_exterior' || c.type === 'wall_interior' ||
        c.type === 'basement_column' || c.type === 'basement_beam' ||
        c.type === 'roof_slab' || c.group === 'superstructure' ||
        c.type === 'wp_extra' || c.type === 'waterstop_plate' || c.type === 'waterstop_band' ||
        c.type === 'sleeve' || c.type === 'pipe' || c.type === 'joint_post_pour') {
        scaleY = grow(local);
        opacity = 0.55 + 0.45 * local;
      } else if (c.type === 'backfill') {
        const n = orderOfBackfill(c.id);
        const w = clamp01(local * bfLayers - (n - 1));
        visible = w > 0;
        scaleY = grow(w);
        opacity = 0.55 + 0.3 * w;
        summary.backfill = Math.max(summary.backfill, local);
      } else if (c.type === 'top_soil') {
        const w = windowAt(local, 0, 0.65);
        visible = w > 0; scaleY = grow(w); opacity = 0.6 + 0.3 * w;
      } else if (c.type === 'restored_ground') {
        const w = windowAt(local, 0.6, 1);
        visible = w > 0; scaleY = grow(w); opacity = 0.6 + 0.3 * w;
      }

      if (c.group === 'node' && !sc.startsWith('NODE_')) visible = false;
      if (!visible) summary.hidden++; else summary.visible++;
      if (visible && scaleY < 0.999) summary.growing++;
      states.set(c.id, { visible, scaleY, offset_mm, opacity, bottomAnchor,
        stage: born, progress: local });
    }
    return { stage: stages[idx], label: P.stages[idx].label, index: idx,
      progress: p, states, summary, model };
  }

  /** Legacy stage-start semantics: the current stage has just begun (progress 0.02). */
  function stateAt(stageId, scenario) {
    return stateAtProgress(stageId, LEGACY_PROGRESS, scenario);
  }
  function activeComponents(stageId, scenario) {
    const st = stateAt(stageId, scenario);
    return st.model.components.filter(c => (st.states.get(c.id) || {}).visible);
  }

  function invariantCheck() {
    const errors = [];
    for (let i = 1; i < stages.length; i++) {
      const prev = stateAtProgress(stages[i-1], 1, 'FULL');
      const cur = stateAtProgress(stages[i], 1, 'FULL');
      for (const [id, s] of cur.states) {
        const before = prev.states.get(id);
        if (s.visible && before && !before.visible && before.stage > s.stage) errors.push(`${id} 阶段回退`);
      }
    }
    const s00a = stateAtProgress('S00', 0, 'FULL'), s00b = stateAtProgress('S00', 1, 'FULL');
    const pit = s00a.model.components.filter(c => c.attrs && c.attrs.region === 'pit_removable');
    if (!pit.some(c => (s00b.states.get(c.id) || {}).scaleY < (s00a.states.get(c.id) || {}).scaleY)) {
      errors.push('S00 坑内土体未随进度退场');
    }
    if (!(s00b.states.get('SOIL_EXCAVATION') || {}).visible) errors.push('S00 结束未形成基坑空间');
    const early = stateAtProgress('S04', 1, 'FULL');
    if (early.model.components.some(c => c.type === 'backfill' && (early.states.get(c.id) || {}).visible)) errors.push('S04 提前出现回填');
    const wpDone = stateAtProgress('S07', 1, 'FULL');
    if (wpDone.model.components.some(c => c.type === 'backfill' && (wpDone.states.get(c.id) || {}).visible)) errors.push('回填早于防水与保护层');
    if ((wpDone.states.get('WP_A_MEM_ROOF') || {}).visible !== true) errors.push('S07 结束顶板防水未完成');
    const roofEarly = stateAtProgress('S05', 1, 'FULL');
    if ((roofEarly.states.get('SLAB_ROOF') || {}).visible) errors.push('顶板早于外墙阶段出现');
    const roofDone = stateAtProgress('S06', 1, 'FULL');
    if (!(roofDone.states.get('SLAB_ROOF') || {}).visible) errors.push('S06 结束顶板未形成');
    return { ok: errors.length === 0, errors };
  }

  const api = { stages, stageIndex, LEGACY_PROGRESS, stateAt, stateAtProgress,
    activeComponents, invariantCheck, stageOfComponent, clamp01 };
  ARCHKB.simulation18 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
