/* GEN-TER-02：高程栅格与地形网格扩展（通用模块，位于 GEN-TER-01 之上；不修改 GEN-TER-01 原文件）。
 * 能力：profile 分段剖面向高程栅格适配、栅格平滑查询、规则网格/LOD/分块网格生成、网格质量检测；提供能力审计与回归入口。
 * 向后兼容：原 GEN-TER-01 API 由 .legacy 原样暴露；本模块仅新增高程栅格/网格能力，不改变原有剖面地形行为。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  let legacy = null, gridApi = null, meshApi = null;
  if (isNode) {
    legacy = require('../../../BridgeFoundation01/src/core/stage25/generic/terrain.js');
    require('../../config/terrain_params.js');
    gridApi = require('../core/elevation_grid.js');
    meshApi = require('../core/terrain_mesh.js');
  } else {
    legacy = (global.BRIDGEPARAMS25 && global.BRIDGEPARAMS25.generic) ? global.BRIDGEPARAMS25.generic.terrain : null;
    gridApi = global.TF26.grid; meshApi = global.TF26.mesh;
  }
  function audit() {
    return [
      { capability: '分段矩形剖面地形', gen_ter_01: '支持（piecewise_rect_profile）', gen_ter_02: '保持（legacy 直通）', status: 'reuse' },
      { capability: '真实高程栅格 DEM 读取', gen_ter_01: '不支持（仅剖面）', gen_ter_02: '支持 terrain-grid-v1（教学/真实栅格通用结构）', status: 'extended' },
      { capability: '经纬度/投影坐标转换', gen_ter_01: '不支持', gen_ter_02: '配合 src/core/geo_reference.js（WGS84/WebMercator/UTM/local EN）', status: 'extended_dependency' },
      { capability: '缺失值/异常值清洗', gen_ter_01: '不处理', gen_ter_02: 'cleanGrid（IQR 异常值 + 邻域均值填缺）', status: 'extended' },
      { capability: '双线性高程查询', gen_ter_01: '仅分段常值查询 terrainHeightAt', gen_ter_02: 'elevationAt（bilinear）', status: 'extended' },
      { capability: '网格质量控制（索引/法线/缝隙）', gen_ter_01: '不支持', gen_ter_02: 'validateMesh + tileSeamReport', status: 'extended' },
      { capability: 'LOD 与分块', gen_ter_01: '不支持', gen_ter_02: 'buildLODMesh/selectLOD/buildTiles', status: 'extended' },
      { capability: '地理垂直基准/真实测绘精度', gen_ter_01: '不涉及', gen_ter_02: '仅记录元数据，未实现基准转换', status: 'gap' }
    ];
  }
  function createGridFromProfile(profileTerrain, opts) {
    const o = Object.assign({ rows: 9, width: 33 }, opts || {});
    legacy.validateTerrain(profileTerrain); // 原模块校验保持不变（未通过时调用方仍可处理）
    const prof = profileTerrain.profile;
    const xmin = prof[0].x_min_mm, xmax = prof[prof.length - 1].x_max_mm;
    const rows = o.rows, W = o.width, H = rows, cell = (xmax - xmin) / 1000 / (W - 1);
    const data = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = xmin + (xmax - xmin) * i / (W - 1);
      const z = legacy.terrainHeightAt(profileTerrain, x);
      data.push(z == null ? null : Math.round((z / 1000) * 100) / 100);
    }
    return {
      schema: 'terrain-grid-v1', id: (profileTerrain.terrain_id || 'PROFILE') + '-GRID', name: profileTerrain.name,
      kind: 'DTM', width: W, height: H, cell_size_m: cell, row_order: 'south_to_north',
      georef: { crs: 'LOCAL_PROFILE', origin_lon_deg: 0, origin_lat_deg: 0, origin_note: '由 GEN-TER-01 分段剖面转换；无地理定位', cell_size_m: cell, horizontal_unit: 'm (local)', vertical_unit: 'm', vertical_datum: 'profile_relative_datum (unknown)' },
      source: { type: 'converted_from_gen_ter_01_profile', generator: 'GEN-TER-02.createGridFromProfile', url: null, license: 'inherited', real_world_accuracy: 'none (profile teaching geometry)' },
      elevation_unit: 'm', truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: true,
      adapter: { source_schema: profileTerrain.schema, source_y_half_mm: profileTerrain.y_half_mm, note: '剖面在 X 方向采样、Y 方向等值延拓（仅用于跨模块适配演示）' },
      data
    };
  }
  function profileTerrainFromGridRow(grid, row, opts) {
    if (!grid || !grid.data) throw new Error('grid required');
    const o = Object.assign({ thickness_mm: 10000, name: 'grid-row-profile' }, opts || {});
    const W = grid.width, c = grid.cell_size_m * 1000;
    const clearance = (grid.data.filter(v => v != null).length ? Math.max(...grid.data.filter(v => v != null)) : 0) + 100;
    const thickness = Math.max(o.thickness_mm, clearance);
    const profile = [];
    for (let i = 0; i < W; i++) {
      const z = grid.data[row * W + i] * 1000;
      profile.push({ patch_index: i + 1, x_min_mm: i * c, x_max_mm: (i + 1) * c, top_z_mm: z, thickness_mm: thickness });
    }
    return legacy.createTerrain({ terrain_id: grid.id + '-ROW' + row, name: o.name, thickness_mm: thickness, y_half_mm: (grid.height - 1) * grid.cell_size_m * 1000 / 2, profile, profile_type: 'piecewise_rect_profile', note: '由 GEN-TER-02 高程栅格行转换（教学适配）' });
  }
  const api = {
    id: 'GEN-TER-02', name: 'Heightfield & Terrain Mesh Extension', version: '1.0.0', backward_compatible_with: 'GEN-TER-01',
    legacy, audit, createGridFromProfile, profileTerrainFromGridRow,
    cleanGrid: (...a) => gridApi.cleanGrid(...a), elevationAt: (...a) => gridApi.elevationAt(...a), resampleGrid: (...a) => gridApi.resampleGrid(...a), stats: (...a) => gridApi.stats(...a),
    buildRegularMesh: (...a) => meshApi.buildRegularMesh(...a), buildTINMesh: (...a) => meshApi.buildTINMesh(...a), buildLODMesh: (...a) => meshApi.buildLODMesh(...a), selectLOD: (...a) => meshApi.selectLOD(...a), buildTiles: (...a) => meshApi.buildTiles(...a), tileSeamReport: (...a) => meshApi.tileSeamReport(...a), validateMesh: (...a) => meshApi.validateMesh(...a)
  };
  global.TF26 = global.TF26 || {}; global.TF26.generic = Object.assign(global.TF26.generic || {}, { terrain02: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);