/* TASK-C 地形与通用模块组合适配器（不修改 Stage 25 原始通用模块）：
 * GEN-TER-01 + GEN-TER-02 栅格/网格适配 + GEN-ROAD-01 + GEN-WAT-01 + GEN-CMP-01。
 * 生成组合场景并检查道路-地形贴合、河道-地形切入关系与构件 ID/关系完整性。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  let legacyTerrain, genTerrain02, roadMod, riverMod, composerMod, gridApi, params;
  if (isNode) {
    legacyTerrain = require('../../../BridgeFoundation01/src/core/stage25/generic/terrain.js');
    genTerrain02 = require('../../../TerrainFoundation01/src/generic/gen_terrain_02.js');
    roadMod = require('../../../BridgeFoundation01/src/core/stage25/generic/road_generator.js');
    riverMod = require('../../../BridgeFoundation01/src/core/stage25/generic/water_river.js');
    composerMod = require('../../../BridgeFoundation01/src/core/stage25/generic/scene_composer.js');
    gridApi = require('../../../TerrainFoundation01/src/core/elevation_grid.js');
    params = require('../../config/terrain_params.js');
  }

  function createMinimalLib() {
    const mkSeg = (out, spec) => {
      const s = spec.start_mm, e = spec.end_mm, w = spec.width_mm || 0, d = spec.depth_mm || 0;
      const comp = {
        id: spec.id, type: spec.type, zone: spec.zone, attrs: spec.attrs || {},
        geometry: {
          kind: 'segment_box',
          min_mm: [Math.min(s[0], e[0]) - (spec.type === 'road_lane' || spec.type === 'road_shoulder' ? 0 : w / 2), Math.min(s[1], e[1]) - w / 2, Math.min(s[2], e[2]) - d / 2],
          max_mm: [Math.max(s[0], e[0]) + (spec.type === 'road_lane' || spec.type === 'road_shoulder' ? 0 : w / 2), Math.max(s[1], e[1]) + w / 2, Math.max(s[2], e[2]) + d / 2]
        }
      };
      out.components.push(comp); return comp.id;
    };
    const Lib = {
      segment(out, spec) { return mkSeg(out, spec); },
      box(out, spec) {
        out.components.push({ id: spec.id, type: spec.type, zone: spec.zone, attrs: spec.attrs || {}, geometry: { kind: 'box', min_mm: spec.min_mm.slice(), max_mm: spec.max_mm.slice() } });
        return spec.id;
      }
    };
    return Lib;
  }

  function bilinearGridAt(grid, x_m, y_m) {
    const W = grid.width, H = grid.height, c = grid.cell_size_m;
    if (x_m < 0 || y_m < 0 || x_m > (W - 1) * c || y_m > (H - 1) * c) return null;
    const fi = x_m / c, fj = y_m / c, i0 = Math.min(W - 2, Math.floor(fi)), j0 = Math.min(H - 2, Math.floor(fj));
    const tx = fi - i0, ty = fj - j0;
    const a = grid.data[j0 * W + i0], b = grid.data[j0 * W + i0 + 1], d = grid.data[(j0 + 1) * W + i0], e = grid.data[(j0 + 1) * W + i0 + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
  }

  function composeCrossModuleScene(grid, opts) {
    const o = Object.assign({ terrain_row: 0, road_x_from_m: 20, road_x_to_m: 100, road_row_y_m: 0, river_id: 'S27-RIVER' }, opts || {});
    if (!grid || !Array.isArray(grid.data) || grid.data.some(v => !Number.isFinite(v))) throw new Error('composeCrossModuleScene: finite grid required');
    const c = grid.cell_size_m, W = grid.width, H = grid.height;
    if (W < 3 || H < 3) throw new Error('composeCrossModuleScene: grid too small');
    if (!Number.isInteger(o.terrain_row) || o.terrain_row < 0 || o.terrain_row >= H) throw new Error('composeCrossModuleScene: terrain_row must be integer in [0, ' + (H - 1) + '] (got ' + String(o.terrain_row) + ')');
    const row = o.terrain_row;
    // GEN-TER-02 将栅格行适配为 GEN-TER-01 剖面（失败时 adapter 会明确报错）
    const profileTerrain = genTerrain02.profileTerrainFromGridRow(grid, row, { name: 'Stage27 cross-module terrain row' });
    const tv = legacyTerrain.validateTerrain(profileTerrain);
    if (!tv.ok) throw new Error('composeCrossModuleScene: GEN-TER-01 profile invalid after adapter: ' + tv.errors.join(','));
    // 组合器与模块登记
    const composer = composerMod.createComposer({ scene_id: 'STAGE27-CROSSMOD', name: 'Stage 27 地形 + 道路 + 河流跨模块验证', meta: { stage: 27, branch: params.meta.branch, truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: true } });
    const Lib = createMinimalLib();
    const terrainRec = composerMod.composeModule(composer, {
      module_id: 'GEN-TER-01', domain: 'generic', prefix: 'S27-TER',
      builder: temp => { legacyTerrain.buildTerrain(temp, Lib, profileTerrain, 'S27-TER'); }
    });
    const terrainIds = composer.components.filter(x => x.type === 'terrain_patch').map(x => x.id);
    if (!terrainIds.length) throw new Error('composeCrossModuleScene: no terrain components built');
    // GEN-ROAD-01：在山谷台地放置线性道路（使用 m -> mm 转换）
    const x0m = o.road_x_from_m, x1m = o.road_x_to_m;
    const z0m = bilinearGridAt(grid, x0m, o.road_row_y_m), z1m = bilinearGridAt(grid, x1m, o.road_row_y_m);
    if (z0m == null || z1m == null) throw new Error('composeCrossModuleScene: road endpoints outside grid');
    const roadSpec = {
      road_id: 'S27-ROAD', name: 'Stage27 valley plateau road', lane_count: 2, lane_width_mm: 3500, shoulder_width_mm: 750,
      median_width_mm: 0, curb_width_mm: 0, marking_width_mm: 150, surface_thickness_mm: 120, base_thickness_mm: 300,
      x_from_mm: Math.round(x0m * 1000), x_to_mm: Math.round(x1m * 1000),
      z_from_mm: Math.round(z0m * 1000), z_to_mm: Math.round(z1m * 1000),
      y_center_mm: Math.round(o.road_row_y_m * 1000), cross_slope: 0.02, segment_count: 4
    };
    const road = roadMod.createRoad(roadSpec);
    const rv = roadMod.validateRoad(road, { road_grade: [0, 0.12] });
    if (!rv.ok) throw new Error('composeCrossModuleScene: GEN-ROAD-01 road invalid: ' + rv.errors.join(','));
    const roadRec = composerMod.composeModule(composer, {
      module_id: 'GEN-ROAD-01', domain: 'generic', prefix: 'S27-RD',
      builder: temp => { roadMod.buildRoad(temp, Lib, road, 'S27'); }
    });
    const roadIds = composer.components.filter(x => x.type === 'road_lane' || x.type === 'road_shoulder' || x.type === 'road_marking').map(x => x.id);
    // GEN-WAT-01：河流/水体与地形组合
    const riverSpec = {
      river_id: o.river_id, name: 'Stage27 river corridor', center_x_mm: Math.round((W - 1) * c / 2 * 1000),
      bed_width_mm: 40000, bank_slope_width_mm: 20000, bank_top_level_mm: Math.round(params.water.river.valley_z_m * 1000),
      water_level_mm: Math.round(params.water.river.water_level_m * 1000), riverbed_level_mm: Math.round((params.water.river.water_level_m - params.water.river.depth_m) * 1000),
      y_half_mm: Math.round((H - 1) * c / 2 * 1000), bed_thickness_mm: 600, bank_thickness_mm: 300, water_thickness_mm: 150
    };
    const river = riverMod.createRiver(riverSpec);
    const rivV = riverMod.validateRiver(river);
    if (!rivV.ok) throw new Error('composeCrossModuleScene: GEN-WAT-01 river invalid: ' + rivV.errors.join(','));
    const riverRec = composerMod.composeModule(composer, {
      module_id: 'GEN-WAT-01', domain: 'generic', prefix: 'S27-RIV',
      builder: temp => { riverMod.buildRiver(temp, Lib, river, 'S27'); }
    });
    const riverWaterIds = composer.components.filter(x => x.type === 'water_surface').map(x => x.id);
    // 添加跨模块关系：道路/水体依附于地形构件
    const groundId = terrainIds[Math.floor(terrainIds.length / 2)];
    const laneId = roadIds[0], waterId = riverWaterIds[0];
    if (groundId && laneId) composer.relations.push({ from: laneId, to: groundId, kind: 'road_follows_terrain', note: '道路廊道位于地形剖面台地；检查线性道路与地形高程贴合' });
    if (groundId && waterId) composer.relations.push({ from: waterId, to: groundId, kind: 'water_incised_in_terrain', note: '表示水体与河谷地形空间关系，非水力计算' });
    const fin = composerMod.finalizeComposer(composer);
    // 道路-地形贴合抽样（m / mm 对齐）
    const samples = [];
    let maxGapMm = 0;
    for (let k = 0; k <= 8; k++) {
      const xm = x0m + (x1m - x0m) * k / 8;
      const zg = bilinearGridAt(grid, xm, o.road_row_y_m);
      const zrMm = roadMod.roadZAtX(road, xm * 1000);
      const diff = zrMm - zg * 1000;
      maxGapMm = Math.max(maxGapMm, Math.abs(diff));
      samples.push({ x_m: Math.round(xm * 1000) / 1000, terrain_z_m: Math.round(zg * 1000) / 1000, road_z_m: Math.round(zrMm) / 1000, vertical_gap_m: Math.round(diff) / 1000 });
    }
    // 河流-地形关系抽样（取河谷中部同一行）
    const midRow = Math.floor(H / 2), yMid = midRow * c;
    const cx = (W - 1) * c / 2 + (params.water.river.meander_amplitude_m || 0) * Math.sin(2 * Math.PI * yMid / (params.water.river.meander_wavelength_m || 380));
    const centerTerrain = bilinearGridAt(grid, cx, yMid);
    const bankLeft = bilinearGridAt(grid, Math.max(0, cx - params.water.river.channel_half_width_m * 1.8), yMid);
    const bankRight = bilinearGridAt(grid, Math.min((W - 1) * c, cx + params.water.river.channel_half_width_m * 1.8), yMid);
    const waterLevelAtMid = river.water_level_mm / 1000;
    const riverRelation = {
      sample_y_m: Math.round(yMid * 1000) / 1000, center_x_m: Math.round(cx * 1000) / 1000,
      center_terrain_z_m: Math.round(centerTerrain * 1000) / 1000, water_level_m: waterLevelAtMid,
      bank_left_z_m: Math.round(bankLeft * 1000) / 1000, bank_right_z_m: Math.round(bankRight * 1000) / 1000,
      channel_incised: centerTerrain < waterLevelAtMid - 1, banks_above_water: bankLeft > waterLevelAtMid + 1 && bankRight > waterLevelAtMid + 1
    };
    return {
      schema: 'terrain-cross-module-scene-v1', composer, finalize: fin,
      modules: { terrain: terrainRec, road: roadRec, river: riverRec },
      profile_terrain: profileTerrain, road, river, grid,
      component_counts: { terrain_patches: terrainIds.length, road_components: roadIds.length, river_water_components: riverWaterIds.length, river_total_components: composer.components.filter(x => x.id.startsWith('S27-RIV')).length },
      road_terrain_contact: { samples, max_vertical_gap_m: Math.round(maxGapMm) / 1000, tolerance_m: 0.05, ok: maxGapMm <= 50 && roadIds.length > 0 },
      river_terrain_relation: Object.assign({ ok: riverRelation.channel_incised && riverRelation.banks_above_water }, riverRelation),
      validations: { gen_ter_01: tv, gen_road_01: rv, gen_wat_01: rivV, gen_cmp_01: fin },
      teaching_assumption: true, truthfulness_level: 'GEOMETRY_VALIDATED'
    };
  }

  function crossModuleRegressionSummary(scene) {
    const checks = [
      { id: 'GEN-CMP-ID', ok: scene.finalize.ok && scene.finalize.errors.length === 0, detail: scene.finalize.summary },
      { id: 'GEN-ROAD-TERRAIN-CONTACT', ok: scene.road_terrain_contact.ok, detail: { max_gap_m: scene.road_terrain_contact.max_vertical_gap_m, tolerance_m: scene.road_terrain_contact.tolerance_m } },
      { id: 'GEN-WAT-TERRAIN-INCISION', ok: scene.river_terrain_relation.ok, detail: scene.river_terrain_relation },
      { id: 'GEN-TER-ADAPTER', ok: scene.validations.gen_ter_01.ok && scene.profile_terrain.profile.length === scene.grid.width, detail: { profile_patches: scene.profile_terrain.profile.length, grid_width: scene.grid.width } },
      { id: 'RELATIONS', ok: scene.composer.relations.length >= 2, detail: { relations: scene.composer.relations.length } }
    ];
    return { ok: checks.every(c => c.ok), checks };
  }

  const api = { createMinimalLib, composeCrossModuleScene, crossModuleRegressionSummary, bilinearGridAt };
  global.TF27 = global.TF27 || {}; global.TF27.crossModules = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);