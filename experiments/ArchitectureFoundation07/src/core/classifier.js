/* ARCH-19 楼盖板型判别器（教学辅助，不是规范判别结论）。
 * 判别必须联合考虑：支承边数量与方向、边界连续性、长短跨比；经验阈值 3.0 仅作辅助。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const P = isNode ? require('../../config/floor_system.js') : ARCHKB.floorParams;
  const opposite = (a, b) => (a === 'N' && b === 'S') || (a === 'S' && b === 'N') || (a === 'E' && b === 'W') || (a === 'W' && b === 'E');

  function classifyPanel(input, guideThreshold) {
    const threshold = guideThreshold == null ? P.classifier.aspect_ratio_guide : guideThreshold;
    const lx = Number(input.lx), ly = Number(input.ly);
    const edges = Array.from(new Set(input.support_edges || [])).filter(e => ['N', 'S', 'E', 'W'].includes(e)).sort();
    if (!(lx > 0) || !(ly > 0)) return { type: 'invalid_geometry', ratio: null, thresholdUsed: threshold, thresholdAuxiliary: true, caveats: ['跨度必须为正数'] };
    const ratio = Math.max(lx, ly) / Math.min(lx, ly);
    const base = { ratio: Math.round(ratio * 1000) / 1000, support_edges: edges, continuity: (input.continuity || []).slice(), thresholdUsed: threshold, thresholdAuxiliary: true };
    if (edges.length < 2) return Object.assign(base, { type: 'invalid_support', reason: '少于两条有效支承边，无法构成可靠楼板支承体系' });
    if (edges.length === 2) {
      if (opposite(edges[0], edges[1])) return Object.assign(base, { type: 'one_way', reason: '两条相对边支承：板主要沿垂直支承边方向单向传力，长宽比仅作参考' });
      return Object.assign(base, { type: 'corner_supported_ambiguous', reason: '两条相邻边支承：角部支承边界复杂，不能直接按单向/双向板简单归类' });
    }
    if (edges.length === 3) return Object.assign(base, { type: 'three_edge_ambiguous', reason: '三边支承：边界连续性与自由边影响显著，需结合整体分析，经验阈值不能直接定论' });
    // 四边支承
    if (ratio <= threshold) return Object.assign(base, { type: 'two_way', reason: '四边支承且长短跨比不大于教学辅助阈值：双向弯曲作用显著' });
    return Object.assign(base, { type: 'one_way', reason: '四边支承但长短跨比较大：可按教学辅助阈值近似作单向板；实际仍受边界连续性影响' });
  }

  const api = { classifyPanel };
  ARCHKB.classifier19 = api;
  if (isNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);