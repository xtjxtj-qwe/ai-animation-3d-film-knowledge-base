/*
 * Stage 29 / ERO-01 统一地形网格数据契约。
 * 约定：rowOrder = south_to_north；j=0 为最南行，j 增大向北；x(i)=xOrigin+i*dx，y(j)=yOrigin+j*dy。
 * 单元面积始终为 dx*dy；禁止把 dx、dy 合并成平均 cellSize。
 * 范围：DEM 数据读取、几何/体积账本与教学级流向分析；不是测绘/工程 GIS 投影，也不是侵蚀模拟。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const GRID_SCHEMA = 'terrain-erosion-grid-v1';
export const ALLOWED_BOUNDARY_POLICIES = ['open_edge'];
export const ALLOWED_TRUTHFULNESS = ['R0_RESEARCH', 'P1_KINEMATIC_MASS_TRANSFER', 'P2_EMPIRICAL_PROCESS', 'P3_PROCESS_BASED_RESEARCH'];
export const STAGE29_TRUTHFULNESS = 'P1_KINEMATIC_MASS_TRANSFER';

export function round6(v) { return Math.round(v * 1e6) / 1e6; }
export function round9(v) { return Math.round(v * 1e9) / 1e9; }
export function isFiniteNumber(v) { return typeof v === 'number' && Number.isFinite(v); }
export function isNoData(v) { return v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v)); }

export function sha256Text(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}
export function hashElevationArray(elevation) {
  return sha256Text(JSON.stringify(elevation));
}
export function fileSha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

export function validateGridContract(grid, opts = {}) {
  const errors = [];
  if (!grid || typeof grid !== 'object') return { ok: false, errors: ['grid_missing'] };
  if (grid.schema !== GRID_SCHEMA) errors.push('schema_invalid');
  const W = grid.width, H = grid.height;
  if (!Number.isInteger(W) || W < 2) errors.push('width_invalid');
  if (!Number.isInteger(H) || H < 2) errors.push('height_invalid');
  if (!isFiniteNumber(grid.dx_m) || !(grid.dx_m > 0)) errors.push('dx_m_invalid');
  if (!isFiniteNumber(grid.dy_m) || !(grid.dy_m > 0)) errors.push('dy_m_invalid');
  if (!isFiniteNumber(grid.xOrigin_m)) errors.push('xOrigin_m_invalid');
  if (!isFiniteNumber(grid.yOrigin_m)) errors.push('yOrigin_m_invalid');
  if (grid.rowOrder !== 'south_to_north') errors.push('rowOrder_must_be_south_to_north');
  if (!['cell_centered', 'grid_nodes'].includes(grid.samplingLayout)) errors.push('samplingLayout_invalid');
  if (grid.samplingLayout === 'grid_nodes') {
    if (grid.cellCountX !== grid.width - 1 || grid.cellCountY !== grid.height - 1) errors.push('grid_nodes_cellCount_must_be_width_minus_1_times_height_minus_1');
  } else if (grid.samplingLayout === 'cell_centered') {
    if (grid.cellCountX !== grid.width || grid.cellCountY !== grid.height) errors.push('cell_centered_cellCount_must_equal_width_height');
  }
  if (grid.horizontalUnit !== 'm') errors.push('horizontalUnit_must_be_m');
  if (grid.verticalUnit !== 'm') errors.push('verticalUnit_must_be_m');
  if (typeof grid.horizontalCrs !== 'string' || !grid.horizontalCrs.trim()) errors.push('horizontalCrs_missing');
  if (typeof grid.verticalDatum !== 'string' || !grid.verticalDatum.trim()) errors.push('verticalDatum_missing');
  if (!Object.prototype.hasOwnProperty.call(grid, 'nodata') || grid.nodata !== null) errors.push('nodata_must_be_null_sentinel');
  if (!ALLOWED_BOUNDARY_POLICIES.includes(grid.boundaryPolicy)) errors.push('boundaryPolicy_invalid');
  if (isFiniteNumber(grid.dx_m) && isFiniteNumber(grid.dy_m) && isFiniteNumber(grid.cellArea_m2)) {
    const expected = grid.dx_m * grid.dy_m;
    const tol = Math.max(1e-9, Math.abs(expected) * 1e-12);
    if (Math.abs(grid.cellArea_m2 - expected) > tol) errors.push('cellArea_m2_must_equal_dx_times_dy');
  } else errors.push('cellArea_m2_missing');
  if (!Array.isArray(grid.elevation)) errors.push('elevation_missing');
  else {
    if (Number.isInteger(W) && Number.isInteger(H) && grid.elevation.length !== W * H) errors.push('elevation_length_mismatch');
    for (let k = 0; k < grid.elevation.length; k++) {
      const v = grid.elevation[k];
      if (v === null) continue;
      if (!isFiniteNumber(v)) { errors.push('elevation_non_finite_at:' + k); break; }
    }
  }
  if (!grid.source || typeof grid.source !== 'object') errors.push('source_missing');
  else {
    if (!grid.source.kind || !grid.source.name || !grid.source.license) errors.push('source_metadata_incomplete');
  }
  if (typeof grid.accuracyScope !== 'string' || !grid.accuracyScope.trim()) errors.push('accuracyScope_missing');
  if (!grid.dataHash || grid.dataHash.algorithm !== 'sha256' || typeof grid.dataHash.value !== 'string') errors.push('dataHash_missing');
  else if (Array.isArray(grid.elevation)) {
    const calc = hashElevationArray(grid.elevation);
    if (calc !== grid.dataHash.value) errors.push('dataHash_mismatch');
  }
  if (!ALLOWED_TRUTHFULNESS.includes(grid.truthfulness_level)) errors.push('truthfulness_level_invalid');
  if (typeof grid.processScope !== 'string' || !grid.processScope.trim()) errors.push('processScope_missing');
  if (opts.expectedDx != null && grid.dx_m !== opts.expectedDx) errors.push('dx_m_unexpected');
  if (opts.expectedDy != null && grid.dy_m !== opts.expectedDy) errors.push('dy_m_unexpected');
  return { ok: errors.length === 0, errors };
}

export function assertValidGrid(grid, opts = {}) {
  const v = validateGridContract(grid, opts);
  if (!v.ok) throw new Error('Invalid terrain grid: ' + v.errors.join(', '));
  return grid;
}

export function createGrid(opts) {
  const {
    id, name, width, height, elevation, dx_m, dy_m,
    xOrigin_m = 0, yOrigin_m = 0,
    horizontalCrs = 'local_cartesian_meters', verticalDatum = 'local_reference_zero',
    source = { kind: 'synthetic', name: 'Stage29 synthetic teaching grid', license: 'CC0-1.0 generated in repository' },
    accuracyScope = 'synthetic/teaching geometry only; not survey or engineering data',
    boundaryPolicy = 'open_edge',
    samplingLayout = 'cell_centered',
    truthfulness_level = STAGE29_TRUTHFULNESS,
    processScope = 'DEM conditioning, geometric flow routing and volume ledger only; not erosion or hydrological prediction',
    provenance = null
  } = opts || {};
  if (!Array.isArray(elevation)) throw new Error('createGrid: elevation array required');
  const grid = {
    schema: GRID_SCHEMA,
    id: id || 'grid-' + (width || 'x') + 'x' + (height || 'x'),
    name: name || id || 'unnamed terrain grid',
    width, height,
    rowOrder: 'south_to_north',
    elevation: elevation.slice(),
    dx_m, dy_m,
    cellArea_m2: dx_m * dy_m,
    samplingLayout,
    cellCountX: samplingLayout === 'grid_nodes' ? width - 1 : width,
    cellCountY: samplingLayout === 'grid_nodes' ? height - 1 : height,
    xOrigin_m, yOrigin_m,
    horizontalCrs, horizontalUnit: 'm',
    verticalUnit: 'm', verticalDatum,
    nodata: null,
    boundaryPolicy,
    source, accuracyScope,
    dataHash: { algorithm: 'sha256', scope: 'JSON.stringify(elevation)', value: hashElevationArray(elevation) },
    truthfulness_level,
    processScope
  };
  if (provenance) grid.provenance = provenance;
  return assertValidGrid(grid);
}

/** 解析 ESRI ASCII Grid；返回 north_to_south 的原始值（NoData 转为 null）。 */
export function parseEsriAsciiGrid(text) {
  if (typeof text !== 'string' || text.length < 20) throw new Error('parseEsriAsciiGrid: text required');
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const header = {};
  let rowStart = -1;
  for (let k = 0; k < Math.min(lines.length, 12); k++) {
    const m = lines[k].match(/^(ncols|nrows|xllcorner|yllcorner|xllcenter|yllcenter|cellsize|NODATA_value)\s+(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*$/i);
    if (m) header[m[1].toLowerCase()] = Number(m[2]);
    else { rowStart = k; break; }
  }
  if (rowStart < 0) rowStart = 6;
  const width = header.ncols, height = header.nrows;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) throw new Error('parseEsriAsciiGrid: invalid dimensions');
  if (!isFiniteNumber(header.cellsize) || !(header.cellsize > 0)) throw new Error('parseEsriAsciiGrid: invalid cellsize');
  const xll = header.xllcorner != null ? header.xllcorner : header.xllcenter - header.cellsize / 2;
  const yll = header.yllcorner != null ? header.yllcorner : header.yllcenter - header.cellsize / 2;
  const nodata = header.nodata_value != null ? header.nodata_value : -9999;
  const raw = [];
  for (let k = rowStart; k < lines.length; k++) for (const tok of lines[k].split(/\s+/)) raw.push(Number(tok));
  if (raw.length !== width * height) throw new Error('parseEsriAsciiGrid: data length mismatch ' + raw.length + ' != ' + width * height);
  const values_north_to_south = raw.map(v => (v === nodata || !Number.isFinite(v)) ? null : v);
  return { width, height, xll, yll, cellsize: header.cellsize, nodata, values_north_to_south };
}

