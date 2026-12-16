/* BRIDGE-FOUNDATION-01 教学动画/装配状态（真实构件出现与生长，不依赖相机运动）。
 * stateForScene(sceneId, variant, t): t∈[0,1] 纯函数；返回逐构件进度与确定性几何状态。
 */
(function (global) {
  'use strict';
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const M = isNode ? require('./model.js') : BRIDGE.model;

  const PHASES = {
    S: { foundation: [0.00, 0.10], abutment: [0.00, 0.10], bearing: [0.06, 0.18], girder_web: [0.12, 0.42], girder_flange: [0.28, 0.54], deck_slab: [0.50, 0.78], __default: [0.74, 1.00] },
    C: { foundation: [0.00, 0.12], abutment: [0.00, 0.12], pier: [0.00, 0.12], pier_cap: [0.06, 0.16], bearing: [0.08, 0.22], box_bottom: [0.18, 0.40], box_web: [0.32, 0.56], diaphragm: [0.48, 0.64], box_top: [0.50, 0.68], deck_slab: [0.64, 0.84], __default: [0.80, 1.00] },
    H: { foundation: [0.00, 0.10], abutment: [0.00, 0.10], bearing: [0.06, 0.18], hollow_slab: [0.10, 0.50], wet_joint: [0.40, 0.62], deck_slab: [0.56, 0.82], __default: [0.78, 1.00] },
    A: { foundation: [0.00, 0.08], abutment: [0.00, 0.08], arch_rib_segment: [0.04, 0.55], spandrel_fill: [0.45, 0.72], deck_slab: [0.68, 0.87], __default: [0.83, 1.00] },
    P: { foundation: [0.00, 0.08], abutment: [0.00, 0.08], arch_rib_segment: [0.04, 0.42], spandrel_column: [0.34, 0.58], transverse_brace: [0.48, 0.66], spandrel_arch_segment: [0.42, 0.62], deck_slab: [0.60, 0.84], __default: [0.80, 1.00] }
  };
  const clamp = v => Math.max(0, Math.min(1, v));

  function phaseWindow(type, sceneId, index, sameTypeCount) {
    const table = PHASES[sceneId] || {};
    const ph = table[type] || table.__default || [0, 1];
    const frac = sameTypeCount <= 1 ? 0 : index / (sameTypeCount - 1);
    const stagger = 0.05 * frac;
    const start = clamp(ph[0] + stagger * 0.4);
    const end = Math.min(1, ph[1] + stagger);
    return [start, Math.max(start + 1e-4, end)];
  }

  function progressFor(type, t, sceneId, index, sameTypeCount) {
    const w = phaseWindow(type, sceneId, index || 0, sameTypeCount || 1);
    return clamp((t - w[0]) / Math.max(1e-6, w[1] - w[0]));
  }

  function animatedGeometry(c, p) {
    const size = c.size.slice(), center = c.center.slice(), rotation = (c.rotation_rad || [0, 0, 0]).slice();
    if (!(p > 0)) return { visible: false, progress: 0, center, size, rotation };
    if (p >= 1) return { visible: true, progress: 1, center, size, rotation };
    if (c.geometry_kind === 'arch_segment' || c.geometry_kind === 'ramp_slab') {
      const ry = rotation[1] || 0;
      const axis = [Math.cos(ry), 0, -Math.sin(ry)];
      const start = [center[0] - axis[0] * size[0] / 2, center[1], center[2] - axis[2] * size[0] / 2];
      const L = size[0] * p;
      size[0] = Math.max(1, L);
      center[0] = start[0] + axis[0] * size[0] / 2;
      center[2] = start[2] + axis[2] * size[0] / 2;
      return { visible: true, progress: p, center, size, rotation };
    }
    const vertical = ['abutment', 'foundation', 'pier', 'pier_cap', 'spandrel_column', 'bearing'].includes(c.type);
    if (vertical) {
      const minZ = c.bbox.min[2];
      size[2] = Math.max(1, size[2] * p);
      center[2] = minZ + size[2] / 2;
    } else {
      const minX = c.bbox.min[0];
      size[0] = Math.max(1, size[0] * p);
      center[0] = minX + size[0] / 2;
    }
    return { visible: true, progress: p, center, size, rotation };
  }

  function stateForScene(sceneId, variant, t) {
    const model = M.build(sceneId, variant || 'standard');
    const counts = {};
    for (const c of model.components) counts[c.type] = (counts[c.type] || 0) + 1;
    const seen = {};
    const components = model.components.map(c => {
      const idx = seen[c.type] || 0; seen[c.type] = idx + 1;
      const p = progressFor(c.type, t, sceneId, idx, counts[c.type]);
      return Object.assign({ id: c.id, type: c.type, category: c.category, zone: c.zone, progress: p }, animatedGeometry(c, p));
    });
    return { sceneId, variant: variant || 'standard', t, model_hash: model.hash, components };
  }

  function summary(sceneId, variant, t) {
    const s = stateForScene(sceneId, variant, t);
    const vis = s.components.filter(c => c.visible);
    return {
      t, visible: vis.length, total: s.components.length,
      progressSum: Math.round(s.components.reduce((a, c) => a + c.progress, 0) * 1e4) / 1e4,
      signature: s.model_hash + ':' + s.components.map(c => Math.round(c.progress * 100)).join(',')
    };
  }

  const api = { progressFor, phaseWindow, stateForScene, summary, animatedGeometry, ANIMATED_SCENES: ['S', 'C', 'P'], PHASES };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.simulation = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
