/* ARCH-19 教学动画装配状态（仅对象真实出现/生长，不依赖相机运动）。
 * stateForScene(sceneId, t): t∈[0,1] 的纯函数，返回构件装配进度（0 未出现，1 完整）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const M = isNode ? require('./model19.js') : ARCHKB.model19;

  const PHASES = {
    A: {
      column: [0.00, 0.22], edge_beam: [0.05, 0.34], main_beam: [0.08, 0.38], secondary_beam: [0.26, 0.56], slab: [0.42, 0.86], screed: [0.76, 1.00]
    },
    C: {
      column: [0.00, 0.18], edge_beam: [0.04, 0.34], rib: [0.22, 0.72], slab: [0.56, 1.00]
    },
    E: {
      steel_column: [0.00, 0.18], steel_beam: [0.04, 0.36], steel_deck: [0.24, 0.46], deck_rib: [0.26, 0.56],
      shear_stud: [0.45, 0.70], concrete_topping: [0.56, 1.00]
    }
  };
  const clamp = v => Math.max(0, Math.min(1, v));
  function progressFor(type, t, sceneId) {
    const table = PHASES[sceneId] || {};
    const ph = table[type] || [0, 1];
    return clamp((t - ph[0]) / Math.max(1e-6, ph[1] - ph[0]));
  }
  function stateForScene(sceneId, variant, t) {
    const model = M.build(sceneId, variant || 'standard');
    const components = model.components.map(c => ({ id: c.id, type: c.type, zone: c.zone, category: c.category, progress: progressFor(c.type, t, sceneId), visible: progressFor(c.type, t, sceneId) > 0 }));
    return { sceneId, variant: variant || 'standard', t, model_hash: model.hash, components };
  }
  function summary(sceneId, variant, t) {
    const s = stateForScene(sceneId, variant, t);
    const vis = s.components.filter(c => c.visible);
    return { t, visible: vis.length, total: s.components.length,
      progressSum: Math.round(s.components.reduce((a, c) => a + c.progress, 0) * 1e4) / 1e4,
      signature: s.model_hash + ':' + s.components.map(c => Math.round(c.progress * 100)).join(',') };
  }
  // 确定性装配几何：返回给定进度下构件真实出现的 bbox（不改变模型数据，仅动画/逐帧证据派生）。
  function animatedBbox(c, p) {
    const size = c.size.slice(), min = c.bbox.min.slice(), max = c.bbox.max.slice();
    if (!(p > 0)) return { visible: false, progress: 0, min, max, center: c.center.slice(), size };
    if (p >= 1) return { visible: true, progress: 1, min, max, center: c.center.slice(), size };
    const vertical = ['column', 'steel_column', 'shear_stud', 'column_capital', 'drop_panel'].includes(c.type);
    const linearTypes = ['main_beam', 'secondary_beam', 'edge_beam', 'steel_beam', 'rib', 'deck_rib', 'support_beam'];
    if (vertical) {
      size[2] = Math.max(1, size[2] * p);
      max[2] = min[2] + size[2];
    } else if (linearTypes.includes(c.type)) {
      if (size[0] >= size[1]) { size[0] = Math.max(1, size[0] * p); max[0] = min[0] + size[0]; }
      else { size[1] = Math.max(1, size[1] * p); max[1] = min[1] + size[1]; }
    } else {
      size[0] = Math.max(1, size[0] * p); size[1] = Math.max(1, size[1] * p);
      max[0] = min[0] + size[0]; max[1] = min[1] + size[1];
    }
    return { visible: true, progress: p, min, max, center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2], size };
  }
  const api = { progressFor, stateForScene, summary, animatedBbox, ANIMATED_SCENES: ['A', 'C', 'E'], PHASES };
  ARCHKB.simulation19 = api;
  if (isNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);