/** 将 north_to_south 行翻转为契约要求的 south_to_north，不改变单元几何。 */
export function esriAsciiToGrid(text, opts = {}) {
  const p = parseEsriAsciiGrid(text);
  const elevation = [];
  for (let j = 0; j < p.height; j++) {
    const srcRow = p.height - 1 - j;
    for (let i = 0; i < p.width; i++) elevation.push(p.values_north_to_south[srcRow * p.width + i]);
  }
  return createGrid({
    id: opts.id || 'ascii-grid',
    name: opts.name || opts.id || 'ESRI ASCII grid',
    width: p.width, height: p.height, elevation,
    dx_m: opts.dx_m != null ? opts.dx_m : p.cellsize,
    dy_m: opts.dy_m != null ? opts.dy_m : p.cellsize,
    xOrigin_m: opts.xOrigin_m != null ? opts.xOrigin_m : p.xll,
    yOrigin_m: opts.yOrigin_m != null ? opts.yOrigin_m : p.yll,
    horizontalCrs: opts.horizontalCrs || 'local_cartesian_meters',
    verticalDatum: opts.verticalDatum || 'local_reference_zero',
    source: opts.source || { kind: 'file', name: opts.name || 'ESRI ASCII grid', license: 'unspecified in fixture' },
    accuracyScope: opts.accuracyScope || 'test fixture only; not survey data',
    truthfulness_level: opts.truthfulness_level || STAGE29_TRUTHFULNESS,
    processScope: opts.processScope || 'DEM conditioning, geometric flow routing and volume ledger only; not erosion or hydrological prediction'
  });
}

