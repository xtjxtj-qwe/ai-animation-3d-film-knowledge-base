// ERO-03-02: linear / nonlinear hillslope diffusion on non-uniform grids.
// Empirical/semi-empirical P2 model. Not a landslide/debris-flow solver.
import { assertValidGrid, getSampleAreaWeights, neighborIndices, isBoundary, elevationVolume } from './grid31.js';

const DEFAULTS = Object.freeze({
  model: 'linear',
  D_m2_s: 1,
  dt_s: 1,
  steps: 1,
  Sc: 1,
  clampRatio: 0.9,
  boundary: 'closed',
  boundaryReferenceElevation_m: 0
});

export function stableTimeStep(grid, D) {
  const spacing = Math.min(grid.dx_m, grid.dy_m);
  return 0.25 * spacing * spacing / D;
}

function faceLength(areas, d) {
  return (areas[0] + areas[1]) / (2 * d);
}

function fluxBetween(z, i, j, d, L, params) {
  const grad = (z[i] - z[j]) / d; // positive: i higher than j
  if (params.model === 'linear') return params.D_m2_s * grad * L;
  const r = Math.min(params.clampRatio, Math.abs(grad) / params.Sc);
  const factor = 1 / (1 - r * r);
  return params.D_m2_s * grad * factor * L;
}

export function diffuseSlope(grid, options = {}) {
  assertValidGrid(grid);
  const params = { ...DEFAULTS, ...options };
  if (!['linear', 'nonlinear'].includes(params.model)) throw new RangeError('model must be linear|nonlinear');
  if (!(params.D_m2_s > 0)) throw new RangeError('D_m2_s must be positive');
  if (!(params.dt_s > 0)) throw new RangeError('dt_s must be positive');
  if (!(params.clampRatio > 0 && params.clampRatio < 1)) throw new RangeError('clampRatio must be in (0,1)');
  if (!Number.isInteger(params.steps) || params.steps < 1) throw new RangeError('steps must be positive integer');
  if (params.model === 'nonlinear' && !(params.Sc > 0)) throw new RangeError('Sc must be positive');

  const dtMax = stableTimeStep(grid, params.D_m2_s);
  if (params.dt_s > dtMax) {
    throw new RangeError(`dt_s ${params.dt_s} exceeds linear stability bound ${dtMax}`);
  }

  const areas = getSampleAreaWeights(grid);
  const z = grid.elevation.slice();
  const initialVolume = elevationVolume(grid, z);
  let outflow = 0;
  let clampedPairs = 0;
  let totalFluxVolume = 0;
  const half = Math.min(grid.dx_m, grid.dy_m) / 2;

  for (let step = 0; step < params.steps; step++) {
    const dz = new Array(z.length).fill(0);
    for (let i = 0; i < z.length; i++) {
      if (z[i] === null) continue;
      for (const nb of neighborIndices(grid, i)) {
        const j = nb.index;
        if (z[j] === null || j < i) continue;
        const L = faceLength([areas[i], areas[j]], nb.distance_m);
        const q = fluxBetween(z, i, j, nb.distance_m, L, params);
        const vol = params.dt_s * q;
        dz[i] -= vol / areas[i];
        dz[j] += vol / areas[j];
        totalFluxVolume += Math.abs(vol);
        if (params.model === 'nonlinear' && Math.abs((z[i] - z[j]) / nb.distance_m) >= params.Sc) clampedPairs++;
      }
      if (params.boundary === 'open' && isBoundary(grid, i)) {
        const grad = (z[i] - params.boundaryReferenceElevation_m) / half;
        const r = params.model === 'nonlinear'
          ? Math.min(params.clampRatio, Math.abs(grad) / params.Sc)
          : 0;
        const factor = params.model === 'nonlinear' ? 1 / (1 - r * r) : 1;
        const vol = params.dt_s * params.D_m2_s * grad * factor * areas[i];
        dz[i] -= vol / areas[i];
        outflow += vol;
      }
    }
    for (let k = 0; k < z.length; k++) if (z[k] !== null) z[k] += dz[k];
  }

  const finalVolume = elevationVolume(grid, z);
  return {
    elevation: z,
    ledger: {
      initialElevationVolume_m3: initialVolume,
      finalElevationVolume_m3: finalVolume,
      outflowVolume_m3: outflow,
      conservationError_m3: initialVolume - (finalVolume + outflow),
      absoluteFluxVolume_m3: totalFluxVolume,
      clampedPairs,
      steps: params.steps,
      dt_s: params.dt_s,
      dtMax_s: dtMax
    },
    params,
    truthfulness: params.model === 'linear' ? 'P2_EMPIRICAL_PROCESS' : 'P2_SEMI_EMPIRICAL'
  };
}
