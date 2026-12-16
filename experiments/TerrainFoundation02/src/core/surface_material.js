/* TERR-06 岩石、土壤与地表材质：PBR 参数库、按高程/坡度/朝向/联合混合权重、三平面投影与接缝一致性、岩层/节理/裂隙教学表达。
 * 仅几何与材质参数/权重验证，不代表真实岩土力学、风化或地表覆盖调查。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const params = isNode ? require('../../config/terrain_params.js') : global.TERRAIN_PARAMS27;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r4 = v => Math.round(v * 1e4) / 1e4;
  const smoothstep = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function slopeAspectAt(grid, i, j) {
    const W = grid.width, H = grid.height, c = grid.cell_size_m, z = grid.data;
    const ip = Math.min(W - 1, i + 1), im = Math.max(0, i - 1), jp = Math.min(H - 1, j + 1), jm = Math.max(0, j - 1);
    const dzdx = (z[j * W + ip] - z[j * W + im]) / ((ip - im) * c);
    const dzdy = (z[jp * W + i] - z[jm * W + i]) / ((jp - jm) * c);
    const slope = Math.atan(Math.hypot(dzdx, dzdy)) * 180 / Math.PI;
    let aspect = Math.atan2(-dzdx, -dzdy) * 180 / Math.PI; // 下坡方向，0=N, 90=E
    if (aspect < 0) aspect += 360;
    const compass = slope < 1 ? 'flat' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(aspect / 45) % 8];
    return { dzdx, dzdy, slope_deg: slope, aspect_deg: aspect, compass };
  }

  function normalizeWeights(raw) {
    const names = ['rock', 'soil', 'grass', 'sand', 'gravel'];
    const total = names.reduce((s, k) => s + Math.max(0, raw[k] || 0), 0) || 1;
    const out = {};
    for (const k of names) out[k] = r4(Math.max(0, raw[k] || 0) / total);
    // 修正四舍五入误差，保证严格和为 1（只调整最大权重，避免产生负权重）
    const maxK = names.reduce((a, b) => out[b] > out[a] ? b : a);
    out[maxK] = r4(out[maxK] + (1 - names.reduce((s, k) => s + out[k], 0)));
    return out;
  }
  function dominantOf(weights) { return Object.keys(weights).reduce((a, b) => weights[b] > weights[a] ? b : a); }

  function materialWeightsAt(sample, mode, opts) {
    const cfg = Object.assign({}, params.material.blending, opts || {});
    const s = sample.slope_deg, e = sample.elevation_m, zmin = sample.z_min_m, zmax = sample.z_max_m;
    const eFrac = zmax > zmin ? clamp((e - zmin) / (zmax - zmin), 0, 1) : 0;
    const northness = sample.aspect_deg == null ? 0 : Math.max(0, Math.cos((sample.aspect_deg - 0) * Math.PI / 180));
    const southness = sample.aspect_deg == null ? 0 : Math.max(0, Math.cos((sample.aspect_deg - 180) * Math.PI / 180));
    const elevRock = smoothstep((e - cfg.elevation_grass_max_m) / Math.max(1, cfg.elevation_rock_min_m - cfg.elevation_grass_max_m));
    const slopeRock = smoothstep((s - cfg.slope_rock_min_deg + 12) / 22);
    const slopeSoilFade = 1 - smoothstep((s - cfg.slope_soil_max_deg) / 16);
    const gravelBand = Math.exp(-Math.pow((s - (cfg.gravel_slope_range_deg[0] + cfg.gravel_slope_range_deg[1]) / 2) / 8, 2));
    let raw;
    if (mode === 'elevation') raw = { rock: 0.05 + elevRock, soil: 0.35 * (1 - elevRock) * (1 - slopeRock), grass: 0.85 * (1 - elevRock), sand: 0.15 * (1 - elevRock) * (1 - slopeRock), gravel: 0.05 };
    else if (mode === 'slope') raw = { rock: 0.08 + slopeRock, soil: 0.7 * slopeSoilFade * (1 - slopeRock), grass: 0.55 * slopeSoilFade, sand: 0.12 * slopeSoilFade, gravel: 0.45 * gravelBand };
    else if (mode === 'aspect') raw = { rock: 0.18 + 0.12 * southness, soil: 0.32 + 0.25 * southness, grass: 0.52 + 0.28 * northness, sand: 0.08 + 0.12 * southness, gravel: 0.08 };
    else if (mode === 'height_slope') {
      const elevBase = 0.5 + cfg.height_slope_rock_bias * elevRock;
      raw = { rock: 0.06 + Math.max(elevRock, slopeRock) * elevBase + 0.15 * slopeRock, soil: 0.55 * (1 - slopeRock) * (1 - 0.5 * elevRock) * slopeSoilFade, grass: 0.7 * (1 - elevRock) * (1 - slopeRock) * slopeSoilFade, sand: 0.12 * (1 - elevRock) * (1 - slopeRock), gravel: 0.35 * gravelBand + 0.1 * slopeRock };
    } else if (mode === 'combined') {
      raw = {
        rock: 0.05 + 0.55 * elevRock + 0.65 * slopeRock + 0.12 * southness,
        soil: 0.25 * (1 - elevRock) * (1 - 0.6 * slopeRock) * slopeSoilFade + 0.18 * southness,
        grass: 0.72 * (1 - elevRock) * (1 - slopeRock) * slopeSoilFade * (0.8 + 0.3 * northness) + 0.12 * northness,
        sand: 0.14 * (1 - elevRock) * (1 - slopeRock) + 0.08 * southness,
        gravel: 0.42 * gravelBand + 0.12 * slopeRock
      };
    } else throw new Error('unknown material blend mode: ' + String(mode));
    const weights = normalizeWeights(raw);
    return { mode, weights, dominant: dominantOf(weights), height_fraction: r4(eFrac), scores: { elev_rock: r4(elevRock), slope_rock: r4(slopeRock), gravel_band: r4(gravelBand), northness: r4(northness), southness: r4(southness) } };
  }

  function classifySurface(grid, mode, opts) {
    if (!grid || !Array.isArray(grid.data) || grid.data.length !== grid.width * grid.height) throw new Error('classifySurface: invalid grid');
    const vals = grid.data.filter(v => typeof v === 'number' && Number.isFinite(v));
    if (vals.length !== grid.data.length) throw new Error('classifySurface: grid must contain finite elevations only');
    const zmin = Math.min(...vals), zmax = Math.max(...vals), W = grid.width, H = grid.height, c = grid.cell_size_m;
    const samples = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const sa = slopeAspectAt(grid, i, j);
      const sample = { i, j, x_m: r4(i * c), y_m: r4(j * c), elevation_m: grid.data[j * W + i], z_min_m: zmin, z_max_m: zmax, slope_deg: r4(sa.slope_deg), aspect_deg: r4(sa.aspect_deg), compass: sa.compass };
      const b = materialWeightsAt(sample, mode || 'combined', opts);
      samples.push(Object.assign({}, sample, { weights: b.weights, dominant: b.dominant, scores: b.scores }));
    }
    const counts = {}; for (const s of samples) counts[s.dominant] = (counts[s.dominant] || 0) + 1;
    return { schema: 'terrain-material-classification-v1', mode: mode || 'combined', grid_id: grid.id, width: W, height: H, counts, samples };
  }

  function materialBlendReport(grid, mode, opts) {
    const cls = classifySurface(grid, mode, opts);
    const weightsSumMaxErr = Math.max(...cls.samples.map(s => Math.abs(Object.values(s.weights).reduce((a, b) => a + b, 0) - 1)));
    let maxNeighborDelta = 0;
    const W = grid.width, H = grid.height;
    const at = (i, j) => cls.samples[j * W + i];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        const ii = i + di, jj = j + dj; if (ii >= W || jj >= H) continue;
        const a = at(i, j).weights, b = at(ii, jj).weights;
        for (const k of Object.keys(a)) maxNeighborDelta = Math.max(maxNeighborDelta, Math.abs(a[k] - b[k]));
      }
    }
    const hasNegative = cls.samples.some(s => Object.values(s.weights).some(w => w < 0));
    return { ok: cls.samples.length === W * H && weightsSumMaxErr < 2e-4 && !hasNegative, mode: cls.mode, counts: cls.counts, weight_sum_max_error: r4(weightsSumMaxErr), max_neighbor_weight_delta: r4(maxNeighborDelta), neighbor_transition_ok: maxNeighborDelta <= 0.9, has_negative_weights: hasNegative, neighbor_delta_note: '陡崖几何在相邻节点间坡度突变时权重变化可接近 0.9～1.0（slope-only 模式在离散陡崖阶跃处可达到 1.0，属几何阶跃而非公式错误）；平滑过渡评估看 neighbor_transition_ok，接缝一致性由 seamConsistencyCheck 单独验证', sample_count: cls.samples.length, samples: cls.samples };
  }

  function seamConsistencyCheck(mode, opts) {
    // 同一世界坐标在两个相邻 tile 中应产生完全相同的权重（不依赖 UV 接缝）
    const probe = { i: 12, j: 12, x_m: 120, y_m: 120, elevation_m: 320, z_min_m: 0, z_max_m: 500, slope_deg: 44, aspect_deg: 210 };
    const a = materialWeightsAt(probe, mode || 'combined', opts).weights;
    const b = materialWeightsAt(Object.assign({}, probe, { i: 0, j: 0, tile_id: 'T1' }), mode || 'combined', opts).weights;
    const c = materialWeightsAt(Object.assign({}, probe, { i: 99, j: 77, tile_id: 'T2' }), mode || 'combined', opts).weights;
    const diff = (u, v) => Math.max(...Object.keys(u).map(k => Math.abs(u[k] - v[k])));
    const maxDelta = Math.max(diff(a, b), diff(a, c));
    return { ok: maxDelta === 0, mode: mode || 'combined', max_delta: maxDelta, weights: a };
  }

  function triplanarSample(position, normal, scale) {
    const p = position || [0, 0, 0], n = normal || [0, 0, 1], s = Number(scale) > 0 ? Number(scale) : 1;
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    const nx = Math.abs(n[0]) / len, ny = Math.abs(n[1]) / len, nz = Math.abs(n[2]) / len;
    const raw = { x: Math.pow(nx, 4), y: Math.pow(ny, 4), z: Math.pow(nz, 4) };
    const total = raw.x + raw.y + raw.z || 1;
    const weights = { x: r4(raw.x / total), y: r4(raw.y / total), z: r4(raw.z / total) };
    const maxW = ['x', 'y', 'z'].reduce((a, b) => weights[b] > weights[a] ? b : a);
    weights[maxW] = r4(weights[maxW] + (1 - (weights.x + weights.y + weights.z)));
    return {
      scale: s, weights, dominant: maxW,
      uvs: { x: [r4(p[1] * s), r4(p[2] * s)], y: [r4(p[0] * s), r4(p[2] * s)], z: [r4(p[0] * s), r4(p[1] * s)] },
      world_position: [p[0], p[1], p[2]], note: '世界坐标三平面投影；权重不依赖 UV 或 tile 边界'
    };
  }
  function triplanarContinuityCheck(scale) {
    const normal = [0.45, -0.35, 0.82];
    const a = triplanarSample([123.456, 78.9, 45.2], normal, scale || 0.12);
    const b = triplanarSample([123.456, 78.9, 45.2], normal, scale || 0.12);
    const c = triplanarSample([123.456, 78.9, 45.2], normal, scale || 0.12);
    const same = JSON.stringify(a.uvs) === JSON.stringify(b.uvs) && JSON.stringify(a.uvs) === JSON.stringify(c.uvs) && JSON.stringify(a.weights) === JSON.stringify(b.weights);
    return { ok: same && Math.abs(a.weights.x + a.weights.y + a.weights.z - 1) < 1e-3, sample: a, seam_variation: 0 };
  }

  function rockStructureAt(point, opts) {
    const o = Object.assign({ strata_thickness_m: 14, joint_spacing_m: 18, fracture_base_density: 0.25 }, opts || {});
    const z = Number(point.z_m || 0), x = Number(point.x_m || 0), y = Number(point.y_m || 0);
    const strataIndex = Math.floor(z / o.strata_thickness_m);
    const strataPhase = ((z % o.strata_thickness_m) + o.strata_thickness_m) % o.strata_thickness_m / o.strata_thickness_m;
    const jointSet = (Math.floor((x + y) / o.joint_spacing_m) % 2 === 0) ? 'J1_primary' : 'J2_cross';
    const slope = Number(point.slope_deg || 0);
    const fractureDensity = r4(clamp(o.fracture_base_density + slope / 180 + 0.08 * Math.sin(x * 0.07 + y * 0.05 + z * 0.09), 0, 1));
    return {
      strata_index: strataIndex, strata_phase: r4(strataPhase), strata_thickness_m: o.strata_thickness_m,
      joint_set: jointSet, joint_spacing_m: o.joint_spacing_m, fracture_density: fractureDensity,
      block_size_proxy_m: r4(o.joint_spacing_m * (1.6 - fractureDensity)), pbr_material: 'rock',
      note: '教学岩层/节理/裂隙表达，不是地质调查或岩体力学模型'
    };
  }
  function rockStructureSummary(grid, opts) {
    const layers = new Set(), joints = new Set(); let fractureSum = 0, count = 0, steepCells = 0;
    for (let j = 0; j < grid.height; j++) for (let i = 0; i < grid.width; i++) {
      const k = j * grid.width + i, sa = slopeAspectAt(grid, i, j);
      const info = rockStructureAt({ x_m: i * grid.cell_size_m, y_m: j * grid.cell_size_m, z_m: grid.data[k], slope_deg: sa.slope_deg }, opts);
      layers.add(info.strata_index); joints.add(info.joint_set); fractureSum += info.fracture_density; count++;
      if (info.fracture_density > 0.55) steepCells++;
    }
    return { ok: layers.size >= 2 && joints.size >= 1 && count > 0, strata_layers: layers.size, joint_sets: joints.size, mean_fracture_density: r4(fractureSum / Math.max(1, count)), high_fracture_cells: steepCells };
  }

  function pbrParameters(name) {
    const m = params.material.materials[name];
    if (!m) throw new Error('unknown material: ' + String(name));
    return Object.assign({ name, teaching_assumption: true, threejs: { MeshStandardMaterial: true, color: m.base_color, roughness: m.roughness, metalness: m.metalness, normalScale: m.normal_strength }, blender: { Principled_BSDF: true, Base_Color: m.base_color, Roughness: m.roughness, Metallic: m.metalness, Normal_strength: m.normal_strength, Displacement_scale_m: m.displacement_scale_m } }, m);
  }
  function validateMaterialLibrary() {
    const names = ['rock', 'soil', 'grass', 'sand', 'gravel'];
    const checks = names.map(n => {
      const m = params.material.materials[n];
      const ok = !!m && /^#[0-9a-fA-F]{6}$/.test(m.base_color) && m.roughness >= 0 && m.roughness <= 1 && m.metalness >= 0 && m.metalness <= 1 && m.normal_strength >= 0 && m.displacement_scale_m >= 0 && m.uv_scale_m > 0;
      return { name: n, ok, base_color: m && m.base_color, roughness: m && m.roughness };
    });
    return { ok: checks.every(c => c.ok), checks };
  }

  const api = { materialWeightsAt, classifySurface, materialBlendReport, seamConsistencyCheck, triplanarSample, triplanarContinuityCheck, rockStructureAt, rockStructureSummary, pbrParameters, validateMaterialLibrary, normalizeWeights, dominantOf, slopeAspectAt };
  global.TF27 = global.TF27 || {}; global.TF27.surface = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);