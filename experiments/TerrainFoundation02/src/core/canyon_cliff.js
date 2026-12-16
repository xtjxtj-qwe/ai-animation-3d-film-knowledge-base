/* TERR-04 峡谷、悬崖与陡坡：参数化峡谷剖面（V/U/箱形）、悬崖/陡坡/崩积坡、分区、陡坡网格诊断。
 * 教学合成几何：不代表真实地质演化、边坡稳定或工程设计。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  let gridApi = null, meshApi = null, params = null;
  if (isNode) {
    gridApi = require('../../../TerrainFoundation01/src/core/elevation_grid.js');
    meshApi = require('../../../TerrainFoundation01/src/core/terrain_mesh.js');
    params = require('../../config/terrain_params.js');
  } else {
    gridApi = global.TF26 && global.TF26.grid;
    meshApi = global.TF26 && global.TF26.mesh;
    params = global.TERRAIN_PARAMS27;
  }
  const r3 = v => Math.round(v * 1e3) / 1e3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smoothstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function presetOf(cat, key) {
    const bank = params && params[cat] && params[cat].presets ? params[cat].presets : {};
    if (bank[key]) return Object.assign({}, bank[key], { preset_id: key });
    const found = Object.keys(bank).find(k => bank[k].type === key);
    if (found) return Object.assign({}, bank[found], { preset_id: found });
    throw new Error('unknown ' + cat + ' preset: ' + String(key));
  }

  function makeTeachingGrid(width, height, cell, data, meta, id) {
    return {
      schema: 'terrain-grid-v1', id: id, name: id, kind: 'DTM', width, height, cell_size_m: cell, row_order: 'south_to_north',
      georef: { crs: 'LOCAL_TEACHING', origin_lon_deg: 0, origin_lat_deg: 0, cell_size_m: cell, horizontal_unit: 'm (local)', vertical_unit: 'm', vertical_datum: 'teaching_relative_datum' },
      source: { type: 'synthetic_parametric_teaching', generator: meta.generator || 'TERR-04', real_world_accuracy: 'none (parametric teaching geometry)' },
      elevation_unit: 'm', truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: true, meta, data
    };
  }

  function canyonHeight(x, y, P) {
    const widthM = (P.width - 1) * P.cell_size_m;
    const cx = widthM / 2 + (P.meander_amplitude_m || 0) * Math.sin(2 * Math.PI * y / (P.meander_wavelength_m || 360));
    const d = Math.abs(x - cx);
    const floorZ = P.plateau_z_m - P.depth_m;
    if (d <= P.floor_half_width_m) return floorZ;
    if (d >= P.rim_half_width_m) return P.plateau_z_m;
    const t = (d - P.floor_half_width_m) / Math.max(1e-6, P.rim_half_width_m - P.floor_half_width_m);
    let rise;
    if (P.type === 'V') rise = Math.pow(t, P.exponent || 1.15);
    else if (P.type === 'U') rise = 0.5 - 0.5 * Math.cos(Math.PI * t);
    else rise = smoothstep(t); // BOX：窄过渡带形成陡壁
    return floorZ + P.depth_m * rise;
  }

  function generateCanyon(key, opts) {
    const base = presetOf('canyon', key);
    const P = Object.assign({}, params.canyon, base, opts || {});
    const W = P.width, H = P.height, c = P.cell_size_m, data = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data.push(r3(canyonHeight(i * c, j * c, P)));
    const id = 'TERR04-' + (P.preset_id || P.type);
    const grid = makeTeachingGrid(W, H, c, data, {
      generator: 'TERR-04 canyon_cliff.generateCanyon', canyon_type: P.type, preset_id: P.preset_id,
      parameters: { width: W, height: H, cell_size_m: c, floor_half_width_m: P.floor_half_width_m, rim_half_width_m: P.rim_half_width_m, depth_m: P.depth_m, plateau_z_m: P.plateau_z_m, meander_amplitude_m: P.meander_amplitude_m, meander_wavelength_m: P.meander_wavelength_m },
      zh: P.zh, color: P.color
    }, id);
    grid.canyon_meta = Object.assign({}, grid.meta.parameters, { type: P.type, zh: P.zh, color: P.color, preset_id: P.preset_id });
    return grid;
  }

  function cliffHeight(x, P) {
    const cliffX = (P.width - 1) * P.cell_size_m * P.cliff_x_frac;
    if (x < cliffX) return P.top_z_m;
    if (P.kind === 'vertical_cliff') return P.foot_z_m;
    if (P.kind === 'steep_slope') {
      const t = clamp((x - cliffX) / Math.max(1e-6, P.cliff_width_m), 0, 1);
      return P.top_z_m + (P.foot_z_m - P.top_z_m) * t;
    }
    // talus_apron: 崖壁（近垂直，宽度 cl if f_width_m）→ 崖脚 → 崩积坡 → 谷底
    const cliffRun = Math.max(P.cliff_width_m, 1e-6);
    const dx = x - cliffX;
    if (dx < cliffRun) {
      const t = clamp(dx / cliffRun, 0, 1);
      return P.top_z_m + (P.foot_z_m - P.top_z_m) * smoothstep(t);
    }
    const td = dx - cliffRun;
    const t = clamp(td / Math.max(1e-6, P.talus_width_m), 0, 1);
    if (t >= 1) return P.valley_z_m;
    // 崩积坡：凹形坡（上陡下缓）
    const k = Math.pow(1 - t, 1.65);
    return P.valley_z_m + (P.foot_z_m - P.valley_z_m) * k;
  }

  function generateCliff(key, opts) {
    const base = presetOf('cliff', key);
    const P = Object.assign({}, params.cliff, base, opts || {});
    const W = P.width, H = P.height, c = P.cell_size_m, data = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data.push(r3(cliffHeight(i * c, P)));
    const id = 'TERR04-' + (P.preset_id || P.kind);
    const grid = makeTeachingGrid(W, H, c, data, {
      generator: 'TERR-04 canyon_cliff.generateCliff', cliff_kind: P.kind, preset_id: P.preset_id,
      parameters: { width: W, height: H, cell_size_m: c, top_z_m: P.top_z_m, foot_z_m: P.foot_z_m, valley_z_m: P.valley_z_m, cliff_x_frac: P.cliff_x_frac, cliff_width_m: P.cliff_width_m, talus_width_m: P.talus_width_m },
      zh: P.zh, color: P.color
    }, id);
    grid.cliff_meta = Object.assign({}, grid.meta.parameters, { kind: P.kind, zh: P.zh, color: P.color, preset_id: P.preset_id });
    return grid;
  }

  function slopeAspectAt(grid, i, j) {
    const W = grid.width, H = grid.height, c = grid.cell_size_m;
    const ip = Math.min(W - 1, i + 1), im = Math.max(0, i - 1), jp = Math.min(H - 1, j + 1), jm = Math.max(0, j - 1);
    const z = grid.data, dzdx = (z[j * W + ip] - z[j * W + im]) / ((ip - im) * c);
    const dzdy = (z[jp * W + i] - z[jm * W + i]) / ((jp - jm) * c);
    const slope = Math.atan(Math.hypot(dzdx, dzdy)) * 180 / Math.PI;
    return { slope_deg: slope, dzdx, dzdy };
  }

  function canyonCrossSection(grid, row) {
    const W = grid.width, H = grid.height;
    if (!Number.isInteger(row) || row < 0 || row >= H) throw new Error('canyonCrossSection: row out of range [0,' + (H - 1) + ']');
    const z = []; for (let i = 0; i < W; i++) z.push(grid.data[row * W + i]);
    const minZ = Math.min(...z), maxZ = Math.max(...z);
    const tol = Math.max(0.5, (maxZ - minZ) * 0.015);
    const lowIdx = []; const rimIdx = [];
    z.forEach((v, i) => { if (v <= minZ + tol) lowIdx.push(i); if (v >= maxZ - tol) rimIdx.push(i); });
    const floorWidth = (lowIdx[lowIdx.length - 1] - lowIdx[0]) * grid.cell_size_m;
    // 峡谷谷缘跨度：从谷底向两侧找到最近的台地（rim）节点，而不是整个网格宽度
    let leftRim = lowIdx[0]; while (leftRim > 0 && z[leftRim - 1] < maxZ - tol) leftRim--;
    let rightRim = lowIdx[lowIdx.length - 1]; while (rightRim < W - 1 && z[rightRim + 1] < maxZ - tol) rightRim++;
    const valleyWidth = Math.max(0, rightRim - leftRim) * grid.cell_size_m;
    let maxSlope = 0;
    for (let i = 0; i < W - 1; i++) maxSlope = Math.max(maxSlope, Math.atan(Math.abs(z[i + 1] - z[i]) / grid.cell_size_m) * 180 / Math.PI);
    return {
      row, width: W, min_z_m: r3(minZ), max_z_m: r3(maxZ), depth_m: r3(maxZ - minZ),
      floor_width_m: r3(floorWidth), rim_span_m: r3(valleyWidth), flat_floor_fraction: r3(valleyWidth > 0 ? floorWidth / valleyWidth : 1),
      max_wall_slope_deg: r3(maxSlope), floor_center_index: lowIdx[Math.floor(lowIdx.length / 2)],
      profile: z.map((v, i) => ({ x_m: r3(i * grid.cell_size_m), z_m: r3(v) }))
    };
  }

  function canyonLongProfile(grid, col) {
    const W = grid.width, H = grid.height;
    if (!Number.isInteger(col) || col < 0 || col >= W) throw new Error('canyonLongProfile: col out of range [0,' + (W - 1) + ']');
    const thalweg = [], colProfile = [];
    for (let j = 0; j < H; j++) {
      let minZ = Infinity, minI = 0;
      for (let i = 0; i < W; i++) { const v = grid.data[j * W + i]; if (v < minZ) { minZ = v; minI = i; } }
      thalweg.push({ y_m: r3(j * grid.cell_size_m), x_center_m: r3(minI * grid.cell_size_m), bed_z_m: r3(minZ) });
      colProfile.push({ y_m: r3(j * grid.cell_size_m), z_m: r3(grid.data[j * W + col]) });
    }
    return { col, thalweg, col_profile: colProfile };
  }

  function validateCanyon(grid, expectedType, opts) {
    const errors = [];
    if (!grid || grid.schema !== 'terrain-grid-v1') errors.push('grid_schema_invalid');
    if (!grid || !Array.isArray(grid.data) || grid.data.length !== grid.width * grid.height) errors.push('data_length_invalid');
    if (!grid || grid.data.some(v => typeof v !== 'number' || !Number.isFinite(v))) errors.push('non_finite_elevation');
    if (errors.length) return { ok: false, errors, metrics: {} };
    const row = Math.floor(grid.height / 2);
    const cross = canyonCrossSection(grid, row);
    const type = expectedType || (grid.canyon_meta && grid.canyon_meta.type);
    const fractions = { V: [0, 0.22], U: [0.18, 0.62], BOX: [0.6, 1.0] }[type] || [0, 1];
    const shapeOk = cross.flat_floor_fraction >= fractions[0] - 1e-6 && cross.flat_floor_fraction <= fractions[1] + 1e-6;
    const depthExpected = grid.meta && grid.meta.parameters ? grid.meta.parameters.depth_m : null;
    const depthOk = depthExpected == null || Math.abs(cross.depth_m - depthExpected) / depthExpected < 0.12;
    const hasRelief = cross.depth_m > 20;
    if (!shapeOk) errors.push('canyon_cross_section_shape_mismatch:' + type + ':flat_floor_fraction=' + cross.flat_floor_fraction);
    if (!depthOk) errors.push('canyon_depth_mismatch');
    if (!hasRelief) errors.push('canyon_relief_too_small');
    const slopes = [];
    for (let j = 0; j < grid.height; j++) for (let i = 0; i < grid.width; i++) slopes.push(slopeAspectAt(grid, i, j).slope_deg);
    const maxSlope = Math.max(...slopes), meanSlope = slopes.reduce((a, b) => a + b, 0) / slopes.length;
    return {
      ok: errors.length === 0, errors,
      metrics: Object.assign({}, cross, { profile: undefined, type, expected_type: type, max_slope_deg: r3(maxSlope), mean_slope_deg: r3(meanSlope), shape_rule: type + ' flat_floor_fraction in [' + fractions[0] + ',' + fractions[1] + ']' })
    };
  }

  function classifyCliffZones(grid, opts) {
    const th = Object.assign({}, params.cliff.zone_thresholds, opts || {});
    const zVals = grid.data, minZ = Math.min(...zVals), maxZ = Math.max(...zVals), span = Math.max(1e-6, maxZ - minZ);
    const zones = new Array(grid.data.length), counts = { cliff_top: 0, cliff_face: 0, cliff_foot: 0, talus: 0, valley: 0 };
    const plain = [];
    for (let j = 0; j < grid.height; j++) for (let i = 0; i < grid.width; i++) {
      const k = j * grid.width + i, z = grid.data[k], frac = (z - minZ) / span;
      const sl = slopeAspectAt(grid, i, j).slope_deg;
      let zone;
      if (sl >= th.cliff_min_slope_deg) zone = 'cliff_face';
      else if (frac >= th.top_min_frac) zone = 'cliff_top';
      else if (sl >= th.talus_slope_deg[0] && sl < th.talus_slope_deg[1]) zone = 'talus';
      else if (frac <= th.foot_max_frac) zone = frac < 0.06 ? 'valley' : 'cliff_foot';
      else zone = 'cliff_foot';
      zones[k] = zone; counts[zone]++; plain.push({ i, j, z, slope_deg: sl, frac, zone });
    }
    return { zones, counts, thresholds: th, samples: plain };
  }

  function validateCliff(grid, kind) {
    const errors = [];
    if (!grid || grid.schema !== 'terrain-grid-v1') errors.push('grid_schema_invalid');
    if (!grid || !Array.isArray(grid.data) || grid.data.length !== grid.width * grid.height) errors.push('data_length_invalid');
    if (!grid || grid.data.some(v => typeof v !== 'number' || !Number.isFinite(v))) errors.push('non_finite_elevation');
    if (errors.length) return { ok: false, errors, metrics: {} };
    const zones = classifyCliffZones(grid);
    const maxSlope = Math.max(...zones.samples.map(s => s.slope_deg));
    const kindNow = kind || (grid.cliff_meta && grid.cliff_meta.kind);
    let kindOk = true, rule = '';
    if (kindNow === 'vertical_cliff') { rule = 'max_slope_deg >= 75 && cliff_face > 0 && cliff_top > 0'; kindOk = maxSlope >= 75 && zones.counts.cliff_face > 0 && zones.counts.cliff_top > 0; }
    else if (kindNow === 'steep_slope') { rule = '40 <= max_slope_deg <= 65 && cliff_top > 0'; kindOk = maxSlope >= 40 && maxSlope <= 65 && zones.counts.cliff_top > 0; }
    else if (kindNow === 'talus_apron') { rule = 'talus > 0 && max_slope_deg >= 70 && valley > 0'; kindOk = zones.counts.talus > 0 && maxSlope >= 70 && zones.counts.valley > 0; }
    if (!kindOk) errors.push('cliff_zone_rule_failed:' + kindNow + ':' + rule);
    return { ok: errors.length === 0, errors, metrics: { kind: kindNow, max_slope_deg: r3(maxSlope), zone_counts: zones.counts, rule } };
  }

  function steepSlopeDiagnostics(grid, opts) {
    const o = Object.assign({ steep_threshold_deg: 50, very_steep_deg: 75 }, opts || {});
    const mesh = meshApi.buildRegularMesh(grid, { step: 1, heightScale: 1 });
    const positions = mesh.positions, normals = mesh.normals, indices = mesh.indices;
    let steep = 0, verySteep = 0, faceNormalMismatch = 0, maxSlope = 0, maxAspect = 0;
    const V = positions.length / 3, T = indices.length / 3;
    for (let t = 0; t < T; t++) {
      const ia = indices[t * 3], ib = indices[t * 3 + 1], ic = indices[t * 3 + 2];
      const ax = positions[ia * 3], ay = positions[ia * 3 + 1], az = positions[ia * 3 + 2];
      const bx = positions[ib * 3], by = positions[ib * 3 + 1], bz = positions[ib * 3 + 2];
      const cx = positions[ic * 3], cy = positions[ic * 3 + 1], cz = positions[ic * 3 + 2];
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz); if (!(len > 1e-12)) continue;
      nx /= len; ny /= len; nz /= len;
      const slope = Math.acos(clamp(nz, -1, 1)) * 180 / Math.PI;
      if (slope > maxSlope) maxSlope = slope;
      if (slope >= o.steep_threshold_deg) steep++;
      if (slope >= o.very_steep_deg) verySteep++;
      const e = [Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - bx, cy - by, cz - bz), Math.hypot(ax - cx, ay - cy, az - cz)].sort((a, b) => a - b);
      const area = len / 2; const alt = e[2] > 0 ? 2 * area / e[2] : 0; if (alt > 1e-9) maxAspect = Math.max(maxAspect, e[0] / alt);
      const anx = (normals[ia * 3] + normals[ib * 3] + normals[ic * 3]) / 3;
      const any = (normals[ia * 3 + 1] + normals[ib * 3 + 1] + normals[ic * 3 + 1]) / 3;
      const anz = (normals[ia * 3 + 2] + normals[ib * 3 + 2] + normals[ic * 3 + 2]) / 3;
      const dot = nx * anx + ny * any + nz * anz;
      if (dot <= 0) faceNormalMismatch++;
    }
    return {
      vertices: V, triangles: T, max_slope_deg: r3(maxSlope), steep_triangles: steep, very_steep_triangles: verySteep,
      steep_fraction: r3(steep / Math.max(1, T)), max_edge_aspect_ratio: r3(maxAspect),
      analytic_normal_face_mismatch_triangles: faceNormalMismatch,
      notes: ['高度场规则网格在近垂直崖壁处只能以单个或少量格网斜三角形表达，会拉伸三角形并产生法线/阴影断裂', '需要局部细分、崖面独立网格或非高度场几何表达'],
      mesh_validation: meshApi.validateMesh(mesh)
    };
  }

  const api = { generateCanyon, generateCliff, canyonCrossSection, canyonLongProfile, validateCanyon, classifyCliffZones, validateCliff, steepSlopeDiagnostics, canyonHeight, cliffHeight };
  global.TF27 = global.TF27 || {}; global.TF27.canyonCliff = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);