export function cellAreaM2(grid) {
  if (!grid || !isFiniteNumber(grid.dx_m) || !isFiniteNumber(grid.dy_m)) throw new Error('cellAreaM2: grid dx_m/dy_m required');
  return grid.dx_m * grid.dy_m;
}

/**
 * TASK-06: 统一采样面积权重接口。
 *
 * cell_centered : 每个有效样本代表一个完整单元，weight = dx*dy。
 * grid_nodes    : 节点控制面积（node-control area，二维矩形网格的 Voronoi/分区面积）
 *                 - 四角节点          : dx*dy/4
 *                 - 边缘非角节点      : dx*dy/2
 *                 - 内部节点          : dx*dy
 *                 无 NoData 时总权重 = (W-1)*(H-1)*dx*dy = 物理网格足迹。
 * NoData（null/undefined/NaN）权重恒为 0，永不参与有效面积累加。
 *
 * 注意：cellArea_m2=dx*dy 仍保留为“单个完整网格单元面积”字段，
 * 但不得再把它直接当作 grid_nodes 每个节点的实际贡献面积。
 */
export const SAMPLE_AREA_BASIS = Object.freeze({
  cell_centered: 'full_cell_dx_times_dy',
  grid_nodes: 'node_control_area_corner_quarter_edge_half_interior_full'
});

