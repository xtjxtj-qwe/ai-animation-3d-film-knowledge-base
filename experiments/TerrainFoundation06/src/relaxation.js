// ERO-03-01: repose-angle relaxation on non-uniform grids.
// Kinematic/empirical P1-P2 approximation. NOT thermal erosion / NOT a landslide solver.
import { assertValidGrid, getSampleAreaWeights, neighborIndices, elevationVolume, openBoundaryFaces } from './grid31.js';

const DEFAULTS = Object.freeze({
  reposeAngleDeg: 34,
  alpha: 0.5,
  maxIterations: 200,
  tolerance_m: 1e-6,
  boundary: 'closed',
  updateMode: 'synchronous',
  diagonal: false,
  boundaryReferenceElevation_m: 0,
  floorElevation_m: null
});

// Default floor is the local datum 0 m: transferable material is elevation above this floor.
// Override with floorElevation_m (array or scalar) for other material bases.
function floorAt(floor, k, fallback = 0) {
  if (floor === null || floor === undefined) return fallback;
  if (Array.isArray(floor)) {
    const v = floor[k];
    return v === null || v === undefined || !Number.isFinite(v) ? fallback : v;
  }
  return Number.isFinite(floor) ? floor : fallback;
}

function exceedance(grid, z, i, j, d, tanTheta) {
  if (z[i] === null || z[j] === null) return 0;
  return Math.max(0, (z[i] - z[j]) - d * tanTheta);
}

function boundaryExceedance(z, i, face, ref, tanTheta) {
  // 法向距离按面几何：左右 dx/2、上下 dy/2（不再用 min(dx,dy)/2 一刀切）。
  return Math.max(0, (z[i] - ref) - face.normalDistance_m * tanTheta);
}

function openBoundaryProposals(grid, z, areas, i, params, tanTheta) {
  const faces = openBoundaryFaces(grid, i);
  if (faces.length === 0) return [];
  const totalLen = faces.reduce((s, f) => s + f.faceLength_m, 0);
  return faces.flatMap((face) => {
    const E = boundaryExceedance(z, i, face, params.boundaryReferenceElevation_m, tanTheta);
    if (!(E > 0)) return [];
    // 角点有两个独立外露面：按各自面长占比分摊控制面积，避免同一来源被整额重复扣减。
    const share = totalLen > 0 ? face.faceLength_m / totalLen : 1 / faces.length;
    return [{
      from: i,
      to: -1,
      volume_m3: params.alpha * areas[i] * E * share,
      kind: 'outflow',
      direction: face.direction,
      faceLength_m: face.faceLength_m,
      normalDistance_m: face.normalDistance_m
    }];
  });
}

function proposalsFrom(grid, z, areas, params, tanTheta) {
  const proposals = [];
  const n = z.length;
  for (let i = 0; i < n; i++) {
    if (z[i] === null) continue;
    for (const nb of neighborIndices(grid, i, { diagonal: params.diagonal })) {
      const j = nb.index;
      const E = exceedance(grid, z, i, j, nb.distance_m, tanTheta);
      if (E > 0 && areas[j] > 0) {
        proposals.push({
          from: i,
          to: j,
          volume_m3: params.alpha * areas[i] * areas[j] / (areas[i] + areas[j]) * E,
          kind: 'internal'
        });
      }
    }
    if (params.boundary === 'open') {
      proposals.push(...openBoundaryProposals(grid, z, areas, i, params, tanTheta));
    }
  }
  return proposals;
}

function capBySource(proposals, z, areas, floor) {
  const wanted = new Map();
  for (const p of proposals) wanted.set(p.from, (wanted.get(p.from) || 0) + p.volume_m3);
  const scale = new Map();
  for (const [from, vol] of wanted) {
    const available = Math.max(0, (z[from] - floorAt(floor, from)) * areas[from]);
    scale.set(from, vol <= 0 ? 0 : Math.min(1, available / vol));
  }
  for (const p of proposals) p.volume_m3 *= scale.get(p.from) ?? 0;
  return proposals.filter((p) => p.volume_m3 > 0);
}

function maxExceedance(grid, z, tanTheta, params) {
  let maxE = 0;
  for (let i = 0; i < z.length; i++) {
    if (z[i] === null) continue;
    for (const nb of neighborIndices(grid, i, { diagonal: params.diagonal })) {
      const E = exceedance(grid, z, i, nb.index, nb.distance_m, tanTheta);
      if (E > maxE) maxE = E;
    }
    if (params.boundary === 'open') {
      for (const face of openBoundaryFaces(grid, i)) {
        const Eout = boundaryExceedance(z, i, face, params.boundaryReferenceElevation_m, tanTheta);
        if (Eout > maxE) maxE = Eout;
      }
    }
  }
  return maxE;
}

