// Stage31 grid helpers. Reuses Stage29 contract as read-only dependency.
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

export function sampleXY(grid, k) {
  const i = k % grid.width;
  const j = Math.floor(k / grid.width);
  return {
    i,
    j,
    x_m: grid.xOrigin_m + i * grid.dx_m,
    y_m: grid.yOrigin_m + j * grid.dy_m
  };
}

export function neighborIndices(grid, k, opts = {}) {
  const { diagonal = false } = opts;
  const { i, j } = sampleXY(grid, k);
  const offsets = [
    [-1, 0], [1, 0], [0, -1], [0, 1]
  ];
  if (diagonal) offsets.push([-1, -1], [1, -1], [-1, 1], [1, 1]);
  const out = [];
  for (const [di, dj] of offsets) {
    const ni = i + di;
    const nj = j + dj;
    if (ni < 0 || ni >= grid.width || nj < 0 || nj >= grid.height) continue;
    const nk = nj * grid.width + ni;
    const d = Math.hypot(di * grid.dx_m, dj * grid.dy_m);
    out.push({ index: nk, distance_m: d, di, dj });
  }
  return out.sort((a, b) => a.index - b.index);
}

export function isBoundary(grid, k) {
  const { i, j } = sampleXY(grid, k);
  return i === 0 || i === grid.width - 1 || j === 0 || j === grid.height - 1;
}

export function elevationVolume(grid, elevation = grid.elevation) {
  const w = getSampleAreaWeights(grid);
  let sum = 0;
  for (let k = 0; k < elevation.length; k++) {
    if (elevation[k] === null || !Number.isFinite(elevation[k])) continue;
    sum += w[k] * elevation[k];
  }
  return sum;
}

export function slopeMagnitude(grid, elevation, k) {
  if (elevation[k] === null) return null;
  const { i, j } = sampleXY(grid, k);
  const at = (ii, jj) => {
    if (ii < 0 || ii >= grid.width || jj < 0 || jj >= grid.height) return null;
    const v = elevation[jj * grid.width + ii];
    return v === null || !Number.isFinite(v) ? null : v;
  };
  const zxMinus = at(i - 1, j);
  const zxPlus = at(i + 1, j);
  const zyMinus = at(i, j - 1);
  const zyPlus = at(i, j + 1);
  let gx = null;
  let gy = null;
  if (zxMinus !== null && zxPlus !== null) gx = (zxPlus - zxMinus) / (2 * grid.dx_m);
  else if (zxPlus !== null) gx = (zxPlus - elevation[k]) / grid.dx_m;
  else if (zxMinus !== null) gx = (elevation[k] - zxMinus) / grid.dx_m;
  if (zyMinus !== null && zyPlus !== null) gy = (zyPlus - zyMinus) / (2 * grid.dy_m);
  else if (zyPlus !== null) gy = (zyPlus - elevation[k]) / grid.dy_m;
  else if (zyMinus !== null) gy = (elevation[k] - zyMinus) / grid.dy_m;
  if (gx === null && gy === null) return 0;
  return Math.hypot(gx || 0, gy || 0);
}

export function deriveGrid(base, elevation, tag, extra = {}) {
  return createGrid({
    ...base,
    id: base.id + '::' + tag,
    name: base.name + ' (' + tag + ')',
    elevation: elevation.slice(),
    processScope: 'Stage31 derived field; kinematic/empirical approximation only; not physics validation',
    truthfulness_level: 'P2_EMPIRICAL_PROCESS',
    provenance: {
      ...(base.provenance || {}),
      derivedBy: 'Stage31/' + tag,
      parentDataHash: base.dataHash.value,
      parentId: base.id,
      ...extra
    }
  });
}
