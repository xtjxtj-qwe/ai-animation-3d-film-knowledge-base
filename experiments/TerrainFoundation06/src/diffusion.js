// ERO-03-02: linear / nonlinear hillslope diffusion on non-uniform grids.
// Empirical/semi-empirical P2 model. Not a landslide/debris-flow solver.
import {
  assertValidGrid, getSampleAreaWeights, neighborIndices, elevationVolume,
  openBoundaryFaces, sharedFaceLength
} from './grid31.js';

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

/**
 * REVIEW-FIX-01 量纲约定：
 *   坡面输运 q [m^2/s] = D [m^2/s] × grad [-]  （单位宽度体积通量）
 *   跨面体积  V [m^3]  = q [m^2/s] × L_face [m] × dt [s]
 * 旧实现 `dt*D*grad*factor*areas[i]` 乘的是控制面积 [m^2]，结果量纲 m^4，错误。
 * 面长 L_face 一律取真实控制面几何（sharedFaceLength / openBoundaryFaces），
 * 禁止用控制面积或 min(dx,dy)/2 反推。
 */
function specificFlux(grad, params) {
  if (params.model === 'linear') return params.D_m2_s * grad;
  const r = Math.min(params.clampRatio, Math.abs(grad) / params.Sc);
  const factor = 1 / (1 - r * r);
  return params.D_m2_s * grad * factor;
}

function volumeAcrossFace(grad, faceLength_m, dt_s, params) {
  return specificFlux(grad, params) * faceLength_m * dt_s;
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
  let externalInput = 0;
  const outflowByDirection_m3 = { west: 0, east: 0, south: 0, north: 0 };
  const inputByDirection_m3 = { west: 0, east: 0, south: 0, north: 0 };
  let clampedPairs = 0;
  let totalFluxVolume = 0;
  const boundarySampleCount = params.boundary === 'open'
    ? z.reduce((s, v, k) => s + (v !== null && openBoundaryFaces(grid, k).length > 0 ? 1 : 0), 0)
    : 0;

  for (let step = 0; step < params.steps; step++) {
    const dz = new Array(z.length).fill(0);
    for (let i = 0; i < z.length; i++) {
      if (z[i] === null) continue;
      // 内部共享面：面长由控制域几何取交集，不用控制面积反推。
      for (const nb of neighborIndices(grid, i)) {
        const j = nb.index;
        if (z[j] === null || j < i) continue;
        const L = sharedFaceLength(grid, i, j, nb);
        if (!(L > 0)) continue;
        const grad = (z[i] - z[j]) / nb.distance_m;
        const vol = volumeAcrossFace(grad, L, params.dt_s, params);
        dz[i] -= vol / areas[i];
        dz[j] += vol / areas[j];
        totalFluxVolume += Math.abs(vol);
        if (params.model === 'nonlinear' && Math.abs(grad) >= params.Sc) clampedPairs++;
      }
      // 开放边界：逐面计算真实边界面长与法向距离；正体积=流出，负体积=外部输入。
      if (params.boundary === 'open') {
        for (const face of openBoundaryFaces(grid, i)) {
          if (!(face.faceLength_m > 0) || !(face.normalDistance_m > 0)) continue;
          const grad = (z[i] - params.boundaryReferenceElevation_m) / face.normalDistance_m;
          const vol = volumeAcrossFace(grad, face.faceLength_m, params.dt_s, params);
          if (vol >= 0) {
            dz[i] -= vol / areas[i];
            outflow += vol;
            outflowByDirection_m3[face.direction] += vol;
          } else {
            const input = -vol;
            dz[i] += input / areas[i];
            externalInput += input;
            inputByDirection_m3[face.direction] += input;
          }
          totalFluxVolume += Math.abs(vol);
        }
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
      externalInputVolume_m3: externalInput,
      outflowByDirection_m3,
      inputByDirection_m3,
      conservationError_m3: initialVolume + externalInput - (finalVolume + outflow),
      absoluteFluxVolume_m3: totalFluxVolume,
      clampedPairs,
      boundarySampleCount,
      steps: params.steps,
      dt_s: params.dt_s,
      dtMax_s: dtMax,
      fluxUnit: 'q=m2/s, volume=q*m(faceLength)*s(dt)=m3'
    },
    params,
    truthfulness: params.model === 'linear' ? 'P2_EMPIRICAL_PROCESS' : 'P2_SEMI_EMPIRICAL'
  };
}