function elevationIsValidForArea(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

export function getSampleAreaWeights(grid) {
  if (!grid || typeof grid !== 'object') throw new Error('getSampleAreaWeights: grid required');
  const W = grid.width, H = grid.height;
  if (!Number.isInteger(W) || W < 2 || !Number.isInteger(H) || H < 2) throw new Error('getSampleAreaWeights: invalid width/height');
  if (!isFiniteNumber(grid.dx_m) || !(grid.dx_m > 0) || !isFiniteNumber(grid.dy_m) || !(grid.dy_m > 0)) throw new Error('getSampleAreaWeights: dx_m/dy_m must be positive finite');
  if (!Array.isArray(grid.elevation) || grid.elevation.length !== W * H) throw new Error('getSampleAreaWeights: elevation length mismatch');
  if (!['cell_centered', 'grid_nodes'].includes(grid.samplingLayout)) throw new Error('getSampleAreaWeights: samplingLayout invalid');
  const A = grid.dx_m * grid.dy_m;
  const weights = new Array(W * H).fill(0);
  if (grid.samplingLayout === 'cell_centered') {
    for (let k = 0; k < weights.length; k++) if (elevationIsValidForArea(grid.elevation[k])) weights[k] = A;
    return weights;
  }
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (!elevationIsValidForArea(grid.elevation[k])) continue;
      const atXEdge = (i === 0 || i === W - 1);
      const atYEdge = (j === 0 || j === H - 1);
      if (atXEdge && atYEdge) weights[k] = A / 4;
      else if (atXEdge || atYEdge) weights[k] = A / 2;
      else weights[k] = A;
    }
  }
  return weights;
}

/** 节点控制面积账本：明确区分样本数、有效控制面积、完整等权包络与物理足迹。 */
export function sampleAreaLedger(grid) {
  const weights = getSampleAreaWeights(grid);
  const W = grid.width, H = grid.height;
  const A = grid.dx_m * grid.dy_m;
  let valid = 0, nodata = 0, controlArea = 0;
  for (const w of weights) {
    if (w > 0) { valid++; controlArea += w; }
    else nodata++;
  }
  const cellCountX = grid.samplingLayout === 'grid_nodes' ? W - 1 : W;
  const cellCountY = grid.samplingLayout === 'grid_nodes' ? H - 1 : H;
  const footprint = cellCountX * cellCountY * A;
  const fullGridEqualWeightArea = W * H * A;
  const tol = Math.max(1e-9, Math.abs(footprint) * 1e-12);
  return {
    samplingLayout: grid.samplingLayout,
    areaBasis: SAMPLE_AREA_BASIS[grid.samplingLayout],
    cellArea_m2: A,
    sampleCount: W * H,
    validSampleCount: valid,
    nodataSampleCount: nodata,
    cellCountX, cellCountY,
    sampleControlArea_m2: controlArea,
    fullGridEqualWeightArea_m2: fullGridEqualWeightArea,
    physicalFootprintArea_m2: footprint,
    tolerance_m2: tol,
    fullGridWeightsEqualFootprint: nodata === 0 && Math.abs(controlArea - footprint) <= tol,
    controlAreaIsNotFullGridWhenNodata: nodata > 0 && controlArea < footprint,
    weights,
    note: nodata > 0
      ? '含 NoData：有效节点控制面积小于完整物理网格足迹；缺失节点的控制面积不被任何有效节点重复计入，不得冒充完整物理面积。'
      : '无 NoData：有效节点控制面积等于物理网格足迹；完整等权采样包络不得冒充物理面积。'
  };
}

