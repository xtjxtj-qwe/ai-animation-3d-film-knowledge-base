// ERO-03-04: controlled kinematic slide->deposit mass transfer experiment.
// Explicitly NOT a dynamic landslide/debris-flow model.
import { assertValidGrid, getSampleAreaWeights } from './grid31.js';

export function kinematicSlide(grid, options) {
  assertValidGrid(grid);
  const {
    sourceIndices,
    initialThickness_m,
    pathIndices = [],
    depositIndices = [],
    transferFraction = 0.5,
    steps = 8,
    entrainmentVolume_m3 = 0,
    sourceRetentionFraction = 0,
    outflowAtLastPathNode = true
  } = options;

  if (!Array.isArray(sourceIndices) || sourceIndices.length === 0) throw new RangeError('sourceIndices required');
  if (!(transferFraction > 0 && transferFraction < 1)) throw new RangeError('transferFraction must be in (0,1)');
  if (!Number.isInteger(steps) || steps < 1) throw new RangeError('steps must be positive integer');
  if (entrainmentVolume_m3 < 0) throw new RangeError('entrainmentVolume_m3 must be non-negative');
  if (!(sourceRetentionFraction >= 0 && sourceRetentionFraction <= 1)) throw new RangeError('sourceRetentionFraction must be in [0,1]');

  const areas = getSampleAreaWeights(grid);
  const n = grid.elevation.length;
  const thickness = new Array(n).fill(0);
  const sourceSet = new Set(sourceIndices);
  if (typeof initialThickness_m === 'number') {
    for (const k of sourceIndices) thickness[k] = initialThickness_m;
  } else {
    for (const k of sourceIndices) thickness[k] = initialThickness_m[k] ?? 0;
  }
  const initialVolume = sourceIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);

  const mobile = new Array(n).fill(0);
  for (const k of sourceIndices) {
    const v0 = thickness[k] * areas[k];
    mobile[k] = v0 * (1 - sourceRetentionFraction);
    thickness[k] *= sourceRetentionFraction;
  }
  const deposit = new Array(n).fill(0);
  let outflow = 0;
  let moved = 0;

  const route = [...new Set([...pathIndices, ...depositIndices])];
  for (let step = 0; step < steps; step++) {
    const next = new Array(n).fill(0);
    for (const k of route) {
      const v = mobile[k] * transferFraction;
      if (v <= 0) continue;
      const pos = route.indexOf(k);
      const dest = pos >= 0 && pos + 1 < route.length ? route[pos + 1] : null;
      mobile[k] -= v;
      moved += v;
      if (dest !== null) next[dest] += v;
      else if (outflowAtLastPathNode) outflow += v;
      else deposit[k] += v;
    }
    for (const k of route) mobile[k] += next[k];
  }

  // Terminal mobile volume becomes deposit on the last route cell.
  let terminal = 0;
  for (const k of route) {
    deposit[k] += mobile[k];
    terminal += mobile[k];
    mobile[k] = 0;
  }

  const remainVolume = sourceIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
  const depositVolume = deposit.reduce((s, v, k) => s + v / areas[k] * areas[k], 0); // deposit stores volume
  const mobileVolume = mobile.reduce((s, v) => s + v, 0);
  const ledger = {
    initialVolume_m3: initialVolume,
    entrainmentVolume_m3: entrainmentVolume_m3,
    sourceRemainVolume_m3: remainVolume,
    depositVolume_m3: depositVolume,
    outflowVolume_m3: outflow,
    mobileVolume_m3: mobileVolume,
    movedVolume_m3: moved,
    terminalDepositVolume_m3: terminal,
    balanceError_m3: initialVolume + entrainmentVolume_m3 - (remainVolume + depositVolume + outflow + mobileVolume)
  };
  return {
    thickness,
    depositVolume: deposit,
    sourceSet: [...sourceSet],
    route,
    ledger,
    truthfulness: 'P2_KINEMATIC_MASS_TRANSFER'
  };
}

export function validateSlideLedger(ledger, tol = 1e-9) {
  const problems = [];
  if (ledger.depositVolume_m3 < 0) problems.push('negative_deposit');
  if (ledger.sourceRemainVolume_m3 < -tol) problems.push('negative_source_remain');
  if (ledger.outflowVolume_m3 < -tol) problems.push('negative_outflow');
  if (Math.abs(ledger.balanceError_m3) > tol) problems.push('volume_balance_error');
  return { ok: problems.length === 0, problems };
}
