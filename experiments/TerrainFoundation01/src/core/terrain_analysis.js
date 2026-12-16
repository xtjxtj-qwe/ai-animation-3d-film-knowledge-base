/* TERR-01 地形分析：Horn 坡度/坡向、粗糙度、marching squares 等高线、山体阴影、剖面。
 * 坡度单位：度；坡向：下坡方向方位角（0°=北，90°=东，180°=南，270°=西）；平地 aspect=null。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;

  function at(g, i, j) { return g.data[Math.max(0, Math.min(g.height - 1, j)) * g.width + Math.max(0, Math.min(g.width - 1, i))]; }
  function slopeAspectAt(g, i, j) {
    const c = g.cell_size_m;
    const z = [at(g, i - 1, j - 1), at(g, i, j - 1), at(g, i + 1, j - 1), at(g, i - 1, j), at(g, i, j), at(g, i + 1, j), at(g, i - 1, j + 1), at(g, i, j + 1), at(g, i + 1, j + 1)];
    // Horn (1981): dz/dx (east), dz/dy (north)
    const dzdx = ((z[2] + 2 * z[5] + z[8]) - (z[0] + 2 * z[3] + z[6])) / (8 * c);
    const dzdy = ((z[6] + 2 * z[7] + z[8]) - (z[0] + 2 * z[1] + z[2])) / (8 * c);
    const slopeDeg = Math.atan(Math.hypot(dzdx, dzdy)) * 180 / Math.PI;
    let aspectDeg = null;
    if (slopeDeg > 1e-6) {
      let a = Math.atan2(-dzdx, -dzdy) * 180 / Math.PI;
      if (a < 0) a += 360;
      aspectDeg = a;
    }
    return { slope_deg: slopeDeg, aspect_deg: aspectDeg, dzdx: dzdx, dzdy: dzdy };
  }
  function compassClass(aspect) {
    if (aspect == null || !Number.isFinite(aspect)) return 'flat';
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return names[Math.round(((aspect % 360) + 360) % 360 / 45) % 8];
  }
  function slopeAspectGrid(g) {
    const W = g.width, H = g.height;
    const slope = new Float64Array(W * H), aspect = new Array(W * H).fill(null), compass = new Array(W * H);
    let sum = 0, mx = 0, steep = 0, flat = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const r = slopeAspectAt(g, i, j); const k = j * W + i;
      slope[k] = r.slope_deg; aspect[k] = r.aspect_deg; compass[k] = compassClass(r.aspect_deg);
      sum += r.slope_deg; mx = Math.max(mx, r.slope_deg); if (r.slope_deg >= 25) steep++; if (r.slope_deg < 3) flat++;
    }
    const n = W * H;
    return { width: W, height: H, slope_deg: Array.from(slope), aspect_deg: aspect, compass: compass, stats: { mean_slope_deg: sum / n, max_slope_deg: mx, steep_fraction: steep / n, flat_fraction: flat / n } };
  }
  function roughnessGrid(g) {
    const W = g.width, H = g.height; const out = new Float64Array(W * H); let sum = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let mn = Infinity, mx = -Infinity;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const v = at(g, i + di, j + dj); if (v < mn) mn = v; if (v > mx) mx = v; }
      out[j * W + i] = mx - mn; sum += mx - mn;
    }
    return { width: W, height: H, range_3x3_m: Array.from(out), mean_range_m: sum / (W * H) };
  }
  function hillshadeValue(o, r, sl, asp, alt, az) {
    const zf = o.z_factor || 1;
    const effSlope = Math.atan(Math.tan(sl) * zf);
    const illum = Math.cos(alt) * Math.cos(effSlope) + Math.sin(alt) * Math.sin(effSlope) * Math.cos(az - asp);
    return Math.max(0, Math.min(1, 0.25 + 0.75 * illum));
  }
  function hillshadeGrid(g, opts) {
    const o = Object.assign({ azimuth_deg: 315, altitude_deg: 45, z_factor: 1 }, opts || {});
    const az = o.azimuth_deg * Math.PI / 180, alt = o.altitude_deg * Math.PI / 180;
    const W = g.width, H = g.height; const out = new Float64Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const r = slopeAspectAt(g, i, j);
      const sl = r.slope_deg * Math.PI / 180;
      const asp = (r.aspect_deg == null ? 0 : r.aspect_deg) * Math.PI / 180;
      out[j * W + i] = hillshadeValue(o, r, sl, asp, alt, az);
    }
    return { width: W, height: H, values: Array.from(out) };
  }
  function contourSegments(g, interval, base) {
    if (!(interval > 0)) throw new Error('contour interval must be > 0');
    const W = g.width, H = g.height, c = g.cell_size_m; const segments = [];
    let min = Infinity, max = -Infinity;
    for (const v of g.data) { if (v == null) continue; if (v < min) min = v; if (v > max) max = v; }
    if (!Number.isFinite(min)) return { interval_m: interval, levels: [], segments: [], summary: { segment_count: 0 } };
    const b = base == null ? Math.floor(min / interval) * interval : base;
    const levels = [];
    for (let L = b + interval; L < max; L += interval) if (L > min) levels.push(Math.round(L * 1e6) / 1e6);
    for (const L of levels) {
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
        const z00 = g.data[j * W + i], z10 = g.data[j * W + i + 1], z11 = g.data[(j + 1) * W + i + 1], z01 = g.data[(j + 1) * W + i];
        if (z00 == null || z10 == null || z11 == null || z01 == null) continue;
        const pts = [];
        const edge = (za, zb, xa, ya, xb, yb) => {
          if ((za < L && zb < L) || (za > L && zb > L) || za === zb) return null;
          const t = (L - za) / (zb - za);
          if (t < 0 || t > 1) return null;
          return [xa + (xb - xa) * t, ya + (yb - ya) * t];
        };
        const x0 = i * c, x1 = (i + 1) * c, y0 = j * c, y1 = (j + 1) * c;
        const e0 = edge(z00, z10, x0, y0, x1, y0); if (e0) pts.push(e0);
        const e1 = edge(z10, z11, x1, y0, x1, y1); if (e1) pts.push(e1);
        const e2 = edge(z11, z01, x1, y1, x0, y1); if (e2) pts.push(e2);
        const e3 = edge(z01, z00, x0, y1, x0, y0); if (e3) pts.push(e3);
        if (pts.length === 2) segments.push({ level: L, a: pts[0].map(v => Math.round(v * 1e6) / 1e6), b: pts[1].map(v => Math.round(v * 1e6) / 1e6) });
        else if (pts.length === 4) {
          const center = (z00 + z10 + z11 + z01) / 4;
          if (center >= L) { segments.push({ level: L, a: pts[0], b: pts[1] }); segments.push({ level: L, a: pts[2], b: pts[3] }); }
          else { segments.push({ level: L, a: pts[0], b: pts[3] }); segments.push({ level: L, a: pts[1], b: pts[2] }); }
        }
      }
    }
    return { interval_m: interval, levels, segments, summary: { segment_count: segments.length, level_count: levels.length, levels_multiple_of_interval: segments.every(s => Math.abs(s.level / interval - Math.round(s.level / interval)) < 1e-9) } };
  }
  function profileRow(g, row) {
    const j = Math.max(0, Math.min(g.height - 1, row));
    return Array.from({ length: g.width }, (_, i) => ({ x_m: i * g.cell_size_m, z_m: g.data[j * g.width + i] }));
  }
  function profileCol(g, col) {
    const i = Math.max(0, Math.min(g.width - 1, col));
    return Array.from({ length: g.height }, (_, j) => ({ y_m: j * g.cell_size_m, z_m: g.data[j * g.width + i] }));
  }
  const api = { slopeAspectAt, slopeAspectGrid, roughnessGrid, hillshadeGrid, contourSegments, profileRow, profileCol, compassClass };
  global.TF26 = global.TF26 || {}; global.TF26.analysis = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);