export function relaxRepose(grid, options = {}) {
  assertValidGrid(grid);
  const params = { ...DEFAULTS, ...options };
  if (!(params.alpha > 0 && params.alpha <= 1)) throw new RangeError('alpha must be in (0,1]');
  if (!(params.maxIterations >= 1 && Number.isInteger(params.maxIterations))) throw new RangeError('maxIterations must be positive integer');
  if (!['closed', 'open'].includes(params.boundary)) throw new RangeError('boundary must be closed|open');
  if (!['synchronous', 'sequential'].includes(params.updateMode)) throw new RangeError('updateMode must be synchronous|sequential');

  const areas = getSampleAreaWeights(grid);
  const tanTheta = Math.tan(params.reposeAngleDeg * Math.PI / 180);
  const z = grid.elevation.slice();
  const initialVolume = elevationVolume(grid, z);
  let outflow = 0;
  const outflowByDirection = { west: 0, east: 0, south: 0, north: 0 };
  let transferred = 0;
  let iterations = 0;
  let maxE = maxExceedance(grid, z, tanTheta, params);
  const history = [{ iteration: 0, maxExceedance_m: maxE }];

  while (maxE > params.tolerance_m && iterations < params.maxIterations) {
    iterations++;
    const proposals = capBySource(
      proposalsFrom(grid, z, areas, params, tanTheta),
      z,
      areas,
      params.floorElevation_m
    );

    if (params.updateMode === 'synchronous') {
      const dz = new Array(z.length).fill(0);
      for (const p of proposals) {
        dz[p.from] -= p.volume_m3 / areas[p.from];
        if (p.to >= 0) dz[p.to] += p.volume_m3 / areas[p.to];
        else {
          outflow += p.volume_m3;
          if (p.direction) outflowByDirection[p.direction] += p.volume_m3;
        }
        transferred += p.volume_m3;
      }
      for (let k = 0; k < z.length; k++) if (z[k] !== null) z[k] += dz[k];
    } else {
      proposals.sort((a, b) => a.from - b.from || a.to - b.to);
      for (const p of proposals) {
        if (p.to >= 0) {
          if (z[p.to] === null) continue;
          const E = Math.max(0, (z[p.from] - z[p.to]) - neighborDistance(grid, p.from, p.to, params.diagonal) * tanTheta);
          if (E <= 0) continue;
          const live = params.alpha * areas[p.from] * areas[p.to] / (areas[p.from] + areas[p.to]) * E;
          const available = Math.max(0, (z[p.from] - floorAt(params.floorElevation_m, p.from)) * areas[p.from]);
          const v = Math.min(live, available);
          z[p.from] -= v / areas[p.from];
          z[p.to] += v / areas[p.to];
          transferred += v;
        } else {
          // sequential 开放边界：每次转移都用当前 z 重算超限量与来源剩余可用体积，
          // 与内部转移受同一 (z-floor)*area 上限约束，避免顺序扣减后突破 floor 或超量流出。
          const faces = openBoundaryFaces(grid, p.from);
          const face = faces.find((f) => f.direction === p.direction);
          if (!face) continue;
          const E = boundaryExceedance(z, p.from, face, params.boundaryReferenceElevation_m, tanTheta);
          if (!(E > 0)) continue;
          const totalLen = faces.reduce((s, f) => s + f.faceLength_m, 0);
          const share = totalLen > 0 ? face.faceLength_m / totalLen : 1 / faces.length;
          const live = params.alpha * areas[p.from] * E * share;
          const available = Math.max(0, (z[p.from] - floorAt(params.floorElevation_m, p.from)) * areas[p.from]);
          const v = Math.min(live, available);
          if (!(v > 0)) continue;
          z[p.from] -= v / areas[p.from];
          outflow += v;
          if (p.direction) outflowByDirection[p.direction] += v;
          transferred += v;
        }
      }
    }

    maxE = maxExceedance(grid, z, tanTheta, params);
    history.push({ iteration: iterations, maxExceedance_m: maxE });
  }

  const finalVolume = elevationVolume(grid, z);
  const ledger = {
    initialElevationVolume_m3: initialVolume,
    finalElevationVolume_m3: finalVolume,
    outflowVolume_m3: outflow,
    outflowByDirection_m3: outflowByDirection,
    transferredVolume_m3: transferred,
    conservationError_m3: initialVolume - (finalVolume + outflow),
    iterations,
    converged: maxE <= params.tolerance_m,
    maxExceedance_m: maxE,
    history
  };
  return { elevation: z, ledger, params, truthfulness: 'P1_KINEMATIC_MASS_TRANSFER' };
}

function neighborDistance(grid, i, j, diagonal) {
  const dx = Math.abs((i % grid.width) - (j % grid.width)) * grid.dx_m;
  const dy = Math.abs(Math.floor(i / grid.width) - Math.floor(j / grid.width)) * grid.dy_m;
  return diagonal ? Math.hypot(dx, dy) : dx + dy;
}