/** TASK-02: 网格几何一致性断言，供 volumeLedger 及其他算法复用。 */
export const GRID_GEOMETRY_FIELDS = Object.freeze([
  'width', 'height', 'dx_m', 'dy_m', 'rowOrder', 'samplingLayout',
  'cellCountX', 'cellCountY', 'xOrigin_m', 'yOrigin_m',
  'horizontalCrs', 'horizontalUnit', 'verticalUnit', 'verticalDatum', 'boundaryPolicy'
]);

export function assertSameGridGeometry(a, b, opts = {}) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    throw new Error('assertSameGridGeometry: two grid objects required');
  }
  const fields = Array.isArray(opts.fields) ? opts.fields : GRID_GEOMETRY_FIELDS;
  const mismatches = [];
  for (const key of fields) {
    const va = a[key], vb = b[key];
    if (va !== vb) mismatches.push({ field: key, a: va === undefined ? null : va, b: vb === undefined ? null : vb });
  }
  if (mismatches.length) {
    const detail = mismatches.map(m => `${m.field} (${JSON.stringify(m.a)} != ${JSON.stringify(m.b)})`).join('; ');
    throw new Error('assertSameGridGeometry: grid geometry mismatch on ' + detail);
  }
  return { ok: true, checkedFields: fields.slice(), mismatchCount: 0 };
}

export function gridBounds(grid) {
  const cellCountX = grid.cellCountX != null ? grid.cellCountX : (grid.samplingLayout === 'grid_nodes' ? grid.width - 1 : grid.width);
  const cellCountY = grid.cellCountY != null ? grid.cellCountY : (grid.samplingLayout === 'grid_nodes' ? grid.height - 1 : grid.height);
  const isNodes = grid.samplingLayout === 'grid_nodes';
  const xMin = isNodes ? grid.xOrigin_m : grid.xOrigin_m - grid.dx_m / 2;
  const xMax = isNodes ? grid.xOrigin_m + (grid.width - 1) * grid.dx_m : grid.xOrigin_m + (grid.width - 0.5) * grid.dx_m;
  const yMin = isNodes ? grid.yOrigin_m : grid.yOrigin_m - grid.dy_m / 2;
  const yMax = isNodes ? grid.yOrigin_m + (grid.height - 1) * grid.dy_m : grid.yOrigin_m + (grid.height - 0.5) * grid.dy_m;
  return {
    xMin_m: xMin,
    xMax_m: xMax,
    yMin_m: yMin,
    yMax_m: yMax,
    extentX_m: (grid.width - 1) * grid.dx_m,
    extentY_m: (grid.height - 1) * grid.dy_m,
    footprintX_m: isNodes ? (grid.width - 1) * grid.dx_m : grid.width * grid.dx_m,
    footprintY_m: isNodes ? (grid.height - 1) * grid.dy_m : grid.height * grid.dy_m,
    samplingLayout: grid.samplingLayout,
    cellCountX, cellCountY,
    planarArea_m2: cellCountX * cellCountY * grid.dx_m * grid.dy_m,
    sampleControlArea_m2: cellCountX * cellCountY * grid.dx_m * grid.dy_m,
    cellAccountingEnvelopeArea_m2: grid.width * grid.height * grid.dx_m * grid.dy_m,
    note: grid.samplingLayout === 'grid_nodes'
      ? '节点网格：物理网格足迹=(W-1)*(H-1) 单元；D8/填洼逐样本节点计算时计费包络为 W*H 个样本单元，两者必须分开报告。'
      : '单元中心栅格：物理足迹与样本单元数均为 W*H。'
  };
}

