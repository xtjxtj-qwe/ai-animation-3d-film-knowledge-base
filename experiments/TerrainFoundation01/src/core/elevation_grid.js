/* TERR-01 高程栅格：读取/校验、统计、缺失与异常值处理、重采样、双线性查询、垂直夸张（仅展示）。 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;

  function cloneGrid(g) { return Object.assign({}, g, { data: g.data.slice(), georef: Object.assign({}, g.georef), source: Object.assign({}, g.source) }); }
  function validateGrid(g) {
    const errors = [];
    if (!g || g.schema !== 'terrain-grid-v1') errors.push('grid_schema_invalid');
    if (!g || !Number.isInteger(g.width) || g.width < 2) errors.push('width_invalid');
    if (!g || !Number.isInteger(g.height) || g.height < 2) errors.push('height_invalid');
    if (!g || !(Number.isFinite(g.cell_size_m) && g.cell_size_m > 0)) errors.push('cell_size_invalid');
    if (!g || !Array.isArray(g.data)) errors.push('data_missing');
    else if (g && Number.isInteger(g.width) && Number.isInteger(g.height) && g.data.length !== g.width * g.height) errors.push('data_length_mismatch:' + g.data.length + '!=' + g.width * g.height);
    if (g && g.data) {
      for (let k = 0; k < g.data.length; k++) {
        const v = g.data[k];
        if (v !== null && !(typeof v === 'number' && Number.isFinite(v))) { errors.push('value_invalid:' + k); break; }
      }
    }
    if (!g || !g.georef || typeof g.georef.crs !== 'string' || !g.georef.vertical_datum) errors.push('georef_incomplete');
    return { ok: errors.length === 0, errors };
  }
  function quantile(sorted, q) { const pos = (sorted.length - 1) * q; const lo = Math.floor(pos), hi = Math.ceil(pos); return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo); }
  function stats(g) {
    const vals = g.data.filter(v => typeof v === 'number' && Number.isFinite(v));
    if (!vals.length) return { valid_count: 0, nodata_count: g.data.length, min_m: null, max_m: null, mean_m: null, std_m: null, relief_m: null };
    let sum = 0; for (const v of vals) sum += v;
    const mean = sum / vals.length;
    let ss = 0; for (const v of vals) ss += (v - mean) ** 2;
    const sorted = vals.slice().sort((a, b) => a - b);
    return {
      total_cells: g.data.length, valid_count: vals.length, nodata_count: g.data.length - vals.length,
      min_m: sorted[0], max_m: sorted[vals.length - 1], mean_m: mean, std_m: Math.sqrt(ss / vals.length), relief_m: sorted[vals.length - 1] - sorted[0],
      median_m: quantile(sorted, 0.5), q1_m: quantile(sorted, 0.25), q3_m: quantile(sorted, 0.75)
    };
  }
  /* 清洗：缺失值用邻域均值迭代填充；异常值按 (Q3 + k*IQR) 或 (Q1 - 3*IQR) 判为异常并转为缺失后填充。 */
  function cleanGrid(g, opts) {
    const o = Object.assign({ outlier_k: 8, outlier_abs_max_m: null, iterations: 50 }, opts || {});
    const out = cloneGrid(g);
    const W = out.width, H = out.height, data = out.data;
    const finite = data.filter(v => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
    let outliers = 0, outOfRange = 0;
    if (finite.length) {
      const q1 = quantile(finite, 0.25), q3 = quantile(finite, 0.75), iqr = Math.max(1e-9, q3 - q1);
      const lo = q1 - o.outlier_k * iqr, hi = q3 + o.outlier_k * iqr;
      for (let k = 0; k < data.length; k++) {
        const v = data[k];
        if (typeof v !== 'number' || !Number.isFinite(v)) continue;
        const absBad = o.outlier_abs_max_m != null && Math.abs(v) > o.outlier_abs_max_m;
        if (v > hi || v < lo || absBad || v > 9000 || v < -12000) { data[k] = null; outliers++; }
      }
    } else {
      return { ok: false, error: 'no_valid_values', grid: out };
    }
    let filled = 0, totalMissing = data.filter(v => v === null).length;
    let missing = totalMissing;
    for (let it = 0; it < o.iterations && missing > 0; it++) {
      const updates = [];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i;
        if (data[k] !== null) continue;
        let sum = 0, n = 0;
        for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const ii = i + di, jj = j + dj;
          if (ii >= 0 && ii < W && jj >= 0 && jj < H) { const v = data[jj * W + ii]; if (v !== null) { sum += v; n++; } }
        }
        updates.push([k, n ? sum / n : null, n]);
      }
      let changed = 0;
      for (const [k, avg, n] of updates) if (n > 0) { data[k] = Math.round(avg * 100) / 100; changed++; }
      if (!changed) break;
      missing = data.filter(v => v === null).length;
      filled = totalMissing - missing;
    }
    if (missing > 0) { // 极端全空网格：以全局均值兜底或报错
      if (!data.some(v => v !== null)) return { ok: false, error: 'cannot_fill_nodata', grid: out };
      const mean = data.filter(v => v !== null).reduce((a, b) => a + b, 0) / data.filter(v => v !== null).length;
      for (let k = 0; k < data.length; k++) if (data[k] === null) data[k] = mean;
      filled = totalMissing;
    }
    out.cleaning = { outliers_removed: outliers, nodata_initial: totalMissing, cells_filled: filled, outlier_rule: 'Q1/Q3 ± ' + o.outlier_k + '*IQR (k robust for skewed relief; default 8)', values_are_synthetic: true };
    return { ok: true, grid: out, stats: stats(out), summary: out.cleaning };
  }
  function bilinearAtIndex(g, fi, fj) {
    const W = g.width, H = g.height;
    const i0 = Math.max(0, Math.min(W - 2, Math.floor(fi))), j0 = Math.max(0, Math.min(H - 2, Math.floor(fj)));
    const tx = Math.max(0, Math.min(1, fi - i0)), ty = Math.max(0, Math.min(1, fj - j0));
    const d = g.data; const a = d[j0 * W + i0], b = d[j0 * W + i0 + 1], c = d[(j0 + 1) * W + i0], e = d[(j0 + 1) * W + i0 + 1];
    if (a == null || b == null || c == null || e == null) return null;
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty;
  }
  function elevationAt(g, x_m, y_m) {
    const maxX = (g.width - 1) * g.cell_size_m, maxY = (g.height - 1) * g.cell_size_m;
    if (x_m < -1e-9 || y_m < -1e-9 || x_m > maxX + 1e-9 || y_m > maxY + 1e-9) return null;
    return bilinearAtIndex(g, Math.min(g.width - 1, x_m / g.cell_size_m), Math.min(g.height - 1, y_m / g.cell_size_m));
  }
  function resampleGrid(g, factor) {
    if (!Number.isInteger(factor) || factor < 1) throw new Error('resample factor must be positive integer');
    if (factor === 1) return cloneGrid(g);
    const W = g.width, H = g.height;
    const nw = Math.floor((W - 1) / factor) + 1, nh = Math.floor((H - 1) / factor) + 1;
    if (nw < 2 || nh < 2) throw new Error('resampled grid too small');
    const data = [];
    for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) {
      const v = bilinearAtIndex(g, i * factor, j * factor);
      if (v == null) { data.push(null); continue; }
      data.push(Math.round(v * 100) / 100);
    }
    const out = cloneGrid(g);
    out.width = nw; out.height = nh; out.cell_size_m = g.cell_size_m * factor; out.data = data;
    out.resampling = { method: 'bilinear_corner_aligned', factor, source_size: [W, H], target_size: [nw, nh], note: '降采样会平滑局部极值；高程极值可能变化' };
    return out;
  }
  /* 仅改变显示用 Z 缩放，返回带元数据的新对象（不改原网格） */
  function applyVerticalExaggeration(g, scale) {
    if (!(Number.isFinite(scale) && scale > 0)) throw new Error('vertical scale must be > 0');
    const out = cloneGrid(g);
    out.data = g.data.map(v => v == null ? null : Math.round(v * scale * 100) / 100);
    out.vertical_exaggeration = scale;
    out.display_only = true;
    return out;
  }
  const api = { validateGrid, stats, cleanGrid, elevationAt, bilinearAtIndex, resampleGrid, applyVerticalExaggeration, cloneGrid };
  global.TF26 = global.TF26 || {}; global.TF26.grid = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);