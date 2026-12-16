/* TERR-01 教学地形数据生成器：确定性合成高程样例（非真实 DEM）。
 * 行序：row 0 = 南（y=0），row H-1 = 北；col 0 = 西（x=0）。高程单位 m。
 * 故意注入 3 个 nodata 与 1 个异常值 9999 m，用于缺失/异常值处理演示（原始样例 → cleanGrid → 分析）。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  if (isNode && !global.TERRAIN_PARAMS26) require('../../config/terrain_params.js');

  function lcg(seed) { let s = seed >>> 0; return () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; }; }

  function generateTeachingGrid(opts) {
    const P = (global.TERRAIN_PARAMS26 || {}).teaching || {};
    const seed = (opts && opts.seed) || P.seed || 2601;
    const W = P.width || 33, H = P.height || 33, cell = P.cell_size_m || 30;
    const oLon = P.origin_lon_deg || 118.10, oLat = P.origin_lat_deg || 24.45;
    const rnd = lcg(seed);
    const data = [];
    const extent = (W - 1) * cell;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = i * cell, y = j * cell;
        const u = x - 520, v = y - 640;
        // 缓坡基底
        let z = 42 + 0.055 * x + 0.028 * y;
        // 主峰 + 北东向长脊（旋转坐标）
        z += 225 * Math.exp(-((x - 520) ** 2 / (2 * 165 ** 2) + (y - 660) ** 2 / (2 * 150 ** 2)));
        const ru = (x - 420) * Math.cos(0.62) + (y - 470) * Math.sin(0.62);
        const rv = -(x - 420) * Math.sin(0.62) + (y - 470) * Math.cos(0.62);
        z += 125 * Math.exp(-(ru * ru / (2 * 270 ** 2) + rv * rv / (2 * 52 ** 2)));
        // 弯曲河谷（自南向北）
        const xc = 270 + 65 * Math.sin(y / 210) + 18 * Math.sin(y / 75 + 0.7);
        const dx = x - xc;
        z -= 38 * Math.exp(-(dx * dx) / (2 * 48 ** 2));
        z += 16 * Math.exp(-(((x - 760) ** 2) / (2 * 110 ** 2) + ((y - 250) ** 2) / (2 * 120 ** 2)));
        // 细节起伏（确定性）
        z += 4.2 * Math.sin(x / 57 + 0.4) * Math.cos(y / 63 + 1.1) + 2.0 * Math.sin((x + y) / 31);
        z += (rnd() - 0.5) * 2.4;
        data.push(Math.round(z * 100) / 100);
      }
    }
    const raw = {
      schema: 'terrain-grid-v1',
      id: P.id || 'TERR-TEACH-01',
      name: P.name || '教学地形样例（合成）',
      kind: 'DTM',
      width: W, height: H, cell_size_m: cell,
      row_order: 'south_to_north',
      resolution_note: '网格间距 30 m（教学）；像元值代表 DTM 高程（不含植被/建筑）；不是实测数据',
      georef: { crs: 'EPSG:4326', origin_lon_deg: oLon, origin_lat_deg: oLat, origin_note: '网格西南角经纬度；局部东/北切平面原点', cell_size_m: cell, horizontal_unit: 'degree (定位) / m (局部网格)', vertical_unit: 'm', vertical_datum: 'synthetic_local_datum (非 EGM2008/1985 国家高程基准)' },
      source: {
        type: 'synthetic_teaching_sample',
        generator: 'experiments/TerrainFoundation01/src/core/teaching_data.js :: generateTeachingGrid(seed=' + seed + ')',
        url: null,
        license: 'Project-internal synthetic teaching sample (CC0-equivalent); 非测绘成果、非真实地点',
        published_date: null,
        real_world_accuracy: 'none (synthetic)'
      },
      cleaning_demo: { nodata_cells: [[10, 12], [11, 12], [20, 22]], outlier_cells: [[5, 5]], outlier_value_m: 9999 },
      elevation_unit: 'm',
      truthfulness_level: 'GEOMETRY_VALIDATED',
      teaching_assumption: true,
      data
    };
    // 注入缺失与异常值
    raw.data[10 * W + 12] = null;
    raw.data[11 * W + 12] = null;
    raw.data[20 * W + 22] = null;
    raw.data[5 * W + 5] = 9999;
    return raw;
  }
  const api = { generateTeachingGrid };
  global.TF26 = global.TF26 || {}; global.TF26.teachingData = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);