/**
 * 只读接入 Stage 27 真实 DEM（Mount Rainier 17×17）。
 * 独立读取 Stage 27 JSON 并复核其 elevations SHA-256；不导入或修改 Stage 27 任何文件。
 * dx/dy 使用与 Stage 27 DEM-XY-01 相同的局部等距圆柱近似公式，仅适用于该小窗口。
 */
export function loadStage27RealDem(stage27Dir) {
  const datasetPath = path.join(stage27Dir, 'data', 'real_dem_mount_rainier.json');
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  if (dataset.schema !== 'terrain-dem-dataset-v1') throw new Error('Stage27 dataset schema unexpected');
  const calculatedChecksum = sha256Text(JSON.stringify(dataset.elevations));
  if (calculatedChecksum !== dataset.checksum) throw new Error('Stage27 dataset elevation checksum mismatch');
  const r = dataset.region;
  const latC = (r.lat_min + r.lat_max) / 2;
  const dx = round6(r.spacing_lon_deg * 111320 * Math.cos(latC * Math.PI / 180));
  const dy = round6(r.spacing_lat_deg * 110540);
  if (dx !== 190.332348 || dy !== 276.35) throw new Error(`Stage27 DEM-XY-01 spacing drift: dx=${dx}, dy=${dy}`);
  if (dataset.row_order !== 'south_to_north') throw new Error('Stage27 row_order expected south_to_north');
  const grid = createGrid({
    id: 'stage27-mount-rainier-17x17',
    name: dataset.name + '（Stage 29 只读契约接入）',
    width: r.nx, height: r.ny, elevation: dataset.elevations,
    dx_m: dx, dy_m: dy,
    samplingLayout: 'grid_nodes',
    xOrigin_m: 0, yOrigin_m: 0,
    horizontalCrs: 'local equirectangular meters from EPSG:4326 near 46.85N (Stage27 DEM-XY-01 teaching approximation; not full GIS projection)',
    verticalDatum: dataset.source.vertical_datum || 'EGM2008',
    source: {
      kind: 'real_dem_sampled_dsm',
      name: dataset.name,
      provider: dataset.source.provider,
      providerUrl: dataset.source.provider_url,
      underlyingDem: dataset.source.underlying_dem,
      officialDatasetUrl: dataset.source.official_dataset_url,
      license: dataset.source.license,
      resolutionArcsec: dataset.source.resolution_arcsec,
      approxResolutionM: dataset.source.approx_resolution_m,
      datasetTruthfulnessLevel: dataset.truthfulness_level,
      sourceChecksum: dataset.checksum,
      sourceFile: 'experiments/TerrainFoundation02/data/real_dem_mount_rainier.json',
      stage27DatasetPath: 'experiments/TerrainFoundation02/data/real_dem_mount_rainier.json'
    },
    accuracyScope: 'Stage27 Copernicus GLO-90 API point sample (DSM, not bare-earth DTM); local teaching window only; not survey/engineering accuracy; no independent elevation validation',
    processScope: 'read-only Stage29 DEM conditioning, geometric routing and volume ledger; no erosion/hydrological prediction',
    truthfulness_level: STAGE29_TRUTHFULNESS,
    provenance: {
      stage27TruthfulnessLevel: dataset.truthfulness_level,
      stage27ValidationScope: dataset.validation_scope,
      sourceChecksum: dataset.checksum,
      sourceElevationHash: calculatedChecksum,
      stage27MeshFootprint_m2: (r.nx - 1) * (r.ny - 1) * dx * dy,
      stage27RasterNodeCount: r.nx * r.ny,
      adapter: 'Stage29 grid_contract.loadStage27RealDem (read-only; 17x17 source points interpreted as grid_nodes, 16x16 mesh cells)'
    }
  });
  return { grid, dataset, sourceChecksum: dataset.checksum };
}