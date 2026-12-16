/* BRDG-04 拱轴线生成器：circle / parabola / catenary。
 * 坐标：x ∈ [-span/2, +span/2]，z ∈ [0, rise]（相对起拱线）；纯函数，单位 mm。
 * 仅几何表达，不做拱轴线内力、推力或稳定计算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});

  function solveCatenaryA(halfSpan, rise) {
    let lo = 1e-3, hi = halfSpan * 1000;
    for (let i = 0; i < 120; i++) {
      const mid = (lo + hi) / 2;
      const f = mid * (Math.cosh(halfSpan / mid) - 1) - rise;
      if (f > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function generateArchAxis(input) {
    const span = Number(input.span_mm != null ? input.span_mm : input.span);
    const rise = Number(input.rise_mm != null ? input.rise_mm : input.rise);
    const type = String(input.type || 'parabola');
    const samples = Math.max(8, Math.floor(Number(input.samples) || 33));
    if (!(span > 0)) throw new Error('拱跨 span 必须为正');
    if (!(rise > 0)) throw new Error('矢高 rise 必须为正');
    if (!(rise < span * 0.6)) throw new Error('矢跨比超出教学示意范围');
    if (!['circle', 'parabola', 'catenary'].includes(type)) throw new Error('未知拱轴线类型: ' + type);
    const half = span / 2;
    let param = null;
    if (type === 'circle') param = { radius: (span * span / 4 + rise * rise) / (2 * rise) };
    if (type === 'catenary') param = { a: solveCatenaryA(half, rise) };
    if (type === 'parabola') param = { k: rise / (half * half) };
    function zOf(x) {
      if (type === 'circle') {
        const R = param.radius;
        const centerZ = rise - R;
        return centerZ + Math.sqrt(Math.max(0, R * R - x * x));
      }
      if (type === 'parabola') return rise * (1 - (x * x) / (half * half));
      // 倒置悬链线：x=0 处为矢高 rise，两端起拱点为 0
      return rise - param.a * (Math.cosh(x / param.a) - 1);
    }
    const points = [];
    for (let i = 0; i < samples; i++) {
      const x = -half + (span * i) / (samples - 1);
      points.push([x, zOf(x)]);
    }
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const dx = points[i][0] - points[i - 1][0], dz = points[i][1] - points[i - 1][1];
      length += Math.hypot(dx, dz);
    }
    return {
      type, span_mm: span, rise_mm: rise, rise_span_ratio: rise / span,
      sample_count: samples, parameter: param,
      points: points.map(p => [p[0], p[1]]),
      crown: [0, rise], springings: [[-half, 0], [half, 0]],
      length_mm: length, note: '拱轴线几何样本；未做结构内力/推力/稳定计算'
    };
  }

  const api = { generateArchAxis };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.archAxis = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);