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

/**
 * Stage31 边界/控制面几何适配层（REVIEW-FIX-02）。
 * 只读复用 Stage29 samplingLayout；不修改 Stage29 已归档文件。
 *
 * 控制域跨度：
 *  - cell_centered：每个样本代表完整单元，xSpan=dx、ySpan=dy。
 *  - grid_nodes   ：节点控制面积 corner=dx*dy/4、edge=dx*dy/2、interior=dx*dy；
 *                   对应 x/y 控制跨度在边界节点为 dx/2、dy/2，内部为 dx、dy。
 * 外露边界面：左右法向距离 dx/2、上下法向距离 dy/2；面长取控制域切向跨度。
 * 角点有 west/east 之一与 south/north 之一两个独立面，分别计通量，不重复扣减来源物质。
 */
export function controlSpans(grid, k) {
  if (!['cell_centered', 'grid_nodes'].includes(grid.samplingLayout)) {
    throw new RangeError('samplingLayout must be cell_centered|grid_nodes');
  }
  const { i, j } = sampleXY(grid, k);
  const isNode = grid.samplingLayout === 'grid_nodes';
  return {
    xSpan_m: isNode && (i === 0 || i === grid.width - 1) ? grid.dx_m / 2 : grid.dx_m,
    ySpan_m: isNode && (j === 0 || j === grid.height - 1) ? grid.dy_m / 2 : grid.dy_m,
    controlArea_m2: isNode
      ? ((i === 0 || i === grid.width - 1) ? grid.dx_m / 2 : grid.dx_m)
        * ((j === 0 || j === grid.height - 1) ? grid.dy_m / 2 : grid.dy_m)
      : grid.dx_m * grid.dy_m
  };
}

/** 外露开放边界面列表（内部样本返回空数组）。 */
export function openBoundaryFaces(grid, k) {
  if (!isBoundary(grid, k)) return [];
  const { i, j } = sampleXY(grid, k);
  const { xSpan_m, ySpan_m } = controlSpans(grid, k);
  const faces = [];
  if (i === 0) faces.push({ direction: 'west', normalDistance_m: grid.dx_m / 2, faceLength_m: ySpan_m, outward: [-1, 0] });
  if (i === grid.width - 1) faces.push({ direction: 'east', normalDistance_m: grid.dx_m / 2, faceLength_m: ySpan_m, outward: [1, 0] });
  if (j === 0) faces.push({ direction: 'south', normalDistance_m: grid.dy_m / 2, faceLength_m: xSpan_m, outward: [0, -1] });
  if (j === grid.height - 1) faces.push({ direction: 'north', normalDistance_m: grid.dy_m / 2, faceLength_m: xSpan_m, outward: [0, 1] });
  return faces;
}

/**
 * 两个正交相邻样本之间的共享控制面长度。
 * 不用“相邻控制面积平均 / 距离”反推面长，直接由几何跨度取交集。
 * 对角邻居无单一共享面，返回 0（扩散只在四邻域使用；松弛对角走面积配方）。
 */
export function sharedFaceLength(grid, a, b, nb) {
  const sa = controlSpans(grid, a);
  const sb = controlSpans(grid, b);
  if (nb.di !== 0 && nb.dj === 0) return Math.min(sa.ySpan_m, sb.ySpan_m);
  if (nb.dj !== 0 && nb.di === 0) return Math.min(sa.xSpan_m, sb.xSpan_m);
  return 0;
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
