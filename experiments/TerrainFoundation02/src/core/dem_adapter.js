/* TASK-A 真实 DEM 适配器：数据源元数据/校验、ESRI ASCII Grid 解析、WGS84 局部米制坐标转换、
 * terrain-grid-v1 栅格与网格生成、与 Stage 26 合成教学地形对照。
 * 范围：仅验证真实 DEM 采样数据管线与可视化；不代表测绘精度、工程高程基准转换或水文验证。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  let fs = null, path = null, crypto = null, meshApi = null;
  if (isNode) {
    fs = require('node:fs'); path = require('node:path'); crypto = require('node:crypto');
    meshApi = require('../../../TerrainFoundation01/src/core/terrain_mesh.js');
  } else {
    meshApi = global.TF26 && global.TF26.mesh;
  }
  const r3 = v => Math.round(v * 1e3) / 1000;
  const round = (v, n) => Math.round(v * Math.pow(10, n)) / Math.pow(10, n);

  function parseEsriAsciiGrid(text) {
    if (typeof text !== 'string' || text.length < 20) throw new Error('parseEsriAsciiGrid: text required');
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const header = {}; let rowStart = -1;
    for (let k = 0; k < Math.min(lines.length, 12); k++) {
      const m = lines[k].match(/^(ncols|nrows|xllcorner|yllcorner|xllcenter|yllcenter|cellsize|NODATA_value)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*$/i);
      if (m) header[m[1].toLowerCase()] = Number(m[2]);
      else { rowStart = k; break; }
    }
    if (rowStart < 0) rowStart = 6;
    const width = header.ncols, height = header.nrows;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) throw new Error('parseEsriAsciiGrid: ncols/nrows invalid');
    if (!Number.isFinite(header.cellsize) || !(header.cellsize > 0)) throw new Error('parseEsriAsciiGrid: cellsize invalid');
    const xll = header.xllcorner != null ? header.xllcorner : (header.xllcenter != null ? header.xllcenter - header.cellsize / 2 : null);
    const yll = header.yllcorner != null ? header.yllcorner : (header.yllcenter != null ? header.yllcenter - header.cellsize / 2 : null);
    if (!Number.isFinite(xll) || !Number.isFinite(yll)) throw new Error('parseEsriAsciiGrid: xll/yll invalid');
    const nodata = header.nodata_value != null ? header.nodata_value : -9999;
    const vals = [];
    for (let k = rowStart; k < lines.length; k++) for (const tok of lines[k].split(/\s+/)) vals.push(Number(tok));
    if (vals.length !== width * height) throw new Error('parseEsriAsciiGrid: data length mismatch ' + vals.length + ' != ' + width * height);
    return { schema: 'esri-ascii-grid-v1', width, height, xll, yll, cellsize: header.cellsize, nodata, rows_north_to_south: true, values_north_to_south: vals };
  }

  function validateDemDataset(d) {
    const errors = [];
    if (!d || typeof d !== 'object') return { ok: false, errors: ['dataset_missing'] };
    if (d.schema !== 'terrain-dem-dataset-v1') errors.push('schema_invalid');
    const s = d.source || {};
    for (const k of ['provider', 'provider_url', 'underlying_dem', 'official_dataset_url', 'access_method', 'license', 'crs', 'vertical_datum']) if (!s[k] || typeof s[k] !== 'string') errors.push('source_metadata_missing:' + k);
    if (!(s.resolution_arcsec > 0) || !(s.approx_resolution_m > 0)) errors.push('source_resolution_invalid');
    if (!d.retrieved_at || Number.isNaN(Date.parse(d.retrieved_at))) errors.push('retrieved_at_invalid');
    const r = d.region || {};
    if (!Number.isInteger(r.nx) || r.nx < 2 || !Number.isInteger(r.ny) || r.ny < 2) errors.push('region_dimensions_invalid');
    if (!(r.spacing_lat_deg > 0) || !(r.spacing_lon_deg > 0)) errors.push('region_spacing_invalid');
    if (!Array.isArray(d.elevations)) errors.push('elevations_missing');
    else {
      if (d.elevations.length !== r.nx * r.ny) errors.push('elevations_length_mismatch:' + d.elevations.length + '!=' + (r.nx * r.ny));
      for (let k = 0; k < d.elevations.length; k++) { const v = d.elevations[k]; if (typeof v !== 'number' || !Number.isFinite(v)) { errors.push('elevation_non_finite_at:' + k); break; } if (v < -1000 || v > 9000) { errors.push('elevation_out_of_plausible_range_at:' + k); break; } }
    }
    if (d.checksum_algorithm !== 'sha256' || !/^[0-9a-f]{64}$/.test(d.checksum || '') || d.checksum_scope !== 'JSON.stringify(elevations)') errors.push('checksum_metadata_invalid');
    if (errors.length === 0 && isNode) {
      let calc = null;
      try { calc = crypto.createHash('sha256').update(JSON.stringify(d.elevations)).digest('hex'); } catch (e) { errors.push('checksum_compute_failed'); }
      if (calc && calc !== d.checksum) errors.push('checksum_mismatch');
    }
    if (d.truthfulness_level !== 'GEOMETRY_VALIDATED') errors.push('truthfulness_level_must_remain_GEOMETRY_VALIDATED');
    if (d.data_kind !== 'real_dem_sampled_dsm') errors.push('data_kind_invalid');
    return { ok: errors.length === 0, errors };
  }

  function localMetersFromLatLon(lat, lon, originLat, originLon) {
    const meanLat = (lat + originLat) / 2 * Math.PI / 180;
    return {
      x_m: r3((lon - originLon) * 111320 * Math.cos(meanLat)),
      y_m: r3((lat - originLat) * 110540),
      note: '教学局部切平面近似（equirectangular）；非严格的 UTM/投影基准转换'
    };
  }

  function buildRealDemGrid(dataset) {
    const v = validateDemDataset(dataset);
    if (!v.ok) throw new Error('buildRealDemGrid: invalid DEM dataset (' + v.errors.join(', ') + ')');
    const r = dataset.region, meanLat = (r.lat_min + r.lat_max) / 2;
    const dx = r.spacing_lon_deg * 111320 * Math.cos(meanLat * Math.PI / 180);
    const dy = r.spacing_lat_deg * 110540;
    const cell = r.approx_cell_size_m || (dx + dy) / 2;
    let data;
    if (dataset.row_order === 'north_to_south') {
      data = [];
      for (let j = 0; j < r.ny; j++) for (let i = 0; i < r.nx; i++) data.push(dataset.elevations[(r.ny - 1 - j) * r.nx + i]);
    } else data = dataset.elevations.slice();
    return {
      schema: 'terrain-grid-v1', id: dataset.id, name: dataset.name, kind: 'DSM', width: r.nx, height: r.ny, cell_size_m: round(cell, 4),
      row_order: 'south_to_north',
      georef: {
        crs: 'EPSG:4326 (WGS84) -> local equirectangular meters (teaching approximation)',
        source_crs: dataset.source.crs, origin_lon_deg: r.lon_min, origin_lat_deg: r.lat_min,
        cell_size_m: round(cell, 4), dx_m: round(dx, 3), dy_m: round(dy, 3),
        horizontal_unit: 'm (local teaching projection)', vertical_unit: 'm', vertical_datum: dataset.source.vertical_datum
      },
      source: {
        type: dataset.data_kind, provider: dataset.source.provider, provider_url: dataset.source.provider_url,
        underlying_dem: dataset.source.underlying_dem, official_dataset_url: dataset.source.official_dataset_url,
        access_method: dataset.source.access_method, license: dataset.source.license,
        resolution_arcsec: dataset.source.resolution_arcsec, approx_resolution_m: dataset.source.approx_resolution_m,
        original_crs: dataset.source.crs, vertical_datum: dataset.source.vertical_datum,
        retrieved_at: dataset.retrieved_at, checksum_sha256: dataset.checksum,
        real_world_accuracy: 'not assessed; sample via API at grid points; DSM not bare-earth DTM',
        validation_scope: dataset.validation_scope
      },
      elevation_unit: 'm', truthfulness_level: 'GEOMETRY_VALIDATED', teaching_assumption: false,
      real_dem_validation_only: true, data_kind: dataset.data_kind, data
    };
  }

  function statsOf(grid) {
    const vals = grid.data.filter(v => typeof v === 'number' && Number.isFinite(v));
    const min = Math.min(...vals), max = Math.max(...vals), mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { valid_count: vals.length, nodata_count: grid.data.length - vals.length, min_m: r3(min), max_m: r3(max), relief_m: r3(max - min), mean_m: r3(mean) };
  }

  function buildDemMesh(dataset) {
    const grid = buildRealDemGrid(dataset);
    const mesh = meshApi.buildRegularMesh(grid, { step: 1, heightScale: 1 });
    const mv = meshApi.validateMesh(mesh);
    return { grid, mesh, mesh_validation: mv, stats: statsOf(grid) };
  }

  function compareWithSynthetic(realGrid, syntheticGrid) {
    const rs = statsOf(realGrid), ss = statsOf(syntheticGrid);
    return {
      schema: 'terrain-dem-comparison-v1',
      real: { id: realGrid.id, data_kind: realGrid.data_kind, source_type: realGrid.source.type, width: realGrid.width, height: realGrid.height, cell_size_m: realGrid.cell_size_m, stats: rs, vertical_datum: realGrid.georef.vertical_datum, truthfulness_level: realGrid.truthfulness_level },
      synthesis: { id: syntheticGrid.id, width: syntheticGrid.width, height: syntheticGrid.height, cell_size_m: syntheticGrid.cell_size_m, stats: ss, source_type: syntheticGrid.source && syntheticGrid.source.type, truthfulness_level: syntheticGrid.truthfulness_level },
      differences: { real_minus_synthetic_relief_m: r3(rs.relief_m - ss.relief_m), resolution_ratio_cell_m: r3(realGrid.cell_size_m / syntheticGrid.cell_size_m), data_origin: 'real_sampled_dem_vs_synthetic_parametric' },
      note: '对照仅证明真实数据管线可以接入并与合成教学地形区分；不证明真实 DEM 的绝对高程/定位精度或工程适用性'
    };
  }

  function provenanceReport(dataset, grid, meshValidation) {
    const v = validateDemDataset(dataset);
    return {
      ok: v.ok && !!grid && !!meshValidation && meshValidation.ok === true,
      validation_errors: v.errors,
      source: dataset.source, region: dataset.region, retrieved_at: dataset.retrieved_at,
      checksum_sha256: dataset.checksum, retrieval_requests: dataset.retrieval ? dataset.retrieval.request_count : null,
      grid_id: grid && grid.id, grid_size: grid ? [grid.width, grid.height] : null, cell_size_m: grid && grid.cell_size_m,
      stats: grid ? statsOf(grid) : null,
      mesh_ok: meshValidation ? meshValidation.ok === true : false,
      mesh_triangles: meshValidation && meshValidation.stats ? meshValidation.stats.triangles : null,
      validation_scope: 'real DEM sampling pipeline + local teaching coordinate conversion + 3D visualization only',
      not_proven: ['absolute vertical accuracy', 'horizontal georeferencing precision', 'bare-earth DTM fidelity (product is DSM)', 'hydrologic connectivity', 'engineering design use'],
      truthfulness_level: 'GEOMETRY_VALIDATED'
    };
  }

  function parseAscToDataset(ascText, templateDataset) {
    const asc = parseEsriAsciiGrid(ascText);
    const n = asc.width * asc.height, elev = [];
    for (let j = 0; j < asc.height; j++) for (let i = 0; i < asc.width; i++) elev.push(asc.values_north_to_south[(asc.height - 1 - j) * asc.width + i]);
    if (elev.some(v => v === asc.nodata)) throw new Error('parseAscToDataset: nodata present; reject instead of mapping to 0');
    return {
      schema: 'terrain-dem-dataset-v1', id: (templateDataset && templateDataset.id) || 'ASC-DEM',
      name: (templateDataset && templateDataset.name) || 'ASC DEM', data_kind: 'real_dem_sampled_dsm', teaching_assumption: false,
      truthfulness_level: 'GEOMETRY_VALIDATED', validation_scope: 'ascii_parser_check_only',
      source: JSON.parse(JSON.stringify(templateDataset.source != null ? templateDataset.source : {
        provider: 'fixture', provider_url: 'local', underlying_dem: 'fixture', official_dataset_url: 'local', access_method: 'local ascii', license: 'fixture', resolution_arcsec: 3, approx_resolution_m: 90, crs: 'EPSG:4326', vertical_datum: 'EGM2008'
      })),
      region: { lat_min: asc.yll, lat_max: asc.yll + (asc.height - 1) * asc.cellsize, lon_min: asc.xll, lon_max: asc.xll + (asc.width - 1) * asc.cellsize, nx: asc.width, ny: asc.height, spacing_lat_deg: asc.cellsize, spacing_lon_deg: asc.cellsize, approx_cell_size_m: 100 },
      retrieved_at: new Date().toISOString(), row_order: 'south_to_north', elevation_unit: 'm',
      checksum_algorithm: 'sha256', checksum_scope: 'JSON.stringify(elevations)', checksum: isNode ? crypto.createHash('sha256').update(JSON.stringify(elev)).digest('hex') : '', elevations: elev
    };
  }

  const api = { parseEsriAsciiGrid, validateDemDataset, localMetersFromLatLon, buildRealDemGrid, buildDemMesh, statsOf, compareWithSynthetic, provenanceReport, parseAscToDataset };
  global.TF27 = global.TF27 || {}; global.TF27.dem = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);