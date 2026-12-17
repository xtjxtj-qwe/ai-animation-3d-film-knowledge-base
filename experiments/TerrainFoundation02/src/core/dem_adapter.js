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

  // DEM-XY-01：由经纬度间距与区域中心纬度分别换算 X/Y 局部米制格距（不再取平均作为单一 cell_size）。
  // 适用边界：仅限本教学小窗口（约 ±0.02°）与中心纬度附近的局部等距圆柱近似；大范围/高纬/工程用途需严格投影与基准转换。
  function gridSpacingMeters(region) {
    const latC = (region.lat_min + region.lat_max) / 2;
    const dx = region.spacing_lon_deg * 111320 * Math.cos(latC * Math.PI / 180);
    const dy = region.spacing_lat_deg * 110540;
    return { center_lat_deg: round(latC, 6), dx_m: round(dx, 6), dy_m: round(dy, 6), spacing_mode: 'non_uniform_equirectangular_xy' };
  }

  function buildRealDemGrid(dataset) {
    const v = validateDemDataset(dataset);
    if (!v.ok) throw new Error('buildRealDemGrid: invalid DEM dataset (' + v.errors.join(', ') + ')');
    const r = dataset.region;
    const sp = gridSpacingMeters(r);
    const dx = sp.dx_m, dy = sp.dy_m;
    const extentX = round((r.nx - 1) * dx, 4), extentY = round((r.ny - 1) * dy, 4);
    let data;
    if (dataset.row_order === 'north_to_south') {
      data = [];
      for (let j = 0; j < r.ny; j++) for (let i = 0; i < r.nx; i++) data.push(dataset.elevations[(r.ny - 1 - j) * r.nx + i]);
    } else data = dataset.elevations.slice();
    return {
      // 非等距 X/Y 网格：不再提供冒充实际双向格距的单一 cell_size_m；Stage 26 buildRegularMesh 不用于本 DEM 网格。
      schema: 'terrain-grid-v1', id: dataset.id, name: dataset.name, kind: 'DSM', width: r.nx, height: r.ny,
      cell_size_m: null, non_uniform_grid: true, dx_m: dx, dy_m: dy, extent_x_m: extentX, extent_y_m: extentY,
      spacing_mode: 'non_uniform_equirectangular_xy',
      row_order: 'south_to_north',
      georef: {
        crs: 'EPSG:4326 (WGS84) -> local equirectangular meters (teaching approximation, near region center only)',
        source_crs: dataset.source.crs, origin_lon_deg: r.lon_min, origin_lat_deg: r.lat_min,
        center_lat_deg: sp.center_lat_deg, spacing_lon_deg: r.spacing_lon_deg, spacing_lat_deg: r.spacing_lat_deg,
        cell_size_m: null, dx_m: dx, dy_m: dy, extent_x_m: extentX, extent_y_m: extentY,
        aspect_ratio_y_over_x: round(extentY / extentX, 6),
        spacing_mode: 'non_uniform_equirectangular_xy',
        grid_mapping: 'x(i)=i*dx, y(j)=j*dy, z(i,j)=raw elevation(i,j), with j south->north',
        validity_scope: 'local teaching window only (lat 46.83-46.87, lon -121.78--121.74); not GIS/survey/engineering projection; no datum transformation',
        approximation_note: 'dx uses cos(center latitude); within small window cos(lat) variation is small but not zero; use strict projected CRS for wider areas or engineering uses',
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

  // DEM-XY-01：支持非等距 X/Y 的 DEM 网格构建（不修改 Stage 26 terrain_mesh.js）。
  // x(i)=i*dx, y(j)=j*dy, z(i,j)=grid.data[j*W+i]*heightScale；梯度法线分别使用 dx、dy。
  function buildNonUniformDemMesh(grid, opts) {
    const o = Object.assign({ heightScale: 1 }, opts || {});
    if (!grid || grid.schema !== 'terrain-grid-v1') throw new Error('buildNonUniformDemMesh: terrain-grid-v1 required');
    const W = grid.width, H = grid.height;
    if (!Number.isInteger(W) || !Number.isInteger(H) || W < 2 || H < 2) throw new Error('buildNonUniformDemMesh: width/height must be integers >= 2');
    const dx = grid.dx_m != null ? grid.dx_m : (grid.georef && grid.georef.dx_m);
    const dy = grid.dy_m != null ? grid.dy_m : (grid.georef && grid.georef.dy_m);
    if (!(typeof dx === 'number' && Number.isFinite(dx) && dx > 0)) throw new Error('buildNonUniformDemMesh: dx_m must be finite > 0');
    if (!(typeof dy === 'number' && Number.isFinite(dy) && dy > 0)) throw new Error('buildNonUniformDemMesh: dy_m must be finite > 0');
    if (typeof o.heightScale !== 'number' || !Number.isFinite(o.heightScale) || !(o.heightScale > 0)) throw new Error('buildNonUniformDemMesh: heightScale must be finite > 0');
    if (grid.non_uniform_grid !== true) throw new Error('buildNonUniformDemMesh: grid must declare non_uniform_grid=true');
    if (!Array.isArray(grid.data) || grid.data.length !== W * H) throw new Error('buildNonUniformDemMesh: grid data length mismatch');
    const hs = o.heightScale, t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const r6 = v => Math.round(v * 1e6) / 1e6, r4 = v => Math.round(v * 1e4) / 1e4;
    function normalAt(i, j) {
      const ip = Math.min(W - 1, i + 1), im = Math.max(0, i - 1), jp = Math.min(H - 1, j + 1), jm = Math.max(0, j - 1);
      const zxp = grid.data[j * W + ip], zxm = grid.data[j * W + im], zyp = grid.data[jp * W + i], zym = grid.data[jm * W + i];
      if (![zxp, zxm, zyp, zym].every(v => typeof v === 'number' && Number.isFinite(v))) throw new Error('buildNonUniformDemMesh: cleaned finite elevation required');
      const dzdx = (ip - im) > 0 ? (zxp - zxm) / ((ip - im) * dx) : 0;
      const dzdy = (jp - jm) > 0 ? (zyp - zym) / ((jp - jm) * dy) : 0;
      const nx = -dzdx * hs, ny = -dzdy * hs, nz = 1, len = Math.hypot(nx, ny, nz);
      return [r6(nx / len), r6(ny / len), r6(nz / len)];
    }
    const positions = [], normals = [], uvs = [];
    const maxX = (W - 1) * dx, maxY = (H - 1) * dy;
    let minZ = Infinity, maxZ = -Infinity;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const z = grid.data[j * W + i];
      if (typeof z !== 'number' || !Number.isFinite(z)) throw new Error('buildNonUniformDemMesh: non-finite elevation at i=' + i + ',j=' + j);
      const x = i * dx, y = j * dy, zs = z * hs;
      positions.push(r6(x), r6(y), r6(zs));
      minZ = Math.min(minZ, zs); maxZ = Math.max(maxZ, zs);
      const n = normalAt(i, j); normals.push(n[0], n[1], n[2]);
      uvs.push(r6(maxX > 0 ? x / maxX : 0), r6(maxY > 0 ? y / maxY : 0));
    }
    const indices = [];
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const v00 = j * W + i, v10 = j * W + i + 1, v01 = (j + 1) * W + i, v11 = (j + 1) * W + i + 1;
      indices.push(v00, v10, v11, v00, v11, v01); // CCW from +Z, normals up
    }
    const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    return {
      schema: 'terrain-mesh-v1', kind: 'nonuniform_dem_grid', grid_id: grid.id,
      positions, normals, uvs, indices,
      metadata: {
        step: 1, height_scale: hs, heightScale: hs, nx: W, ny: H,
        vertex_count: positions.length / 3, triangle_count: indices.length / 3,
        grid_mesh_mode: 'nonuniform_xy', non_uniform_grid: true,
        cell_size_m: null, dx_m: dx, dy_m: dy,
        extent_x_m: r4(maxX), extent_y_m: r4(maxY),
        aspect_ratio_x_over_y: r6(maxX / maxY), aspect_ratio_y_over_x: r6(maxY / maxX),
        spacing_ratio_x_over_y: r6(dx / dy),
        bounds: { min: [0, 0, r4(minZ)], max: [r4(maxX), r4(maxY), r4(maxZ)] },
        normals: 'grid_gradient_analytic_nonuniform_xy', normals_may_be_display_only: false,
        build_ms: t1 - t0,
        note: 'X/Y 采用各自实际局部米制格距 dx/dy；不得用 (dx+dy)/2 单一平均格距替代'
      }
    };
  }

  function nonUniformGeometryReport(grid, mesh, validation) {
    const r6 = v => Math.round(v * 1e6) / 1e6, r4 = v => Math.round(v * 1e4) / 1e4;
    const W = grid.width, H = grid.height, V = mesh.positions.length / 3;
    const dx = grid.dx_m, dy = grid.dy_m, expX = (W - 1) * dx, expY = (H - 1) * dy;
    const xVals = [], yVals = [];
    for (let k = 0; k < V; k++) { xVals.push(mesh.positions[k * 3]); yVals.push(mesh.positions[k * 3 + 1]); }
    const xs = Array.from(new Set(xVals)).sort((a, b) => a - b);
    const ys = Array.from(new Set(yVals)).sort((a, b) => a - b);
    const xSteps = xs.slice(1).map((v, k) => r6(v - xs[k]));
    const ySteps = ys.slice(1).map((v, k) => r6(v - ys[k]));
    const maxDxErr = Math.max(...xSteps.map(s => Math.abs(s - dx)));
    const maxDyErr = Math.max(...ySteps.map(s => Math.abs(s - dy)));
    const bounds = { min: [Math.min(...xVals), Math.min(...yVals), Infinity], max: [Math.max(...xVals), Math.max(...yVals), -Infinity] };
    for (let k = 2; k < mesh.positions.length; k += 3) { bounds.min[2] = Math.min(bounds.min[2], mesh.positions[k]); bounds.max[2] = Math.max(bounds.max[2], mesh.positions[k]); }
    let ccwOk = 0, degenerate = 0;
    for (let t = 0; t < mesh.indices.length / 3; t++) {
      const a = mesh.indices[t * 3], b = mesh.indices[t * 3 + 1], c = mesh.indices[t * 3 + 2];
      const ax = mesh.positions[a * 3], ay = mesh.positions[a * 3 + 1], bx = mesh.positions[b * 3], by = mesh.positions[b * 3 + 1], cx = mesh.positions[c * 3], cy = mesh.positions[c * 3 + 1];
      const area2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area2 > 0) ccwOk++; else degenerate++;
    }
    let normalsOk = 0, normalsBad = 0;
    for (let k = 0; k < mesh.normals.length; k += 3) {
      const n = [mesh.normals[k], mesh.normals[k + 1], mesh.normals[k + 2]], len = Math.hypot(n[0], n[1], n[2]);
      if (Number.isFinite(len) && Math.abs(len - 1) <= 1e-3 && n[2] > 0) normalsOk++; else normalsBad++;
    }
    const meanUsedX = 0, meanUsedY = 0; // 诊断：若用平均 (dx+dy)/2，第 W-1 列/第 H-1 行误差如下（用于报告，不用于网格）
    const avgCell = (dx + dy) / 2;
    const averageSpacingMismatch = {
      average_cell_m: r6(avgCell),
      if_x_used_average_error_at_last_col_m: r6((W - 1) * avgCell - expX),
      if_y_used_average_error_at_last_row_m: r6((H - 1) * avgCell - expY)
    };
    const xSpacingValid = xSteps.length === W - 1 && maxDxErr < 1e-4;
    const ySpacingValid = ySteps.length === H - 1 && maxDyErr < 1e-4;
    const ok = !!(validation && validation.ok === true && xSpacingValid && ySpacingValid && Math.abs(xs[xs.length - 1] - expX) < 1e-3 && Math.abs(ys[ys.length - 1] - expY) < 1e-3 && ccwOk === mesh.indices.length / 3 && degenerate === 0 && normalsBad === 0 && Math.abs(dx - dy) > 1e-6);
    return {
      ok,
      formula: { x: 'x(i)=i*dx', y: 'y(j)=j*dy', z: 'z(i,j)=raw elevation(i,j)*heightScale', normals: 'dz/dx uses dx, dz/dy uses dy' },
      grid: { width: W, height: H, dx_m: dx, dy_m: dy, extent_x_m: r6(expX), extent_y_m: r6(expY), spacing_ratio_x_over_y: r6(dx / dy), extent_aspect_y_over_x: r6(expY / expX), cell_size_m: null, non_uniform_grid: true },
      actual: { x_spacing_min_m: Math.min(...xSteps), x_spacing_max_m: Math.max(...xSteps), y_spacing_min_m: Math.min(...ySteps), y_spacing_max_m: Math.max(...ySteps), max_dx_error_m: r6(maxDxErr), max_dy_error_m: r6(maxDyErr), first_last_x_m: [xs[0], xs[xs.length - 1]], first_last_y_m: [ys[0], ys[ys.length - 1]], x_columns: xs.length, y_rows: ys.length },
      bounds: { min: bounds.min.map(r4), max: bounds.max.map(r4) },
      topology: { vertices: V, triangles: mesh.indices.length / 3, ccw_up_triangles: ccwOk, non_ccw_or_degenerate: degenerate, validate_mesh_ok: !!(validation && validation.ok), validate_errors: validation ? validation.errors : [] },
      normals: { valid_unit_up: normalsOk, invalid: normalsBad },
      spacing_not_average: { unequal_xy: Math.abs(dx - dy) > 1e-6, ...averageSpacingMismatch },
      truthfulness_level: 'GEOMETRY_VALIDATED',
      scope_note: '报告仅证明非等距 DEM 网格的 X/Y 格距、拓扑、法线与包围盒；不代表测绘/工程精度，不关闭 GAP-183/GAP-189'
    };
  }

  function buildDemMesh(dataset, opts) {
    const grid = buildRealDemGrid(dataset);
    const mesh = buildNonUniformDemMesh(grid, Object.assign({ heightScale: 1 }, opts || {}));
    const mv = meshApi.validateMesh(mesh);
    const geometryReport = nonUniformGeometryReport(grid, mesh, mv);
    return { grid, mesh, mesh_validation: mv, stats: statsOf(grid), geometry_report: geometryReport };
  }

  function compareWithSynthetic(realGrid, syntheticGrid) {
    const rs = statsOf(realGrid), ss = statsOf(syntheticGrid);
    const dx = realGrid.dx_m, dy = realGrid.dy_m, synCell = syntheticGrid.cell_size_m;
    const equiv = Math.sqrt(dx * dy);
    return {
      schema: 'terrain-dem-comparison-v1',
      real: { id: realGrid.id, data_kind: realGrid.data_kind, source_type: realGrid.source.type, width: realGrid.width, height: realGrid.height, dx_m: dx, dy_m: dy, extent_x_m: realGrid.extent_x_m, extent_y_m: realGrid.extent_y_m, cell_size_m: null, non_uniform_grid: true, stats: rs, vertical_datum: realGrid.georef.vertical_datum, truthfulness_level: realGrid.truthfulness_level },
      synthesis: { id: syntheticGrid.id, width: syntheticGrid.width, height: syntheticGrid.height, cell_size_m: synCell, stats: ss, source_type: syntheticGrid.source && syntheticGrid.source.type, truthfulness_level: syntheticGrid.truthfulness_level },
      differences: {
        real_minus_synthetic_relief_m: r3(rs.relief_m - ss.relief_m),
        resolution_ratio_dx_vs_synthetic_cell: r3(dx / synCell),
        resolution_ratio_dy_vs_synthetic_cell: r3(dy / synCell),
        resolution_ratio_equivalent_cell_m: r3(equiv / synCell),
        equivalent_square_cell_only_for_ratio_m: r3(equiv),
        data_origin: 'real_sampled_dem_vs_synthetic_parametric'
      },
      note: '对照仅证明真实数据管线可以接入并与合成教学地形区分；不证明真实 DEM 的绝对高程/定位精度或工程适用性；等效方格仅用于比例对照，不是网格实际格距'
    };
  }

  function provenanceReport(dataset, grid, meshValidation) {
    const v = validateDemDataset(dataset);
    return {
      ok: v.ok && !!grid && !!meshValidation && meshValidation.ok === true,
      validation_errors: v.errors,
      source: dataset.source, region: dataset.region, retrieved_at: dataset.retrieved_at,
      checksum_sha256: dataset.checksum, retrieval_requests: dataset.retrieval ? dataset.retrieval.request_count : null,
      grid_id: grid && grid.id, grid_size: grid ? [grid.width, grid.height] : null,
      dx_m: grid && grid.dx_m, dy_m: grid && grid.dy_m, extent_x_m: grid && grid.extent_x_m, extent_y_m: grid && grid.extent_y_m,
      non_uniform_grid: !!(grid && grid.non_uniform_grid === true), cell_size_m: null,
      spacing_mode: grid && grid.spacing_mode,
      stats: grid ? statsOf(grid) : null,
      mesh_ok: meshValidation ? meshValidation.ok === true : false,
      mesh_triangles: meshValidation && meshValidation.stats ? meshValidation.stats.triangles : null,
      validation_scope: 'real DEM sampling pipeline + local teaching coordinate conversion (non-uniform dx/dy) + 3D visualization only',
      not_proven: ['absolute vertical accuracy', 'horizontal georeferencing precision', 'bare-earth DTM fidelity (product is DSM)', 'hydrologic connectivity', 'engineering design use', 'strict projection / datum transformation'],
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

  const api = { parseEsriAsciiGrid, validateDemDataset, localMetersFromLatLon, gridSpacingMeters, buildRealDemGrid, buildNonUniformDemMesh, nonUniformGeometryReport, buildDemMesh, statsOf, compareWithSynthetic, provenanceReport, parseAscToDataset };
  global.TF27 = global.TF27 || {}; global.TF27.dem = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);