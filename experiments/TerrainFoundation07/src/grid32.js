// Stage32 grid adapter. Reuses Stage29 contract read-only; no Stage29 files are modified.
import {
  createGrid,
  assertValidGrid,
  validateGridContract,
  getSampleAreaWeights,
  sampleAreaLedger,
  hashElevationArray
} from '../../TerrainFoundation04/src/grid_contract.js';

export {
  createGrid,
  assertValidGrid,
  validateGridContract,
  getSampleAreaWeights,
  sampleAreaLedger,
  hashElevationArray
};

export const WIND_GRID_SCHEMA = 'terrain-erosion-grid-v1';

export function sampleIndex(grid, i, j) {
  return j * grid.width + i;
}

export function sampleXY32(grid, k) {
  const i = k % grid.width;
  const j = Math.floor(k / grid.width);
  return {
    i,
    j,
    x_m: grid.xOrigin_m + i * grid.dx_m,
    y_m: grid.yOrigin_m + j * grid.dy_m
  };
}

/**
 * 控制体积跨度，与 Stage29/Stage31 的节点控制面积定义一致：
 *  - cell_centered: 所有样本 x=dx, y=dy
 *  - grid_nodes: 左右边界节点 x=dx/2，其他 dx；上下边界节点 y=dy/2，其他 dy
 * 面长：x 法向面（东西面）长度为 ySpan；y 法向面（南北面）长度为 xSpan。
 */
export function controlSpans32(grid, k) {
  if (grid?.schema !== WIND_GRID_SCHEMA) throw new RangeError('grid schema must be terrain-erosion-grid-v1');
  if (!['cell_centered', 'grid_nodes'].includes(grid.samplingLayout)) {
    throw new RangeError('samplingLayout must be cell_centered|grid_nodes');
  }
  const { i, j } = sampleXY32(grid, k);
  const isNode = grid.samplingLayout === 'grid_nodes';
  const xSpan_m = isNode && (i === 0 || i === grid.width - 1) ? grid.dx_m / 2 : grid.dx_m;
  const ySpan_m = isNode && (j === 0 || j === grid.height - 1) ? grid.dy_m / 2 : grid.dy_m;
  return { xSpan_m, ySpan_m, controlArea_m2: xSpan_m * ySpan_m };
}

export function faceLengthX(grid, k) {
  // Length of an east/west face of the control volume of sample k.
  return controlSpans32(grid, k).ySpan_m;
}

export function faceLengthY(grid, k) {
  // Length of a north/south face of the control volume of sample k.
  return controlSpans32(grid, k).xSpan_m;
}

export function isNoData32(v) {
  return v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));
}

export function validateWindGrid(grid) {
  const result = validateGridContract(grid);
  if (!result.ok) throw new Error('invalid wind grid: ' + result.errors.join('; '));
  if (grid.width < 2 || grid.height < 2) throw new RangeError('wind grid requires width>=2 and height>=2');
  if (grid.boundaryPolicy !== 'open_edge') throw new RangeError('only open_edge boundaryPolicy is supported');
  return true;
}

export function validMask(grid, sandThickness_m) {
  validateWindGrid(grid);
  if (!Array.isArray(sandThickness_m) || sandThickness_m.length !== grid.elevation.length) {
    throw new RangeError('sandThickness_m length must equal grid width*height');
  }
  const n = grid.elevation.length;
  const mask = new Array(n).fill(false);
  for (let k = 0; k < n; k++) {
    const noElev = isNoData32(grid.elevation[k]);
    const noThick = sandThickness_m[k] === null || sandThickness_m[k] === undefined;
    if (noElev) {
      if (!noThick && !(Number.isFinite(sandThickness_m[k]) && sandThickness_m[k] === 0)) {
        throw new RangeError(`sandThickness_m[${k}] must be null where elevation is NoData`);
      }
      continue;
    }
    if (grid.elevation[k] === null || grid.elevation[k] === undefined) continue;
    if (noThick || !Number.isFinite(sandThickness_m[k])) throw new RangeError(`sandThickness_m[${k}] must be finite`);
    if (sandThickness_m[k] < 0) throw new RangeError(`sandThickness_m[${k}] must be non-negative`);
    mask[k] = true;
  }
  return mask;
}
