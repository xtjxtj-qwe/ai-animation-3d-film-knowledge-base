// ERO-03-03: infinite-slope factor of safety (limit-equilibrium criterion).
// FS is NOT a motion model and cannot produce slide velocity/runout/deposition.
import { assertValidGrid, slopeMagnitude } from './grid31.js';

export function infiniteSlopeFS(input) {
  const { c_kPa = 0, phi_deg, gamma_kN_m3, depth_m, beta_deg, u_kPa = 0 } = input;
  const finite = [c_kPa, phi_deg, gamma_kN_m3, depth_m, beta_deg, u_kPa].every(Number.isFinite);
  if (!finite) throw new TypeError('all FS inputs must be finite numbers');
  if (!(gamma_kN_m3 > 0)) throw new RangeError('gamma_kN_m3 must be positive');
  if (!(depth_m > 0)) throw new RangeError('depth_m must be positive');
  if (!(beta_deg > 0 && beta_deg < 90)) throw new RangeError('beta_deg must be in (0,90)');
  if (!(phi_deg >= 0 && phi_deg < 90)) throw new RangeError('phi_deg must be in [0,90)');
  if (c_kPa < 0 || u_kPa < 0) throw new RangeError('c_kPa and u_kPa must be non-negative');

  const beta = beta_deg * Math.PI / 180;
  const phi = phi_deg * Math.PI / 180;
  const c = c_kPa * 1000;
  const u = u_kPa * 1000;
  const gamma = gamma_kN_m3 * 1000;
  const numerator = c + (gamma * depth_m * Math.cos(beta) ** 2 - u) * Math.tan(phi);
  const denominator = gamma * depth_m * Math.sin(beta) * Math.cos(beta);
  if (!(denominator > 0)) throw new RangeError('non-positive denominator');
  return numerator / denominator;
}

export function fsGrid(grid, params) {
  assertValidGrid(grid);
  const fs = grid.elevation.map((z, k) => {
    if (z === null) return null;
    const slope = slopeMagnitude(grid, grid.elevation, k);
    const beta = Math.atan(slope) * 180 / Math.PI;
    if (!(beta > 0)) return null;
    return infiniteSlopeFS({ ...params, beta_deg: beta });
  });
  return {
    fs,
    unstableCount: fs.filter((v) => v !== null && v < 1).length,
    criticalCount: fs.filter((v) => v !== null && Math.abs(v - 1) < 1e-9).length,
    validCount: fs.filter((v) => v !== null).length,
    truthfulness: 'P2_LIMIT_EQUILIBRIUM_CRITERION'
  };
}
