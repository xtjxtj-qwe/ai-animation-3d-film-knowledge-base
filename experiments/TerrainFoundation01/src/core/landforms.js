/* TERR-02 地貌参数化教学模型：9 种代表性自然地貌（山地/丘陵/平原/高原/盆地/河谷/峡谷/喀斯特峰林/冰川谷）。
 * 说明：每个模型由确定性参数函数生成，体现关键形态特征（相对高差、坡度分布、顶部/谷底形态、峰数、U/V 形等），
 * 不是随机噪声山包，也不是真实地貌的成因/演化模拟或测绘还原；真实性等级上限 GEOMETRY_VALIDATED。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.TERRAIN_PARAMS26) require('../../config/terrain_params.js');
  if (isNode && !global.TF26) global.TF26 = {};
  const G = isNode ? require('./elevation_grid.js') : global.TF26.grid;
  const A = isNode ? require('./terrain_analysis.js') : global.TF26.analysis;
  const r2 = v => Math.round(v * 100) / 100;
  function smoothstep(a, b, x) { if (a === b) return x < a ? 0 : 1; const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function gauss(u, v, cu, cv, su, sv) { return Math.exp(-(((u - cu) ** 2) / (2 * su * su) + ((v - cv) ** 2) / (2 * sv * sv))); }
  function extentFor(g) { return (g.width - 1) * g.cell_size_m; }

  function shapeMountain(u, v, p) {
    let h = p.base_m;
    h += p.peak1_m * gauss(u, v, -0.15, 0.10, 0.21, 0.24);
    h += p.peak2_m * gauss(u, v, 0.28, -0.18, 0.14, 0.17);
    h += p.peak3_m * gauss(u, v, -0.05, 0.36, 0.11, 0.13);
    // 山脊连接带（非随机噪声）
    const ridge = Math.exp(-((v - 0.05 - 0.35 * Math.sin(2.4 * u)) ** 2) / (2 * 0.10 * 0.10));
    h += p.ridge_m * ridge * Math.max(0, 1 - Math.abs(u) / 0.8);
    h += p.roughness_m * (0.55 * Math.sin(11 * u + 3.1 * v) + 0.45 * Math.sin(17 * v - 6 * u)) * (0.35 + 0.65 * gauss(u, v, 0, 0, 0.42, 0.42));
    return Math.max(0, h);
  }
  function shapeHills(u, v, p) {
    let h = p.base_m;
    h += p.amp1_m * Math.sin(3.2 * u + 0.5) * Math.cos(2.6 * v - 0.3);
    h += p.amp2_m * Math.sin(5.1 * v + 1.1) * Math.cos(2.9 * u + 0.7);
    h += p.bump1_m * gauss(u, v, -0.32, 0.26, 0.20, 0.18) + p.bump2_m * gauss(u, v, 0.38, -0.22, 0.22, 0.17);
    return Math.max(0, h);
  }
  function shapePlain(u, v, p) {
    let h = p.base_m + p.tilt_x_m * u + p.tilt_y_m * v + p.wave_m * Math.sin(3.3 * u + 0.4) * Math.cos(2.8 * v + 0.8);
    const xc = 0.12 * Math.sin(2.6 * v + 0.3);
    h -= p.channel_depth_m * Math.exp(-(((u - xc) / 0.055) ** 2));
    return Math.max(0, h);
  }
  function shapePlateau(u, v, p) {
    const q = Math.max(Math.abs(u) / p.half_width_u, Math.abs(v) / p.half_width_v);
    const top = 1 - smoothstep(p.edge_start, p.edge_end, q);
    let h = p.base_m + (p.top_m - p.base_m) * top;
    h += 6 * Math.sin(7 * u + 1) * Math.cos(6 * v) * (0.4 + 0.6 * top);
    return Math.max(0, h);
  }
  function shapeBasin(u, v, p) {
    const r = Math.min(1.25, Math.hypot(u / 0.85, v / 0.85));
    const rim = smoothstep(p.floor_radius, p.rim_radius, r);
    const theta = Math.atan2(v, u);
    let h = p.floor_m + p.rim_rise_m * rim + 18 * Math.sin(3 * theta + 0.4) * rim * r;
    h += 4 * Math.sin(9 * u) * Math.cos(8 * v) * 0.25;
    return Math.max(0, h);
  }
  function shapeRiverValley(u, v, p) {
    const xc = p.meander_amp * Math.sin(3.0 * v + 0.35);
    const d = Math.abs(u - xc);
    const wall = smoothstep(p.floor_halfwidth, 0.95, d);
    let h = p.floor_m + p.wall_rise_m * wall;
    h -= p.channel_depth_m * Math.exp(-((d / 0.032) ** 2));
    h += 6 * Math.sin(10 * v + 4 * u) * wall;
    return Math.max(0, h);
  }
  function shapeCanyon(u, v, p) {
    const xc = p.meander_amp * Math.sin(4.0 * v + 0.2);
    const d = Math.abs(u - xc);
    const wall = smoothstep(p.floor_halfwidth, p.floor_halfwidth + p.wall_width, d);
    let h = p.floor_m + p.wall_rise_m * wall;
    h += 10 * Math.sin(9 * v + 2.5 * u) * wall;
    return Math.max(0, h);
  }
  function karstPeaks(p) {
    // 确定性峰位：12 峰环形 + 中心交错分布（非随机）
    const peaks = [];
    const n = p.peak_count;
    for (let k = 0; k < n; k++) {
      let px, py, rad;
      if (k === 0) { px = 0.0; py = 0.02; rad = p.peak_radius_u * 1.12; }
      else {
        const ring = k % 2 === 1 ? 0 : 1;
        const idx = Math.floor((k - 1) / 2);
        const cnt = ring === 0 ? Math.floor((n - 1) / 2) : Math.ceil((n - 1) / 2);
        const ang = (idx / cnt) * Math.PI * 2 + (ring === 0 ? 0.25 : 0.9);
        const rr = ring === 0 ? 0.48 : 0.76;
        px = rr * Math.cos(ang); py = rr * Math.sin(ang) * 0.92; rad = p.peak_radius_u * (ring === 0 ? 0.92 : 0.8);
      }
      const height = p.peak_height_min_m + (p.peak_height_max_m - p.peak_height_min_m) * (0.35 + 0.65 * ((k * 7) % 11) / 10);
      peaks.push({ u: px, v: py, radius: rad, height });
    }
    return peaks;
  }
  function shapeKarst(u, v, p) {
    let h = p.base_m + 3 * u + 2 * v + 1.5 * Math.sin(6 * u + 1) * Math.cos(5 * v);
    const peaks = karstPeaks(p);
    for (const pk of peaks) {
      const d = Math.hypot(u - pk.u, v - pk.v) / pk.radius;
      if (d < 1) h += pk.height * Math.pow(1 - d, 1.25);
    }
    return Math.max(0, h);
  }
  function shapeGlacierValley(u, v, p) {
    const d = Math.abs(u);
    const wall = smoothstep(p.floor_halfwidth, p.wall_end, d);
    let h = p.floor_m + p.wall_rise_m * wall;
    h += p.downslope_m * (-v) * 0.5; // 沿谷轴轻微下倾（南低北高）
    h -= 8 * Math.exp(-((u / 0.12) ** 2)) * (1 - smoothstep(0.0, 0.95, Math.abs(v))); // 谷底过深槽
    h += 5 * Math.sin(9 * v) * wall;
    return Math.max(0, h);
  }
  const SHAPES = {
    mountain: shapeMountain, hills: shapeHills, plain: shapePlain, plateau: shapePlateau, basin: shapeBasin,
    river_valley: shapeRiverValley, canyon: shapeCanyon, karst_peak_forest: shapeKarst, glacier_valley: shapeGlacierValley
  };

  function generateLandform(def, opts) {
    const W = (opts && opts.width) || 33, H = (opts && opts.height) || 33, cell = (opts && opts.cell_size_m) || 30;
    const fn = SHAPES[def.id];
    if (!fn) throw new Error('unknown landform: ' + def.id);
    const data = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = (i / (W - 1)) * 2 - 1, v = (j / (H - 1)) * 2 - 1;
      const z = fn(u, v, def.params);
      if (!Number.isFinite(z)) throw new Error('non-finite landform elevation');
      data.push(r2(z));
    }
    return {
      schema: 'terrain-grid-v1', id: 'TERR02-' + def.id, name: def.zh, landform_id: def.id,
      kind: 'DTM', width: W, height: H, cell_size_m: cell, row_order: 'south_to_north',
      resolution_note: '教学参数化地貌模型 33×33 网格（30 m 格距，范围 960 m）',
      georef: { crs: 'EPSG:4326', origin_lon_deg: 118.10, origin_lat_deg: 24.45, origin_note: '仅用于局部教学坐标，不指代真实地点', cell_size_m: cell, horizontal_unit: 'm (local)', vertical_unit: 'm', vertical_datum: 'synthetic_parametric_datum (非真实垂直基准)' },
      source: { type: 'synthetic_parametric_landform', generator: 'src/core/landforms.js :: shape' + def.id, url: null, license: 'Project-internal teaching model (synthetic); 非测绘/非地质模型', real_world_accuracy: 'none (teaching morphology only)' },
      elevation_unit: 'm', truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: true, data
    };
  }
  function landformDefs() { return ((global.TERRAIN_PARAMS26 || {}).landforms) || []; }
  function generateAll(opts) { return landformDefs().map(def => ({ def, grid: generateLandform(def, opts) })); }

  function landformMetrics(g) {
    const st = G.stats(g); const W = g.width, H = g.height; const data = g.data;
    const sa = A.slopeAspectGrid(g); const rg = A.roughnessGrid(g);
    let sum = 0; for (const v of data) sum += v; const mean = sum / data.length;
    let centerSum = 0, centerN = 0, edgeSum = 0, edgeN = 0; let min = Infinity, max = -Infinity;
    for (const v of data) { min = Math.min(min, v); max = Math.max(max, v); }
    const relief = max - min;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const v = data[j * W + i];
      const isCenter = Math.abs(i - (W - 1) / 2) <= (W - 1) * 0.12 && Math.abs(j - (H - 1) / 2) <= (H - 1) * 0.12;
      const isEdge = i === 0 || j === 0 || i === W - 1 || j === H - 1;
      if (isCenter) { centerSum += v; centerN++; }
      if (isEdge) { edgeSum += v; edgeN++; }
    }
    // 局地极大值（8 邻域且高差 >= 12 m，或相对全域 min 的 > 15% relief）
    let peakCount = 0;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const v = data[j * W + i]; let isMax = true;
      for (let dj = -1; dj <= 1 && isMax; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; if (data[(j + dj) * W + (i + di)] > v) { isMax = false; break; }
      }
      if (isMax && v - min > 0.15 * relief) peakCount++;
    }
    let baseFlat = 0, highFrac = 0, floorFlat = 0, edgeSumAll = 0, edgeN2 = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, v = data[k], sl = sa.slope_deg[k];
      if (v <= min + 0.15 * relief && sl < 3.0) baseFlat++;
      if (v >= min + 0.80 * relief) highFrac++;
      if (v <= min + 0.30 * relief && sl < 8.0) floorFlat++;
    }
    const rowCenter = Math.floor(H / 2);
    let rowMin = Infinity, rowMax = -Infinity; for (let i = 0; i < W; i++) { rowMin = Math.min(rowMin, data[rowCenter * W + i]); rowMax = Math.max(rowMax, data[rowCenter * W + i]); }
    // 谷底宽度：中心行内高程 <= rowMin + 15% row relief 的连续宽度占比
    let floorCells = 0; for (let i = 0; i < W; i++) if (data[rowCenter * W + i] <= rowMin + 0.15 * (rowMax - rowMin)) floorCells++;
    const n = W * H;
    return Object.assign({}, st, { edge_mean_minus_min_m: (edgeSum / edgeN) - min,
      relief_m: relief, mean_elev_m: mean,
      mean_slope_deg: sa.stats.mean_slope_deg, max_slope_deg: sa.stats.max_slope_deg,
      flat_fraction: sa.stats.flat_fraction, steep_fraction: sa.stats.steep_fraction,
      roughness_mean_m: rg.mean_range_m,
      hypsometric_integral: mean / ((min + max) / 2 || 1),
      center_mean_minus_mean_m: (centerSum / centerN) - mean,
      edge_mean_minus_center_m: (edgeSum / edgeN) - (centerSum / centerN),
      peak_count: peakCount, base_flat_fraction: baseFlat / n, high_fraction: highFrac / n, low_floor_flat_fraction: floorFlat / n,
      center_row_floor_fraction: floorCells / W
    });
  }

  /* 每种地貌的关键形态特征判定阈值（教学形态侧写，不是地貌分类标准；用于检查“模型体现关键形态”） */
  const FEATURE_RULES = {
    mountain: { label: '相对高差大、坡度陡、多峰/山脊', check: m => m.relief_m >= 400 && m.mean_slope_deg >= 12 && m.steep_fraction >= 0.15 && m.peak_count >= 2, detail: 'relief>=400 m, mean_slope>=12°, steep_fraction>=0.15, peaks>=2' },
    hills: { label: '相对高差较小、坡度缓、顶部浑圆', check: m => m.relief_m >= 60 && m.relief_m <= 420 && m.mean_slope_deg >= 2 && m.mean_slope_deg <= 15 && m.steep_fraction < 0.05, detail: '60<=relief<=420 m, 2°<=mean_slope<=15°, steep_fraction<0.05' },
    plain: { label: '起伏很小、近水平低地', check: m => m.relief_m <= 60 && m.mean_slope_deg <= 3 && m.flat_fraction >= 0.8, detail: 'relief<=60 m, mean_slope<=3°, flat_fraction>=0.8' },
    plateau: { label: '顶部大范围平坦、边缘陡降', check: m => m.high_fraction >= 0.25 && m.steep_fraction >= 0.05 && m.edge_mean_minus_center_m < -100, detail: 'high_fraction>=0.25, steep_fraction>=0.05, edge-cen<-100 m' },
    basin: { label: '四周高、中心低（盆状）', check: m => m.center_mean_minus_mean_m < -60 && m.edge_mean_minus_center_m >= 150 && m.relief_m >= 300, detail: 'center-mean<-60 m, edge-center>=150 m, relief>=300 m' },
    river_valley: { label: 'V 形河谷：中部低线状谷底、两侧谷坡', check: m => m.edge_mean_minus_center_m >= 120 && m.center_row_floor_fraction <= 0.75 && m.center_row_floor_fraction >= 0.15 && m.relief_m >= 200, detail: 'edge-center>=120 m, 0.15<=floor_frac<=0.75, relief>=200 m' },
    canyon: { label: '窄深谷底 + 陡峻峡壁', check: m => m.center_row_floor_fraction <= 0.35 && m.steep_fraction >= 0.12 && m.relief_m >= 250 && m.edge_mean_minus_min_m >= 250, detail: 'floor_frac<=0.35, steep>=0.12, relief>=250 m, edge-mean minus min>=250 m' },
    karst_peak_forest: { label: '平坦基面 + 多个孤立陡峰（峰林）', check: m => m.peak_count >= 7 && m.base_flat_fraction >= 0.35 && m.steep_fraction >= 0.10 && m.relief_m >= 250 && m.max_slope_deg >= 45, detail: 'peaks>=7, base_flat>=0.35, steep>=0.10, relief>=250 m, max_slope>=45°' },
    glacier_valley: { label: '宽平谷底 + 较陡 U 形谷壁', check: m => m.low_floor_flat_fraction >= 0.20 && m.center_row_floor_fraction >= 0.35 && m.edge_mean_minus_center_m >= 120 && m.relief_m >= 200, detail: 'low_floor_flat>=0.20, floor_frac>=0.35, edge-center>=120 m, relief>=200 m' }
  };
  function validateLandform(g) {
    const def = landformDefs().find(d => d.id === g.landform_id);
    if (!def) return { ok: false, errors: ['unknown_landform'], metrics: null };
    const m = landformMetrics(g); const rule = FEATURE_RULES[def.id];
    const key = rule.check(m);
    const errors = [];
    if (!key) errors.push('morphology_feature_failed:' + def.id);
    if (!(m.relief_m > 0)) errors.push('flat_model');
    return { ok: errors.length === 0, id: def.id, zh: def.zh, feature_label: rule.label, feature_rule: rule.detail, feature_pass: key, metrics: m, errors };
  }
  const api = { generateLandform, generateAll, landformDefs, landformMetrics, validateLandform, FEATURE_RULES, karstPeaks };
  global.TF26 = global.TF26 || {}; global.TF26.landforms = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);