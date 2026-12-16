/* TERR-05 河流、湖泊与海岸：参数化河谷/河道、湖盆岸线、海陆交界、水面网格与水体材质预设。
 * 河流/湖岸为可解释的教学形态模拟，不做真实水文汇流、冲刷、洪水或水力计算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  let meshApi = null, params = null;
  if (isNode) {
    meshApi = require('../../../TerrainFoundation01/src/core/terrain_mesh.js');
    params = require('../../config/terrain_params.js');
  } else {
    meshApi = global.TF26 && global.TF26.mesh;
    params = global.TERRAIN_PARAMS27;
  }
  const r3 = v => Math.round(v * 1e3) / 1e3;
  const r6 = v => Math.round(v * 1e6) / 1e6;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smoothstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function makeGrid(P, data, meta, id) {
    return {
      schema: 'terrain-grid-v1', id, name: id, kind: 'DTM', width: P.width, height: P.height, cell_size_m: P.cell_size_m, row_order: 'south_to_north',
      georef: { crs: 'LOCAL_TEACHING', origin_lon_deg: 0, origin_lat_deg: 0, cell_size_m: P.cell_size_m, horizontal_unit: 'm (local)', vertical_unit: 'm', vertical_datum: 'teaching_water_datum' },
      source: { type: 'synthetic_parametric_teaching', generator: meta.generator, real_world_accuracy: 'none (teaching hydrology morphology only)' },
      elevation_unit: 'm', truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: true, meta, data
    };
  }

  function riverCenterX(y, widthM, P) { return widthM / 2 + (P.meander_amplitude_m || 0) * Math.sin(2 * Math.PI * y / (P.meander_wavelength_m || 380)); }
  function riverWaterLevel(y, heightM, P) { return P.water_level_m + P.downstream_drop_m * (0.5 - y / Math.max(1e-6, heightM)); }
  function riverWidthDepth(y, heightM, P) {
    const t = clamp(y / heightM, 0, 1);
    return { channelHalfWidth: P.channel_half_width_m * (0.72 + 0.55 * t), depth: P.depth_m * (0.7 + 0.6 * t), widthVariationFactor: 0.72 + 0.55 * t, depthVariationFactor: 0.7 + 0.6 * t };
  }

  function generateRiverScene(opts) {
    const P = Object.assign({}, params.water, params.water.river, opts || {});
    const W = P.width, H = P.height, c = P.cell_size_m, widthM = (W - 1) * c, heightM = (H - 1) * c, data = [];
    for (let j = 0; j < H; j++) {
      const y = j * c; const wl = riverWaterLevel(y, heightM, P); const wd = riverWidthDepth(y, heightM, P);
      const cx = riverCenterX(y, widthM, P); const Wc = wd.channelHalfWidth, Wv = P.valley_half_width_m;
      for (let i = 0; i < W; i++) {
        const x = i * c, d = Math.abs(x - cx);
        let z;
        if (d <= Wc * 0.6) z = wl - wd.depth;
        else if (d <= Wc) {
          const t = (d - Wc * 0.6) / (Wc * 0.4);
          z = (wl - wd.depth) + wd.depth * smoothstep(t); // 河床边坡升至水边 z=wl
        } else if (d < Wv) {
          const t = (d - Wc) / Math.max(1e-6, Wv - Wc);
          z = wl + (P.valley_z_m - wl) * smoothstep(t);
        } else z = P.valley_z_m;
        data.push(r3(z));
      }
    }
    const grid = makeGrid(P, data, {
      generator: 'TERR-05 water_system.generateRiverScene', scene_kind: 'river',
      parameters: { water_level_m: P.water_level_m, downstream_drop_m: P.downstream_drop_m, channel_half_width_m: P.channel_half_width_m, valley_half_width_m: P.valley_half_width_m, valley_z_m: P.valley_z_m, meander_amplitude_m: P.meander_amplitude_m, flow_direction: P.flow_direction },
      zh: '河流与河谷', color: '#6f8c6e'
    }, 'TERR05-RIVER');
    const centerline = [];
    for (let j = 0; j < H; j++) {
      const y = j * c, wl = riverWaterLevel(y, heightM, P), wd = riverWidthDepth(y, heightM, P), cx = riverCenterX(y, widthM, P);
      centerline.push({ row: j, y_m: r3(y), x_m: r3(cx), water_level_m: r3(wl), bed_z_m: r3(wl - wd.depth), depth_m: r3(wd.depth), channel_width_m: r3(wd.channelHalfWidth * 2), channel_half_width_m: r3(wd.channelHalfWidth), flow_direction: [0, 1, 0] });
    }
    // 水面带网格（沿中心线，CCW 朝上）
    const positions = [], normals = [], uvs = [], indices = [];
    for (let j = 0; j < H; j++) {
      const y = j * c, cl = centerline[j], half = cl.channel_half_width_m * 0.98;
      positions.push(r3(cl.x_m - half), r3(y), cl.water_level_m, r3(cl.x_m + half), r3(y), cl.water_level_m);
      normals.push(0, 0, 1, 0, 0, 1);
      uvs.push(0, r6(y / heightM), 1, r6(y / heightM));
      if (j < H - 1) { const a = j * 2, b = a + 1, c2 = a + 2, d2 = a + 3; indices.push(a, b, d2, a, d2, c2); }
    }
    const water_mesh = {
      schema: 'terrain-mesh-v1', kind: 'water_surface_ribbon', grid_id: 'TERR05-RIVER-WATER',
      positions, normals, uvs, indices,
      metadata: { vertex_count: positions.length / 3, triangle_count: indices.length / 3, water_type: 'river', flow_direction: [0, 1, 0], flow_speed_m_s: params.water.materials.river.flow_speed_m_s, bounds: { min: [r3(Math.min(...positions.filter((_, k) => k % 3 === 0))), 0, r3(Math.min(...centerline.map(p => p.water_level_m)))], max: [r3(Math.max(...positions.filter((_, k) => k % 3 === 0))), r3(heightM), r3(Math.max(...centerline.map(p => p.water_level_m)))] } }
    };
    return {
      schema: 'terrain-water-scene-v1', scene_kind: 'river', grid, centerline, water_mesh,
      water_level_m: P.water_level_m, source: grid.source, teaching_assumption: true,
      note: '河流形态、宽度深度沿程变化与流向仅为教学视觉表达，不是真实水文/水力模型'
    };
  }

  function validateRiverScene(scene) {
    const errors = [];
    if (!scene || scene.scene_kind !== 'river') errors.push('river_scene_invalid');
    if (!scene || !scene.grid || scene.grid.data.some(v => !Number.isFinite(v))) errors.push('grid_non_finite');
    if (errors.length) return { ok: false, errors, metrics: {} };
    const g = scene.grid, W = g.width, H = g.height, c = g.cell_size_m;
    const cl = scene.centerline || [];
    const wlMonotonic = cl.every((p, k) => k === 0 || p.water_level_m <= cl[k - 1].water_level_m + 1e-6);
    const widthGrows = cl.length > 1 && cl[cl.length - 1].channel_width_m > cl[0].channel_width_m;
    const depthGrows = cl.length > 1 && cl[cl.length - 1].depth_m > cl[0].depth_m;
    const mid = cl[Math.floor(cl.length / 2)];
    const midRow = mid.row;
    const cross = []; for (let i = 0; i < W; i++) cross.push(g.data[midRow * W + i]);
    const centerVal = g.data[midRow * W + Math.round(mid.x_m / c)];
    const edgeLeftVal = g.data[midRow * W + Math.max(0, Math.round((mid.x_m - mid.channel_half_width_m * 1.6) / c))];
    const edgeRightVal = g.data[midRow * W + Math.min(W - 1, Math.round((mid.x_m + mid.channel_half_width_m * 1.6) / c))];
    const channelIncised = centerVal < mid.water_level_m - mid.depth_m * 0.5;
    const banksAbove = edgeLeftVal > mid.water_level_m + 0.5 && edgeRightVal > mid.water_level_m + 0.5;
    if (!wlMonotonic) errors.push('water_level_not_monotonic_downstream');
    if (!widthGrows) errors.push('channel_width_does_not_grow_downstream');
    if (!depthGrows) errors.push('channel_depth_does_not_grow_downstream');
    if (!channelIncised) errors.push('channel_not_incised_below_water');
    if (!banksAbove) errors.push('river_bank_not_above_water');
    const mv = meshApi.validateMesh(scene.water_mesh);
    if (!mv.ok) errors.push('water_mesh_invalid:' + mv.errors.join(','));
    const flow = cl.length ? cl[0].flow_direction : null;
    const flowOk = Array.isArray(flow) && flow[1] > 0.9;
    if (!flowOk) errors.push('flow_direction_invalid');
    return {
      ok: errors.length === 0, errors,
      metrics: {
        status: 'ok', water_level_upstream_m: cl[0].water_level_m, water_level_downstream_m: cl[cl.length - 1].water_level_m,
        water_level_drop_m: r3(cl[0].water_level_m - cl[cl.length - 1].water_level_m),
        channel_width_upstream_m: cl[0].channel_width_m, channel_width_downstream_m: cl[cl.length - 1].channel_width_m,
        depth_upstream_m: cl[0].depth_m, depth_downstream_m: cl[cl.length - 1].depth_m,
        mid_center_terrain_m: centerVal, mid_water_level_m: mid.water_level_m, banks_m: [edgeLeftVal, edgeRightVal],
        water_vertices: mv.stats.vertices, water_triangles: mv.stats.triangles, channel_incised: channelIncised, banks_above_water: banksAbove
      }
    };
  }

  function generateLakeScene(opts) {
    const P = Object.assign({}, params.water, params.water.lake, opts || {});
    const W = P.width, H = P.height, c = P.cell_size_m, widthM = (W - 1) * c, heightM = (H - 1) * c;
    const cx = opts && opts.center_x_m != null ? opts.center_x_m : widthM / 2;
    const cy = opts && opts.center_y_m != null ? opts.center_y_m : heightM / 2;
    const R = P.radius_m, data = [], terrainMeta = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i * c, y = j * c, r = Math.hypot(x - cx, y - cy);
      const shoreR = R * (1 + (P.shoreline_radius_jitter || 0) * Math.sin(Math.atan2(y - cy, x - cx) * 5));
      let z;
      if (r <= shoreR) z = P.water_level_m - P.max_depth_m * (1 - Math.pow(r / shoreR, 2));
      else if (r < shoreR * 1.4) z = P.water_level_m + (P.rim_z_m - P.water_level_m) * smoothstep((r - shoreR) / (shoreR * 0.4));
      else z = P.rim_z_m;
      data.push(r3(z));
      terrainMeta.push({ i, j, r: r3(r), shoreline_radius_m: r3(shoreR), zone: r <= shoreR ? 'lake_basin' : r < shoreR * 1.4 ? 'shore_slope' : 'rim' });
    }
    const grid = makeGrid(P, data, {
      generator: 'TERR-05 water_system.generateLakeScene', scene_kind: 'lake',
      parameters: { water_level_m: P.water_level_m, radius_m: R, max_depth_m: P.max_depth_m, rim_z_m: P.rim_z_m, center_m: [cx, cy] },
      zh: '湖盆与岸线', color: '#748b73'
    }, 'TERR05-LAKE');
    // 岸线：网格边与水面等值线交点
    const shoreline = [];
    const zAt = (i, j) => grid.data[j * W + i];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (i < W - 1) { const a = zAt(i, j), b = zAt(i + 1, j); if ((a - P.water_level_m) * (b - P.water_level_m) < 0) { const t = (P.water_level_m - a) / (b - a); shoreline.push([r3((i + t) * c), r3(j * c)]); } }
      if (j < H - 1) { const a = zAt(i, j), b = zAt(i, j + 1); if ((a - P.water_level_m) * (b - P.water_level_m) < 0) { const t = (P.water_level_m - a) / (b - a); shoreline.push([r3(i * c), r3((j + t) * c)]); } }
    }
    let capacityProxy = 0, basinCells = 0, maxDepthFound = 0;
    for (const v of data) { if (v < P.water_level_m) { capacityProxy += (P.water_level_m - v) * c * c; basinCells++; maxDepthFound = Math.max(maxDepthFound, P.water_level_m - v); } }
    // 水面圆盘（48 边）
    const segments = 48, positions = [], normals = [], uvs = [], indices = [];
    positions.push(r3(cx), r3(cy), P.water_level_m); normals.push(0, 0, 1); uvs.push(0.5, 0.5);
    for (let s = 0; s < segments; s++) {
      const ang = 2 * Math.PI * s / segments, rr = R * (1 + (P.shoreline_radius_jitter || 0) * Math.sin(ang * 5));
      positions.push(r3(cx + rr * Math.cos(ang)), r3(cy + rr * Math.sin(ang)), P.water_level_m);
      normals.push(0, 0, 1); uvs.push(r6(0.5 + 0.5 * Math.cos(ang)), r6(0.5 + 0.5 * Math.sin(ang)));
    }
    for (let s = 0; s < segments; s++) indices.push(0, 1 + s, 1 + ((s + 1) % segments));
    // 以实际顶点计算 Z 水面边界，避免元数据包围盒与实际网格不一致
    let lxMin = Infinity, lxMax = -Infinity, lyMin = Infinity, lyMax = -Infinity;
    for (let k = 0; k < positions.length; k += 3) { lxMin = Math.min(lxMin, positions[k]); lxMax = Math.max(lxMax, positions[k]); lyMin = Math.min(lyMin, positions[k + 1]); lyMax = Math.max(lyMax, positions[k + 1]); }
    const water_mesh = {
      schema: 'terrain-mesh-v1', kind: 'water_surface_lake_disc', grid_id: 'TERR05-LAKE-WATER', positions, normals, uvs, indices,
      metadata: { vertex_count: positions.length / 3, triangle_count: indices.length / 3, water_type: 'lake', water_level_m: P.water_level_m, bounds: { min: [r3(lxMin), r3(lyMin), P.water_level_m], max: [r3(lxMax), r3(lyMax), P.water_level_m] } }
    };
    return {
      schema: 'terrain-water-scene-v1', scene_kind: 'lake', grid, lake: { center_m: [cx, cy], water_level_m: P.water_level_m, nominal_radius_m: R, shoreline_points: shoreline, shoreline_segment_count: shoreline.length, basin_cells: basinCells, max_depth_grid_m: r3(maxDepthFound), capacity_proxy_m3: r3(capacityProxy), capacity_note: '网格几何体积近似；非真实库容/水文计算' },
      water_mesh, water_level_m: P.water_level_m, teaching_assumption: true
    };
  }

  function validateLakeScene(scene) {
    const errors = [];
    if (!scene || scene.scene_kind !== 'lake') errors.push('lake_scene_invalid');
    if (!scene || !scene.grid || scene.grid.data.some(v => !Number.isFinite(v))) errors.push('grid_non_finite');
    if (errors.length) return { ok: false, errors, metrics: {} };
    const L = scene.lake, g = scene.grid, c = g.cell_size_m, W = g.width, H = g.height;
    const ci = Math.round(L.center_m[0] / c), cj = Math.round(L.center_m[1] / c);
    const centerZ = g.data[Math.min(H - 1, cj) * W + Math.min(W - 1, ci)];
    const basinBelow = centerZ < L.water_level_m - L.max_depth_grid_m * 0.5;
    const shorelineOk = L.shoreline_segment_count >= 24;
    const rimAbove = g.data.some(v => v > L.water_level_m + 20);
    if (!basinBelow) errors.push('lake_center_not_below_water');
    if (!shorelineOk) errors.push('lake_shoreline_too_few_segments');
    if (!rimAbove) errors.push('lake_rim_not_above_water');
    if (!(L.capacity_proxy_m3 > 0 && L.max_depth_grid_m > 5)) errors.push('lake_depth_or_capacity_invalid');
    const mv = meshApi.validateMesh(scene.water_mesh);
    if (!mv.ok) errors.push('lake_water_mesh_invalid:' + mv.errors.join(','));
    return { ok: errors.length === 0, errors, metrics: { center_terrain_z_m: centerZ, water_level_m: L.water_level_m, max_depth_grid_m: L.max_depth_grid_m, basin_cells: L.basin_cells, shoreline_segment_count: L.shoreline_segment_count, capacity_proxy_m3: L.capacity_proxy_m3, water_vertices: mv.stats.vertices, water_triangles: mv.stats.triangles, water_mesh_ok: mv.ok } };
  }

  function coastProfile(x, y, P) {
    const widthM = (P.width - 1) * P.cell_size_m;
    const xFrac = x / widthM;
    const baseCoast = 150 + 18 * Math.sin(2 * Math.PI * x / 300);
    const isCliff = xFrac >= P.cliff_band_x_frac;
    if (!isCliff) {
      if (y <= baseCoast) { const dy = baseCoast - y; return { z: -Math.min(-P.sea_z_m, (Math.max(0, dy) / 150) * (-P.sea_z_m)), zone: dy < 12 ? 'tidal' : 'sea', coast_type: 'beach' }; }
      const dy = y - baseCoast;
      let z;
      if (dy <= P.beach_width_m) z = (dy / Math.max(1e-6, P.beach_width_m)) * (P.beach_width_m * Math.tan(P.beach_slope_deg_target * Math.PI / 180));
      else z = P.beach_width_m * Math.tan(P.beach_slope_deg_target * Math.PI / 180) + (P.land_z_m - P.beach_width_m * Math.tan(P.beach_slope_deg_target * Math.PI / 180)) * clamp((dy - P.beach_width_m) / Math.max(1e-6, P.slope_width_m - P.beach_width_m), 0, 1);
      return { z: Math.min(P.land_z_m, z), zone: dy <= P.beach_width_m ? 'beach_intertidal' : 'land', coast_type: 'beach' };
    }
    // 岩石海岸/海岸悬崖：海岸线处近乎垂直抬升
    if (y <= baseCoast) { const dy = baseCoast - y; return { z: -Math.min(-P.sea_z_m, (Math.max(0, dy) / 40) * (-P.sea_z_m)), zone: dy < 10 ? 'tidal' : 'sea_rock', coast_type: 'rock_cliff' }; }
    const dy = y - baseCoast;
    const wall = 12; // m 水平距离形成陡崖
    let z;
    if (dy <= wall) z = P.cliff_height_m * smoothstep(dy / wall);
    else z = P.cliff_height_m - (P.cliff_height_m - P.land_z_m) * clamp((dy - wall) / 120, 0, 1);
    return { z, zone: dy <= wall ? 'coastal_cliff' : (dy <= wall + 20 ? 'cliff_top' : 'land'), coast_type: 'rock_cliff' };
  }

  function generateCoastScene(opts) {
    const P = Object.assign({}, params.water, params.water.coast, opts || {});
    const W = P.width, H = P.height, c = P.cell_size_m, data = [], zones = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i * c, y = j * c, p = coastProfile(x, y, P);
      data.push(r3(p.z)); zones.push({ i, j, x, y, z: r3(p.z), zone: p.zone, coast_type: p.coast_type });
    }
    const grid = makeGrid(P, data, {
      generator: 'TERR-05 water_system.generateCoastScene', scene_kind: 'coast',
      parameters: { water_level_m: P.water_level_m, land_z_m: P.land_z_m, sea_z_m: P.sea_z_m, beach_width_m: P.beach_width_m, slope_width_m: P.slope_width_m, cliff_band_x_frac: P.cliff_band_x_frac, cliff_height_m: P.cliff_height_m },
      zh: '海岸（沙滩/潮间带/岩石海岸/海岸悬崖）', color: '#88957a'
    }, 'TERR05-COAST');
    const widthM = (W - 1) * c, heightM = (H - 1) * c;
    // 海面矩形网格（地形高于水面处遮挡；水面 z=0）
    const nx = 17, ny = 10, positions = [], normals = [], uvs = [], indices = [];
    const yMaxSea = 210;
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const x = widthM * a / (nx - 1), y = yMaxSea * b / (ny - 1);
      positions.push(r3(x), r3(y), P.water_level_m); normals.push(0, 0, 1); uvs.push(r6(a / (nx - 1)), r6(b / (ny - 1)));
    }
    for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
      const v00 = b * nx + a, v10 = v00 + 1, v01 = (b + 1) * nx + a, v11 = v01 + 1;
      indices.push(v00, v10, v11, v00, v11, v01);
    }
    const water_mesh = {
      schema: 'terrain-mesh-v1', kind: 'water_surface_sea_plane', grid_id: 'TERR05-COAST-WATER', positions, normals, uvs, indices,
      metadata: { vertex_count: positions.length / 3, triangle_count: indices.length / 3, water_type: 'coast', water_level_m: P.water_level_m, bounds: { min: [0, 0, P.water_level_m], max: [widthM, yMaxSea, P.water_level_m] } }
    };
    // 岸线交点与分区统计
    const shoreline = []; const counts = { beach_intertidal: 0, tidal: 0, coastal_cliff: 0, rocky_sea: 0, sea: 0, sea_rock: 0, cliff_top: 0, land: 0 };
    for (const s of zones) { counts[s.zone] = (counts[s.zone] || 0) + 1; }
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W; i++) {
      const a = grid.data[j * W + i], b = grid.data[(j + 1) * W + i];
      if ((a - P.water_level_m) * (b - P.water_level_m) < 0) { const t = (P.water_level_m - a) / (b - a); shoreline.push({ x: r3(i * c), y: r3((j + t) * c), coast_type: (i * c) / widthM >= P.cliff_band_x_frac ? 'rock_cliff' : 'beach' }); }
    }
    return { schema: 'terrain-water-scene-v1', scene_kind: 'coast', grid, coast: { water_level_m: P.water_level_m, shoreline, shoreline_segment_count: shoreline.length, zone_counts: counts, width_m: widthM, height_m: heightM }, water_mesh, water_level_m: P.water_level_m, teaching_assumption: true };
  }

  function validateCoastScene(scene) {
    const errors = [];
    if (!scene || scene.scene_kind !== 'coast') errors.push('coast_scene_invalid');
    if (!scene || !scene.grid || scene.grid.data.some(v => !Number.isFinite(v))) errors.push('grid_non_finite');
    if (errors.length) return { ok: false, errors, metrics: {} };
    const g = scene.grid, C = scene.coast, W = g.width, H = g.height, c = g.cell_size_m;
    const slopes = [], beachSlopes = [], cliffSlopes = [];
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const dzdx = (g.data[j * W + i + 1] - g.data[j * W + i]) / c, dzdy = (g.data[(j + 1) * W + i] - g.data[j * W + i]) / c;
      const sl = Math.atan(Math.hypot(dzdx, dzdy)) * 180 / Math.PI;
      slopes.push(sl);
      const xFrac = (i * c) / ((W - 1) * c);
      if (xFrac < 0.55 && j * c > 130 && j * c < 250) beachSlopes.push(sl);
      if (xFrac >= 0.62 && j * c > 120 && j * c < 230) cliffSlopes.push(sl);
    }
    const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const maxBeach = beachSlopes.length ? Math.max(...beachSlopes) : 0;
    const maxCliff = cliffSlopes.length ? Math.max(...cliffSlopes) : 0;
    const shorelineOk = C.shoreline_segment_count >= 20;
    const hasBeach = (C.zone_counts.beach_intertidal || 0) > 0 || (C.zone_counts.beach || 0) > 0 || C.shoreline.some(s => s.coast_type === 'beach');
    const hasCliff = (C.zone_counts.coastal_cliff || 0) > 0 && maxCliff >= 55;
    const seaBelow = g.data.slice(0, W * Math.floor(H * 0.15)).every(v => v <= 0.01);
    if (!shorelineOk) errors.push('coast_shoreline_too_few_segments');
    if (!hasBeach) errors.push('coast_beach_zone_missing');
    if (!hasCliff) errors.push('coast_cliff_zone_missing_or_not_steep');
    if (!seaBelow) errors.push('coast_sea_floor_not_below_water');
    if (maxBeach > 15) errors.push('coast_beach_slope_too_steep:' + maxBeach.toFixed(2));
    const mv = meshApi.validateMesh(scene.water_mesh);
    if (!mv.ok) errors.push('coast_water_mesh_invalid:' + mv.errors.join(','));
    return { ok: errors.length === 0, errors, metrics: { shoreline_segment_count: C.shoreline_segment_count, zone_counts: C.zone_counts, max_beach_slope_deg: r3(maxBeach), mean_beach_slope_deg: r3(mean(beachSlopes)), max_cliff_slope_deg: r3(maxCliff), water_vertices: mv.stats.vertices, water_triangles: mv.stats.triangles, water_mesh_ok: mv.ok } };
  }

  function waterMaterialPreset(kind) {
    const m = params.water.materials[kind];
    if (!m) throw new Error('unknown water material: ' + kind);
    return Object.assign({ kind, teaching_assumption: true, threejs: { type: 'MeshPhysicalMaterial', roughness: m.roughness, metalness: m.metalness, transmission: m.transmission, opacity: m.opacity, transparent: true, ior: m.ior, normalScale: m.normal_scale }, blender: { base_color: m.base_color, roughness: m.roughness, transmission: m.transmission, ior: m.ior, note: 'Principled BSDF 近似；水面波纹以 Noise/Bump 教学节点表达' } }, m);
  }
  function validateWaterMaterial(preset) {
    const errors = [];
    for (const k of ['base_color', 'roughness', 'metalness', 'transmission', 'opacity', 'normal_scale', 'ior']) if (preset[k] === undefined) errors.push('missing:' + k);
    if (!(preset.roughness >= 0 && preset.roughness <= 1)) errors.push('roughness_range');
    if (!(preset.opacity > 0 && preset.opacity <= 1)) errors.push('opacity_range');
    if (!(preset.ior >= 1.0 && preset.ior <= 2.5)) errors.push('ior_range');
    return { ok: errors.length === 0, errors };
  }
  function flowField(scene) {
    if (!scene || scene.scene_kind !== 'river') throw new Error('flowField requires river scene');
    return scene.centerline.map(p => ({ x_m: p.x_m, y_m: p.y_m, z_m: p.water_level_m, velocity_direction: p.flow_direction.slice(), note: '教学示意方向；未做流速/流量守恒计算' }));
  }

  const api = { generateRiverScene, validateRiverScene, generateLakeScene, validateLakeScene, generateCoastScene, validateCoastScene, waterMaterialPreset, validateWaterMaterial, flowField, coastProfile };
  global.TF27 = global.TF27 || {}; global.TF27.water = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);